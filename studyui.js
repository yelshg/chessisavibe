/* Chess Is A Vibe: the parts all analysis pages share (Analysis board, Opening Explorer, Game Review, Board Editor).
   One place for: move grades, the evaluation bar and its words, the evaluation graph, the move list with side lines,
   folding panels, the board size handle, and reading a pasted PGN or FEN. The look is in study.css.
   No engine lives here: pages hand over what their engine found. Load after board.js and editor.js. */
(function () {
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

  // ---------- Move grades: the same names, symbols and colours everywhere. Always a symbol as well as a colour ----------
  const KINDS = {
    brilliant:  { label: 'Brilliant',  color: '#1fa89b', phrase: 'a brilliant move' },
    great:      { label: 'Great',      color: '#7fa6e6', phrase: 'a great move' },
    book:       { label: 'Book',       color: '#b89a78', phrase: 'a book move' },
    best:       { label: 'Best',       color: '#18b94f', phrase: 'the best move' },
    excellent:  { label: 'Excellent',  color: '#55d66b', phrase: 'an excellent move' },
    good:       { label: 'Good',       color: '#93bf62', phrase: 'a good move' },
    inaccuracy: { label: 'Inaccuracy', color: '#e2b324', phrase: 'an inaccuracy' },
    miss:       { label: 'Miss',       color: '#e8798d', phrase: 'a missed chance' },
    mistake:    { label: 'Mistake',    color: '#ec8a2e', phrase: 'a mistake' },
    blunder:    { label: 'Blunder',    color: '#c9302a', phrase: 'a blunder' }
  };
  const LOUD = ['brilliant', 'great', 'inaccuracy', 'miss', 'mistake', 'blunder'];
  const text = (t, size) => c => `<text x="10" y="10.9" fill="${c}" font-size="${size}" font-weight="800" font-family="system-ui,'Segoe UI',Arial,sans-serif" text-anchor="middle" dominant-baseline="middle" letter-spacing="-.4">${t}</text>`;
  // The ten symbols, exactly as in move-symbols.svg (drawn for this site): a field of 100 by 100, colours included
  const GLYPH = {
    brilliant: '<circle cx="50" cy="50" r="47" fill="#1fa89b" /><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".25"/><path d="M32 25 H68 L81 42 Q83 44 80 47 L53 77 Q50 81 47 77 L20 47 Q17 44 19 42 Z" fill="#ffffff" /><path d="M21 43 H79 M32 26 L50 76 L68 26 M32 26 L50 43 L68 26" fill="none" stroke="#1fa89b" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
    great: '<circle cx="50" cy="50" r="47" fill="#7fa6e6" /><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".25"/><path d="M53 20 Q56 17 58 21 L54 43 H72 Q77 43 74 48 L46 80 Q42 84 43 78 L47 56 H29 Q24 56 27 51 Z" fill="#ffffff" />',
    book: '<circle cx="50" cy="50" r="47" fill="#b89a78" /><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".25"/><path d="M47 33 Q35 24 22 28 Q19 29 19 33 V68 Q19 72 23 71 Q36 67 47 75 Z M53 33 Q65 24 78 28 Q81 29 81 33 V68 Q81 72 77 71 Q64 67 53 75 Z" fill="#ffffff" /><path d="M27 40 Q34 38 40 42 M27 50 Q34 48 40 52 M60 42 Q66 38 73 40 M60 52 Q66 48 73 50" fill="none" stroke="#b89a78" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
    best: '<circle cx="50" cy="50" r="47" fill="#18b94f" /><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".25"/><path d="M47.4 19.5 Q50 14.4 52.6 19.5 L60.5 36.9 L79.4 39.3 Q85 40 80.8 44.1 L67.1 57 L70.7 76 Q71.8 81.4 66.9 78.8 L50 69.5 L33.1 78.8 Q28.2 81.4 29.3 76 L32.9 57 L19.2 44.1 Q15 40 20.6 39.3 L39.5 36.9 Z" fill="#ffffff"/><path d="M50 29 L53.9 41.4 L66 44 L55.8 49.7 L53.1 59.8 L50 55 L46.9 59.8 L44.2 49.7 L34 44 L46.1 41.4 Z" fill="#18b94f" opacity=".13"/>',
    excellent: '<circle cx="50" cy="50" r="47" fill="#55d66b" /><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".25"/><path d="M37 44.5 Q43.5 38 46.5 29 L48.5 22.6 Q50 17.4 55.6 20.4 Q61.7 23.8 60.4 32.5 L59.5 39.2 H72.7 Q80.8 39.2 79.8 47.3 L76 67.3 Q74.4 75.8 65.8 75.8 H44.5 Q39.4 75.8 36.5 72.8 Z" fill="#ffffff"/><rect x="20.5" y="42.7" width="12.8" height="33.5" rx="5.5" fill="#ffffff"/><circle cx="26.9" cy="69" r="2" fill="#55d66b"/><path d="M57.8 39.7 H67.7 M40.6 44.5 Q47.3 39.6 49.5 32.5" fill="none" stroke="#55d66b" stroke-width="2.5" stroke-linecap="round" opacity=".35"/>',
    good: '<circle cx="50" cy="50" r="47" fill="#93bf62" /><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".25"/><path d="M25 50 L42 67 L75 34" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>',
    inaccuracy: '<circle cx="50" cy="50" r="47" fill="#e2b324" /><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".25"/><path d="M22 35 C22 20 49 20 49 36 C49 48 35 47 35 57" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="35" cy="72" r="5.5" fill="#ffffff" /><path d="M65 28 Q65 24 70 24 Q75 24 75 28 L73 56 Q70 61 67 56 Z" fill="#ffffff" /><circle cx="70" cy="72" r="5.5" fill="#ffffff" />',
    miss: '<circle cx="50" cy="50" r="47" fill="#e8798d" /><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".25"/><path d="M32 32 L68 68 M68 32 L32 68" fill="none" stroke="#ffffff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>',
    mistake: '<circle cx="50" cy="50" r="47" fill="#ec8a2e" /><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".25"/><path d="M33 35 C33 15 69 15 69 36 C69 50 50 49 50 59" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="75" r="6" fill="#ffffff" />',
    blunder: '<circle cx="50" cy="50" r="47" fill="#c9302a" /><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".25"/><path d="M19 35 C19 20 44 20 44 36 C44 48 32 47 32 57 M56 35 C56 20 81 20 81 36 C81 48 69 47 69 57" fill="none" stroke="#ffffff" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="32" cy="72" r="5.5" fill="#ffffff" /><circle cx="69" cy="72" r="5.5" fill="#ffffff" />'
  };
  for (const k in KINDS) KINDS[k].key = k;
  const INK = '#0d0e0f';
  const disc = (color, glyph) => `<circle cx="10" cy="10" r="9.500" fill="${color}" stroke="${INK}" stroke-opacity=".55"/>${glyph}`;
  const iconBody = K => `<g transform="scale(.2)">${GLYPH[K.key]}</g>`;
  const icon = (K, px, cls = 'rv-ico') => `<svg class="${cls}" width="${px}" height="${px}" viewBox="0 0 20 20" aria-hidden="true">${iconBody(K)}</svg>`;
  // The grade beside a move in a list: the picture, and its name for screen readers
  const mark = (k, px = 18) => k && LOUD.includes(k) ? `${icon(KINDS[k], px, 'rv-ico k-' + k)}<span class="cv-hide">${KINDS[k].label}</span>` : '';
  // On the board: over the top-right corner of a square, partly outside it; at the board's edge it stays whole. board: a Board (board.js)
  function badgeAt(board, sq, body) {
    const [cx, cy] = board.xy(sq), s = .42, x = Math.min(cx + .45, 7.79) - s / 2, y = Math.max(cy - .46, .21) - s / 2;
    return `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 20 20" overflow="visible">${body}</svg>`;
  }
  const legend = () => `<div class="st-leg" role="list" aria-label="What the marks mean">${Object.values(KINDS).map(K => `<span role="listitem">${icon(K, 18)}${K.label}</span>`).join('')}</div>`;

  // ---------- Evaluations: { cp, mate } from White's side ----------
  const winPct = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);   // White's winning chances
  const fmt = (e, digits = 1) => !e ? '' : e.mate === 0 ? '#' : e.mate != null ? (e.mate > 0 ? '+M' : '−M') + Math.abs(e.mate) : (+(Math.abs(e.cp) / 100).toFixed(digits) ? e.cp > 0 ? '+' : '−' : '') + (Math.abs(e.cp) / 100).toFixed(digits);   // nearly equal is 0.0, without a sign
  // "+4.6" in words, for people who don't read engine numbers
  function words(e) {
    if (!e) return '';
    const s = e.cp > 0 ? 'White' : 'Black', a = Math.abs(e.cp);
    if (e.mate === 0) return `Checkmate. ${s} won`;
    if (e.mate != null) return `${s} can force checkmate in ${Math.abs(e.mate)}`;
    return a < 50 ? 'The game is level' : a < 150 ? `${s} is a little better` : a < 350 ? `${s} is clearly better` : `${s} is winning`;
  }
  // No value yet for this position: the bar waits where it is, without a number. off: there is nothing to wait for, so back to the middle
  function evalBar(el, e, flipped, off) {
    if (e || off) { slideBar(el, e ? winPct(e.cp) : 50); el.classList.toggle('neg', !!e && e.cp < 0); }
    el.classList.toggle('flipped', !!flipped);
    el.querySelector('span').textContent = fmt(e).replace(/^\+/, '');
    el.setAttribute('aria-label', e ? `Evaluation: ${words(e)}, ${fmt(e)}` : 'Evaluation: not known yet');
  }

  // ---------- The evaluation graph: hover, click, drag, or use the arrow keys ----------
  // new Graph(el, onPick).set([{ e, kind, name }], at): one entry for each position; e is null while it hasn't been checked
  class Graph {
    constructor(el, onPick, fig = moveFig) {
      this.el = el; this.pick = onPick; this.fig = fig; this.pts = []; this.at = 0;
      el.classList.add('cv-graph'); el.tabIndex = 0; el.setAttribute('role', 'slider'); el.setAttribute('aria-label', 'Evaluation graph. Use the arrow keys to go through the moves');
      el.innerHTML = '<div class="g"></div><div class="at" hidden></div><span class="cv-tip" hidden></span>';
      this.g = el.firstChild; this.line = el.children[1]; this.tip = el.children[2];
      const near = e => { const r = el.getBoundingClientRect(); return Math.max(0, Math.min(this.n, Math.round((e.clientX - r.left) / r.width * this.n))); };
      let down = false;
      const choose = i => { if (i !== this.at && this.n) this.pick(i); };
      el.addEventListener('pointerdown', e => { if (e.button) return; down = true; try { el.setPointerCapture(e.pointerId); } catch {} choose(near(e)); });
      el.addEventListener('pointermove', e => { if (!this.n) return; const i = near(e); if (down) choose(i); this.hover(i); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => el.addEventListener(t, e => { down = false; if (e.pointerType !== 'mouse') this.hover(null); }));
      el.addEventListener('pointerleave', () => this.hover(null));
      el.addEventListener('keydown', e => {
        const i = { ArrowLeft: this.at - 1, ArrowRight: this.at + 1, Home: 0, End: this.n }[e.key];
        if (i === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
        e.preventDefault(); e.stopPropagation(); choose(Math.max(0, Math.min(this.n, i)));
      });
    }
    get n() { return this.pts.length - 1; }
    say(i) { const p = this.pts[i]; return p ? `${p.name}${p.e ? ' ' + fmt(p.e) : ', not checked'}${p.kind ? ', ' + KINDS[p.kind].label.toLowerCase() : ''}` : ''; }
    hover(i) {
      const on = i != null && this.pts[i]; this.line.hidden = this.tip.hidden = !on; if (!on) return;
      const x = i / this.n * 100; this.line.style.left = x + '%'; const p = this.pts[i], say = this.say(i); this.tip.textContent = say; if (p.move) this.tip.innerHTML = this.tip.innerHTML.replace(p.move, () => this.fig(p.move));
      const half = this.tip.offsetWidth / 2, w = this.el.clientWidth; this.tip.style.left = Math.max(half, Math.min(w - half, x / 100 * w)) + 'px';
    }
    set(pts, at) {
      this.pts = pts; this.at = at; const n = Math.max(1, this.n), x = i => (i / n * 100).toFixed(2), y = i => (100 - winPct(pts[i].e.cp)).toFixed(2);
      // Only checked positions are drawn: a gap stays a gap
      let runs = [], run = null; pts.forEach((p, i) => { if (!p.e) run = null; else if (run) run.push(i); else runs.push(run = [i]); });
      const half = 50 / n, area = r => r.length > 1 ? `M${x(r[0])} 100${r.map(i => `L${x(i)} ${y(i)}`).join('')}L${x(r[r.length - 1])} 100Z` : `M${(+x(r[0]) - half).toFixed(2)} 100V${y(r[0])}H${(+x(r[0]) + half).toFixed(2)}V100Z`;
      this.g.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="un" d="M0 0H100V100H0Z"/>${runs.map(r => `<path class="bk" d="${r.length > 1 ? `M${x(r[0])} 0V100H${x(r[r.length - 1])}V0Z` : `M${+x(r[0]) - half} 0H${+x(r[0]) + half}V100H${+x(r[0]) - half}Z`}"/>`).join('')}<path class="w" d="${runs.map(area).join('')}"/><path class="mid" d="M0 50H100"/></svg>`
        + `<div class="now" style="left:${x(at)}%"></div>`;
      const el = this.el; el.setAttribute('aria-valuemin', 0); el.setAttribute('aria-valuemax', this.n); el.setAttribute('aria-valuenow', at); el.setAttribute('aria-valuetext', this.say(at));
    }
  }

  // ---------- The move list: the main line in two columns, side lines under the move they replace ----------
  // Nodes: { san, ply (half-moves played, this one included), parent, kids }. o: next(n), fig(san, black), mark(n) → html. A node's note (see readPGN) is shown with it
  // → { html, list }: a button's data-n is its place in list
  function moveList(root, cur, o) {
    const list = [], next = o.next || (n => n.kids[0]), num = n => Math.floor(n.parent.ply / 2) + 1, black = n => n.parent.ply % 2;
    const btn = n => `<button type="button" data-n="${list.push(n) - 1}"${n === cur ? ' class="cur" aria-current="true"' : ''}><span>${o.fig(n.san, black(n))}${n.note && n.note.g ? `<u class="st-sym">${esc(symbols(n.note))}</u>` : ''}</span>${o.mark ? o.mark(n) : ''}</button>`;
    const said = (n, k) => n.note ? spoken(n.note[k]) : '';
    const side = n => {
      let h = '', dots = true;
      for (let first = true; n; n = next(n), first = false) {
        if (said(n, 'b')) { h += `<em>${esc(said(n, 'b'))}</em>`; dots = true; }
        if (!black(n)) h += `<i>${num(n)}.</i>`; else if (dots) h += `<i>${num(n)}…</i>`;
        dots = false; h += btn(n); if (said(n, 'c')) { h += `<em>${esc(said(n, 'c'))}</em>`; dots = true; }
        const alt = first ? [] : n.parent.kids.filter(k => k !== n); if (alt.length) { h += alt.map(v => `<span class="alt">(${side(v)})</span>`).join(''); dots = true; }
      }
      return h;
    };
    const row = t => { if (!t) return; if (half) h += '<b></b>'; half = false; h += `<p class="st-cm">${esc(t)}</p>`; };
    let h = '', half = false; row(said(root, 'c'));
    for (let n = next(root); n; n = next(n)) {
      row(said(n, 'b'));
      if (!black(n)) { h += `<i>${num(n)}</i>${btn(n)}`; half = true; } else { h += (half ? '' : `<i>${num(n)}</i><b>…</b>`) + btn(n); half = false; }
      row(said(n, 'c'));
      const alt = n.parent.kids.filter(k => k !== n);
      if (alt.length) { if (half) h += next(n) ? '<b>…</b>' : '<b></b>'; half = false; h += `<div class="st-var">${alt.map(v => `<div>${side(v)}</div>`).join('')}</div>`; }
    }
    return { html: h + (half ? '<b></b>' : ''), list };
  }
  // Keep the current move in view inside its own list, without moving the page
  function follow(box) {
    const c = box.querySelector('.cur'); if (!c) { if (box.scrollTop) box.scrollTop = 0; return; }
    const t = c.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (t < 4 || t > box.clientHeight - c.offsetHeight - 4) box.scrollTop += t - box.clientHeight / 2 + 20;
  }

  // ---------- Panels that fold away; the choice is remembered ----------
  // <section class="st-fold" data-fold="name"><h2><button>Title<span></span></button></h2><div class="b">…</div></section>
  function folds(el, onChange) {
    const S = store.get('studyFolds');
    el.querySelectorAll('.st-fold').forEach(f => {
      const b = f.querySelector('h2 button'), k = f.dataset.fold, set = on => { f.classList.toggle('shut', !on); f.querySelector('.b').hidden = !on; b.setAttribute('aria-expanded', on); };
      set(S[k] !== 0);
      b.addEventListener('click', () => { const on = f.classList.contains('shut'), s = store.get('studyFolds'); set(on); if (on) delete s[k]; else s[k] = 0; store.set('studyFolds', s); if (onChange) onChange(k, on); });
    });
  }

  // ---------- The handle between board and panel. One board size for the whole site (board.js, "boardSize") ----------
  function split(btn, boardEl) {
    const root = document.documentElement, MIN = 420, width = () => boardEl.getBoundingClientRect().width;
    const apply = px => px ? root.style.setProperty('--bsize', px + 'px') : root.style.removeProperty('--bsize');
    const fit = () => { const v = root.style.getPropertyValue('--bsize'); apply(0); const w = width(); if (v) root.style.setProperty('--bsize', v); return w; };
    const save = px => { try { px ? localStorage.setItem('boardSize', px) : localStorage.removeItem('boardSize'); } catch {} };
    const label = () => { btn.setAttribute('aria-valuenow', Math.round(width())); };
    const size = (px, max) => { px = Math.round(Math.max(Math.min(MIN, max), px)); px = px >= max - 4 ? 0 : px; apply(px); label(); return px; };   // the largest: keep filling the window
    let from = null;
    btn.type = 'button'; btn.setAttribute('role', 'separator'); btn.setAttribute('aria-orientation', 'vertical'); btn.setAttribute('aria-label', 'Board size: use the left and right arrow keys, or Enter for the largest board'); btn.title = 'Drag to resize the board. Double-click for the largest'; label();
    btn.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); btn.setPointerCapture(e.pointerId); btn.classList.add('on'); btn.focus({ preventScroll: true }); from = { x: e.clientX, w: width(), max: fit(), px: null, at: e.clientX - btn.getBoundingClientRect().left }; });
    btn.addEventListener('pointermove', e => { if (!from) return; from.px = size(from.w + e.clientX - from.x, from.max);
      const off = e.clientX - from.at - btn.getBoundingClientRect().left; if (Math.abs(off) > 1) from.px = size(width() + 2 * off, from.max); });   // board and panel stand in the middle: both edges of the board move
    btn.addEventListener('lostpointercapture', () => { if (from && from.px !== null) save(from.px); from = null; btn.classList.remove('on'); });
    btn.addEventListener('dblclick', () => { apply(0); save(0); label(); });
    btn.addEventListener('keydown', e => {
      const d = { ArrowLeft: -24, ArrowRight: 24 }[e.key]; if (!d && e.key !== 'Enter') return;
      e.preventDefault(); e.stopPropagation(); if (d) save(size(width() + d, fit())); else { apply(0); save(0); label(); }
    });
  }

  // ---------- Reading a FEN: only positions that can really be played get through ----------
  // → { fen } or { error }. Castling rights without the king and rook at home are dropped (an engine can't use them)
  // Chess960 (chess960.js): the castling part names the rooks' files. Rights without the king and rook in place are dropped there
  function readFen(fen, Chess) {
    const c = fen.trim().split(/\s+/);
    if (/^(?=.)[A-H]{0,2}[a-h]{0,2}$/.test(c[2] || '')) {
      const bad = PositionEditor.check(c.map((x, i) => i === 2 ? '-' : x).join(' '), Chess); if (bad) return { error: bad };
      try { return { fen: new Chess(c.join(' ')).fen() }; } catch { return { error: "This position isn't legal." }; }
    }
    const bad = PositionEditor.check(fen, Chess); if (bad) return { error: bad };
    const f = PositionEditor.parse(fen), p = f.pos, ok = { K: ['e1', 'wK', 'h1', 'wR'], Q: ['e1', 'wK', 'a1', 'wR'], k: ['e8', 'bK', 'h8', 'bR'], q: ['e8', 'bK', 'a8', 'bR'] };
    const rights = [...f.castle].filter(k => { const [a, x, b, y] = ok[k]; return p[a] === x && p[b] === y; }).join('') || '-';
    try { return { fen: new Chess(`${fen.trim().split(/\s+/)[0]} ${f.turn} ${rights} ${f.ep} ${f.clock}`).fen() }; } catch { return { error: "This position isn't legal." }; }
  }
  // ---------- Reading a PGN: side lines, comments, symbols and header lines included ----------
  // → { fen, white, black, result, tree, note, tags, warn } or { error }
  // tree: a list of [san, note?, ...what can follow], the played move first. note: { b, c, g } = the words before and after
  // the move, and its symbols as PGN numbers ($1 = !). It is left out when there is none, so older saved analyses look the same.
  // tags: the header lines as they were. warn: what could not be kept, in plain words
  const NAG = { '!': 1, '?': 2, '!!': 3, '??': 4, '!?': 5, '?!': 6, '=': 10, '∞': 13, '+=': 14, '=+': 15, '+/=': 14, '=/+': 15, '+/-': 16, '±': 16, '-/+': 17, '∓': 17, '+-': 18, '-+': 19, 'N': 146 };
  const SYMBOL = { 1: '!', 2: '?', 3: '!!', 4: '??', 5: '!?', 6: '?!', 7: '□', 10: '=', 13: '∞', 14: '⩲', 15: '⩱', 16: '±', 17: '∓', 18: '+−', 19: '−+', 22: '⨀', 23: '⨀', 32: '⟳', 33: '⟳', 36: '→', 37: '→', 40: '↑', 41: '↑', 132: '⇆', 133: '⇆', 146: 'N' };
  const symbols = n => n && n.g ? n.g.map(x => SYMBOL[x] || '$' + x).join(' ') : '';
  // Comments can hold commands for programs, such as [%clk 0:05:00]. They are kept, but not shown
  const spoken = t => String(t || '').replace(/\[%[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim();
  const kidsOf = a => a.slice(1).filter(Array.isArray), noteOf = a => a[1] && !Array.isArray(a[1]) && typeof a[1] === 'object' ? a[1] : null;
  // Chess960 games from other sites may write KQkq: the outermost rooks. Here the rooks' files are named
  function rookFiles(fen) {
    const t = fen.trim().split(/\s+/), rows = t[0].split('/').map(r => r.replace(/\d/g, d => '.'.repeat(+d))); if (!/^[KQkq]+$/.test(t[2] || '') || rows.length !== 8) return fen;
    const file = (row, k, r, short) => { const i = row.indexOf(k), j = short ? row.lastIndexOf(r) : row.indexOf(r); return i >= 0 && j >= 0 && (short ? j > i : j < i) ? 'abcdefgh'[j] : ''; };
    const w = (t[2].includes('K') ? file(rows[7], 'K', 'R', true) : '') + (t[2].includes('Q') ? file(rows[7], 'K', 'R', false) : ''), b = (t[2].includes('k') ? file(rows[0], 'k', 'r', true) : '') + (t[2].includes('q') ? file(rows[0], 'k', 'r', false) : '');
    t[2] = w.toUpperCase() + b || '-'; return t.join(' ');
  }
  function readPGN(src, Chess) {
    const H = {}, tags = [], head = /\s*\[\s*(\w+)\s+"((?:\\.|[^"\\])*)"\s*\]/y; let m;
    src = src.replace(/^\uFEFF/, '').replace(/^%.*$/gm, '');
    while ((m = head.exec(src))) { H[m[1]] = m[2].replace(/\\(.)/g, '$1'); if (tags.length < 60 && !/^(FEN|SetUp|Result)$/.test(m[1])) tags.push([m[1].slice(0, 40), H[m[1]].slice(0, 300)]); src = src.slice(head.lastIndex); head.lastIndex = 0; }
    let fen = START; if (H.FEN) { const r = readFen(/960|fischer/i.test(H.Variant || '') ? rookFiles(H.FEN) : H.FEN, Chess); if (r.error) return r; fen = r.fen; }
    const root = { fen, out: [], note: {} }; let cur = root, stack = [], skip = 0, count = 0, result = '', before = '', lost = 0, more = false, long = false;
    const num = f => { const p = f.split(' '); return p[5] + (p[1] === 'w' ? '.' : '...'); };
    const add = (n, k, t) => { if (t) n[k] = n[k] ? n[k] + ' ' + t : t; };
    const symbol = g => { if (cur !== root && !(cur.note.g || (cur.note.g = [])).includes(g) && cur.note.g.length < 8) cur.note.g.push(g); };
    const T = /\{[^}]*\}?|;[^\n]*|\$\d+|[()]|1-0|0-1|1\/2-1\/2|\*|\d+\.+|[^\s(){};]+/g;
    while ((m = T.exec(src))) {
      const t = m[0];
      if (/^\d+\.*$/.test(t)) continue;
      if (/^[{;]/.test(t)) {
        if (skip) continue; const say = t.replace(/^[{;]|\}$/g, '').replace(/\}/g, ')').replace(/\s+/g, ' ').trim();
        if (stack.length && cur.fresh === stack.length) before = (before + ' ' + say).trim(); else add(cur.note, 'c', say);   // the first words of a side line stand before its first move
        continue;
      }
      if (t[0] === '$') { if (!skip) symbol(Math.min(255, +t.slice(1))); continue; }
      if (t === '(') { if (skip) skip++; else if (!cur.up) skip = 1; else { stack.push({ back: cur }); cur = { ...cur.up, fresh: stack.length }; before = ''; } continue; }
      if (t === ')') { if (skip) { if (!--skip && stack.length && stack[stack.length - 1].bad) { cur = stack.pop().back; before = ''; } } else if (stack.length) { cur = stack.pop().back; before = ''; } continue; }
      if (skip) continue;
      if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)) { if (stack.length) continue; result = t; more = /(^|\s)\[\s*\w+\s+"|(^|\s)1\.\s*[a-hNBRQKO]/.test(src.slice(T.lastIndex).replace(/\{[^}]*\}/g, '')); break; }
      if (NAG[t]) { symbol(NAG[t]); continue; }
      const end = (t.match(/[!?]+$/) || [''])[0], san = t.replace(/[!?]+$/, '').replace(/^0-0-0/, 'O-O-O').replace(/^0-0/, 'O-O'); if (!san || /^e\.?p\.?$/.test(san)) continue;
      if (/^\[/.test(san)) { more = true; break; }   // the next game in the same text
      if (++count > 5000) { long = true; break; }
      const c = new Chess(cur.fen); let mv = null; try { mv = c.move(san); } catch {}
      if (!mv) {
        if (!stack.length) return { error: cur === root ? "That doesn't look like a PGN or a FEN." : `The move after ${num(cur.up.fen)} ${cur.out[0]} can't be played: ${san.slice(0, 12)}` };
        stack[stack.length - 1].bad = true; skip = 1; lost++; continue;   // the rest of a side line that can't be played is left out
      }
      const had = (cur.up ? kidsOf(cur.out) : cur.out).find(k => k[0] === mv.san), arr = had || [mv.san, {}];
      if (!had) cur.out.push(arr);
      cur = { fen: c.fen(), out: arr, up: cur, note: arr[1] }; add(cur.note, 'b', before); before = '';
      if (end) symbol(NAG[end] || NAG[end.slice(0, 2)] || 1);
    }
    if (!root.out.length && !H.FEN) return { error: "That doesn't look like a PGN or a FEN." };
    (function tidy(L) { for (const a of L) { if (!Object.keys(a[1]).length) a.splice(1, 1); tidy(kidsOf(a)); } })(root.out);
    const nm = x => x && x !== '?' ? x : ''; if (!/^(1-0|0-1|1\/2-1\/2)$/.test(result)) result = /^(1-0|0-1|1\/2-1\/2)$/.test(H.Result) ? H.Result : '';
    const warn = [];
    if (more) warn.push('The text holds more than one game. Only the first one was opened.');
    if (lost) warn.push(lost === 1 ? 'One side line has a move that can\'t be played. It was left out from there on.' : `${lost} side lines have a move that can't be played. They were left out from there on.`);
    if (long) warn.push('This game has more than 5,000 moves with its side lines. The rest was left out.');
    return { fen, white: nm(H.White), black: nm(H.Black), result, tree: root.out, note: root.note.c ? { c: root.note.c } : null, tags, warn };
  }
  function read(text, Chess) {
    text = String(text || '').trim(); if (!text) return { error: 'Paste a PGN or a FEN first.' };
    if (!/^[1-8pnbrqk]+(\/[1-8pnbrqk]+){3,}(\s|$)/i.test(text)) return readPGN(text, Chess);
    const p = text.split(/\s+/), r = readFen([p[0], p[1] || 'w', p[2] || '-', p[3] || '-', p[4] || '0', p[5] || '1'].join(' '), Chess);
    return r.error ? r : { fen: r.fen, white: '', black: '', result: '', tree: [], tags: [], warn: [] };
  }

  window.StudyUI = { START, esc, KINDS, LOUD, icon, iconBody, disc, glyphText: (t, s, c = INK) => text(t, s)(c), mark, badgeAt, legend, winPct, fmt, words, evalBar, Graph, moveList, follow, folds, split, readFen, readPGN, read, kidsOf, noteOf };
})();
