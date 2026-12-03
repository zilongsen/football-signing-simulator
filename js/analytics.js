(() => {
  "use strict";

  const G = globalThis.FootballSim,
    C = G.config;
  const cards = C.PLAYER_DATABASE;
  function table(pool) {
    const weight = pool.groups.reduce((s, g) => s + g.weight, 0);
    let prior = 0;
    return pool.groups.flatMap(g => {
      const subtotal = g.cards.reduce((s, e) => s + e.weight, 0);
      const start = prior;
      prior += g.weight;
      let within = 0;
      return g.cards.map(e => {
        within += e.weight;
        return {
          id: e.cardId,
          p: g.weight / weight * e.weight / subtotal,
          end: (start + g.weight * (within / subtotal)) / weight
        };
      });
    });
  }
  function blank() {
    return {
      draws: 0,
      singles: 0,
      tens: 0,
      white: 0,
      noTargetTen: 0,
      coins: 0,
      cost: 0,
      hits: 0,
      streak: 0,
      longest: 0,
      rarity: Object.fromEntries(Object.keys(C.rarity).map(k => [k, 0]))
    };
  }
  function record(stat, tx, pool) {
    // 逐张更新连黑值，保留十连中目标卡出现前后的顺序。
    const ten = tx.cards.length === 10;
    stat.draws += tx.cards.length;
    stat[ten ? "tens" : "singles"]++;
    stat.coins += tx.coins;
    stat.cost += tx.cost;
    stat.hits += tx.hits;
    if (ten && tx.cards.every(id => cards[id].stars !== 5)) stat.white++;
    if (ten && !tx.hits) stat.noTargetTen++;
    for (const id of tx.cards) {
      stat.rarity[cards[id].rarity]++;
      stat.streak = pool.targets.includes(id) ? 0 : stat.streak + 1;
      stat.longest = Math.max(stat.longest, stat.streak);
    }
  }
  function total(stats) {
    const out = blank();
    for (const stat of Object.values(stats)) {
      for (const k of ["draws", "singles", "tens", "white", "noTargetTen", "coins", "cost", "hits"]) out[k] += stat[k];
      for (const k of Object.keys(out.rarity)) out.rarity[k] += stat.rarity[k];
    }
    delete out.streak;
    delete out.longest;
    return out;
  }
  function preview(pool, slots, n, target, tier, mode, balance) {
    if (!Number.isSafeInteger(n) || n < 0 || pool.type === "weighted" && n > 1000) throw Error("计划抽数无效");
    const targets = target ? [target] : pool.targets;
    if (target && !pool.covers.includes(target)) throw Error("未知目标球员");
    let next, miss, hit;
    if (pool.type === "weighted") {
      next = table(pool).reduce((s, e) => s + (targets.includes(e.id) ? e.p : 0), 0);
      const log = n ? Math.log1p(-Math.min(1, next)) * n : 0;
      miss = Math.exp(log);
      hit = -Math.expm1(log);
    } else {
      const N = slots.length,
        K = slots.filter(e => targets.includes(e.cardId)).length;
      if (n > N) throw Error(`卡箱仅剩 ${N} 张`);
      next = N ? K / N : 0;
      miss = 1;
      for (let i = 0; i < n && miss > 0; i++) miss *= Math.max(0, (N - K - i) / (N - i));
      hit = 1 - miss;
    }
    const coins = Math.floor(n / 10) * pool.tenPrice + n % 10 * pool.singlePrice;
    const shortage = Math.max(0, coins - balance),
      tierCoins = mode.coins(tier);
    const packs = Math.ceil(shortage / tierCoins);
    return {
      next,
      hit,
      miss,
      expected: n * next,
      coins,
      linearCents: coins * tier.cents / tierCoins,
      shortage,
      packs,
      purchaseCents: packs * tier.cents
    };
  }
  // Recur outward from the mode. The unnormalised peak has mass 1, so large n
  // never requires a factorial or evaluation of (1-p)^n at the left tail.
  function distribution(lo, hi, mode, ratio, actual, expected) {
    let mass = 1,
      sum = 1,
      less = +(mode < actual),
      equal = +(mode === actual),
      more = +(mode > actual);
    const points = [{
      k: mode,
      p: 1
    }];
    function add(k, v) {
      sum += v;
      if (k < actual) less += v;else if (k === actual) equal += v;else more += v;
      if (v > 0.0001 || k === actual) points.push({
        k,
        p: v
      });
    }
    for (let k = mode; k > lo; k--) {
      mass /= ratio(k - 1);
      if (!mass) break;
      add(k - 1, mass);
    }
    mass = 1;
    for (let k = mode; k < hi; k++) {
      mass *= ratio(k);
      if (!mass) break;
      add(k + 1, mass);
    }
    points.sort((a, b) => a.k - b.k).forEach(e => e.p /= sum);
    return {
      less: less / sum,
      equal: equal / sum,
      more: more / sum,
      points,
      actual,
      expected,
      difference: actual - expected
    };
  }
  function luck(pool, stat, slots) {
    if (pool.type === "weighted") {
      const p = table(pool).reduce((s, e) => s + (pool.targets.includes(e.id) ? e.p : 0), 0),
        n = stat.draws;
      if (p >= 1 - Number.EPSILON) return distribution(n, n, n, () => 1, stat.hits, n);
      return distribution(0, n, Math.min(n, Math.floor((n + 1) * p)), k => (n - k) / (k + 1) * p / (1 - p), stat.hits, n * p);
    }
    const N = pool.capacity,
      K = pool.contents.filter(e => pool.targets.includes(e.cardId)).reduce((a, e) => a + e.count, 0);
    const n = N - slots.length,
      actual = K - slots.filter(e => pool.targets.includes(e.cardId)).length;
    const lo = Math.max(0, n + K - N),
      hi = Math.min(n, K);
    const mode = Math.max(lo, Math.min(hi, Math.floor((n + 1) * (K + 1) / (N + 2))));
    return distribution(lo, hi, mode, k => (K - k) * (n - k) / ((k + 1) * (N - K - n + k + 1)), actual, n * K / N);
  }
  G.analytics = {
    table,
    blank,
    record,
    total,
    preview,
    luck
  };
})();
