(() => {
  "use strict";

  const G = globalThis.FootballSim,
    C = G.config,
    D = C.PLAYER_DATABASE,
    P = C.POOL_DATABASE;
  const el = s => document.querySelector(s);
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
  const number = v => v.toLocaleString("zh-CN", {
    maximumFractionDigits: 2
  });
  const money = v => "¥" + (v / 100).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
  const percent = v => (v * 100).toLocaleString("zh-CN", {
    maximumFractionDigits: 3
  }) + "%";
  const time = v => new Date(v).toLocaleString("zh-CN", {
    hour12: false
  });
  const paths = {
    lobby: "M3 10 12 3l9 7v10h-6v-7H9v7H3z",
    inventory: "M3 7l9-4 9 4-9 4z M3 7v11l9 4 9-4V7 M12 11v11",
    ledger: "M5 3h14v18l-3-2-4 2-4-2-3 2z M8 8h8 M8 12h6",
    settings: "M4 6h16 M4 12h16 M4 18h16 M8 3v6 M16 9v6 M10 15v6",
    sound: "M3 9h4l5-4v14l-5-4H3z M16 8q5 4 0 8 M19 5q8 7 0 14",
    silent: "M3 9h4l5-4v14l-5-4H3z M16 9l6 6 M22 9l-6 6",
    coin: "M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0z M13 7l-4 6h4l-2 4",
    field: "M2 5h20v14H2z M12 5v14 M2 9h3v6H2 M22 9h-3v6h3",
    roster: "M5 2h14v20H5z M8 18q4-7 8 0z M14 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0z",
    layers: "M2 8l10-5 10 5-10 5z M2 12l10 5 10-5 M2 16l10 5 10-5"
  };
  const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  const nav = {lobby:"特级经纪人", inventory:"球员仓库", ledger:"充值流水", settings:"设置与存档", packs:"经纪人"};
  const countryCodes = {阿根廷:"ar",荷兰:"nl",葡萄牙:"pt",挪威:"no",法国:"fr",英格兰:"gb-eng",巴西:"br",西班牙:"es",埃及:"eg",日本:"jp",德国:"de",尼日利亚:"ng",波兰:"pl"};
  const coin = '<img class="coin-icon" src="assets/icons/credit.svg" alt="金币">';
  const btn = (action, label, attrs = "", cls = "") => `<button class="${cls}" data-action="${action}" ${attrs}>${label}</button>`;
  const options = (items, selected) => items.map(([val, name]) => `<option value="${esc(val)}" ${String(selected) === String(val) ? "selected" : ""}>${esc(name)}</option>`).join("");
  const select = (role, label, items, selected) => `<label>${label}<select data-role="${role}">${options(items, selected)}</select></label>`;
  const metric = (label, value) => `<div class="metric"><small>${label}</small><strong>${value}</strong></div>`;
  const panel = (title, body, extra = "") => `<section class="panel"><div class="panel-head"><h2>${title}</h2>${extra}</div>${body}</section>`;
  const empty = msg => `<p class="empty">${msg}</p>`;
  let artSerial = 0;
  function kit(c) {
    const clip = "kit-" + ++artSerial,
      silhouette = "M38 24 60 15Q75 28 90 15L112 24 134 51 113 64 104 52 107 113Q75 122 43 113L46 52 37 64 16 51Z";
    return `<svg class="kit" viewBox="0 0 150 133" aria-hidden="true"><defs><clipPath id="${clip}"><path d="${silhouette}"/></clipPath></defs>
  <g clip-path="url(#${clip})"><path class="fabric" d="${silhouette}"/><path class="stripe" d="M40 10h12v122H40z M69 10h12v122H69z M98 10h12v122H98z"/>
  <path class="kit-light" d="M17 49 40 21l20-6-9 21-16 22z M81 25l26-9 7 10-14 12z"/><path class="kit-shade" d="m43 113 6-69 8 32-1 36 48-5 1 15z M107 38l20 17-16 10z"/>
  <path class="trim" d="m12 48 26 16 3-5-26-16z M113 59l23-13 4 5-25 15z M57 13q18 27 37 0l-6-2q-13 14-25 0z"/>
  <path class="crest" d="M87 39h8v6l-4 3-4-3z"/><text x="75" y="85" text-anchor="middle">${esc(c.jersey || "11")}</text></g></svg>`;
  }
  function card(id, {
    count = 0,
    compact = false,
    interactive = true
  } = {}) {
    const c = D[id],
      r = C.rarity[c.rarity],
      path = c.cardArtUrl || c.avatarUrl;
    const tag = interactive ? "button" : "div";
    const flag = countryCodes[c.nationality];
    const badge = c.booster.length ? '<span class="booster-mark" title="双增能">⇈</span>' : c.specialSkills.length ? '<span class="skill-mark" title="特殊技能">ST</span>' : "";
    return `<${tag} class="player-card ${r.css} theme-${esc(c.themeId)} ${compact ? "compact" : ""}" ${interactive ? 'data-action="card"' : ""} data-id="${esc(id)}" aria-label="${esc([c.name,c.title,c.ovr,c.position,r.name].join(" "))}">
      <span class="card-inner" data-plate-overlay="${esc((c.artOverlay || ["ovr","position","name"]).join(" "))}">${kit(c)}
      ${path ? `<img class="player-art ${c.cardArtUrl ? (c.artMode === "plate" ? "card-plate" : "full-art") : "portrait"}" src="${esc(path)}" alt="">` : ""}
      <span class="card-rating"><b>${c.ovr}</b><small>${esc(({GK:"门将",CB:"中后卫",LB:"左后卫",RB:"右后卫",CF:"中锋",SS:"影锋",RWF:"右边锋",LWF:"左边锋",AMF:"前腰",CMF:"中前卫",DMF:"后腰",LMF:"左前卫",RMF:"右前卫"})[c.position] || c.position)}</small>${flag ? `<img class="country-flag" src="assets/icons/flag-${flag}.svg" alt="${esc(c.nationality)}">` : ""}</span>
      <span class="card-stars">${"★".repeat(c.stars)}</span>
      <span class="card-caption"><strong>${esc(c.name)}</strong><small>${esc(r.name)}</small></span>
      ${badge}${count ? `<span class="quantity">×${count}</span>` : ""}</span></${tag}>`;
  }
  // Modern browsers use a stable sort, preserving draw order on a complete tie.
  function compareCards(left, right) {
    const a = D[left], b = D[right];
    return C.rarity[b.rarity].rank - C.rarity[a.rarity].rank || b.ovr - a.ovr;
  }
  function prices(p) {
    return `<span class="price-pair"><span>${coin}${number(p.singlePrice)}</span><i></i><span>${coin}${number(p.tenPrice)}</span></span>`;
  }
  function availability(p, s) {
    return p.type === "box" ? `箱内剩余 <span class="ui-number">${s.poolStates[p.id].slots.length} / ${p.capacity}</span>` : "常驻卡包";
  }
  function promoCard(id) {
    // Decorative cards inside a single accessible pack button have no nested actions.
    const face = card(id, { interactive:false, compact:true }).replace(/^<div/, "<span").replace(/<\/div>$/, "</span>");
    return `<span class="promo-player"><small class="foil-tag">${esc(C.rarity[D[id].rarity].name)}</small>${face}</span>`;
  }
  function lobby(api, s) {
    return `<section class="pack-list" aria-label="可签约卡包">${Object.values(P).map(p => {
      const box = p.type === "box";
      const art = `<span class="pack-promo"><span class="promo-lineup" aria-hidden="true">${p.covers.slice(0,3).map(promoCard).join("")}</span><span class="pack-tag">${box ? "箱式保底" : "概率突破"}</span></span>`;
      return btn("pool", art + `<span class="pack-copy"><strong>${esc(p.name)} 特级经纪人</strong><small>${esc(p.subtitle)}</small><span class="tile-bottom"><span>${availability(p,s)}</span>${prices(p)}</span></span>`, `data-id="${p.id}" aria-label="查看${esc(p.name)}"`, "pack-tile " + (box ? "showtime" : "epic-pack"));
    }).join("")}</section>`;
  }
  function packList() {
    return `<section class="agent-menu">${btn("nav", "特级经纪人", 'data-id="lobby"', "game-button")}${btn("nav", "球员仓库", 'data-id="inventory"')}</section>`;
  }
  function packPanel(p, s) {
    const box = p.type === "box";
    const count = box ? s.poolStates[p.id].slots.length : G.analytics.table(p).length;
    return `<header class="pack-head"><div><h2 id="pack-title">${esc(p.name)}</h2><strong>特级经纪人</strong><span class="pack-tag">${esc(p.subtitle)}</span><p>${availability(p,s)}</p></div>
      <span class="pack-wallet">${coin}${number(s.economy.balance)}</span>${btn("close-pack", "×", 'aria-label="关闭卡包详情"', "round-close")}</header>
      <div class="focus-scroll"><div class="focus-row">${p.covers.slice(0,3).map(id => `<div class="focus-item"><small>${esc(C.rarity[D[id].rarity].name)}</small>${card(id)}</div>`).join("")}
      ${btn("roster", `查看更多<span>${icon("roster")} ${count}</span>`, "", "more-players")}</div></div>
      <footer class="pack-foot">${box && p.allowReset ? btn("reset-box","重置卡箱","","reset-box") : ""}${btn("choose-price", prices(p), 'aria-label="选择签约次数"', "price-button")}${btn("pool-detail", "i", 'aria-label="卡包信息及单卡概率"', "info-button")}</footer>`;
  }
  function paymentChoices(p, remaining) {
    const choices = [1,10].map(n => btn("draw", `<span class="multiplier">×${n}</span>${coin}<strong>×${number(n === 1 ? p.singlePrice : p.tenPrice)}</strong>`, `data-n="${n}" ${remaining < n ? "disabled" : ""}`, "amount-option")).join("");
    modal("付款确认", `<p class="choice-note">${remaining < 10 ? `卡箱仅剩 ${remaining} 张。` : "使用经纪人获取球员。"}</p><div class="amount-options">${choices}</div>${btn("close","取消","","cancel-choice")}`, "amount-modal");
  }
  function renderShell(api,s,f) {
    el('[data-role="navigation"]').innerHTML = [["lobby","签约大厅"],["inventory","球员仓库"]].map(([key,label])=>
      btn("nav",key === "lobby" ? "大厅" : "仓库",`aria-label="${label}" title="${label}" data-id="${key}" ${(f.page===key||key==="lobby"&&f.page==="packs")?'aria-current="page"':""}`)).join("");
    el('[data-role="title"]').textContent=nav[f.page];
    document.title=nav[f.page]+" · 绿茵签约模拟器";
    el('[data-role="coin-balance"]').textContent=number(s.economy.balance);
    const warn = el('[data-role="notice"]'),
      status = api.storageStatus();
    warn.hidden = !status.message;
    warn.innerHTML = esc(status.message) + (status.message ? " " + btn("nav", "存档管理", 'data-id="settings"') : "");
  }
  const dialog = () => el('[data-component="modal"]');
  function openLayer(layer) {
    if (layer.open) return;
    layer.dataset.motion = "enter";
    layer.showModal();
  }
  // Keep the native top layer (and its focus trap) until its exit finishes.
  function leaveLayer(layer, finish) {
    if (!layer.open || layer.dataset.motion === "exit") return;
    layer.dataset.motion = "exit";
    const animations = layer.getAnimations();
    const close = () => {
      if (layer.open && layer.dataset.motion === "exit") finish();
    };
    if (animations.length) Promise.allSettled(animations.map(a => a.finished)).then(close);
    else close();
  }
  function modal(title, body, cls = "") {
    const d = dialog();
    const switching = d.open && d.classList.contains("amount-modal") && cls === "signing-confirm" ||
      d.open && d.classList.contains("signing-confirm") && cls === "amount-modal";
    d.className = cls;
    if (d.open) d.dataset.motion = switching ? "switch" : "steady";
    el("#modal-title").textContent = title;
    el('[data-role="modal-body"]').innerHTML = body;
    if (!d.open) openLayer(d);
    else (d.querySelector(".amount-option:not(:disabled), .modal-actions button") || d.querySelector("button"))?.focus({preventScroll:true});
  }
  let toastTimer;
  function toast(msg) {
    const t = el('[data-role="toast"]');
    t.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.textContent = "", 3500);
  }
  function result(tx) {
    const cards = tx.cards.slice().sort(compareCards);
    const layer = el('[data-component="result"]');
    layer.querySelector('[data-role="result-body"]').innerHTML = `<div class="inventory-grid draw-result ${cards.length === 1 ? "single" : ""}">${cards.map(id => card(id)).join("")}</div>
      <div class="modal-actions"><div class="result-controls">${btn("choose-price", prices(P[tx.poolId]), 'aria-label="选择下一次签约金额"', "result-price")}${btn("finish-result", '继续<i class="arrow"></i>', "", "game-button")}</div></div>`;
    openLayer(layer);
  }
  G.ui = {
    el,
    esc,
    number,
    money,
    percent,
    time,
    icon,
    nav,
    btn,
    options,
    select,
    metric,
    panel,
    empty,
    card,
    compareCards,
    coin,
    packList,
    lobby,
    packPanel,
    paymentChoices,
    openLayer,
    leaveLayer,
    renderShell,
    modal,
    toast,
    result
  };
})();
