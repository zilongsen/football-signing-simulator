(() => {
  "use strict";

  const G = globalThis.FootballSim,
    C = G.config,
    A = G.analytics,
    P = C.POOL_DATABASE,
    D = C.PLAYER_DATABASE;
  const poolMap = fn => Object.fromEntries(Object.values(P).map(p => [p.id, fn(p)]));
  const stamp = () => new Date().toISOString();
  const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${++uid.serial}`;
  uid.serial = 0;
  function check(ok, msg, code = "INVALID") {
    if (!ok) throw Object.assign(Error(msg), {
      code
    });
  }
  const poolFor = id => {
    check(Object.hasOwn(P, id), "卡池不存在");
    return P[id];
  };
  function slots(pool, cycle) {
    if (pool.type !== "box") return [];
    return pool.contents.flatMap(e => Array.from({
      length: e.count
    }, (_, i) => ({
      slotId: `${cycle}:${e.cardId}:${i}`,
      cardId: e.cardId
    })));
  }
  const box = (p, cycle = 1) => ({
    cycle,
    slots: slots(p, cycle)
  });
  function initial() {
    const date = stamp();
    return {
      schemaVersion: 2,
      legacyThrough: 0,
      revision: 0,
      createdAt: date,
      updatedAt: date,
      session: 1,
      sequence: 0,
      economy: {
        balance: 0,
        book: 0,
        paid: 0,
        issued: 0
      },
      lifetimeStats: poolMap(A.blank),
      sessionStats: poolMap(A.blank),
      poolStates: poolMap(p => box(p)),
      inventory: {},
      drawHistory: [],
      rechargeHistory: [],
      poolResetHistory: [],
      lastDrawResult: null,
      opening: null,
      settings: {
        muted: false
      }
    };
  }
  const tables = poolMap(p => p.type === "weighted" ? A.table(p) : null);
  function sample(id, r) {
    const entries = tables[id];
    for (const entry of entries) if (r < entry.end) return entry.id;
    return entries[entries.length - 1].id;
  }
  function quote(tierId, modeId) {
    const tier = C.tiers.find(t => t.id === tierId),
      mode = Object.hasOwn(C.modes, modeId) && C.modes[modeId];
    check(tier && mode, "充值档位或模式无效");
    return {
      tierId,
      mode: modeId,
      cents: tier.cents,
      coins: mode.coins(tier)
    };
  }
  function charge(s, entry) {
    const e = s.economy;
    e.paid += entry.cents;
    e.book += entry.cents;
    e.issued += entry.coins;
    e.balance += entry.coins;
    s.rechargeHistory.push(entry);
  }
  function settle(s, p, header, cardIds, slotIds) {
    // 历史流水使用当时的钱包成本。最后一笔消费结清剩余账面价值。
    const e = s.economy,
      coins = cardIds.length === 10 ? p.tenPrice : p.singlePrice;
    check(e.balance >= coins, `还缺 ${coins - e.balance} 金币`, "FUNDS");
    const cost = coins === e.balance ? e.book : e.book * (coins / e.balance),
      newCards = [];
    const tx = {
      ...header,
      poolId: p.id,
      cycle: p.type === "box" ? s.poolStates[p.id].cycle : null,
      coins,
      cost,
      before: e.balance,
      after: e.balance - coins,
      cards: cardIds,
      slotIds,
      hits: cardIds.filter(id => p.targets.includes(id)).length,
      newCards,
      highest: cardIds.map(id => D[id].rarity).reduce((a, b) => C.rarity[a].rank >= C.rarity[b].rank ? a : b)
    };
    for (const id of cardIds) {
      if (!s.inventory[id]) {
        s.inventory[id] = {
          cardId: id,
          count: 0,
          first: tx.time,
          last: tx.time,
          sources: {}
        };
        newCards.push(id);
      }
      const item = s.inventory[id];
      item.count++;
      item.last = tx.time;
      item.sources[p.id] = (item.sources[p.id] || 0) + 1;
    }
    e.balance -= coins;
    e.book -= cost;
    A.record(s.sessionStats[p.id], tx, p);
    A.record(s.lifetimeStats[p.id], tx, p);
    s.drawHistory.push(tx);
    s.lastDrawResult = tx;
    return tx;
  }
  function resetBox(s, p, header) {
    const prev = s.poolStates[p.id],
      entry = {
        ...header,
        poolId: p.id,
        session: s.session,
        cycle: prev.cycle,
        remaining: prev.slots.length
      };
    s.poolResetHistory.push(entry);
    s.poolStates[p.id] = box(p, prev.cycle + 1);
    return entry;
  }
  function resetRound(s) {
    // 删除明细前留下生涯起点，下一次加载可从该点重放本轮交易。
    s.session++;
    s.sessionStats = poolMap(A.blank);
    s.inventory = {};
    s.drawHistory = [];
    s.lastDrawResult = null;
    s.poolStates = poolMap(p => box(p, s.poolStates[p.id].cycle + 1));
    Object.values(s.lifetimeStats).forEach(st => st.streak = 0);
    s.opening = {
      sequence: s.sequence,
      economy: G.copy(s.economy),
      stats: G.copy(s.lifetimeStats),
      cycles: poolMap(p => s.poolStates[p.id].cycle)
    };
  }
  function invariant(s) {
    const e = s.economy,
      total = A.total(s.lifetimeStats);
    check([e.balance, e.paid, e.issued].every(x => Number.isSafeInteger(x) && x >= 0) && Number.isFinite(e.book) && e.book >= 0 && e.issued - total.coins === e.balance && Math.abs(total.cost + e.book - e.paid) <= Math.max(1e-6, e.paid * 1e-10), "账务校验失败");
  }
  function create({
    rng = Math.random,
    store = null
  } = {}) {
    const loaded = store?.load();
    let state = loaded?.state || initial(),
      phase = "IDLE";
    function commit(fn, {
      clear = false,
      restore = false
    } = {}) {
      if (phase !== "IDLE") return {
        ok: false,
        code: "BUSY",
        message: "请先完成当前操作"
      };
      try {
        phase = "PROCESSING";
        // 草稿与当前状态隔离。冲突或校验失败时直接丢弃草稿。
        const next = G.copy(state),
          data = fn(next);
        next.updatedAt = stamp();
        next.revision = clear ? 0 : state.revision + 1;
        invariant(next);
        const warning = store?.save(next, {
          clear,
          restore
        }) || "";
        state = next;
        return {
          ok: true,
          data: G.copy(data ?? null),
          warning
        };
      } catch (err) {
        return {
          ok: false,
          code: err.code || "INVALID",
          message: err.message
        };
      } finally {
        if (phase === "PROCESSING") phase = "IDLE";
      }
    }
    const head = s => ({
      id: uid(),
      time: stamp(),
      seq: ++s.sequence
    });
    const rand = () => {
      const r = rng();
      check(Number.isFinite(r) && r >= 0 && r < 1, "随机源返回值无效");
      return r;
    };
    const api = {
      getState: () => G.copy(state),
      getPhase: () => phase,
      getInventory: () => G.copy(Object.values(state.inventory)),
      getStatistics: () => G.copy({
        lifetime: state.lifetimeStats,
        session: state.sessionStats
      }),
      getDrawHistory: () => G.copy(state.drawHistory),
      getRechargeHistory: () => G.copy(state.rechargeHistory),
      getPoolInfo(id) {
        const p = poolFor(id);
        return G.copy({
          ...p,
          ...state.poolStates[id],
          resets: state.poolResetHistory.filter(r => r.poolId === id).length
        });
      },
      getProbabilityPreview(id, n, target = null, tierId = C.tiers[0].id, mode = "promo") {
        const p = poolFor(id);
        quote(tierId, mode);
        return A.preview(p, state.poolStates[id].slots, n, target, C.tiers.find(t => t.id === tierId), C.modes[mode], state.economy.balance);
      },
      getLuck(id) {
        const p = poolFor(id);
        return A.luck(p, state.sessionStats[id], state.poolStates[id].slots);
      },
      quote,
      recharge: (id, mode) => commit(s => {
        const entry = {
          ...head(s),
          ...quote(id, mode)
        };
        charge(s, entry);
        return entry;
      }),
      drawCards(id, n) {
        const result = commit(s => {
          const p = poolFor(id);
          check(n === 1 || n === 10, "仅支持单抽或十连");
          const coins = n === 10 ? p.tenPrice : p.singlePrice;
          check(s.economy.balance >= coins, `还缺 ${coins - s.economy.balance} 金币`, "FUNDS");
          const remaining = s.poolStates[id].slots;
          check(p.type !== "box" || remaining.length >= n, `卡箱仅剩 ${remaining.length} 张`, "CAPACITY");
          const ids = [],
            taken = [];
          for (let i = 0; i < n; i++) {
            if (p.type === "weighted") {
              ids.push(sample(id, rand()));
              continue;
            }
            const [slot] = remaining.splice(Math.floor(rand() * remaining.length), 1);
            ids.push(slot.cardId);
            taken.push(slot.slotId);
          }
          return settle(s, p, head(s), ids, taken);
        });
        if (result.ok) phase = "ANIMATING";
        return result;
      },
      // Release only the displayed transaction. A rejected continuation keeps its RESULT lock.
      continueDraw(resultId, count) {
        const last = state.lastDrawResult;
        if (phase !== "RESULT" || !last || last.id !== resultId) {
          return { ok:false, code:"BUSY", message:"当前签约结果已变更" };
        }
        api.closeResult();
        try {
          return api.drawCards(last.poolId, count);
        } finally {
          if (phase === "IDLE") phase = "RESULT";
        }
      },
      showResult() {
        if (phase === "ANIMATING") phase = "RESULT";
      },
      closeResult() {
        if (phase === "RESULT") phase = "IDLE";
      },
      resetPool: id => commit(s => {
        const p = poolFor(id);
        check(p.type === "box" && p.allowReset, "此卡池不支持重置");
        return resetBox(s, p, head(s));
      }),
      resetProgress: () => commit(resetRound),
      resetAll: () => commit(s => { Object.assign(s, initial()); }, {
        clear: true,
        restore: true
      }),
      setMuted: muted => commit(s => {
        check(typeof muted === "boolean", "设置无效");
        s.settings.muted = muted;
      }),
      exportSave: () => JSON.stringify(state, null, 2),
      importSave: raw => commit(s => { Object.assign(s, G.storage.parse(raw)); }, {
        restore: true
      }),
      storageStatus: () => store?.status() || {
        mode: "memory",
        message: "内存会话"
      }
    };
    return Object.freeze(api);
  }
  G.engine = {
    create,
    sample,
    initial,
    slots,
    quote,
    invariant,
    charge,
    settle,
    resetBox,
    box
  };
})();
