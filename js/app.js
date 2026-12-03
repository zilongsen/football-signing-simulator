(() => {
  "use strict";

  const G = globalThis.FootballSim,
    C = G.config,
    P = C.POOL_DATABASE,
    D = C.PLAYER_DATABASE,
    U = G.ui;
  const {
    el,
    esc,
    money,
    number,
    percent,
    btn,
    select,
    metric,
    toast,
    modal
  } = U;
  const storage = G.storage.create(),
    api = G.api = G.engine.create({
      store: storage
    });
  const f = {
    page: "lobby",
    pool: Object.keys(P)[0],
    rarity: "",
    position: "",
    sort: "rank",
    search: "",
    index: 1
  };
  let tx = null,
    detailReturn = null,
    pending = null,
    mode = "promo",
    timers = [],
    focusBack = null;
  const dialog = el('[data-component="modal"]'),
    resultLayer = el('[data-component="result"]'),
    pack = el('[data-component="pack"]'),
    file = el('[data-role="import-file"]');
  function render() {
    const s = api.getState();
    U.renderShell(api, s, f);
    el('[data-role="page"]').innerHTML = G.pages[f.page](api, s, f);
    if (pack.open) refreshPack();
  }
  function refreshPack() {
    const pool = P[f.pool];
    pack.className = "pack-dialog " + (pool.type === "box" ? "showtime" : "epic-pack");
    pack.innerHTML = U.packPanel(pool, api.getState());
  }
  function openPack(id) {
    f.pool = id;
    refreshPack();
    U.openLayer(pack);
  }
  function closePack() {
    pack.close();
    pack.replaceChildren();
    el(`.pack-tile[data-id="${f.pool}"]`)?.focus({preventScroll:true});
  }
  function choosePrice() {
    const pool = P[tx?.poolId || f.pool];
    U.paymentChoices(pool, pool.type === "box" ? api.getState().poolStates[pool.id].slots.length : Infinity);
  }
  function roster() {
    const p = P[f.pool], s = api.getState();
    const ids = p.type === "box" ? s.poolStates[p.id].slots.map(slot => slot.cardId) : G.analytics.table(p).map(entry => entry.id);
    const grid = ids.sort(U.compareCards).map(id => U.card(id)).join("");
    modal("球员数：" + ids.length, `<div class="roster-scroll"><div class="roster-grid">${grid || "<p>卡箱已空</p>"}</div></div><footer>${btn("close", '<i class="arrow left"></i>返回', "", "game-button")}</footer>`, "roster-modal");
  }
  function clearStage() {
    timers.forEach(clearTimeout);
    timers = [];
    G.audio.stop();
  }
  function dismiss() {
    dialog.close();
    dialog.querySelector('[data-role="modal-body"]').replaceChildren();
    pending = null;
    detailReturn = null;
    if (focusBack?.isConnected && !focusBack.closest("dialog:not([open])")) focusBack.focus({preventScroll:true});
  }
  function finishResult() {
    clearStage();
    resultLayer.close();
    resultLayer.querySelector('[data-role="result-body"]').replaceChildren();
    api.showResult();
    api.closeResult();
    tx = null;
    (el(`.pack-tile[data-id="${f.pool}"]`) || el("#main")).focus({preventScroll:true});
  }
  function handle(res) {
    if (!res.ok) {
      toast(res.message);
      return false;
    }
    render();
    if (res.warning) toast(res.warning);
    return true;
  }
  function confirmAction(title, body, accept, { danger = false, label = "确认" + title, className = "", cancel = null } = {}) {
    pending = { accept, cancel };
    const actions = btn("close", "取消") + btn("confirm", label, "", danger ? "danger" : "primary");
    modal(title, body + `<div class="modal-actions">${actions}</div>`, className);
  }
  function confirmSigning(poolId, count) {
    const pool = P[poolId];
    const price = count === 10 ? pool.tenPrice : pool.singlePrice;
    const cancel = choosePrice;
    const terms = `<div class="signing-terms"><p>确认后将扣除本浏览器存档中的虚拟金币，并保存签约结果。</p></div>`;
    confirmAction(`支付${price}金币。继续？`, terms, () => draw(poolId, count), {
      label: "签下", className: "signing-confirm", cancel
    });
  }
  function recharge() {
    modal("金币商城", `<p class="shop-note">模拟充值</p>${select("charge-mode", "充值方式", Object.entries(C.modes).map(([k, v]) => [k, v.name]), mode)}<div class="tiers">${C.tiers.map(t => {
      const q = api.quote(t.id, mode);
      return btn("tier", `${mode === "promo" ? '<small class="deal">特惠</small>' : ""}<img class="coin-stack" src="assets/icons/credit.svg" alt=""><strong>${number(q.coins)} 金币</strong><span class="tier-price">${money(q.cents)}</span>`, `data-id="${t.id}"`);
    }).join("")}</div>`, "recharge-modal");
  }
  function details() {
    const s = api.getState(),
      p = P[f.pool],
      slots = s.poolStates[p.id].slots;
    const entries = p.type === "weighted" ? G.analytics.table(p) : p.contents.map(e => {
      const remaining = slots.filter(slot => slot.cardId === e.cardId).length;
      return { id: e.cardId, remaining, p: slots.length ? remaining / slots.length : 0 };
    });
    const sums = {};
    entries.forEach(e => {
      const r = D[e.id].rarity;
      sums[r] = (sums[r] || 0) + e.p;
    });
    modal(p.name + " · 概率公示", `<p>${p.type === "weighted" ? "五星及高光球员概率："+percent((sums.EPIC||0)+(sums.BASE_5||0)) : esc(p.description)}</p><div class="metrics">${Object.entries(sums).map(([k, v]) => metric(C.rarity[k].name, percent(v))).join("")}</div><h3>封面球员</h3><div class="inventory-grid">${p.covers.map(id => U.card(id)).join("")}</div><h3>单卡概率${p.type === "box" ? " · 当前剩余卡箱" : ""}</h3>${entries.map(e => `<div class="record"><span>${btn("card", esc(D[e.id].name), `data-id="${esc(e.id)}"`, "text-btn")} · ${C.rarity[D[e.id].rarity].name}${p.type === "box" ? ` · 剩余 ${e.remaining} 张` : ""}</span><b>${percent(e.p)}</b></div>`).join("")}`);
  }
  function player(id) {
    const c = D[id],
      item = api.getState().inventory[id];
    modal(c.name + " · 卡片详情", `<div class="detail-card">${U.card(id, {
      interactive: false
    })}</div><h3>${esc(c.title)}</h3><p>${esc([c.nameEn, c.club, c.nationality].join(" · "))}</p><p>${esc([...c.booster, ...c.specialSkills].join(" · ") || "标准版本")} · ${C.rarity[c.rarity].name} · ${c.stars} 星</p>${item ? `<p>持有 ${item.count} 张</p>` : ""}<small>模拟球员数据</small>`);
  }
  function showResult() {
    clearStage();
    api.showResult();
    try {
      if (dialog.open) dismiss();
      U.result(tx);
    } catch {
      finishResult();
      render();
      toast("演出显示异常，已签下的球员可在仓库查看。");
    }
  }
  function draw(id, n) {
    const continuing = resultLayer.open;
    const res = continuing ? api.continueDraw(tx.id, n) : api.drawCards(id, n);
    if (!res.ok) {
      if (continuing) modal(res.code === "FUNDS" ? "金币不足" : "签约未完成", `<p>${esc(res.message)}</p><div class="modal-actions">${btn("close","返回结果")}</div>`);
      else if (res.code === "FUNDS") modal("金币不足", `<p>${esc(res.message)}，可前往模拟充值中心选择档位。</p><div class="modal-actions">${btn("close", "返回")}${btn("recharge", "模拟充值", "", "primary")}</div>`);else modal("签约未完成", `<p>${esc(res.message)}</p>${btn("close","返回")}`);
      return;
    }
    if (continuing) {
      resultLayer.close();
      resultLayer.querySelector('[data-role="result-body"]').replaceChildren();
    }
    if (pack.open) closePack();
    tx = res.data;
    try {
      G.audio.unlock();
      render();
      if (res.warning) toast(res.warning);
      const rare = C.rarity[tx.highest],
        muted = api.getState().settings.muted;
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        showResult();
        return;
      }
      const leadId = tx.cards.slice().sort(U.compareCards)[0];
      const lead = D[leadId];
      const sceneHTML = `<section class="stage-scene ${rare.css}" data-stage="entry" data-lead="${esc(leadId)}">
        <div class="stadium-camera"></div><div class="tunnel-door left"></div><div class="tunnel-door right"></div>
        <div class="stage-lights"></div><div class="stadium-score"><b>${"★".repeat(lead.stars)}</b><span>${esc(rare.name)}</span></div>
        <div class="walkout"><span>${esc(lead.nationality)}</span><b>${esc(lead.position)}</b><strong>${esc(lead.club)}</strong></div>
        <div class="stage-player">${U.card(leadId,{interactive:false})}</div>
      </section>${btn("skip","跳过　»","","skip-stage")}`;
      modal("球员登场", sceneHTML, "draw-stage");
      G.audio.play("prepare", muted);
      const scene = el(".stage-scene");
      const set = name => {scene.dataset.stage = name;};
      timers = [
        setTimeout(()=>set("pitch"),550),
        setTimeout(()=>{set("stars");G.audio.play(rare.stage, muted);},1300),
        setTimeout(()=>set("walkout"),2050),
        setTimeout(()=>set("card"),2770),
        setTimeout(showResult,4050)
      ];
    } catch {
      showResult();
    }
  }
  function download(raw, name) {
    const url = URL.createObjectURL(new Blob([raw], {
        type: "application/json"
      })),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function act(b) {
    const k = b.dataset.action,
      id = b.dataset.id,
      n = Number(b.dataset.n);
    const top = [dialog,resultLayer,pack].find(layer => layer.open);
    if (top && (!top.contains(b) || top.dataset.motion === "exit")) return;
    if (!dialog.open) focusBack = b;
    if (k === "confirm") {
      if (!pending) return;
      const { accept } = pending;
      b.disabled = true;
      pending = null;
      if (!dialog.classList.contains("signing-confirm")) dismiss();
      accept();
      return;
    }
    if (k === "close") {
      if (pending?.cancel) {
        const { cancel } = pending;
        pending = null;
        cancel();
        return;
      }
      if (detailReturn) {
        const back = detailReturn;
        detailReturn = null;
        back();
        return;
      }
      if (api.getPhase() === "ANIMATING") {
        showResult();
        return;
      }
      U.leaveLayer(dialog, dismiss);
      return;
    }
    if (k === "finish-result") {
      finishResult();
      return;
    }
    if (k === "skip") {
      showResult();
      return;
    }
    if (k === "card") {
      if (dialog.open && !detailReturn) {
        if (tx) detailReturn = () => U.result(tx);
        else detailReturn = dialog.classList.contains("roster-modal") ? roster : details;
      }
      player(id);
      return;
    }
    if (k === "choose-price" && (pack.open || resultLayer.open) && !dialog.open) {
      choosePrice();
      return;
    }
    if (k === "draw" && dialog.open && dialog.classList.contains("amount-modal") && [1,10].includes(n)) {
      confirmSigning(tx?.poolId || f.pool, n);
      return;
    }
    if (api.getPhase() !== "IDLE") return;
    switch (k) {
      case "menu":
        modal("辅助菜单", `<div class="menu-list">${btn("nav", "充值流水", 'data-id="ledger"')}${btn("nav","设置与存档",'data-id="settings"')}</div>`, "aux-menu");
        break;
      case "back":
        f.page = f.page === "lobby" ? "packs" : "lobby";
        render();window.scrollTo(0,0);
        break;
      case "nav":
        if (dialog.open) dismiss();
        f.page = id;
        f.index = 1;
        render();
        window.scrollTo(0, 0);
        break;
      case "pool":
        openPack(id);
        break;
      case "close-pack":
        U.leaveLayer(pack, closePack);
        break;
      case "roster":
        roster();
        break;
      case "pool-detail":
        details();
        break;
      case "recharge":
        recharge();
        break;
      case "tier":
        {
          const q = api.quote(id, mode);
          confirmAction("模拟充值", `<p>确认以${C.modes[mode].name}记入 ${money(q.cents)}，到账 ${number(q.coins)} 金币？此操作仅修改本地模拟账单。</p>`, () => {
            if (handle(api.recharge(id, mode))) toast(`已到账 ${q.coins} 金币`);
          });
          break;
        }
      case "mute":
        handle(api.setMuted(!api.getState().settings.muted));
        G.audio.stop();
        break;
      case "paginate":
        f.index = n;
        render();
        break;
      case "reset-box":
        {
          const p = api.getPoolInfo(f.pool),
            left = p.targets.filter(x => p.slots.some(v => v.cardId === x)).map(x => D[x].name);
          confirmAction("重置卡箱", `<p>当前第 ${p.cycle} 箱剩余 ${p.slots.length} 张。待抽目标：${esc(left.join("、") || "无")}。确认后开启完整新箱，仓库和已消费金币照常保留。</p>`, () => handle(api.resetPool(p.id)), { danger: true });
          break;
        }
      case "reset-progress":
        confirmAction("重置本轮", "<p>将删除本轮全部球员、抽卡明细和统计，并恢复完整卡箱。余额、账面成本、生涯汇总、充值与卡箱重置流水以及音效设置将保留。</p>", () => handle(api.resetProgress()), { danger: true });
        break;
      case "reset-all":
        confirmAction("清空全部", "<p>此操作不可撤销，将删除本应用所有球员、账单、金币、历史与设置。</p>", () => handle(api.resetAll()), { danger: true });
        break;
      case "export":
        download(api.exportSave(), "绿茵签约-存档.json");
        break;
      case "original":
        download(storage.original(), "绿茵签约-异常存档.json");
        break;
      case "import":
        file.click();
        break;
    }
  }
  // Touch uses native scrolling. Mouse dragging must not activate a pack on release.
  let drag = null, suppressPackClick = false;
  document.addEventListener("pointerdown", e => {
    suppressPackClick=false;
    const row=e.target.closest(".pack-list");
    if(row && e.pointerType==="mouse" && e.button===0) drag={row,start:e.clientX,left:row.scrollLeft,active:false};
  });
  document.addEventListener("pointermove", e => {
    if(!drag || !(e.buttons & 1)) return;
    const dx=e.clientX-drag.start;
    if(!drag.active && Math.abs(dx)>6){
      drag.active=true;drag.row.setPointerCapture(e.pointerId);drag.row.classList.add("dragging");
    }
    if(drag.active) drag.row.scrollLeft=drag.left-dx;
  });
  function endDrag(){
    if(drag){suppressPackClick=drag.active;drag.row.classList.remove("dragging");drag=null;}
  }
  document.addEventListener("pointerup",endDrag);
  document.addEventListener("pointercancel",endDrag);
  document.addEventListener("dragstart",e=>{if(e.target.closest(".pack-list"))e.preventDefault();});
  document.addEventListener("wheel", e => {
    const row=e.target.closest(".pack-list");
    if (!row || Math.abs(e.deltaX)>Math.abs(e.deltaY) || e.ctrlKey) return;
    const before=row.scrollLeft;
    row.scrollLeft+=e.deltaY;
    if(row.scrollLeft!==before)e.preventDefault();
  },{passive:false});
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-action]");
    if (suppressPackClick && b?.dataset.action === "pool" && e.detail) return;
    if (b && !b.disabled) try {
      act(b);
    } catch (err) {
      toast(err.message);
      if (api.getPhase() === "ANIMATING") showResult();
    }
  });
  document.addEventListener("change", async e => {
    const r = e.target.dataset.role,
      v = e.target.value;
    if (r === "import-file") {
      const data = e.target.files[0];
      file.value = "";
      if (!data) return;
      try {
        const raw = await data.text(),
          s = G.storage.parse(raw);
        if (api.getPhase() !== "IDLE" || dialog.open) return;
        confirmAction("覆盖存档", `<p>备份中有 ${number(s.economy.balance)} 金币。确认后替换本地全部进度。</p>`, () => {
          if (handle(api.importSave(raw))) toast("已导入存档");
        }, { danger: true });
      } catch (err) {
        toast(err.message);
      }
      return;
    }
    if (r === "charge-mode") {
      mode = v;
      recharge();
      return;
    }
    if (["rarity", "position", "sort"].includes(r)) {
      f[r] = v;
      f.index = 1;
      render();
      el(`[data-role="${r}"]`)?.focus();
    }
  });
  document.addEventListener("input", e => {
    if (e.isComposing) return;
    const r = e.target.dataset.role;
    if (r === "search") {
      f.search = e.target.value;
      el('[data-role="inventory-results"]').innerHTML = G.pages.inventoryResults(api.getState(), f);
    }
  });
  pack.addEventListener("cancel", e => {
    e.preventDefault();
    U.leaveLayer(pack, closePack);
  });
  resultLayer.addEventListener("cancel", e => {
    e.preventDefault();
    finishResult();
  });
  dialog.addEventListener("cancel", e => {
    e.preventDefault();
    act(dialog.querySelector('[data-action="close"]'));
  });
  document.addEventListener("error", e => {
    const img = e.target;
    if (img.matches?.(".full-art,.card-plate")) {
      const avatar = D[img.closest(".player-card")?.dataset.id]?.avatarUrl;
      if (avatar) {
        img.classList.remove("full-art","card-plate");
        img.classList.add("portrait");
        img.src = avatar;
        return;
      }
    }
    if (img.matches?.(".player-art,.banner-art")) img.remove();
  }, true);
  window.addEventListener("storage", e => {
    if (e.key === C.storageKey || e.key === null) {
      storage.observe();
      render();
    }
  });
  window.addEventListener("pagehide", clearStage);
  window.addEventListener("pageshow", e => {
    if (e.persisted && api.getPhase() === "ANIMATING") showResult();
  });
  try {
    render();
  } catch (e) {
    el('[data-role="page"]').textContent = "启动失败 · " + e.message;
  }
})();
