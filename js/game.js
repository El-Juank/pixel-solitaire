/* Lógica pura del Klondike (sin DOM). */
(function (root) {
  'use strict';

  const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'];
  const RANKS = ['A', '02', '03', '04', '05', '06', '07', '08', '09', '10', 'J', 'Q', 'K'];
  const suitOf = (id) => Math.floor(id / 13);
  const rankOf = (id) => (id % 13) + 1;
  const isRed = (id) => { const s = suitOf(id); return s === 1 || s === 3; };
  const cardFile = (id) => 'card_' + SUITS[suitOf(id)] + '_' + RANKS[rankOf(id) - 1];

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  class Game {
    constructor() {
      this.undoStack = [];
      this.newGame(1, 1);
    }

    newGame(seed, draw) {
      this.seed = seed >>> 0;
      this.draw = draw === 3 ? 3 : 1;
      const rnd = mulberry32(this.seed);
      const deck = Array.from({ length: 52 }, (_, i) => i);
      for (let i = 51; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      this.up = new Array(52).fill(0);
      this.stock = []; this.waste = [];
      this.found = [[], [], [], []];
      this.tab = [[], [], [], [], [], [], []];
      let n = 0;
      for (let r = 0; r < 7; r++) {
        for (let c = r; c < 7; c++) {
          const id = deck[n++];
          this.tab[c].push(id);
          if (r === c) this.up[id] = 1;
        }
      }
      this.stock = deck.slice(n);
      this.score = 0; this.moves = 0; this.recycles = 0; this.won = false;
      this.undoStack = [];
    }

    /* ---------- snapshots ---------- */
    snap() {
      return {
        stock: this.stock.slice(), waste: this.waste.slice(),
        found: this.found.map((p) => p.slice()), tab: this.tab.map((p) => p.slice()),
        up: this.up.slice(), score: this.score, moves: this.moves, recycles: this.recycles,
      };
    }
    restore(s) {
      this.stock = s.stock.slice(); this.waste = s.waste.slice();
      this.found = s.found.map((p) => p.slice()); this.tab = s.tab.map((p) => p.slice());
      this.up = s.up.slice(); this.score = s.score; this.moves = s.moves; this.recycles = s.recycles;
      this.won = this.found.every((p) => p.length === 13);
    }
    serialize() { return { snap: this.snap(), seed: this.seed, draw: this.draw }; }
    load(data) {
      this.seed = data.seed; this.draw = data.draw;
      this.restore(data.snap);
      this.undoStack = [];
    }
    pushUndo() { this.undoStack.push(this.snap()); if (this.undoStack.length > 300) this.undoStack.shift(); }
    undo() {
      if (!this.undoStack.length) return false;
      const s = this.undoStack.pop();
      this.restore(s);
      return true;
    }

    /* ---------- consultas ---------- */
    locate(id) {
      let k = this.stock.indexOf(id); if (k >= 0) return { zone: 'stock', i: 0, k };
      k = this.waste.indexOf(id); if (k >= 0) return { zone: 'waste', i: 0, k };
      for (let p = 0; p < 4; p++) { k = this.found[p].indexOf(id); if (k >= 0) return { zone: 'found', i: p, k }; }
      for (let c = 0; c < 7; c++) { k = this.tab[c].indexOf(id); if (k >= 0) return { zone: 'tab', i: c, k }; }
      return null;
    }
    pileOf(src) {
      if (src.zone === 'waste') return this.waste;
      if (src.zone === 'found') return this.found[src.i];
      if (src.zone === 'tab') return this.tab[src.i];
      return this.stock;
    }
    /* ¿se puede arrastrar desde aquí? */
    isDraggable(src) {
      const pile = this.pileOf(src);
      if (src.zone === 'stock') return false;
      if (src.zone === 'tab') return !!this.up[pile[src.k]];
      return src.k === pile.length - 1;
    }
    stackFrom(src) {
      const pile = this.pileOf(src);
      return src.zone === 'tab' ? pile.slice(src.k) : [pile[pile.length - 1]];
    }
    canMoveToTab(id, col) {
      const pile = this.tab[col];
      if (!pile.length) return rankOf(id) === 13;
      const top = pile[pile.length - 1];
      return !!this.up[top] && rankOf(top) === rankOf(id) + 1 && isRed(top) !== isRed(id);
    }
    canMoveToFound(id, p) {
      const pile = this.found[p];
      if (!pile.length) return rankOf(id) === 1;
      const top = pile[pile.length - 1];
      return suitOf(top) === suitOf(id) && rankOf(id) === rankOf(top) + 1;
    }
    foundTarget(id) {
      for (let p = 0; p < 4; p++) if (this.found[p].length && this.canMoveToFound(id, p)) return p;
      if (rankOf(id) === 1) for (let p = 0; p < 4; p++) if (!this.found[p].length) return p;
      return -1;
    }

    /* ---------- acciones ---------- */
    move(src, dst) {
      const ids = this.stackFrom(src);
      const lead = ids[0];
      if (dst.zone === 'tab') {
        if (src.zone === 'tab' && src.i === dst.i) return null;
        if (!this.canMoveToTab(lead, dst.i)) return null;
      } else if (dst.zone === 'found') {
        if (ids.length !== 1 || !this.canMoveToFound(lead, dst.i)) return null;
        if (src.zone === 'found' && src.i === dst.i) return null;
      } else return null;

      this.pushUndo();
      const from = this.pileOf(src);
      from.splice(src.k, ids.length);
      const to = dst.zone === 'tab' ? this.tab[dst.i] : this.found[dst.i];
      to.push(...ids);

      let delta = 0, flipped = null;
      if (src.zone === 'waste') delta += dst.zone === 'found' ? 10 : 5;
      else if (src.zone === 'tab' && dst.zone === 'found') delta += 10;
      else if (src.zone === 'found' && dst.zone === 'tab') delta -= 15;
      if (src.zone === 'tab' && from.length && !this.up[from[from.length - 1]]) {
        flipped = from[from.length - 1];
        this.up[flipped] = 1; delta += 5;
      }
      this.score = Math.max(0, this.score + delta);
      this.moves++;
      this.won = this.found.every((p) => p.length === 13);
      return { ids, flipped, delta, src, dst };
    }

    drawFromStock() {
      if (!this.stock.length) {
        if (!this.waste.length) return null;
        this.pushUndo();
        const ids = this.waste.slice().reverse();
        this.stock = ids.slice();
        this.waste = [];
        ids.forEach((id) => { this.up[id] = 0; });
        this.recycles++; this.moves++;
        this.score = Math.max(0, this.score - (this.draw === 1 ? 100 : 20));
        return { type: 'recycle', ids };
      }
      this.pushUndo();
      const ids = [];
      for (let i = 0; i < this.draw && this.stock.length; i++) {
        const id = this.stock.pop();
        this.up[id] = 1; this.waste.push(id); ids.push(id);
      }
      this.moves++;
      return { type: 'draw', ids };
    }

    /* ---------- ayudas ---------- */
    hints() {
      const out = [];
      const wasteTop = this.waste[this.waste.length - 1];
      if (wasteTop !== undefined) {
        const f = this.foundTarget(wasteTop);
        if (f >= 0) out.push({ src: { zone: 'waste', i: 0, k: this.waste.length - 1 }, dst: { zone: 'found', i: f }, w: 95 });
        for (let c = 0; c < 7; c++) if (this.canMoveToTab(wasteTop, c))
          out.push({ src: { zone: 'waste', i: 0, k: this.waste.length - 1 }, dst: { zone: 'tab', i: c }, w: this.tab[c].length ? 70 : 65 });
      }
      for (let c = 0; c < 7; c++) {
        const pile = this.tab[c];
        if (!pile.length) continue;
        const top = pile[pile.length - 1];
        const f = this.foundTarget(top);
        if (f >= 0) out.push({ src: { zone: 'tab', i: c, k: pile.length - 1 }, dst: { zone: 'found', i: f }, w: 100 });
        for (let k = 0; k < pile.length; k++) {
          if (!this.up[pile[k]]) continue;
          const reveals = k > 0 && !this.up[pile[k - 1]];
          if (k > 0 && !reveals) continue;
          for (let t = 0; t < 7; t++) {
            if (t === c || !this.canMoveToTab(pile[k], t)) continue;
            if (k === 0 && !this.tab[t].length) continue; // rey de columna a columna vacía: inútil
            out.push({ src: { zone: 'tab', i: c, k }, dst: { zone: 'tab', i: t }, w: reveals ? 90 : 60 });
          }
        }
      }
      out.sort((a, b) => b.w - a.w);
      return out;
    }
    /* ¿queda algún movimiento útil? (aproximado) */
    hasMoves() {
      if (this.won) return false;
      if (this.hints().length) return true;
      return this.stockCanHelp();
    }
    /* ¿robar del mazo puede aportar algo? Simula los robos (y un reciclado) y mira si alguna carta
       que llegue arriba del descarte es jugable. */
    stockCanHelp() {
      if (!this.stock.length && !this.waste.length) return false;
      const playable = (id) => {
        if (this.foundTarget(id) >= 0) return true;
        for (let c = 0; c < 7; c++) if (this.canMoveToTab(id, c)) return true;
        return false;
      };
      let stock = this.stock.slice(), waste = this.waste.slice();
      for (let step = 0, recycled = 0; step < 80; step++) {
        if (!stock.length) {
          if (!waste.length || recycled) break;
          stock = waste.reverse(); waste = []; recycled++;
          continue;
        }
        for (let i = 0; i < this.draw && stock.length; i++) waste.push(stock.pop());
        if (playable(waste[waste.length - 1])) return true;
      }
      return false;
    }
    canAutoComplete() {
      if (this.won || this.stock.length || this.waste.length) return false;
      return this.tab.every((p) => p.every((id) => this.up[id]));
    }
    nextAutoMove() {
      for (let c = 0; c < 7; c++) {
        const pile = this.tab[c];
        if (!pile.length) continue;
        const f = this.foundTarget(pile[pile.length - 1]);
        if (f >= 0) return { src: { zone: 'tab', i: c, k: pile.length - 1 }, dst: { zone: 'found', i: f } };
      }
      if (this.waste.length) {
        const f = this.foundTarget(this.waste[this.waste.length - 1]);
        if (f >= 0) return { src: { zone: 'waste', i: 0, k: this.waste.length - 1 }, dst: { zone: 'found', i: f } };
      }
      return null;
    }
    /* destino "inteligente" para un clic */
    smartTarget(src) {
      const ids = this.stackFrom(src);
      const lead = ids[0];
      if (ids.length === 1) {
        const f = this.foundTarget(lead);
        if (f >= 0 && !(src.zone === 'found')) return { zone: 'found', i: f };
      }
      let empty = -1;
      for (let c = 0; c < 7; c++) {
        if (src.zone === 'tab' && src.i === c) continue;
        if (!this.canMoveToTab(lead, c)) continue;
        if (!this.tab[c].length) {
          if (src.zone === 'tab' && src.k === 0) continue;
          if (empty < 0) empty = c;
          continue;
        }
        return { zone: 'tab', i: c };
      }
      return empty >= 0 ? { zone: 'tab', i: empty } : null;
    }
  }

  root.SOL = root.SOL || {};
  Object.assign(root.SOL, { Game, SUITS, RANKS, suitOf, rankOf, isRed, cardFile, mulberry32 });
  if (typeof module !== 'undefined') module.exports = root.SOL;
})(typeof window !== 'undefined' ? window : globalThis);
