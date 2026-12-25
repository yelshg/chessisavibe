// Checking games with Stockfish, shared by Game Review, the pages where games are played, and Analysis.
// 1. Background: positions are checked before Game Review is opened, so the review has less left to do.
//    Against bots that happens during the game; against members only once the game is over (no engine
//    runs on a live game between people).
// 2. sacrifice(): did a move give something up? Used to find brilliant moves.
(function () {
  // The same check Game Review does for every position. The limit is a number of positions looked at, not a time: with an
  // empty memory (see evaluate) every device then gets the same answer. The time only stops a very slow device from hanging
  const FULL_GO = 'go depth 18 nodes 600000 movetime 8000';
  const PRE_KEY = 'reviewPre', PRE_V = 1;          // checked positions waiting for the review: { v, e: { fen: result } }
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const winPct = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);   // White's winning chances

  // ---------- One engine, one job at a time ----------
  function makeEngine() {
    const w = makeStockfish();
    const eng = { w, onLine: null, queue: Promise.resolve() };
    w.onmessage = e => { if (eng.onLine && typeof e.data === 'string') eng.onLine(e.data); };
    w.postMessage('uci');
    return eng;
  }
  // Score in centipawns from White's side, the best move and Stockfish's best line (pv)
  function evaluate(Chess, eng, fen, go, fresh) {
    const job = () => {
      const c = new Chess(fen);
      if (c.isCheckmate()) return { cp: c.turn() === 'w' ? -10000 : 10000, mate: 0, best: null };
      if (c.isDraw() || c.isStalemate()) return { cp: 0, mate: null, best: null };
      return new Promise(resolve => {
        let cp = 0, mate = null, pv = [], exact = false;
        const sign = c.turn() === 'w' ? 1 : -1;
        eng.onLine = line => {
          if (line.startsWith('info') && line.includes(' score ')) {
            // A search stopped part-way reports only a bound, not a real score: keep the last finished one
            const bound = / (lower|upper)bound/.test(line);
            const s = bound && exact ? null : line.match(/ score (cp|mate) (-?\d+)/);
            if (s && !bound) exact = true;
            if (s && s[1] === 'cp') { cp = +s[2] * sign; mate = null; }
            else if (s) { const n = +s[2]; mate = n * sign; cp = (n > 0 ? 10000 - n : -10000 - n) * sign; }
            const p = line.match(/ pv (.+)$/);
            // Keep the longest line for the same first move (the last report before stopping can be cut short)
            if (p && !bound) {
              const np = p[1].trim().split(/\s+/).slice(0, 8);
              if (!pv.length || np[0] !== pv[0] || np.length >= pv.length) pv = np;
            }
          } else if (line.startsWith('bestmove')) {
            eng.onLine = null;
            const best = line.split(' ')[1];
            resolve({ cp, mate, best: best && best !== '(none)' ? best : null, pv });
          }
        };
        if (fresh) eng.w.postMessage('ucinewgame');   // forget earlier positions, which would change the answer
        eng.w.postMessage('position fen ' + fen);
        eng.w.postMessage(go);
      });
    };
    return (eng.queue = eng.queue.then(job, job));
  }

  // The position after the engine's choice, when the move played was something else
  function altFen(Chess, fen, best, played) {
    if (!best || best === played) return null;
    try { const c = new Chess(fen); c.move({ from: best.slice(0, 2), to: best.slice(2, 4), promotion: best[4] || 'q' }); return c.fen(); } catch { return null; }
  }
  // It only matters when the move might have lost something: comparing with the position before overstates
  // the loss, so if even that is under 1% the move is fine
  const mayHaveLost = (before, after, white) => (white ? 1 : -1) * (winPct(before.cp) - winPct(after.cp)) >= 1;

  // ---------- Did the move give something up? ----------
  // What the side to move wins by taking on this square, when both sides take back with their cheapest piece
  function swapOff(c, sq) {
    let best = null;
    for (const m of c.moves({ verbose: true })) if (m.to === sq && m.captured && (!best || VAL[m.piece] < VAL[best.piece])) best = m;
    if (!best) return 0;
    c.move(best);
    const v = Math.max(0, VAL[best.captured] - swapOff(c, sq));
    c.undo();
    return v;
  }
  // 'piece': a piece (or a rook for a minor piece) can be taken for less than it's worth, whether it was moved
  // there or left there. 'pawn': a pawn pushed into the enemy camp where it can be taken (a breakthrough).
  // 'promotion': promoted to less than a queen. Otherwise null.
  function sacrifice(Chess, fen, uci) {
    let c, m;
    try { c = new Chess(fen); m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); } catch { return null; }
    if (!m || c.isGameOver()) return null;
    if (m.promotion && m.promotion !== 'q') return 'promotion';
    const got = (m.captured ? VAL[m.captured] : 0) + (m.promotion ? VAL[m.promotion] - 1 : 0);
    let lost = 0;
    for (const p of c.board().flat()) if (p && p.color === m.color && p.type !== 'p' && p.type !== 'k') lost = Math.max(lost, swapOff(c, p.square));
    if (lost - got >= 2) return 'piece';
    if (m.piece === 'p' && !m.promotion) {
      const rank = m.color === 'w' ? +m.to[1] : 9 - m.to[1];
      if (rank >= 5 && swapOff(c, m.to) - got >= 1) return 'pawn';
      // Protected, but pushed right in front of the enemy pawns so that one of them has to take or let it through
      if (rank >= 6 && !m.captured && c.moves({ verbose: true }).some(x => x.to === m.to && x.piece === 'p')) return 'pawn';
    }
    return null;
  }
  // Brilliant: gives something up, is the best move, leads to a clear advantage, and nothing else was nearly
  // as good (or already winning anyway). mine and others are the mover's winning chances (0–100) after the
  // move and after the best of all the other moves.
  const isBrilliant = (sac, mine, others) => !!sac && mine >= 60 && others < 92 && mine - others >= (sac === 'piece' ? 5 : 10);

  // ---------- Checked positions waiting for the review ----------
  function loadPre() {
    try { const p = JSON.parse(localStorage.getItem(PRE_KEY)); return p && p.v === PRE_V && p.e ? p.e : {}; } catch { return {}; }
  }
  const savePre = e => { try { localStorage.setItem(PRE_KEY, JSON.stringify({ v: PRE_V, e })); } catch {} };
  const clearPre = () => { try { localStorage.removeItem(PRE_KEY); } catch {} };

  // ---------- Checking in the background ----------
  // follow(moves): the game so far (SAN). finish(moves): the game is over, so use more of the computer.
  class Background {
    constructor(Chess) {
      this.Chess = Chess; this.known = new Map(); this.busy = new Set(); this.engines = []; this.fens = []; this.ucis = []; this.unsaved = 0; this.wanted = 0;
      addEventListener('pagehide', () => this.save());
    }
    setGame(moves) {
      const c = new this.Chess(); this.fens = [c.fen()]; this.ucis = [];
      try { for (const s of moves) { const m = c.move(s); this.ucis.push(m.from + m.to + (m.promotion || '')); this.fens.push(c.fen()); } } catch {}
    }
    follow(moves) {
      // Leave the bot (and small devices) enough room: one engine, and only with processor cores to spare
      this.setGame(moves); this.over = false;
      this.run((navigator.hardwareConcurrency || 2) >= 4 ? 1 : 0);
    }
    finish(moves) {
      this.setGame(moves); this.over = true;
      this.run(Math.max(1, Math.min(6, (navigator.hardwareConcurrency || 2) - 1, Math.ceil(this.fens.length / 6))));
    }
    run(n) {
      this.wanted = n;
      while (this.engines.length < n) { const eng = makeEngine(); eng.w.postMessage('setoption name Hash value 32'); this.engines.push(eng); }
      this.engines.forEach((eng, k) => { if (k < n && !eng.working) this.work(eng, k); });
    }
    // The next position to check. Each engine starts in its own part of the game, so its memory helps with the next one.
    next(k) {
      const n = this.fens.length, start = this.over ? Math.floor(k * n / this.wanted) : 0;
      const free = f => f && !this.known.has(f) && !this.busy.has(f);
      for (let j = 0; j < n; j++) { const f = this.fens[(start + j) % n]; if (free(f)) return f; }
      for (let i = 0; i < this.ucis.length; i++) {
        const b = this.known.get(this.fens[i]), a = this.known.get(this.fens[i + 1]);
        if (!b || !a || !b.best || b.best === this.ucis[i] || !mayHaveLost(b, a, i % 2 === 0)) continue;
        const f = altFen(this.Chess, this.fens[i], b.best, this.ucis[i]);
        if (free(f)) return f;
      }
      return null;
    }
    async work(eng, k) {
      eng.working = true;
      for (let f; k < this.wanted && (f = this.next(k));) {
        this.busy.add(f);
        const r = await evaluate(this.Chess, eng, f, FULL_GO, true);
        this.busy.delete(f); this.known.set(f, r);
        if (++this.unsaved >= 6) this.save();
      }
      eng.working = false;
      if (this.over) { this.save(); if (!this.next(k)) { eng.w.terminate(); this.engines = this.engines.filter(x => x !== eng); } }
    }
    save() {
      if (!this.unsaved) return;
      this.unsaved = 0;
      // Only this game's positions (and the ones after the engine's choices)
      const keep = {};
      this.fens.forEach((f, i) => {
        const r = this.known.get(f); if (!r) return;
        keep[f] = r;
        const a = altFen(this.Chess, f, r.best, this.ucis[i]); if (a && this.known.has(a)) keep[a] = this.known.get(a);
      });
      savePre(keep);
    }
    // A new game starts: drop everything about the last one
    reset() { this.engines.forEach(e => e.w.terminate()); this.engines = []; this.known.clear(); this.busy.clear(); this.fens = []; this.ucis = []; this.unsaved = 0; }
  }

  window.GameCheck = { FULL_GO, winPct, makeEngine, evaluate, altFen, mayHaveLost, sacrifice, isBrilliant, loadPre, clearPre, Background };
})();
