/* Chess Is A Vibe: the moves panel used while playing (game.html and computer.html).
   Shows the moves with the time each one took, and lets you step back through the game.
   Load after board.js. */
(function () {
  const FIG = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞' };
  const sanHTML = (s, black) => localStorage.getItem('notation') === 'letter' ? s
    : s.replace(/^[KQRBN]/, p => `<i class="gx-fig ${black ? 'b' : 'w'}">${FIG[p]}\uFE0E</i>`);
  const secs = ms => {
    if (ms < 60000) return (ms / 1000).toFixed(1) + 's';
    const s = Math.round(ms / 1000);
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  };
  const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const NAV = [
    ['first', 'First move', ic('<path d="M6 5v14M18 6l-7 6 7 6"/>')],
    ['prev', 'Back one move', ic('<path d="m15 5-7 7 7 7"/>')],
    ['play', 'Play through the moves', ic('<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>')],
    ['next', 'Forward one move', ic('<path d="m9 5 7 7-7 7"/>')],
    ['last', 'Latest move', ic('<path d="M18 5v14M6 6l7 6-7 6"/>')]
  ];
  const PAUSE = ic('<path d="M9 6v12M15 6v12"/>');

  class PlayView {
    // Chess: the chess.js class (pages load it as a module, so it's passed in)
    constructor({ Chess, board, moves, nav }) {
      Object.assign(this, { Chess, board, moves, nav, chess: null, hist: [], times: [], ply: null, drawn: '', timer: 0, onDraw: null });
      nav.innerHTML = NAV.map(([k, tip, icon]) => `<button class="ib" type="button" data-nav="${k}" title="${tip}" aria-label="${tip}">${icon}</button>`).join('');
      nav.addEventListener('click', e => { const b = e.target.closest('[data-nav]'); if (b) this.go(b.dataset.nav); });
      moves.addEventListener('click', e => { const b = e.target.closest('[data-ply]'); if (b) { this.stop(); this.show(+b.dataset.ply); } });
      document.addEventListener('keydown', e => {
        const t = e.target;
        if (e.ctrlKey || e.metaKey || e.altKey || !this.hist.length || (t.closest && t.closest('input,textarea,select,[contenteditable],[role=dialog]'))) return;
        const k = { ArrowLeft: 'prev', ArrowRight: 'next', Home: 'first', End: 'last' }[e.key];
        if (k) { e.preventDefault(); this.go(k); }
      });
    }
    // True when the board shows the game as it stands (moves are only allowed then)
    get live() { return this.ply === null; }

    // The game changed (or was refreshed). A new move always brings you back to the live position.
    set(chess, times) {
      const hist = chess.history({ verbose: true });
      const same = hist.length === this.hist.length && hist.every((m, i) => m.san === this.hist[i].san);
      this.chess = chess; this.hist = hist; this.times = times || [];
      if (!same) { this.stop(); this.ply = null; }
      this.list(); this.draw();
    }
    // Who won by checkmate or on time ('w' or 'b'), otherwise null: the last position then shows the two icons
    finish(winner) { this.winner = winner || null; this.board.setEnd(this.chess && this.at === this.hist.length ? this.winner : null); }
    list() {
      const max = Math.max(4000, ...this.times), h = this.hist;
      const cell = i => h[i] ? `<button type="button" class="gx-mv" data-ply="${i + 1}">${sanHTML(h[i].san, i % 2)}</button>` : '<span></span>';
      const time = (i, c) => h[i] && this.times[i] != null
        ? `<span class="gx-t ${c}"><i style="width:${Math.max(2, Math.round(this.times[i] / max * 26))}px"></i>${secs(this.times[i])}</span>` : '';
      let html = '';
      for (let i = 0; i < h.length; i += 2) {
        html += `<li><span class="mn">${i / 2 + 1}.</span>${cell(i)}${cell(i + 1)}<span class="gx-times">${time(i, 'w')}${time(i + 1, 'b')}</span></li>`;
      }
      this.moves.innerHTML = html;
    }
    draw() {
      const n = this.hist.length, at = this.live ? n : this.ply, last = this.hist[at - 1];
      const pos = this.live ? this.chess : new this.Chess(at ? last.after : this.hist[0].before);
      // Skip identical redraws, so a background refresh doesn't drop the piece you've picked up
      const key = pos.fen() + (last ? last.from + last.to : '') + this.live;
      if (key !== this.drawn || (this.live && this.board.chess !== this.chess)) {
        // One move on or back: the piece glides there. Quick, and the board can be used meanwhile
        const back = this.hist[at];
        if (key !== this.drawn && this.at === at - 1) this.board.anim = { ...moveGlide(last), ms: 170 };
        else if (this.at === at + 1 && back) this.board.anim = { ...moveGlide(back, true), ms: 170 };
        this.drawn = key; this.at = at;
        this.board.set(pos, last ? moveSquares(last) : null);
      }
      this.board.setEnd(at === n ? this.winner : null);
      this.moves.querySelectorAll('.on').forEach(b => b.classList.remove('on'));
      const cur = this.moves.querySelector(`[data-ply="${at}"]`);
      if (cur) {
        cur.classList.add('on');
        const li = cur.parentElement, box = this.moves;
        if (box.scrollWidth > box.clientWidth + 2) {   // one line of moves (phones)
          const a = box.getBoundingClientRect(), b = cur.getBoundingClientRect(); box.scrollLeft += b.left - a.left - (box.clientWidth - b.width) / 2;
        }
        const top = li.offsetTop - box.offsetTop;
        if (this.live) box.scrollTop = box.scrollHeight;
        else if (top < box.scrollTop || top + li.offsetHeight > box.scrollTop + box.clientHeight) box.scrollTop = top - box.clientHeight / 2;
      }
      const btn = k => this.nav.querySelector(`[data-nav="${k}"]`);
      btn('first').disabled = btn('prev').disabled = at === 0;
      btn('next').disabled = btn('last').disabled = at === n;
      btn('play').disabled = n === 0;
      if (this.onDraw) this.onDraw();
    }
    show(ply) {
      ply = Math.max(0, Math.min(this.hist.length, ply));
      this.ply = ply === this.hist.length ? null : ply;
      this.draw();
    }
    go(k) {
      const n = this.hist.length, at = this.live ? n : this.ply;
      if (!n) return;
      if (k === 'play') return this.timer ? this.stop() : this.start(at);
      this.stop();
      this.show(k === 'first' ? 0 : k === 'last' ? n : at + (k === 'prev' ? -1 : 1));
    }
    start(at) {
      if (at === this.hist.length) this.show(0);
      this.nav.querySelector('[data-nav="play"]').innerHTML = PAUSE;
      this.timer = setInterval(() => {
        this.show(this.ply + 1);
        if (this.live) this.stop(); else playMoveSound(this.hist[this.ply - 1]);
      }, 800);
    }
    stop() {
      if (!this.timer) return;
      clearInterval(this.timer); this.timer = 0;
      this.nav.querySelector('[data-nav="play"]').innerHTML = NAV[2][2];
    }
  }

  // The WON / LOST / DRAW label on a player's clock
  const resultTag = r => r ? `<div class="gx-res ${r}">${{ won: 'Won', lost: 'Lost', draw: 'Draw' }[r]}</div>` : '';

  Object.assign(window, { PlayView, resultTag });
})();
