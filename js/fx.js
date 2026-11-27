/* Efectos visuales: fondo "plasma" posterizado, chispas y cascada de victoria. */
(function () {
  'use strict';
  const SOL = (window.SOL = window.SOL || {});

  /* ---------- fondo ---------- */
  const FELTS = [
    { name: 'VERDE', pal: ['#0e3b2c', '#13503b', '#196347', '#207553'] },
    { name: 'CARMESI', pal: ['#3a0f1f', '#4f1528', '#661b33', '#7e223d'] },
    { name: 'INDIGO', pal: ['#141a3b', '#1b244f', '#233065', '#2c3c7c'] },
  ];
  const bg = { felt: 0, w: 0, h: 0, img: null, t: 0, last: 0 };
  const cvs = document.getElementById('bg');
  const ctx = cvs.getContext('2d');
  const BLOCK = 8;

  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  let pal = FELTS[0].pal.map(hex);

  function resizeBg() {
    bg.w = Math.ceil(innerWidth / BLOCK); bg.h = Math.ceil(innerHeight / BLOCK);
    cvs.width = bg.w; cvs.height = bg.h;
    bg.img = ctx.createImageData(bg.w, bg.h);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - bg.last < 66 || document.hidden) return; // ~15 fps
    bg.last = now;
    const t = now / 1000, d = bg.img.data, w = bg.w, h = bg.h;
    let o = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const wx = x + Math.sin(y * 0.06 + t * 0.6) * 6;
        const wy = y + Math.cos(x * 0.05 - t * 0.5) * 6;
        const v = Math.sin(wx * 0.09 + t * 0.4) + Math.sin(wy * 0.08 - t * 0.3) +
                  Math.sin((wx + wy) * 0.05 + t * 0.5) + Math.sin(Math.hypot(wx - w / 2, wy - h / 2) * 0.09 - t * 0.6);
        let lv = Math.floor(((v + 4) / 8) * 4); lv = lv < 0 ? 0 : lv > 3 ? 3 : lv;
        const c = pal[lv];
        d[o++] = c[0]; d[o++] = c[1]; d[o++] = c[2]; d[o++] = 255;
      }
    }
    ctx.putImageData(bg.img, 0, 0);
  }
  const FX = {
    FELTS,
    setFelt(i) { bg.felt = i; pal = FELTS[i].pal.map(hex); },
  };
  window.addEventListener('resize', resizeBg);
  resizeBg();
  requestAnimationFrame(frame);

  /* ---------- chispas + cascada (canvas con resolución lógica del escenario) ---------- */
  let spark = null, sctx = null, casc = null, cctx = null;
  const parts = []; let sparkRun = false;
  let cascade = null;

  FX.init = function (sparkCanvas, cascCanvas) {
    spark = sparkCanvas; sctx = spark.getContext('2d');
    casc = cascCanvas; cctx = casc.getContext('2d');
  };
  FX.resize = function (w, h) {
    spark.width = casc.width = w; spark.height = casc.height = h;
  };

  FX.burst = function (x, y, colors, n) {
    for (let i = 0; i < (n || 10); i++) {
      const a = Math.random() * Math.PI * 2, s = 0.5 + Math.random() * 1.8;
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.6, life: 22 + Math.random() * 14,
        c: colors[(Math.random() * colors.length) | 0], s: Math.random() < 0.4 ? 2 : 1 });
    }
    if (!sparkRun) { sparkRun = true; requestAnimationFrame(tickSpark); }
  };
  function tickSpark() {
    sctx.clearRect(0, 0, spark.width, spark.height);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.07; p.life--;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      sctx.fillStyle = p.c;
      sctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
    }
    if (parts.length) requestAnimationFrame(tickSpark); else sparkRun = false;
  }

  /* cascada clásica: las cartas de las fundaciones rebotan dejando estela */
  FX.cascade = function (launches, W, H, drawFn) {
    FX.stopCascade();
    cctx.imageSmoothingEnabled = false;
    cascade = { on: true, list: [], q: launches.slice(), tick: 0, W, H };
    const c = cascade;
    (function loop() {
      if (!c.on) return;
      if (c.q.length && c.tick % 9 === 0) {
        const l = c.q.shift();
        const dir = Math.random() < 0.5 ? -1 : 1;
        c.list.push({ id: l.id, x: l.x, y: l.y, vx: dir * (1 + Math.random() * 2.6), vy: -Math.random() * 3 });
      }
      c.tick++;
      for (let i = c.list.length - 1; i >= 0; i--) {
        const p = c.list[i];
        p.vy += 0.32; p.x += p.vx; p.y += p.vy;
        if (p.y + 60 > H) { p.y = H - 60; p.vy = -p.vy * 0.82; if (Math.abs(p.vy) < 1) p.vy = -(3 + Math.random() * 3); }
        drawFn(cctx, p.id, Math.round(p.x), Math.round(p.y));
        if (p.x < -50 || p.x > W + 50) c.list.splice(i, 1);
      }
      if (!c.q.length && !c.list.length) { c.on = false; return; }
      requestAnimationFrame(loop);
    })();
  };
  FX.stopCascade = function () {
    if (cascade) cascade.on = false;
    if (cctx) cctx.clearRect(0, 0, casc.width, casc.height);
  };

  SOL.FX = FX;
})();
