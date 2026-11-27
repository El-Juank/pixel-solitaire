/* Escenario, layout, render de cartas y arrastrar/soltar. */
(function () {
  'use strict';
  const SOL = (window.SOL = window.SOL || {});
  const { Sfx, Assets, FX, suitOf } = SOL;

  const CW = 42, CH = 60;
  const MINW = 332, MINH = 330;
  const stageEl = document.getElementById('stage');
  const boardEl = document.getElementById('board');

  const L = { scale: 1, W: 0, H: 0, left: 0, top: 0, gap: 12, colX: [], topY: 24, tabY: 94, barH: 30 };
  const UI = { L, CW, CH, hooks: {}, kingLogo: false, locked: false };
  let game = null;
  const cards = [];   // id -> {el, inner, up, x, y, z}
  const slots = {};   // 'stock' | 'found0..3'
  let drag = null;
  let hintTimer = 0;

  /* ---------- layout ---------- */
  function computeLayout() {
    const vw = innerWidth, vh = innerHeight;
    let s = Math.min(vw / MINW, vh / MINH);
    s = s >= 2 ? Math.floor(s) : Math.max(0.5, Math.floor(s * 8) / 8);
    L.scale = s;
    L.W = Math.floor(vw / s); L.H = Math.floor(vh / s);
    L.left = Math.round((vw - L.W * s) / 2); L.top = Math.round((vh - L.H * s) / 2);
    L.gap = Math.max(4, Math.min(14, Math.floor((L.W - 8 - 7 * CW) / 6)));
    const bw = 7 * CW + 6 * L.gap, x0 = Math.floor((L.W - bw) / 2);
    L.colX = []; for (let c = 0; c < 7; c++) L.colX.push(x0 + c * (CW + L.gap));
    stageEl.style.width = L.W + 'px'; stageEl.style.height = L.H + 'px';
    stageEl.style.left = L.left + 'px'; stageEl.style.top = L.top + 'px';
    stageEl.style.transform = 'scale(' + s + ')';
    FX.resize(L.W, L.H);
  }

  function tabYs(pile) {
    const avail = L.H - L.tabY - L.barH - CH;
    let nd = 0, nu = 0;
    pile.forEach((id) => { if (game.up[id]) nu++; else nd++; });
    let dd = 6, du = 15;
    const need = () => nd * dd + Math.max(0, nu - 1) * du;
    if (need() > avail) du = Math.max(7, Math.floor((avail - nd * dd) / Math.max(1, nu - 1)));
    if (need() > avail) dd = Math.max(3, Math.floor((avail - Math.max(0, nu - 1) * du) / Math.max(1, nd)));
    if (need() > avail) du = Math.max(4, Math.floor((avail - nd * dd) / Math.max(1, nu - 1)));
    const ys = []; let y = L.tabY;
    pile.forEach((id) => { ys.push(y); y += game.up[id] ? du : dd; });
    return ys;
  }

  /* ---------- construcción ---------- */
  function pixIcon(rows) {
    const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
    const x = c.getContext('2d'); x.fillStyle = '#fff';
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === '#') x.fillRect(i, j, 1, 1); }));
    return c.toDataURL();
  }
  const RING = ['..#####..', '.#.....#.', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '.#.....#.', '..#####..'];

  function build() {
    boardEl.innerHTML = '';
    const mk = (cls, kind) => {
      const d = document.createElement('div'); d.className = 'slot ' + cls; d.dataset.kind = kind;
      boardEl.appendChild(d); return d;
    };
    slots.stock = mk('stock', 'stock');
    slots.stock.innerHTML = '<i style="background-image:url(' + pixIcon(RING) + ')"></i>';
    for (let p = 0; p < 4; p++) {
      slots['found' + p] = mk('found', 'found');
      slots['found' + p].dataset.i = p;
      slots['found' + p].innerHTML = '<img alt="" src="assets/suits/card_' + SOL.SUITS[p] + '_suit.png">';
    }
    for (let c = 0; c < 7; c++) { slots['tab' + c] = mk('tabs', 'tab'); slots['tab' + c].dataset.i = c; }
    for (let id = 0; id < 52; id++) {
      const el = document.createElement('div'); el.className = 'card'; el.dataset.id = id;
      const inner = document.createElement('div'); inner.className = 'in';
      el.appendChild(inner); boardEl.appendChild(el);
      cards[id] = { el, inner, up: null, x: 0, y: 0, z: 0, zt: 0 };
    }
    layoutSlots();
  }
  function layoutSlots() {
    const put = (el, x, y) => { el.style.transform = 'translate(' + x + 'px,' + y + 'px)'; };
    put(slots.stock, L.colX[0], L.topY);
    for (let p = 0; p < 4; p++) put(slots['found' + p], L.colX[3 + p], L.topY);
    for (let c = 0; c < 7; c++) put(slots['tab' + c], L.colX[c], L.tabY);
  }

  /* ---------- render ---------- */
  function applyFace(c, id, up) {
    c.inner.style.backgroundImage = up ? Assets.faceURL(id, UI.kingLogo) : 'var(--back)';
  }
  function setUp(c, id, up, animate) {
    if (c.up === up) return;
    const first = c.up === null;
    c.up = up;
    c.el.classList.toggle('up', !!up);
    if (first || !animate) { applyFace(c, id, up); return; }
    Sfx.play('flip');
    const a = c.inner.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0.05)' }], { duration: 80, easing: 'ease-in' });
    a.onfinish = () => {
      applyFace(c, id, up);
      c.inner.animate([{ transform: 'scaleX(0.05)' }, { transform: 'scaleX(1)' }], { duration: 90, easing: 'ease-out' });
    };
  }
  function place(id, x, y, z, up, o) {
    const c = cards[id];
    const moved = c.x !== x || c.y !== y;
    c.x = x; c.y = y; c.z = z;
    c.el.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    if (moved && !o.noBoost) {
      c.el.style.zIndex = 500 + z;
      clearTimeout(c.zt);
      c.zt = setTimeout(() => { c.el.style.zIndex = c.z; }, 340);
    } else if (!c.zt) c.el.style.zIndex = z;
    else if (!moved) c.el.style.zIndex = z;
    setUp(c, id, o.forceDown ? 0 : up, o.animate !== false);
  }

  UI.render = function (o) {
    o = o || {};
    const g = game, mv = [];
    g.stock.forEach((id, i) => place(id, L.colX[0], L.topY, 1 + i, 0, o));
    const wn = g.waste.length, fan = g.draw === 3 ? 10 : 0;
    const start = g.draw === 3 ? Math.max(0, wn - 3) : wn - 1;
    g.waste.forEach((id, i) => place(id, L.colX[1] + (i >= start ? (i - start) * fan : 0), L.topY, 10 + i, 1, o));
    if (wn) mv.push(g.waste[wn - 1]);
    for (let p = 0; p < 4; p++) {
      g.found[p].forEach((id, i) => place(id, L.colX[3 + p], L.topY, 10 + i, 1, o));
      const fp = g.found[p]; if (fp.length) mv.push(fp[fp.length - 1]);
    }
    for (let c = 0; c < 7; c++) {
      const pile = g.tab[c], ys = tabYs(pile);
      pile.forEach((id, i) => { place(id, L.colX[c], ys[i], 10 + i, g.up[id], o); if (g.up[id]) mv.push(id); });
      slots['tab' + c].classList.toggle('empty', !pile.length);
    }
    const mvs = new Set(mv);
    for (let id = 0; id < 52; id++) cards[id].el.classList.toggle('mv', mvs.has(id));
    slots.stock.classList.toggle('recycle', !g.stock.length && g.waste.length > 0);
  };

  /* reparto animado */
  UI.deal = function () {
    FX.stopCascade();
    const g = game;
    boardEl.classList.add('noanim');
    for (let id = 0; id < 52; id++) { cards[id].up = null; cards[id].x = -999; }
    UI.render({ forceDown: true, noBoost: true, animate: false });
    // todas al mazo
    for (let id = 0; id < 52; id++) {
      const c = cards[id]; c.el.style.transitionDelay = '';
      c.el.style.transform = 'translate(' + L.colX[0] + 'px,' + L.topY + 'px)';
    }
    void boardEl.offsetWidth;
    boardEl.classList.remove('noanim');
    let n = 0;
    for (let r = 0; r < 7; r++) for (let c = r; c < 7; c++) {
      const id = g.tab[c][r];
      cards[id].el.style.transitionDelay = n * 32 + 'ms';
      cards[id].el.style.zIndex = 600 + n;
      setTimeout(() => Sfx.play('deal'), n * 32);
      n++;
    }
    UI.render({ forceDown: true, noBoost: true, animate: false });
    UI.locked = true;
    setTimeout(() => {
      for (let id = 0; id < 52; id++) { cards[id].el.style.transitionDelay = ''; cards[id].el.style.zIndex = cards[id].z; }
      UI.render({});
      UI.locked = false;
      UI.hooks.onDealt && UI.hooks.onDealt();
    }, n * 32 + 380);
  };

  UI.refreshFaces = function () {
    for (let id = 0; id < 52; id++) { const c = cards[id]; if (c.up) applyFace(c, id, 1); }
  };
  UI.setBack = function (idx) {
    document.documentElement.style.setProperty('--back', 'url(' + Assets.backURL(idx) + ')');
    Assets.setFavicon(idx);
  };

  /* ---------- acciones ---------- */
  UI.shake = function (ids) {
    ids.forEach((id) => cards[id].inner.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(2px)' }, { transform: 'translateX(-1px)' }, { transform: 'translateX(0)' }],
      { duration: 170 }));
    Sfx.play('error');
  };

  UI.doMove = function (src, dst) {
    const res = game.move(src, dst);
    if (!res) return false;
    UI.clearHint();
    UI.render({});
    UI.hooks.onMoved && UI.hooks.onMoved(res);
    return true;
  };
  UI.smartMove = function (src) {
    const dst = game.smartTarget(src);
    if (!dst) { UI.shake(game.stackFrom(src)); return false; }
    return UI.doMove(src, dst);
  };
  UI.doDraw = function () {
    const res = game.drawFromStock();
    if (!res) { UI.shake([]); return false; }
    UI.clearHint();
    if (res.type === 'draw' && res.ids.length > 1) {
      res.ids.forEach((id, i) => { cards[id].el.style.transitionDelay = i * 55 + 'ms'; });
      setTimeout(() => res.ids.forEach((id) => { cards[id].el.style.transitionDelay = ''; }), 400);
    }
    UI.render({});
    UI.hooks.onDraw && UI.hooks.onDraw(res);
    return true;
  };

  /* pista */
  UI.showHint = function (h) {
    UI.clearHint();
    const ids = h.src.zone === 'stock' ? game.stock.slice(-1) : game.stackFrom(h.src);
    ids.forEach((id) => cards[id].el.classList.add('hint'));
    const t = h.dst ? (h.dst.zone === 'found' ? slots['found' + h.dst.i] : slots['tab' + h.dst.i]) : slots.stock;
    t.classList.add('hint');
    hintTimer = setTimeout(UI.clearHint, 1800);
  };
  UI.clearHint = function () {
    clearTimeout(hintTimer);
    boardEl.querySelectorAll('.hint').forEach((e) => e.classList.remove('hint'));
  };

  /* ---------- arrastrar ---------- */
  const overlap = (a, b) => {
    const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return w > 0 && h > 0 ? w * h : 0;
  };
  function dropTarget(drag) {
    const lead = drag.ids[0], c = cards[lead];
    const r = { x: c.dx, y: c.dy, w: CW, h: CH };
    let best = null, bo = 260;
    for (let col = 0; col < 7; col++) {
      if (drag.src.zone === 'tab' && drag.src.i === col) continue;
      if (!game.canMoveToTab(lead, col)) continue;
      const pile = game.tab[col];
      const ys = tabYs(pile);
      const bottom = pile.length ? ys[ys.length - 1] + CH : L.tabY + CH;
      const o = overlap(r, { x: L.colX[col] - 2, y: L.tabY, w: CW + 4, h: Math.max(CH, bottom - L.tabY) + 8 });
      if (o > bo) { bo = o; best = { zone: 'tab', i: col }; }
    }
    if (drag.ids.length === 1) {
      for (let p = 0; p < 4; p++) {
        if (!game.canMoveToFound(lead, p)) continue;
        if (drag.src.zone === 'found' && drag.src.i === p) continue;
        const o = overlap(r, { x: L.colX[3 + p] - 2, y: L.topY - 2, w: CW + 4, h: CH + 4 });
        if (o > bo) { bo = o; best = { zone: 'found', i: p }; }
      }
    }
    return best;
  }

  const toLogic = (e) => ({ x: (e.clientX - L.left) / L.scale, y: (e.clientY - L.top) / L.scale });

  boardEl.addEventListener('pointerdown', (e) => {
    if (UI.locked || drag || e.button > 0) return;
    Sfx.init();
    const cardEl = e.target.closest('.card'), slotEl = e.target.closest('.slot');
    let info = null;
    if (cardEl) {
      const id = +cardEl.dataset.id, src = game.locate(id);
      if (src.zone === 'stock') info = { kind: 'stock' };
      else if (game.isDraggable(src)) info = { kind: 'cards', src, ids: game.stackFrom(src) };
    } else if (slotEl && slotEl.dataset.kind === 'stock') info = { kind: 'stock' };
    if (!info) return;
    const p = toLogic(e);
    drag = Object.assign(info, { pid: e.pointerId, sx: p.x, sy: p.y, moved: false, lastX: p.x, tilt: 0, vx: 0, raf: 0 });
    if (info.kind === 'cards') {
      drag.ids.forEach((id) => { const c = cards[id]; c.dx = c.x; c.dy = c.y; });
      try { boardEl.setPointerCapture(e.pointerId); } catch (_) {}
    }
    e.preventDefault();
  });

  function tiltLoop() {
    if (!drag || !drag.moved) return;
    drag.vx *= 0.8;
    const target = Math.max(-14, Math.min(14, drag.vx * 1.6));
    drag.tilt += (target - drag.tilt) * 0.25;
    drag.ids.forEach((id) => { cards[id].inner.style.transform = 'rotate(' + drag.tilt.toFixed(1) + 'deg)'; });
    drag.raf = requestAnimationFrame(tiltLoop);
  }

  boardEl.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.pid || drag.kind !== 'cards') return;
    const p = toLogic(e), dx = p.x - drag.sx, dy = p.y - drag.sy;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 3) return;
      drag.moved = true;
      UI.clearHint();
      Sfx.play('pick');
      drag.ids.forEach((id, i) => { const c = cards[id]; c.el.classList.add('drag'); c.el.style.zIndex = 1000 + i; });
      drag.raf = requestAnimationFrame(tiltLoop);
    }
    drag.vx += (p.x - drag.lastX); drag.lastX = p.x;
    drag.ids.forEach((id) => {
      const c = cards[id]; c.dx = c.x + dx; c.dy = c.y + dy;
      c.el.style.transform = 'translate(' + c.dx + 'px,' + c.dy + 'px)';
    });
  });

  function endDrag(e, cancel) {
    if (!drag || e.pointerId !== drag.pid && drag.kind === 'cards') return;
    const d = drag; drag = null;
    cancelAnimationFrame(d.raf);
    if (d.kind === 'stock') { if (!cancel) UI.doDraw(); return; }
    d.ids.forEach((id) => {
      const c = cards[id]; c.el.classList.remove('drag'); c.inner.style.transform = '';
    });
    if (!d.moved) { if (!cancel) UI.smartMove(d.src); return; }
    const dst = cancel ? null : dropTarget(d);
    d.ids.forEach((id) => { cards[id].el.style.zIndex = 500 + cards[id].z; cards[id].zt = setTimeout(() => { cards[id].el.style.zIndex = cards[id].z; }, 340); });
    if (!dst || !UI.doMove(d.src, dst)) { UI.render({ noBoost: true }); }
  }
  window.addEventListener('pointerup', (e) => endDrag(e, false));
  window.addEventListener('pointercancel', (e) => endDrag(e, true));
  boardEl.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- init / resize ---------- */
  UI.init = function (g) {
    game = g;
    computeLayout();
    build();
  };
  UI.setGame = (g) => { game = g; };
  let rz = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(rz);
    rz = requestAnimationFrame(() => {
      computeLayout(); layoutSlots();
      boardEl.classList.add('noanim');
      UI.render({ noBoost: true, animate: false });
      void boardEl.offsetWidth;
      boardEl.classList.remove('noanim');
      UI.hooks.onResize && UI.hooks.onResize();
    });
  });

  UI.cardEl = (id) => cards[id];
  SOL.UI = UI;
})();
