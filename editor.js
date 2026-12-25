// Chess Is A Vibe: the position editor, one component used by editor.html and "Edit position" in analysis.html.
// Works on a Board that is already on the page (board.js) and adds the pieces, tools and FEN field to `el`.
//
//   const ed = new PositionEditor(el, { Chess, board, onChange, onFlip });
//   ed.load(fen)          // null if it worked, otherwise what is wrong with the text
//   ed.setActive(on)      // off: the board belongs to the page again
//   ed.fen, ed.problem    // the position now, and why it can't be played yet (null: it can)
//   onChange({ fen, problem, over })   // after every edit; over: 'checkmate' | 'stalemate' | 'draw' | null
//   PositionEditor.check(fen, Chess)   // the same check for a FEN from anywhere: null, or what is wrong
//
// Any arrangement of pieces is allowed while editing. Pages decide what to offer once `problem` is null.
(function () {
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', EMPTY = '8/8/8/8/8/8/8/8 w - - 0 1';
  const FILES = 'abcdefgh', ORDER = ['P', 'N', 'B', 'R', 'Q', 'K'];
  const NAME = { P: 'pawn', B: 'bishop', N: 'knight', R: 'rook', Q: 'queen', K: 'king' }, SIDE = { w: 'White', b: 'Black' };
  const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IC = {
    move: svg('<path d="M12 3v18M3 12h18M12 3 9.5 5.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5"/>'),
    erase: svg('<path d="m14.5 4.5 5 5-9 9h-5l-2-2z"/><path d="M9 10l5 5M10.5 18.5H20"/>'),
    flip: svg('<path d="M8 20V5M4 9l4-4 4 4M16 4v15M12 15l4 4 4-4"/>'),
    start: svg('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v5h5"/>'),
    clear: svg('<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>'),
    copy: svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>')
  };

  const WORD = { move: 'Move', erase: 'Erase', flip: 'Flip', start: 'Reset', clear: 'Clear', copy: 'Copy' };

  // ---------- FEN ----------
  // → { pos: { e1: 'wK', … }, turn, castle, ep, clock } or { error }
  function parse(text) {
    const [b = '', t = 'w', c = '-', e = '-', half, full] = String(text || '').trim().split(/\s+/), rows = b.split('/'), pos = {};
    if (rows.length !== 8) return { error: 'A FEN needs 8 rows of the board, separated by "/".' };
    for (let r = 0; r < 8; r++) {
      let f = 0;
      for (const ch of rows[r]) {
        if (/[1-8]/.test(ch)) f += +ch;
        else if (/[pnbrqk]/i.test(ch)) { if (f < 8) pos[FILES[f] + (8 - r)] = (ch === ch.toUpperCase() ? 'w' : 'b') + ch.toUpperCase(); f++; }
        else return { error: `"${ch}" isn't a piece. A FEN uses p, n, b, r, q, k and numbers.` };
      }
      if (f !== 8) return { error: `Row ${8 - r} of this FEN has ${f} squares instead of 8.` };
    }
    if (!/^[wb]$/.test(t)) return { error: 'After the board, a FEN needs w or b for the side to move.' };
    if (!/^(-|K?Q?k?q?)$/.test(c)) return { error: 'The castling part of this FEN should be "-" or letters from KQkq.' };
    if (!/^(-|[a-h][36])$/.test(e)) return { error: 'The en passant part of this FEN should be "-" or a square like e3 or d6.' };
    return { pos, turn: t, castle: c === '-' ? '' : c, ep: e, clock: /^\d{1,4}$/.test(half) && /^[1-9]\d{0,3}$/.test(full) ? half + ' ' + full : '0 1' };
  }
  function boardPart(pos) {
    const rows = [];
    for (let r = 8; r >= 1; r--) {
      let s = '', gap = 0;
      for (const f of FILES) {
        const p = pos[f + r];
        if (!p) { gap++; continue; }
        if (gap) { s += gap; gap = 0; }
        s += p[0] === 'w' ? p[1] : p[1].toLowerCase();
      }
      rows.push(s + (gap || ''));
    }
    return rows.join('/');
  }

  // ---------- Can this position be played? ----------
  function check(fen, Chess) {
    const f = parse(fen); if (f.error) return f.error;
    const { pos, turn } = f, all = Object.entries(pos), n = pc => all.filter(([, p]) => p === pc).length;
    const no = ['w', 'b'].filter(c => !n(c + 'K'));
    if (no.length === 2) return 'Add a white king and a black king.';
    if (no.length) return `Add a ${SIDE[no[0]].toLowerCase()} king.`;
    for (const c of ['w', 'b']) {
      const s = SIDE[c];
      if (n(c + 'K') > 1) return `${s} can have only one king.`;
      if (n(c + 'P') > 8) return `${s} has ${n(c + 'P')} pawns. The most is 8.`;
      const total = all.filter(([, p]) => p[0] === c).length;
      if (total > 16) return `${s} has ${total} pieces. The most is 16.`;
    }
    const bad = all.find(([sq, p]) => p[1] === 'P' && /[18]/.test(sq[1]));
    if (bad) return `Pawns can't stand on the first or last row. Move the pawn on ${bad[0]}.`;
    const at = pc => all.find(([, p]) => p === pc)[0], a = at('wK'), b = at('bK');
    if (Math.max(Math.abs(FILES.indexOf(a[0]) - FILES.indexOf(b[0])), Math.abs(a[1] - b[1])) === 1) return 'The kings can\'t stand next to each other.';
    try {
      const other = turn === 'w' ? 'b' : 'w';
      if (new Chess(`${boardPart(pos)} ${other} - - 0 1`).inCheck()) return `${SIDE[other]} is in check, but it's ${SIDE[turn]}'s move. Change who moves, or stop the check.`;
      new Chess(fen);
    } catch { return 'This position isn\'t legal.'; }
    return null;
  }

  class PositionEditor {
    constructor(el, opts) {
      this.el = el; this.o = opts; this.board = opts.board; this.active = false;
      this.tool = 'move'; this.drag = null;
      this.take(parse(START));
      el.classList.add('ed');
      const tool = (k, title) => `<button class="ed-tool" type="button" data-t="${k}" title="${title}">${IC[k]}<span>${WORD[k]}</span></button>`;
      const castle = (k, side, t) => `<label><input type="checkbox" data-c="${k}" aria-label="${side} can castle ${t === 'O-O' ? 'kingside' : 'queenside'}"><span>${t === 'O-O' ? 'Kingside' : 'Queenside'}</span></label>`;
      el.innerHTML = `
        <div class="ed-pal" role="group" aria-label="Pieces: choose one, then click squares, or drag it onto the board. Pieces on the board can be dragged too"></div>
        <div class="ed-row" role="group" aria-label="Tools">
          ${tool('move', 'Move pieces: drag them, or drag them off the board to remove them')}${tool('erase', 'Eraser: click pieces to remove them')}
          ${tool('flip', 'Flip the board')}${tool('start', 'Starting position')}${tool('clear', 'Clear the board')}
        </div>
        <div class="ed-rights">
          <fieldset><legend>White castling</legend>${castle('K', 'White', 'O-O')}${castle('Q', 'White', 'O-O-O')}</fieldset>
          <fieldset><legend>Black castling</legend>${castle('k', 'Black', 'O-O')}${castle('q', 'Black', 'O-O-O')}</fieldset>
          <label>Side to move<select class="ed-turn"><option value="w">White</option><option value="b">Black</option></select></label>
          <label>En passant<select class="ed-ep"></select></label>
        </div>
        <label class="ed-fenlab">FEN (paste one to load it)<span class="ed-fenrow"><input class="ed-fen" spellcheck="false" autocomplete="off" autocapitalize="off">${tool('copy', 'Copy the FEN')}</span></label>
        <p class="ed-msg" role="status"></p>`;
      const q = s => el.querySelector(s);
      this.ui = { pal: q('.ed-pal'), turn: q('.ed-turn'), ep: q('.ed-ep'), fen: q('.ed-fen'), msg: q('.ed-msg'), tools: el.querySelectorAll('[data-t]'), castle: el.querySelectorAll('[data-c]') };
      // A clear sheet over the board catches the mouse and touches while editing
      this.layer = document.createElement('div'); this.layer.className = 'ed-layer'; this.layer.hidden = true;
      this.board.el.parentElement.appendChild(this.layer);
      this.refreshPieces(); this.setTool('move'); this.wire();
    }

    // ---------- State ----------
    take(f) { this.pos = f.pos; this.turn = f.turn; this.castle = f.castle; this.ep = f.ep; this.clock = f.clock; }
    // Castling needs the king and rook on their home squares. What was chosen is remembered while a piece is moved about.
    can(k) { const r = k === 'K' || k === 'Q' ? '1' : '8', c = r === '1' ? 'w' : 'b'; return this.pos['e' + r] === c + 'K' && this.pos[(k.toUpperCase() === 'K' ? 'h' : 'a') + r] === c + 'R'; }
    get rights() { return [...'KQkq'].filter(k => this.castle.includes(k) && this.can(k)).join('') || '-'; }
    // En passant squares: an enemy pawn may just have moved two squares, and a pawn can take it
    epSquares() {
      const [c, foe, at, to, home, d] = this.turn === 'w' ? ['w', 'b', 5, 6, 7] : ['b', 'w', 4, 3, 2], p = this.pos;
      const list = [...FILES].filter((f, i) => p[f + at] === foe + 'P' && !p[f + to] && !p[f + home] && [FILES[i - 1], FILES[i + 1]].some(g => g && p[g + at] === c + 'P')).map(f => f + to);
      return list.filter(sq => {   // not when taking would leave the king in check
        try { return new this.o.Chess(`${boardPart(p)} ${this.turn} - ${sq} 0 1`).moves({ verbose: true }).some(m => m.flags.includes('e') && m.to === sq); } catch { return true; }
      });
    }
    get fen() { return `${boardPart(this.pos)} ${this.turn} ${this.rights} ${this.epSquares().includes(this.ep) ? this.ep : '-'} ${this.clock}`; }
    get problem() { return check(this.fen, this.o.Chess); }
    load(fen) {
      const f = parse(fen); if (f.error) return f.error;
      this.take(f); if (this.active) this.render(); return null;
    }
    setActive(on) {
      this.active = on; this.layer.hidden = !on;
      if (on) this.render(); else this.drop();
    }

    // ---------- Drawing ----------
    refreshPieces() {   // also when another piece set is chosen
      this.ui.pal.innerHTML = ['w', 'b'].map(c => ORDER.map(t => `<button type="button" data-pc="${c + t}" title="${SIDE[c]} ${NAME[t]}" aria-label="${SIDE[c]} ${NAME[t]}" aria-pressed="${this.tool === c + t}">${pieceImg(c + t)}</button>`).join('')).join('');
    }
    setTool(t) {
      this.tool = t;
      this.ui.pal.querySelectorAll('[data-pc]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pc === t));
      this.ui.tools.forEach(b => { if (['move', 'erase'].includes(b.dataset.t)) b.setAttribute('aria-pressed', b.dataset.t === t); });
    }
    drawBoard() {
      const pos = this.pos, one = sq => pos[sq] ? { type: pos[sq][1].toLowerCase(), color: pos[sq][0], square: sq } : null, fen = boardPart(pos), turn = this.turn;
      this.board.set({ board: () => [8, 7, 6, 5, 4, 3, 2, 1].map(r => [...FILES].map(f => one(f + r))), get: one, inCheck: () => false, turn: () => turn, fen: () => fen });
    }
    render() {
      const rights = this.rights, eps = this.epSquares(), fen = this.fen;
      this.ui.turn.value = this.turn;
      this.ui.castle.forEach(i => { i.disabled = !this.can(i.dataset.c); i.checked = rights.includes(i.dataset.c); });
      this.ui.ep.innerHTML = `<option value="-">${eps.length ? 'None' : 'Not possible'}</option>` + eps.map(s => `<option>${s}</option>`).join('');
      this.ui.ep.value = eps.includes(this.ep) ? this.ep : '-'; this.ui.ep.disabled = !eps.length;
      this.ui.fen.value = fen;
      this.drawBoard();
      const problem = this.problem; let over = null, text = problem;
      if (!problem) {
        const c = new this.o.Chess(fen), s = SIDE[this.turn];
        over = c.isCheckmate() ? 'checkmate' : c.isStalemate() ? 'stalemate' : c.isInsufficientMaterial() ? 'draw' : null;
        text = over === 'checkmate' ? `Ready. ${s} is checkmated.` : over === 'stalemate' ? `Ready. ${s} has no legal move: stalemate.` : over === 'draw' ? 'Ready. Neither side has enough pieces to checkmate.' : c.inCheck() ? `Ready. ${s} is in check.` : 'Ready.';
      }
      this.say(text, problem ? 'todo' : 'ok');
      if (this.o.onChange) this.o.onChange({ fen, problem, over });
    }
    say(text, kind) { this.ui.msg.textContent = text; this.ui.msg.className = 'ed-msg ' + kind; }
    edited() { this.clock = '0 1'; this.render(); }   // a changed position starts counting moves again

    // ---------- Editing ----------
    put(sq, pc) {
      if (pc && pc[1] === 'K') for (const s in this.pos) if (this.pos[s] === pc) delete this.pos[s];   // each side has one king: it moves
      if (pc) this.pos[sq] = pc; else delete this.pos[sq];
    }
    ghost(pc, e) {
      const h = document.createElement('div'); h.innerHTML = pieceImg(pc);
      const g = h.firstElementChild; g.className = 'ed-ghost'; g.style.width = g.style.height = this.board.el.getBoundingClientRect().width / 8 + 'px';
      g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px';
      document.body.appendChild(g); return g;
    }
    drop() {   // stop a drag and put the piece back
      const d = this.drag; this.drag = null; if (!d) return;
      if (d.g) d.g.remove();
      if (d.from) { this.pos[d.from] = d.pc; if (this.active) this.render(); }
    }
    wire() {
      const ui = this.ui, at = e => this.board.squareAt(e.clientX, e.clientY);
      this.layer.addEventListener('contextmenu', e => e.preventDefault());
      // On the board: a piece can always be dragged to another square, or off the board to remove it.
      // With a piece chosen, clicking places it (or takes the same piece away), and dragging from an empty square places several.
      // The right button removes
      this.layer.addEventListener('pointerdown', e => {
        const sq = at(e); if (!sq || this.drag) return;
        e.preventDefault();
        if (document.activeElement === ui.fen) ui.fen.blur();
        if (e.button === 2 || e.button === 0 && this.tool === 'erase') { this.drag = { paint: null, id: e.pointerId }; if (this.pos[sq]) { this.put(sq); this.edited(); } return; }
        if (e.button !== 0) return;
        const pc = this.pos[sq];
        if (!pc) { if (this.tool === 'move') return; this.put(sq, this.tool); this.drag = { paint: this.tool, id: e.pointerId }; return this.edited(); }
        delete this.pos[sq]; this.drawBoard();
        this.drag = { pc, from: sq, g: this.ghost(pc, e), id: e.pointerId, click: this.tool !== 'move' };   // click: until it leaves its square
      });
      // From the pieces: choose one; it can also be dragged onto the board
      ui.pal.addEventListener('pointerdown', e => {
        const b = e.target.closest('[data-pc]'); if (!b || e.button !== 0 || this.drag) return;
        e.preventDefault(); this.setTool(b.dataset.pc);
        this.drag = { pc: b.dataset.pc, g: this.ghost(b.dataset.pc, e), id: e.pointerId }; this.drag.g.style.opacity = 0;
      });
      ui.pal.addEventListener('click', e => { const b = e.target.closest('[data-pc]'); if (b) this.setTool(b.dataset.pc); });   // keyboard
      addEventListener('pointermove', e => {
        const d = this.drag; if (!d || e.pointerId !== d.id) return;
        if (d.click && at(e) !== d.from) d.click = false;
        if (d.g) { d.g.style.opacity = 1; d.g.style.left = e.clientX + 'px'; d.g.style.top = e.clientY + 'px'; return; }
        const sq = at(e); if (sq && (this.pos[sq] || null) !== d.paint) { this.put(sq, d.paint); this.edited(); }
      });
      addEventListener('pointerup', e => {
        const d = this.drag; if (!d || e.pointerId !== d.id) return;
        this.drag = null; if (!d.g) return;
        d.g.remove();
        const sq = at(e);
        if (sq && sq === d.from) {
          this.pos[sq] = d.pc; if (!d.click) return this.render();   // put back: nothing changed
          this.put(sq, d.pc === this.tool ? null : this.tool); return this.edited();
        }
        if (sq) this.put(sq, d.pc);
        if (sq || d.from) this.edited();
      });
      addEventListener('pointercancel', e => { if (this.drag && e.pointerId === this.drag.id) this.drop(); });

      this.el.addEventListener('click', e => {
        const b = e.target.closest('[data-t]'); if (!b) return;
        const t = b.dataset.t;
        if (t === 'move' || t === 'erase') this.setTool(t);
        else if (t === 'flip') { this.board.flip(); if (this.o.onFlip) this.o.onFlip(); }
        else if (t === 'copy') this.copy();
        else { this.take(parse(t === 'start' ? START : EMPTY)); if (t === 'start') this.setTool('move'); this.render(); }
      });
      ui.turn.addEventListener('change', () => { this.turn = ui.turn.value; this.ep = '-'; this.edited(); });
      ui.castle.forEach(i => i.addEventListener('change', () => { this.castle = [...'KQkq'].filter(k => k === i.dataset.c ? i.checked : this.castle.includes(k)).join(''); this.edited(); }));
      ui.ep.addEventListener('change', () => { this.ep = ui.ep.value; this.edited(); });
      const read = () => {
        const v = ui.fen.value.trim(); if (!v || v === this.fen) return this.render();
        const bad = this.load(v); if (bad) this.say(bad, 'err');
      };
      ui.fen.addEventListener('change', read);
      ui.fen.addEventListener('paste', () => setTimeout(read));
      ui.fen.addEventListener('focus', () => ui.fen.select());
    }
    async copy() {
      try { await navigator.clipboard.writeText(this.fen); this.say('FEN copied.', 'ok'); }
      catch { this.ui.fen.value = this.fen; this.ui.fen.focus(); this.say('Your browser blocked copying. The FEN is selected: press Ctrl+C.', 'todo'); }
      clearTimeout(this.ct); this.ct = setTimeout(() => { if (this.active && /cop/.test(this.ui.msg.textContent)) this.render(); }, 2500);
    }
  }
  PositionEditor.START = START; PositionEditor.parse = parse; PositionEditor.check = check;
  window.PositionEditor = PositionEditor;
})();
