(() => {
  "use strict";

  const G = globalThis.FootballSim,
    C = G.config,
    D = C.PLAYER_DATABASE,
    U = G.ui;
  const { esc, number, money, time, btn, select, metric, panel, empty, card } = U;
  const rarities = Object.entries(C.rarity).map(([k, v]) => [k, v.name]);
  const all = [["", "全部"]];
  function inventoryResults(s, f) {
    const list = Object.values(s.inventory).filter(x => {
      const c = D[x.cardId];
      return (!f.rarity || c.rarity === f.rarity) && (!f.position || c.position === f.position) && [c.name, c.nameEn].join(" ").toLowerCase().includes(f.search.trim().toLowerCase());
    });
    const score = x => ({
      rank: 0,
      ovr: D[x.cardId].ovr,
      recent: Date.parse(x.last),
      count: x.count
    })[f.sort];
    list.sort((a, b) => score(b) - score(a) || U.compareCards(a.cardId, b.cardId));
    return list.length ? `<div class="inventory-grid">${list.map(x => card(x.cardId, {
      count: x.count
    })).join("")}</div>` : empty(Object.keys(s.inventory).length ? "没有符合条件的球员" : "仓库尚无球员，完成签约后可在这里查看各版本卡片。");
  }
  function inventory(api, s, f) {
    return panel("我的球员", `<div class="filters"><label>姓名搜索<input data-role="search" placeholder="球员中文名或英文名" value="${esc(f.search)}"></label>${select("rarity", "稀有度", all.concat(rarities), f.rarity)}${select("position", "位置", all.concat([...new Set(Object.values(D).map(c => c.position))].map(p => [p, p])), f.position)}${select("sort", "排序", [["rank", "稀有度"], ["ovr", "总评"], ["recent", "最近获得"], ["count", "持有数量"]], f.sort)}</div><div data-role="inventory-results">${inventoryResults(s, f)}</div>`);
  }
  function paged(list, f, row) {
    const pages = Math.max(1, Math.ceil(list.length / 20)),
      page = Math.min(pages, Math.max(1, f.index));
    return (list.length ? list.slice((page - 1) * 20, page * 20).map(row).join("") : empty("暂无符合条件的流水")) + `<div class="pager">${btn("paginate", "上一页", `data-n="${page - 1}" ${page === 1 ? "disabled" : ""}`)}<span>${page} / ${pages} 页 · ${list.length} 笔</span>${btn("paginate", "下一页", `data-n="${page + 1}" ${page === pages ? "disabled" : ""}`)}</div>`;
  }
  function ledger(api, s, f) {
    const rows = paged(s.rechargeHistory.slice().reverse(), f, entry => {
      const tier = C.tiers.find(t => t.id === entry.tierId);
      return `<div class="record"><div><b>${money(entry.cents)}</b><small>${time(entry.time)} · ${money(tier.cents)} 档 · ${esc(C.modes[entry.mode].name)}</small></div><strong>+${number(entry.coins)} 金币</strong></div>`;
    });
    return panel("生涯累计模拟充值", metric("人民币", money(s.economy.paid))) + panel("充值记录", rows);
  }
  function settings(api, s) {
    return panel("关于", `<p>绿茵签约为非官方足球模拟器。充值仅记入本浏览器的虚拟账单，不涉及真实支付。存档可在设置中导入或导出。</p><p class="credit-note"><a href="credits.html">素材许可</a></p>`) + panel("声音", btn("mute", s.settings.muted ? "音效已关闭" : "音效已开启", `aria-pressed="${!s.settings.muted}"`))
      + panel("本地存档", `<div class="actions">${btn("export", "导出 JSON 备份")}${btn("import", "导入本地存档")}${api.storageStatus().mode === "damaged" ? btn("original", "导出损坏存档原文") : ""}</div><p class="hint">请在同一浏览器和文件位置继续游戏。</p>`) + panel("数据重置", `<div class="record"><span><b>重新开始本轮</b><small>清空球员、抽卡明细与本轮统计，保留金币和生涯账务。</small></span>${btn("reset-progress", "重置本轮")}</div><div class="record"><span><b>彻底清空</b><small>删除本应用全部存档、模拟账单与设置。</small></span>${btn("reset-all", "清空全部", "", "danger")}</div>`);
  }
  G.pages = {
    inventoryResults,
    lobby: G.ui.lobby,
    packs: G.ui.packList,
    inventory,
    ledger,
    settings
  };
})();
