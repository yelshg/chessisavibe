// Checking games with Stockfish, shared by Game Review, the pages where games are played, and Analysis.
// 1. Background: positions are checked before Game Review is opened, so the review has less left to do.
//    Against bots that happens during the game; against members only once the game is over (no engine
//    runs on a live game between people).
// 2. sacrifice(): did a move give something up? Used to find brilliant moves.
(function () {
  // The same check Game Review does for every position. The limit is a number of positions looked at, not a time: with an
  // empty memory (see evaluate) every device then gets the same answer. No time limit: the clock runs on while a phone is locked, so a search would be cut short and give other grades
  const FULL_GO = 'go depth 18 nodes 15000';
  const PRE_KEY = 'reviewPre', PRE_V = 3;          // checked positions waiting for the review: { v, e: { fen: result } }
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const winPct = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);   // White's winning chances

  // ---------- How many engines this device can carry ----------
  // Every engine is a whole Stockfish with its own memory, so more engines are quicker but cost a lot. The number never
  // changes a rating (see evaluate). Phones and tablets get at most two; so do computers with little memory.
  // If the last check ended with a closed or crashed page, one engine tries again
  const UA = navigator.userAgent, handheld = /Android|iPhone|iPad|iPod|Mobi/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  const RUN = 'reviewRun', mark = on => { try { on ? localStorage.setItem(RUN, Date.now()) : localStorage.removeItem(RUN); } catch {} };
  let hurt = false, running = 0;
  try { hurt = Date.now() - localStorage.getItem(RUN) < 864e5; } catch {}
  function many() {
    const cores = navigator.hardwareConcurrency || 2, mem = navigator.deviceMemory || (handheld ? 4 : 8);   // Safari and Firefox don't tell the memory
    if (hurt || cores < 4 || mem <= 2) return 1;
    return handheld || mem <= 4 ? 2 : Math.min(4, cores - 1);
  }
  const start = () => { if (!running++) mark(!document.hidden); }, stop = () => { if (!--running) mark(false); };
  addEventListener('pagehide', () => mark(false));
  document.addEventListener('visibilitychange', () => { if (running) mark(!document.hidden); });
  // On a phone or tablet nothing new is calculated while the page is out of sight: that saves the battery
  const seen = () => handheld && document.hidden ? new Promise(ok => document.addEventListener('visibilitychange', function f() { if (!document.hidden) { document.removeEventListener('visibilitychange', f); ok(); } })) : null;

  // ---------- One engine, one job at a time ----------
  function makeEngine(hash) {   // hash: MB of memory for what it has seen, 16 if not said
    const w = makeStockfish();
    const eng = { w, onLine: null, queue: Promise.resolve() };
    w.onmessage = e => { if (eng.onLine && typeof e.data === 'string') eng.onLine(e.data); };
    w.postMessage('uci'); if (hash) w.postMessage('setoption name Hash value ' + hash);
    return eng;
  }
  // Score in centipawns from White's side, the best move and Stockfish's best line (pv)
  function evaluate(Chess, eng, fen, go, fresh) {
    const job = async () => {
      await seen();
      for (let h; eng.hold && (h = eng.hold());) await h;   // paused by the member: wait before starting, a search is never cut short
      const c = new Chess(fen);
      if (c.isCheckmate()) return { cp: c.turn() === 'w' ? -10000 : 10000, mate: 0, best: null };
      if (c.isDraw() || c.isStalemate()) return { cp: 0, mate: null, best: null };
      return new Promise(resolve => {
        let cp = 0, mate = null, pv = [], exact = false;
        const sign = c.turn() === 'w' ? 1 : -1;
        eng.busy = true;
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
            eng.onLine = null; eng.busy = false;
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

  // The best move: the engine's choice, or any move that is checkmate on the spot. Several moves can mate and the engine
  // names only one. Moves that only lead to a mate later are compared as usual. after: the check of the position after the move
  const isBest = (before, uci, after) => before.best === uci || !!after && after.mate === 0;

  // The position after the engine's choice, when the move played was something else
  function altFen(Chess, fen, best, played) {
    if (!best || best === played) return null;
    try { const c = new Chess(fen); c.move({ from: best.slice(0, 2), to: best.slice(2, 4), promotion: best[4] || 'q' }); return c.fen(); } catch { return null; }
  }
  // It only matters when the move might have lost something: comparing with the position before overstates
  // the loss, so if even that is under 1% the move is fine
  const whiteMoves = fen => fen.split(' ')[1] === 'w';   // a game can start with Black to move
  const mayHaveLost = (before, after, white) => (white ? 1 : -1) * (winPct(before.cp) - winPct(after.cp)) >= 1;

  // The full check goes by fixed groups of eight positions. One engine takes a group, starts with an empty memory and keeps
  // what it learns inside the group: clearly better than judging every position alone, and still the same on every device,
  // with one engine or four, during the game or later. Gives back { fen: result }, also for the engine's choices inside the group
  const GROUP = 8, HASH = 32;
  async function checkGroup(Chess, eng, fens, ucis, g, tick) {
    const from = g * GROUP, end = Math.min(fens.length, from + GROUP), out = {}; let fresh = true;
    const look = async f => { if (!out[f]) { out[f] = await evaluate(Chess, eng, f, FULL_GO, fresh); fresh = false; } return out[f]; };
    for (let i = from; i < end; i++) {
      const r = await look(fens[i]); if (tick) tick(i);
      if (i === from) continue;
      const b = out[fens[i - 1]], a = altFen(Chess, fens[i - 1], b.best, ucis[i - 1]);
      if (a && mayHaveLost(b, r, whiteMoves(fens[i - 1]))) { await look(a); if (tick) tick(i - 1); }
    }
    return out;
  }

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
  // Brilliant: gives something up, is the engine's choice or as good as that (less than NEAR points of winning chances behind),
  // leaves the mover at least about equal (HOLDS), and nothing else was nearly as good or winning anyway. mine and others are
  // the mover's winning chances (0–100) after the move and after the best of all the other moves. When the move wasn't the
  // engine's choice, that choice isn't among the others: its chances are top. Limits checked against Chess.com's labels in 26 games
  const HOLDS = 40, NEAR = 2;
  const isBrilliant = (sac, mine, others, top = 0) => !!sac && mine >= HOLDS && Math.max(others, top) < 92 && mine - others >= (sac === 'piece' ? 5 : 10);

  // A forced mate was there and the move let it go. Only a miss when the move did no harm of its own: no piece can be won
  // after it, and the opponent can't force mate now (mated). Otherwise it is graded like any other move, down to a blunder
  const onlyMissed = (Chess, fen, uci, mated) => !mated && sacrifice(Chess, fen, uci) !== 'piece';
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
    setGame(moves, start) {   // start: another starting position (Chess960)
      const c = new this.Chess(start || undefined); this.fens = [c.fen()]; this.ucis = [];
      try { for (const s of moves) { const m = c.move(s); this.ucis.push(m.from + m.to + (m.promotion || '')); this.fens.push(c.fen()); } } catch {}
    }
    follow(moves, start) {
      // Leave the bot (and small devices) enough room: one engine, and only on a computer with processor cores to spare
      this.setGame(moves, start); this.over = false;
      this.run(!handheld && (navigator.hardwareConcurrency || 2) >= 4 ? 1 : 0);
    }
    finish(moves, start) {
      this.setGame(moves, start); this.over = true;
      this.run(Math.max(1, Math.min(many(), Math.ceil(this.fens.length / 6))));
    }
    run(n) {
      this.wanted = n;
      while (this.engines.length < n) this.engines.push(makeEngine(HASH));
      this.engines.forEach((eng, k) => { if (k < n && !eng.working) this.work(eng, k); });
    }
    // The next piece of work: a group of positions (during the game only when it's complete), then, once the game is over,
    // the engine's choice at the end of each group. key: the same work is never done twice
    next() {
      const n = this.fens.length, free = k => !this.busy.has(k);
      for (let g = 0; g * GROUP < n; g++) {
        const from = g * GROUP, end = Math.min(n, from + GROUP); if (!this.over && end - from < GROUP) break;
        const key = this.fens[from] + '|' + this.fens[end - 1];
        if (free(key) && this.fens.slice(from, end).some(f => !this.known.has(f))) return { key, go: eng => checkGroup(this.Chess, eng, this.fens, this.ucis, g) };
      }
      if (this.over) for (let i = GROUP - 1; i < this.ucis.length; i += GROUP) {
        const b = this.known.get(this.fens[i]), a = this.known.get(this.fens[i + 1]);
        if (!b || !a || !b.best || b.best === this.ucis[i] || !mayHaveLost(b, a, whiteMoves(this.fens[i]))) continue;
        const f = altFen(this.Chess, this.fens[i], b.best, this.ucis[i]);
        if (f && !this.known.has(f) && free(f)) return { key: f, go: async eng => ({ [f]: await evaluate(this.Chess, eng, f, FULL_GO, true) }) };
      }
      return null;
    }
    async work(eng, k) {
      eng.working = true;
      for (let w; k < this.wanted && (w = this.next());) {
        this.busy.add(w.key);
        const out = await w.go(eng);
        this.busy.delete(w.key); for (const f in out) this.known.set(f, out[f]);
        this.unsaved++; this.save();
      }
      eng.working = false;
      if (this.over) { this.save(); if (!this.next()) { eng.w.terminate(); this.engines = this.engines.filter(x => x !== eng); } }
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

  window.GameCheck = { FULL_GO, GROUP, HASH, checkGroup, handheld, many, start, stop, winPct, makeEngine, evaluate, isBest, altFen, mayHaveLost, sacrifice, isBrilliant, onlyMissed, HOLDS, NEAR, loadPre, savePre, clearPre, Background };
})();
