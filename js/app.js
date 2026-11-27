/* Flujo del juego: menús, HUD, ajustes, guardado, victoria. */
(function () {
  'use strict';
  const SOL = window.SOL;
  const { Game, UI, Sfx, Assets, FX } = SOL;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
    del(k) { try { localStorage.removeItem(k); } catch (_) {} },
  };

  const game = new Game();
  SOL.game = game; // útil para depurar desde la consola
  const settings = Object.assign({ draw: 1, back: 0, felt: 0, kings: 0, sound: 1, crt: 1 }, store.get('solitario.settings', {}));
  const stats = Object.assign({ played: 0, won: 0, bestScore: 0, bestTime: 0 }, store.get('solitario.stats', {}));

  let time = 0, lastTick = 0, counted = false, overlay = 'title', hintIdx = 0, hintMoves = 0, autoRun = false, autoOffered = false;
  let winTimer = 0;

  const pad = (n, l) => String(n).padStart(l, '0');
  const fmtTime = (t) => pad(Math.floor(t / 60), 2) + ':' + pad(Math.floor(t % 60), 2);
  const newSeed = () => 1 + Math.floor(Math.random() * 999999);

  /* ---------- HUD ---------- */
  function hud() {
    $('#h-score').textContent = pad(game.score, 4);
    $('#h-moves').textContent = pad(game.moves, 3);
    $('#h-time').textContent = fmtTime(time);
    $('[data-act="undo"]').classList.toggle('dis', !game.undoStack.length);
    $('[data-act="auto"]').hidden = !game.canAutoComplete() || game.won;
  }
  setInterval(() => {
    const now = performance.now();
    if (counted && !game.won && overlay === null && !document.hidden) time += (now - lastTick) / 1000;
    lastTick = now;
    $('#h-time').textContent = fmtTime(time);
  }, 250);

  let toastT = 0;
  function toast(msg, ms) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms || 2200);
  }

  /* ---------- guardado ---------- */
  function save() {
    if (game.won || !counted) { if (game.won) store.del('solitario.save'); return; }
    store.set('solitario.save', Object.assign(game.serialize(), { time, counted }));
  }

  /* ---------- overlays ---------- */
  function show(name) {
    overlay = name;
    $$('.overlay').forEach((o) => o.classList.toggle('on', o.id === name));
    if (name === 'title') refreshTitle();
    if (name === 'menu') refreshMenu();
  }
  function hide() { overlay = null; $$('.overlay').forEach((o) => o.classList.remove('on')); lastTick = performance.now(); }

  function refreshTitle() {
    const has = !!store.get('solitario.save', null);
    $('#title [data-act="continue"]').hidden = !has;
    $('#t-stats').textContent = 'VICTORIAS ' + stats.won + '/' + stats.played + '  ·  RECORD ' + stats.bestScore;
  }

  /* ---------- ajustes ---------- */
  const OPTS = [
    { key: 'draw', label: 'ROBO', vals: ['1 CARTA', '3 CARTAS'], get: () => (settings.draw === 3 ? 1 : 0), set: (i) => { settings.draw = i ? 3 : 1; } },
    { key: 'back', label: 'REVERSO', vals: Assets.BACKS.map((b) => b.name) },
    { key: 'felt', label: 'MESA', vals: FX.FELTS.map((f) => f.name) },
    { key: 'kings', label: 'REYES', vals: ['CLASICOS', 'CON LOGO'] },
    { key: 'sound', label: 'SONIDO', vals: ['NO', 'SI'] },
    { key: 'crt', label: 'CRT', vals: ['NO', 'SI'] },
  ];
  function buildMenu() {
    const box = $('#opts'); box.innerHTML = '';
    OPTS.forEach((o) => {
      const b = document.createElement('button');
      b.className = 'opt'; b.dataset.key = o.key;
      b.innerHTML = '<span>' + o.label + '</span><b></b>';
      box.appendChild(b);
    });
  }
  function refreshMenu() {
    OPTS.forEach((o) => {
      const v = o.get ? o.get() : settings[o.key];
      $('.opt[data-key="' + o.key + '"] b').textContent = '< ' + o.vals[v] + ' >';
    });
    $('#m-seed').textContent = 'PARTIDA #' + game.seed;
    $('#menu [data-act="resume"]').hidden = !counted || game.won;
    $('#m-stats').textContent = 'JUGADAS ' + stats.played + ' · GANADAS ' + stats.won + ' · MEJOR TIEMPO ' + (stats.bestTime ? fmtTime(stats.bestTime) : '--:--');
  }
  function applySettings() {
    UI.setBack(settings.back);
    FX.setFelt(settings.felt);
    UI.kingLogo = !!settings.kings; UI.refreshFaces();
    Sfx.on = !!settings.sound;
    document.body.classList.toggle('crt', !!settings.crt);
    $('#title-back').style.backgroundImage = 'var(--back)';
  }
  function cycleOpt(key) {
    const o = OPTS.find((x) => x.key === key);
    const cur = o.get ? o.get() : settings[key];
    const next = (cur + 1) % o.vals.length;
    if (o.set) o.set(next); else settings[key] = next;
    store.set('solitario.settings', settings);
    applySettings(); refreshMenu();
    if (key === 'draw') {
      if (!counted) { startNew(game.seed, true); show('menu'); }
      else toast('SE APLICA EN LA SIGUIENTE PARTIDA', 2600);
    }
  }

  /* ---------- partidas ---------- */
  function startNew(seed, quiet) {
    clearTimeout(winTimer);
    autoRun = false; autoOffered = false;
    game.newGame(seed || newSeed(), settings.draw);
    time = 0; counted = false; hintIdx = 0;
    UI.locked = false;
    store.del('solitario.save');
    $('#win').classList.remove('on');
    if (!quiet) hide();
    UI.deal();
    hud();
  }
  function resumeSaved() {
    const s = store.get('solitario.save', null);
    if (!s) return startNew();
    game.load(s); time = s.time || 0; counted = !!s.counted;
    FX.stopCascade();
    UI.render({ noBoost: true, animate: false });
    hide(); hud();
  }

  function markStarted() {
    if (!counted) { counted = true; stats.played++; store.set('solitario.stats', stats); lastTick = performance.now(); }
  }

  function afterAction() {
    markStarted();
    hud(); save();
    if (game.won) return win();
    if (game.canAutoComplete()) {
      if (!autoOffered) { autoOffered = true; toast('¡TODO A LA VISTA! PULSA AUTO', 3000); }
    } else if (!autoRun && !game.hasMoves()) toast('SIN MOVIMIENTOS · DESHAZ O NUEVA', 3500);
  }

  UI.hooks.onMoved = function (res) {
    if (res.dst.zone === 'found') {
      const n = game.found[res.dst.i].length;
      Sfx.play('found', n);
      FX.burst(UI.L.colX[3 + res.dst.i] + 21, UI.L.topY + 30, ['#ffd34d', '#fff6c8', '#ff9a3d'], 12);
    } else Sfx.play('place');
    afterAction();
  };
  UI.hooks.onDraw = function (res) { Sfx.play('draw'); afterAction(); };

  function win() {
    UI.locked = true; autoRun = false;
    const bonus = time >= 30 ? Math.floor(700000 / time) : 0;
    game.score += bonus;
    const rec = game.score > stats.bestScore;
    stats.won++;
    if (rec) stats.bestScore = game.score;
    if (!stats.bestTime || time < stats.bestTime) stats.bestTime = Math.floor(time);
    store.set('solitario.stats', stats); store.del('solitario.save');
    hud();
    Sfx.play('win');
    const L = UI.L, launches = [];
    for (let r = 12; r >= 0; r--) for (let p = 0; p < 4; p++) {
      const id = game.found[p][r];
      launches.push({ id, x: L.colX[3 + p], y: L.topY });
    }
    FX.cascade(launches, L.W, L.H, (ctx, id, x, y) => {
      ctx.drawImage(Assets.face(id, !!settings.kings), 11, 2, 42, 60, x, y, 42, 60);
    });
    $('#w-score').textContent = pad(game.score, 4) + (rec ? '  ¡RECORD!' : '');
    $('#w-time').textContent = fmtTime(time);
    $('#w-moves').textContent = String(game.moves);
    $('#w-bonus').textContent = '+' + bonus;
    winTimer = setTimeout(() => show('win'), 3200);
  }

  function runAuto() {
    if (autoRun || !game.canAutoComplete()) return;
    autoRun = true; UI.locked = true;
    (function step() {
      const m = game.nextAutoMove();
      if (!m || game.won) { autoRun = false; if (!game.won) UI.locked = false; return; }
      UI.doMove(m.src, m.dst);
      setTimeout(step, 120);
    })();
  }

  function hint() {
    if (UI.locked) return;
    let list = game.hints();
    if (game.stockCanHelp()) list.push({ src: { zone: 'stock' }, dst: null });
    if (!list.length) { Sfx.play('error'); return toast('SIN MOVIMIENTOS · DESHAZ O NUEVA PARTIDA', 3500); }
    if (hintMoves !== game.moves) { hintIdx = 0; hintMoves = game.moves; }
    UI.showHint(list[hintIdx % list.length]);
    hintIdx++;
    Sfx.play('hint');
  }

  function undo() {
    if (UI.locked || overlay) return;
    if (game.undo()) { Sfx.play('undo'); UI.clearHint(); UI.render({}); hud(); save(); }
    else Sfx.play('error');
  }

  function askNew() {
    if (counted && !game.won) show('confirm'); else startNew();
  }

  /* ---------- eventos ---------- */
  const ACTIONS = {
    play() { startNew(); },
    continue() { resumeSaved(); },
    new: askNew,
    yes() { startNew(); },
    no() { hide(); },
    undo, hint,
    menu() { show('menu'); },
    resume() { hide(); },
    replay() { startNew(game.seed); },
    auto: runAuto,
    again() { startNew(); },
    help() { show('help'); },
    home() { show('title'); },
  };
  $('#stage').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act], .opt');
    if (!b) return;
    Sfx.init(); Sfx.play('click');
    if (b.classList.contains('opt')) return cycleOpt(b.dataset.key);
    if (b.classList.contains('dis')) return;
    const f = ACTIONS[b.dataset.act]; if (f) f();
  });
  window.addEventListener('keydown', (e) => {
    if (overlay && overlay !== 'menu') return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z' || (!e.ctrlKey && k === 'u')) { e.preventDefault(); undo(); }
    else if (k === 'h') hint();
    else if (k === 'n' && !overlay) askNew();
    else if (k === 'escape' || k === 'm') { overlay ? (overlay === 'menu' && hide()) : show('menu'); }
    else if (k === ' ' && !overlay && !UI.locked) { e.preventDefault(); UI.doDraw(); }
  });
  document.addEventListener('visibilitychange', () => { lastTick = performance.now(); if (!document.hidden) return; save(); });
  window.addEventListener('beforeunload', save);

  /* ---------- arranque ---------- */
  async function boot() {
    try { await Assets.load(); } catch (err) {
      $('#loading').textContent = 'ERROR AL CARGAR ASSETS'; console.error(err); return;
    }
    FX.init($('#spark'), $('#fx'));
    UI.init(game);
    buildMenu();
    applySettings();
    FX.resize(UI.L.W, UI.L.H);
    // letras del título con onda
    $('#t-name').innerHTML = [...'SOLITARIO'].map((c, i) => '<span style="animation-delay:' + (i * 90) + 'ms">' + c + '</span>').join('');
    game.newGame(newSeed(), settings.draw);
    UI.render({ noBoost: true, animate: false });
    hud();
    $('#loading').remove();
    show('title');
  }
  boot();
})();
