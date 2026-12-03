(() => {
  "use strict";

  const G = globalThis.FootballSim,
    C = G.config,
    E = G.engine,
    A = G.analytics,
    P = C.POOL_DATABASE;
  const key = C.storageKey,
    migrations = {1: migrateOriginal};
  const safe = n => Number.isSafeInteger(n) && n >= 0;
  const finite = n => Number.isFinite(n) && n >= 0;
  const validDate = s => typeof s === "string" && s.length <= 32 && Number.isFinite(Date.parse(s));
  const ok = (x, msg) => {
    if (!x) throw Error(`存档无效 · ${msg}`);
  };
  const eq = (a, b) => {
    if (a === b) return true;
    if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k) && eq(a[k], b[k]));
  };
  function checkStats(stats) {
    ok(eq(Object.keys(stats).sort(), Object.keys(P).sort()), "历史卡池");
    for (const [poolId, st] of Object.entries(stats)) {
      ok(eq(Object.keys(st).sort(), Object.keys(A.blank()).sort()), "统计结构");
      for (const k of Object.keys(st)) if (k !== "rarity") ok(k === "cost" ? finite(st[k]) : safe(st[k]), "统计数值");
      ok(eq(Object.keys(st.rarity).sort(), Object.keys(C.rarity).sort()) && Object.values(st.rarity).every(safe), "稀有度统计");
      ok(st.draws === st.singles + 10 * st.tens && Object.values(st.rarity).reduce((x, y) => x + y, 0) === st.draws && st.hits <= st.draws && st.streak === 0 && st.longest <= st.draws && st.white <= st.tens && st.noTargetTen <= st.tens, "历史汇总");
      const p = P[poolId];
      ok(st.coins === st.singles * p.singlePrice + st.tens * p.tenPrice && (st.coins > 0 || st.cost === 0), "历史消费明细");
    }
  }
  function migrateOriginal(s) {
    const oldKeys = Object.keys(C.legacyPools).sort();
    for (const map of [s.poolStates,s.sessionStats,s.lifetimeStats,...(s.opening?[s.opening.stats,s.opening.cycles]:[])]) {
      ok(map && eq(Object.keys(map).sort(),oldKeys),"旧版卡池结构");
    }
    s.schemaVersion=2;
    s.legacyThrough=s.sequence;
    s.poolStates.defence=E.box(P.defence,s.session);
    s.sessionStats.defence=A.blank();
    s.lifetimeStats.defence=A.blank();
    if(s.opening){s.opening.stats.defence=A.blank();s.opening.cycles.defence=s.session;}
    return s;
  }
  function validate(s) {
    // 重放使用交易中的原始卡片及槽位；校验过程不调用随机源。
    ok(s?.schemaVersion === 2 && safe(s.legacyThrough) && s.legacyThrough<=s.sequence, "未知版本");
    ok(safe(s.revision) && safe(s.sequence) && safe(s.session) && s.session >= 1, "版本或周期");
    ok(validDate(s.createdAt) && validDate(s.updatedAt) && typeof s.settings?.muted === "boolean", "日期或设置");
    for (const name of ["rechargeHistory", "drawHistory", "poolResetHistory"]) ok(Array.isArray(s[name]), name);
    const shadow = E.initial(),
      opening = s.opening,
      cut = opening?.sequence ?? 0;
    const archivedCharges = s.rechargeHistory.filter(e => e.seq <= cut),
      archivedResets = s.poolResetHistory.filter(e => e.seq <= cut);
    ok(opening === null === (s.session === 1), "周期起点");
    if (opening) {
      checkStats(opening.stats);
      ok(safe(cut) && cut <= s.sequence, "起点序号");
      shadow.lifetimeStats = G.copy(opening.stats);
      shadow.economy = G.copy(opening.economy);
      E.invariant(shadow);
      ok(shadow.economy.paid === archivedCharges.reduce((v, e) => v + e.cents, 0) && shadow.economy.issued === archivedCharges.reduce((v, e) => v + e.coins, 0), "历史充值账");
      for (const p of Object.values(P)) {
        const cycle = s.session + archivedResets.filter(e => e.poolId === p.id).length;
        ok(opening.cycles[p.id] === cycle, "历史卡箱编号");
        shadow.poolStates[p.id] = E.box(p, cycle);
      }
    }
    shadow.rechargeHistory = archivedCharges.slice();
    shadow.poolResetHistory = archivedResets.slice();
    shadow.session = s.session;
    const events = [...s.rechargeHistory.map(e => ["charge", e]), ...s.poolResetHistory.map(e => ["reset", e]), ...s.drawHistory.map(e => ["draw", e])].sort((a, b) => a[1].seq - b[1].seq);
    const ids = new Set(),
      seen = new Set();
    let seq = cut;
    for (const [kind, e] of events) {
      ok(typeof e.id === "string" && /^[\w-]{1,100}$/.test(e.id) && !ids.has(e.id) && safe(e.seq) && e.seq > 0 && !seen.has(e.seq) && validDate(e.time), "交易标识或时间");
      ids.add(e.id);
      seen.add(e.seq);
      const header = {
        id: e.id,
        time: e.time,
        seq: e.seq
      };
      if (kind === "charge") ok(eq(e, {
        ...header,
        ...E.quote(e.tierId, e.mode)
      }), "充值流水");
      if (kind === "reset") ok(Object.hasOwn(P, e.poolId) && P[e.poolId].type === "box" && safe(e.remaining) && e.remaining <= P[e.poolId].capacity && safe(e.cycle) && e.cycle > 0 && safe(e.session) && e.session > 0, "重置记录");
      if (e.seq <= cut) {
        ok(kind !== "draw" && (kind !== "reset" || e.session < s.session), "过期事件");
        continue;
      }
      ok(e.seq === ++seq, "缺失交易");
      if (kind === "charge") {
        E.charge(shadow, e);
        continue;
      }
      const rules = e.seq <= s.legacyThrough ? C.legacyPools : P;
      const p = Object.hasOwn(rules, e.poolId) && rules[e.poolId];
      ok(p, "卡池引用");
      if (kind === "reset") {
        ok(eq(E.resetBox(shadow, p, header), e), "卡箱重置记录");
        continue;
      }
      ok(Array.isArray(e.cards) && [1, 10].includes(e.cards.length) && Array.isArray(e.slotIds), "抽数");
      if (p.type === "box") {
        ok(e.slotIds.length === e.cards.length, "槽位数量");
        const list = shadow.poolStates[p.id].slots;
        e.slotIds.forEach((id, i) => {
          const j = list.findIndex(x => x.slotId === id && x.cardId === e.cards[i]);
          ok(j >= 0, "槽位引用或重复");
          list.splice(j, 1);
        });
      } else {
        const members = new Set(A.table(p).map(x => x.id));
        ok(!e.slotIds.length && e.cards.every(id => members.has(id)), "概率池成员");
      }
      ok(eq(E.settle(shadow, p, header, e.cards, e.slotIds), e), "抽卡结算");
    }
    ok(s.sequence === seq, "最终序号");
    for (const k of ["economy", "inventory", "poolStates", "sessionStats", "lifetimeStats", "rechargeHistory", "drawHistory", "poolResetHistory", "lastDrawResult"]) ok(eq(s[k], shadow[k]), k);
    E.invariant(shadow);
    return s;
  }
  function parse(raw) {
    let s = JSON.parse(raw, (k, v) => {
      ok(!["__proto__", "constructor", "prototype"].includes(k), "非法字段");
      return v;
    });
    if (Object.hasOwn(migrations,s?.schemaVersion)) s = migrations[s.schemaVersion](s);
    return validate(s);
  }
  function create(getBackend = () => globalThis.localStorage) {
    let db,
      baseline = null,
      mode = "saved",
      message = "";
    function temporary() {
      mode = "temporary";
      message = "临时会话 · 本地存储不可写，请导出 JSON 备份。";
    }
    function conflict() {
      mode = "conflict";
      message = "其他标签页已修改存档。请导出本页备份并重新加载。";
    }
    function load() {
      try {
        db = getBackend();
        baseline = db.getItem(key);
      } catch {
        temporary();
        return {};
      }
      if (baseline === null) return {};
      try {
        return {
          state: parse(baseline)
        };
      } catch (err) {
        mode = "damaged";
        message = `${err.message}。原始存档已保留，可在设置中导出原文、导入备份或彻底清空。`;
        return {};
      }
    }
    function save(next, {
      clear = false,
      restore = false
    } = {}) {
      if (mode === "damaged" && !restore) throw Error(message);
      if (mode === "conflict") throw Object.assign(Error(message), {
        code: "CONFLICT"
      });
      if (db) {
        let current;
        try {
          current = db.getItem(key);
        } catch {
          if (clear || mode === "damaged") throw Error("无法读取原始存档，覆盖或删除未执行");
          temporary();
          return message;
        }
        if (current !== baseline) {
          conflict();
          throw Object.assign(Error(message), {
            code: "CONFLICT"
          });
        }
        const raw = clear ? null : JSON.stringify(next);
        try {
          if (clear) db.removeItem(key);else db.setItem(key, raw);
          baseline = raw;
          mode = "saved";
          message = "";
        } catch {
          if (clear || mode === "damaged") throw Error("无法更新本地存档，原始数据已保留");
          temporary();
        }
      } else if (clear) throw Error("无法访问本地存储以确认删除");
      return message;
    }
    return {
      load,
      save,
      status: () => ({
        mode,
        message
      }),
      original: () => baseline,
      observe() {
        try {
          if (db && db.getItem(key) !== baseline) conflict();
        } catch {
          temporary();
        }
      }
    };
  }
  G.storage = {
    parse,
    validate,
    create
  };
})();
