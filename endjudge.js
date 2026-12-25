// Chess Is A Vibe: "is the win or the draw still there?"
// Positions with up to 7 pieces are looked up in the Syzygy tablebases (Lichess's public service, no token needed).
// Anything bigger, or when the service can't be reached, is judged by Stockfish in the browser.
//
//   const judge = new EndJudge(Chess);
//   await judge.look(fen)          // { by: 'tablebase' | 'engine', value: 'win' | 'draw' | 'loss' (side to move), moves }
//                                  //   moves (tablebase only), best first: { san, uci, value (for the side moving), dtm }
//   await judge.after(fen, san)    // the value for the side that plays `san`, and who judged it
//   await judge.reply(fen)         // the toughest answer: the longest defence, or Stockfish's move when it's a draw
//   await judge.best(fen, goal)    // a move that keeps 'win' or 'draw'
(function () {
  const HOST = 'https://tablebase.lichess.org/standard?fen=', MAX = 7;
  // A win the 50-move rule would spoil counts as a draw, like in a real game
  const NORM = { win: 'win', 'syzygy-win': 'win', 'maybe-win': 'win', loss: 'loss', 'syzygy-loss': 'loss', 'maybe-loss': 'loss', draw: 'draw', 'cursed-win': 'draw', 'blessed-loss': 'draw' };
  const FLIP = { win: 'loss', loss: 'win', draw: 'draw' };
  const count = fen => fen.split(' ')[0].replace(/[^a-z]/gi, '').length;
  const RANK = { win: 2, draw: 1, loss: 0 };

  class EndJudge {
    constructor(Chess) { this.Chess = Chess; this.cache = new Map(); this.queue = Promise.resolve(); this.pause = 0; this.eng = null; this.engQueue = Promise.resolve(); }
    // The same position, whatever its move counters
    key(fen) { const p = fen.split(' '); return `${p[0]} ${p[1]} ${p[2]} ${p[3]} 0 1`; }
    static keeps(value, goal) { return RANK[value] >= RANK[goal]; }

    look(fen) {
      const k = this.key(fen);
      if (!this.cache.has(k)) {
        const c = new this.Chess(k), end = c.isCheckmate() ? 'loss' : c.isStalemate() || c.isInsufficientMaterial() ? 'draw' : null;
        const p = end ? Promise.resolve({ by: 'tablebase', value: end, moves: [], over: true }) : this.table(k).catch(() => this.engine(k));
        this.cache.set(k, p);
        p.then(r => { if (r.by !== 'tablebase') this.cache.delete(k); }, () => this.cache.delete(k));   // ask the tablebase again next time
      }
      return this.cache.get(k);
    }
    // Lichess allows one request at a time, and wants a minute's rest after "too many requests"
    table(k) {
      if (count(k) > MAX || Date.now() < this.pause) return Promise.reject(new Error('no tablebase'));
      const run = async () => {
        await FairPlay.clear();   // no tablebase during a live game (guard.js)
        if (Date.now() < this.pause) throw new Error('waiting');
        const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000);
        try {
          const r = await fetch(HOST + k.replace(/ /g, '_'), { signal: stop.signal, credentials: 'omit' });
          if (r.status === 429) { this.pause = Date.now() + 65000; throw new Error('busy'); }
          if (!r.ok) throw new Error('HTTP ' + r.status);
          const j = await r.json(), value = NORM[j.category];
          if (!value || !Array.isArray(j.moves)) throw new Error('unknown');
          return { by: 'tablebase', value, dtm: j.dtm, moves: j.moves.map(m => ({ san: m.san, uci: m.uci, value: FLIP[NORM[m.category]] || 'draw', dtm: m.dtm })) };
        } catch (e) { if (e.name === 'AbortError' || e instanceof TypeError) this.pause = Math.max(this.pause, Date.now() + 15000); throw e; }   // offline: don't make every move wait
        finally { clearTimeout(t); }
      };
      const p = this.queue.then(run, run); this.queue = p.catch(() => {}); return p;
    }
    // One search at a time. Resolves to { cp, best } for the side to move
    search(fen, depth = 18, ms = 1200) {
      const run = () => FairPlay.clear().then(() => new Promise((res, rej) => {
        if (!this.eng) { this.eng = makeStockfish(); this.eng.postMessage('uci'); }
        let cp = 0, t; const late = () => { if (FairPlay.on) return arm(); this.eng.terminate(); this.eng = null; rej(new Error('engine')); }, arm = () => { t = setTimeout(late, 20000); }; arm();
        this.eng.onmessage = e => {
          const l = typeof e.data === 'string' ? e.data : '';
          if (l.startsWith('info') && !/bound/.test(l)) { const s = l.match(/ score (cp|mate) (-?\d+)/); if (s) cp = s[1] === 'cp' ? +s[2] : +s[2] > 0 ? 1e4 : -1e4; }
          else if (l.startsWith('bestmove')) { clearTimeout(t); res({ cp, best: l.split(' ')[1] }); }
        };
        this.eng.postMessage('position fen ' + fen); this.eng.postMessage(`go depth ${depth} movetime ${ms}`);
      }));
      const p = this.engQueue.then(run, run); this.engQueue = p.catch(() => {}); return p;
    }
    async engine(k) {
      const s = await this.search(k);
      return { by: 'engine', value: s.cp > 180 ? 'win' : s.cp < -180 ? 'loss' : 'draw', moves: [], best: s.best };
    }

    san(fen, uci) { const c = new this.Chess(fen); return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san; }
    async after(fen, san) {
      const now = await this.look(fen), m = now.moves.find(x => x.san === san);
      if (m) return { value: m.value, by: now.by };
      const c = new this.Chess(this.key(fen)); c.move(san);
      const r = await this.look(c.fen()); return { value: FLIP[r.value], by: r.by };
    }
    async reply(fen) {
      const r = await this.look(fen);
      if (r.by === 'engine') return this.san(fen, r.best);
      const keep = r.moves.filter(m => m.value === r.value);
      if (r.value === 'loss') return (keep.every(m => m.dtm != null) ? keep.slice().sort((a, b) => Math.abs(b.dtm) - Math.abs(a.dtm)) : keep)[0].san;
      if (r.value === 'draw' && keep.length > 1) {   // it's a draw with best play: Stockfish picks the most testing move that keeps it
        try { const s = this.san(fen, (await this.search(fen, 14, 500)).best); if (keep.some(m => m.san === s)) return s; } catch {}
      }
      return keep[0].san;
    }
    async best(fen, goal) {
      const r = await this.look(fen);
      if (r.by === 'engine') return this.san(fen, r.best);
      const keep = r.moves.filter(m => EndJudge.keeps(m.value, goal)), wins = keep.filter(m => m.value === 'win');
      const from = wins.length ? wins : keep; if (!from.length) return null;
      return (wins.length && from.every(m => m.dtm != null) ? from.slice().sort((a, b) => Math.abs(a.dtm) - Math.abs(b.dtm)) : from)[0].san;
    }
  }
  window.EndJudge = EndJudge;

  // ---------- Progress: one row, "endgames", in the same store as the opening courses ----------
  // 'lucena' = the lesson: { l: completed, due, iv, last, n (reviews) };  'lucena.d' = demonstration seen; 'lucena.g' = guided practice;
  // 'lucena.1' = an exercise: { l: solved, c: 1 once solved without hints or mistakes, a: tries, g: clean tries }.   t = when it changed
  const KEY = 'learn:endgames';
  const progress = {
    all() { try { const p = JSON.parse(localStorage.getItem(KEY)); return p && typeof p === 'object' ? p : {}; } catch { return {}; } },
    set(id, change) {
      const p = this.all(); p[id] = { ...p[id] }; change(p[id]); p[id].t = Date.now();
      try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {}
      saveCourseProgress('endgames'); return p[id];
    },
    // Where a lesson stands: t = { id, n: number of exercises }
    of(t, p = this.all()) {
      const ex = Array.from({ length: t.n }, (_, i) => p[`${t.id}.${i + 1}`] || {});
      const solved = ex.filter(x => x.l).length, clean = ex.filter(x => x.l && x.c).length;
      const seen = !!(p[t.id + '.d'] || {}).l, guided = !!(p[t.id + '.g'] || {}).l, all = t.n + 2;
      const done = solved === t.n && seen && guided, steps = solved + seen + guided;
      return { solved, clean, seen, guided, done, mastered: done && clean === t.n, pct: Math.round(steps / all * 100), started: steps > 0 || ex.some(x => x.a), due: reviewDue(p[t.id]) };
    }
  };
  window.endgameProgress = progress;
})();
