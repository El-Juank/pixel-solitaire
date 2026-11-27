/* Efectos de sonido chiptune generados con WebAudio (sin archivos). */
(function () {
  'use strict';
  const SOL = (window.SOL = window.SOL || {});
  let ctx = null;
  const Sfx = { on: true };

  Sfx.init = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  };

  function tone(freq, dur, type, vol, slide, delay) {
    if (!ctx || !Sfx.on) return;
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + dur);
    g.gain.setValueAtTime(vol || 0.06, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, delay) {
    if (!ctx || !Sfx.on) return;
    const t = ctx.currentTime + (delay || 0);
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ctx.createBufferSource(); s.buffer = buf;
    const g = ctx.createGain(); g.gain.value = vol || 0.05;
    s.connect(g); g.connect(ctx.destination); s.start(t);
  }

  const sounds = {
    draw() { noise(0.05, 0.05); tone(520, 0.05, 'square', 0.03, 380); },
    place() { tone(180, 0.07, 'triangle', 0.12, 110); noise(0.03, 0.03); },
    flip() { tone(640, 0.04, 'square', 0.035, 900); },
    pick() { tone(420, 0.04, 'square', 0.03, 520); },
    found(n) {
      const base = 520 + (n || 0) * 40;
      tone(base, 0.08, 'square', 0.05); tone(base * 1.5, 0.12, 'square', 0.05, 0, 0.07);
    },
    error() { tone(150, 0.12, 'sawtooth', 0.05, 90); },
    undo() { tone(500, 0.07, 'triangle', 0.08, 250); },
    click() { tone(700, 0.035, 'square', 0.04); },
    hint() { tone(880, 0.06, 'triangle', 0.07); tone(1175, 0.09, 'triangle', 0.07, 0, 0.06); },
    deal() { noise(0.03, 0.03); tone(300 + Math.random() * 120, 0.03, 'square', 0.02); },
    win() {
      [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.16, 'square', 0.06, 0, i * 0.11));
      tone(262, 0.9, 'triangle', 0.08, 0, 0);
    },
  };

  Sfx.play = function (name, arg) { const f = sounds[name]; if (f) f(arg); };
  SOL.Sfx = Sfx;
})();
