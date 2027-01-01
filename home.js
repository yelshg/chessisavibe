// The homepage: the position in the first screen, today's puzzle, the course map, and what belongs to a signed-in member.
// Nothing here is made up: every number comes from the member's account, this browser, or the site's own courses.
import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.4.0/dist/esm/chess.js';
import { answer, daily, dayOf, moveOf, readSeen, readStats, score } from './puzzle.js?v=2';

const $ = id => document.getElementById(id), root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const stored = k => { try { return JSON.parse(localStorage.getItem(k)) || null; } catch { return null; } };
const progress = id => stored('learn:' + id) || {};
const many = (n, one, more) => `${n} ${n === 1 ? one : more || one + 's'}`;

$('yr').textContent = new Date().getFullYear();
if (pageQuery().has('deleted')) { $('deletedMsg').classList.add('show'); history.replaceState(null, '', '/'); }

// ---------- First screen ----------
// A small position, standing up, in the member's own board colours and pieces. White mates in one; chess.js knows the rules,
// so every legal move can be played, and any checkmate counts. best: what "Show me" plays;
// its piece is framed. Pieces that matter stand on the right half, clear of the words
(() => {
  const SPOTS = [
    { fen: '6rk/6pp/7N/8/8/8/5PPP/6K1', best: 'h6f7', ask: 'Your knight. One move ends it.', no: 'Not yet. Find a check he cannot run from.' },
    { fen: '7k/6pp/8/5R2/8/8/5PPP/6K1', best: 'f5f8', ask: 'Your rook. His own pawns shut him in.', no: 'Not yet. Look at the row his king is stuck on.' },
    { fen: '7k/7p/5N2/6R1/8/8/5PPP/6K1', best: 'g5g8', ask: 'Your rook, with a knight to help.', no: 'Not yet. The knight can guard more than you think.' },
    { fen: '5rk1/5ppp/7Q/8/4B3/8/5PPP/6K1', best: 'h6h7', ask: 'Your queen, with a bishop behind her.', no: 'Not yet. Where do queen and bishop meet?' },
    { fen: '5r1k/6pp/8/6NQ/8/8/5PPP/6K1', best: 'h5h7', ask: 'Your queen. The knight has her back.', no: 'Not yet. Which square do queen and knight share?' },
    { fen: '5r1k/5p1p/8/6B1/8/6R1/5PPP/6K1', best: 'g5f6', ask: 'Your bishop, with a rook behind it.', no: 'Not yet. Give check, and open the line for the rook.' }
  ];
  const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const hero = $('hero'), world = $('world'), say = $('heroSay'), show = $('heroShow'), next = $('heroNext');
  let i = dayOf() % SPOTS.length, chess, at = null, busy = false, over = false, timer = 0, pieces, drawn = '';
  const xy = s => ['abcdefgh'.indexOf(s[0]) * 12.5, (8 - s[1]) * 12.5], put = s => { const [x, y] = xy(s); return `left:${x}%;top:${y}%`; };
  const man = (code, cls) => pieceImg(code, cls, pieces);
  // Nobody has chosen a board in this browser yet: the club's own wood. Otherwise the member's choice
  function look() {
    const own = localStorage.getItem('boardPrefs'), p = getBoardPrefs(), wood = BOARD_THEMES.walnut;
    pieces = own ? p.pieces : 'boxwood'; drawn = p.board + p.pieces + !!own;
    hero.style.cssText = own ? '' : `--sq-l:${wood.l};--sq-d:${wood.d};--co-l:${coordColors(wood).l};--co-d:${coordColors(wood).d}`;
  }
  function draw() {
    look(); chess = new Chess(SPOTS[i].fen + ' w - - 0 1'); at = null; busy = over = false; clearTimeout(timer); world.classList.remove('won');
    const key = SPOTS[i].best.slice(0, 2), men = chess.board().flat().filter(Boolean);
    const floor = k => `<div class="cv-board ${k}">${Array.from({ length: 64 }, (_, n) => `<span class="${(n % 8 + (n >> 3)) % 2 ? 'd' : 'l'}"></span>`).join('')}</div>`;
    world.innerHTML = `<div class="hm-rim"></div>${floor('hm-dim')}${floor('hm-lit')}` + men.map(p => {
      const s = p.square, code = p.color + p.type.toUpperCase(), inner = man(code, 'low') + man(code, 'up');
      return p.color === 'w' ? `<button type="button" class="hm-m${s === key ? ' hm-key' : ''}" data-s="${s}" style="${put(s)}" aria-label="White ${NAMES[p.type]} on ${s}. Choose it to see its moves" aria-pressed="false">${inner}</button>`
        : `<div class="hm-m${p.type === 'k' ? ' hm-king' : ''}" data-s="${s}" style="${put(s)}">${inner}</div>`;
    }).join('') + '<span id="heroTo"></span>';
    say.textContent = SPOTS[i].ask; show.hidden = false; next.hidden = true;
  }
  const el = s => world.querySelector(`.hm-m[data-s="${s}"]`);
  function choose(s) {
    if (at) { const o = el(at); o.classList.remove('on'); o.setAttribute('aria-pressed', 'false'); }
    at = s; if (s) { el(s).classList.add('on'); el(s).setAttribute('aria-pressed', 'true'); }
    const to = s ? [...new Set(chess.moves({ square: s, verbose: true }).map(m => m.to))] : [];
    $('heroTo').innerHTML = to.map(t => `<button type="button" class="hm-to" data-to="${t}" style="${put(t)}" aria-label="Move to ${t}"></button>`).join('');
    world.querySelectorAll('.hm-take').forEach(e => e.classList.remove('hm-take')); to.forEach(t => { const e = el(t); if (e) e.classList.add('hm-take'); });
    if (s && !to.length) say.textContent = `That ${NAMES[chess.get(s).type]} has no move here.`;
  }
  function move(from, to) {
    if (busy || over) return;
    const m = chess.move({ from, to, promotion: 'q' }), me = el(from), hit = el(to); choose(null); busy = true;
    playMoveSound(m);
    me.classList.remove('hm-hop'); void me.offsetWidth; me.classList.add('hm-hop'); [me.style.left, me.style.top] = xy(to).map(v => v + '%');
    if (hit) setTimeout(() => { hit.hidden = true; }, calm.matches ? 0 : 300);
    if (chess.isCheckmate()) {
      over = true; show.hidden = true;
      timer = setTimeout(() => { world.classList.add('won'); say.textContent = 'Checkmate. Welcome to the club.'; next.hidden = false; if (document.activeElement === document.body || world.contains(document.activeElement)) next.focus({ preventScroll: true, focusVisible: false }); }, calm.matches ? 0 : 520);
      return;
    }
    const text = chess.isStalemate() ? 'Stalemate: he has no move, so it is a draw.' : (chess.inCheck() ? 'Check, but he gets away. ' : '') + SPOTS[i].no;
    timer = setTimeout(() => { chess.undo(); say.textContent = text; [me.style.left, me.style.top] = xy(from).map(v => v + '%'); if (hit) hit.hidden = false; busy = false; }, 850);
  }
  world.addEventListener('click', e => {
    if (busy || over) return;
    // A man standing on a target counts as the target: pressing the piece you take is enough
    const hit = e.target.closest('.hm-m'), to = e.target.closest('.hm-to') || (at && hit && hit.dataset.s !== at && $('heroTo').querySelector(`[data-to="${hit.dataset.s}"]`)); if (to) { const f = at; move(f, to.dataset.to); if (!e.detail) el(f).focus({ preventScroll: true }); return; }
    const b = e.target.closest('button.hm-m'); choose(b && b.dataset.s !== at ? b.dataset.s : null);
    if (b && at && !e.detail) { const first = world.querySelector('.hm-to'); if (first) first.focus({ preventScroll: true }); }   // by keyboard: on to its moves
  });
  world.addEventListener('keydown', e => { if (e.key === 'Escape' && at) { const b = el(at); choose(null); b.focus({ preventScroll: true }); } });
  show.addEventListener('click', () => { const m = moveOf(SPOTS[i].best); move(m.from, m.to); });
  next.addEventListener('click', () => { i = (i + 1) % SPOTS.length; draw(); show.focus({ preventScroll: true, focusVisible: false }); });
  draw();
  // Board or pieces changed in the menu, in another tab or from the account
  new MutationObserver(() => { const p = getBoardPrefs(); if (drawn !== p.board + p.pieces + !!localStorage.getItem('boardPrefs')) draw(); }).observe(root, { attributes: true, attributeFilter: ['style', 'class'] });

  // The camera follows the pointer a little; on phones it tilts as the page scrolls. Nothing runs while nothing moves
  const AT = { x: 64, z: -30 }, now = { ...AT }, goal = { ...AT }; let raf = 0;
  const set = () => { world.style.setProperty('--rx', now.x.toFixed(2) + 'deg'); world.style.setProperty('--rz', now.z.toFixed(2) + 'deg'); };
  const step = () => { let more = false; for (const k in now) { const d = goal[k] - now[k]; now[k] += d * .07; if (Math.abs(d) > .02) more = true; } set(); raf = more ? requestAnimationFrame(step) : 0; };
  const go = () => { if (!raf && !calm.matches) raf = requestAnimationFrame(step); };
  hero.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = hero.getBoundingClientRect(); goal.z = AT.z + ((e.clientX - r.left) / r.width - .5) * 9; goal.x = AT.x - ((e.clientY - r.top) / r.height - .5) * 6; go(); });
  hero.addEventListener('pointerdown', () => Object.assign(goal, now));   // hold still while pressing
  hero.addEventListener('pointerleave', () => { Object.assign(goal, AT); go(); });
  if (matchMedia('(pointer:coarse)').matches) addEventListener('scroll', () => { const t = Math.min(1, scrollY / hero.offsetHeight); goal.x = AT.x - t * 16; goal.z = AT.z + t * 12; if (t < 1) go(); }, { passive: true });
  new IntersectionObserver(([e]) => hero.classList.toggle('away', !e.isIntersecting)).observe(hero);
})();

// ---------- Opponents ----------
$('rank').innerHTML = Object.values(CHARACTERS).map(c => `<a class="cv-seat" href="computer?bot=${c.id}" aria-label="Play ${c.name}, rated ${c.elo}. ${c.title}"><span class="face"><img src="avatars/${c.id}.webp?v=1" alt="" width="256" height="256" loading="lazy" decoding="async"></span><span class="plate"><b>${c.name}</b><span>${c.elo}</span></span></a>`).join('');

// ---------- Today's puzzle ----------
// The same code, results and rating as on the puzzle page. Only the very first try counts
const puzzle = (() => {
  let p = null, sol, chess, me, step = 0, mode = 'wait', counted = false, clean = true, last = null, marks = [], hints = 0, run = 0;
  const board = new Board($('daily'), {
    canMove: c => mode === 'play' && c === me, legal: sq => mode === 'play' ? chess.moves({ square: sq, verbose: true }) : [], onMove: play
  });
  const text = (a, b) => { $('pzText').textContent = a; if (b != null) $('pzSub').textContent = b; };
  const later = (fn, ms) => { const r = run; setTimeout(() => { if (r === run) fn(); }, ms); };
  function draw(anim) {
    if (anim && !calm.matches) board.anim = anim; board.set(chess, last);
    marks.forEach(([sq, ok]) => { const e = $('daily').querySelector(`[data-sq="${sq}"]`); if (e) e.classList.add(ok ? 'pz-ok' : 'pz-bad'); });
  }
  function auto() { const m = chess.move(moveOf(sol[step++])); last = m; draw(m); playMoveSound(m, { mine: m.color === me }); }
  function buttons() { $('pzHint').hidden = mode !== 'play' && mode !== 'wait'; $('pzHint').disabled = mode !== 'play'; $('pzAgain').hidden = $('pzShow').hidden = !['bad', 'done'].includes(mode); $('pzAgain').classList.toggle('main', mode === 'bad'); $('pzShow').hidden = mode !== 'bad'; }
  const side = () => me === 'w' ? 'White' : 'Black', left = () => many(Math.ceil((sol.length - step) / 2), 'move');
  function start(first) {
    run++; chess = new Chess(p[1]); step = 0; last = null; marks = []; clean = true; hints = 0; me = chess.turn() === 'w' ? 'b' : 'w'; mode = 'wait';
    board.setOrientation(me === 'w' ? 'white' : 'black'); board.clearShapes(); draw(); buttons();
    if (first) status(); later(() => { auto(); mode = 'play'; text(`${side()} to move. Find the best ${left()}.`); buttons(); }, first ? 700 : 350);
  }
  // Tried before (here, on the puzzle page or on another device)?
  function status() {
    const seen = readSeen().has(p[0]), missed = readStats().failed.includes(p[0]); counted = seen;
    $('pzSub').textContent = `Rated ${p[3]}. ` + (!seen ? 'A new one every day.' : missed ? 'You have tried this one. Solve it for yourself.' : 'You have solved this one. A new one comes tomorrow.');
  }
  function count(win) {
    if (counted) return ''; counted = true;
    const stats = readStats(), d = score(stats, readSeen(), p, win); if (window.showMine) showMine();
    if (d === null) return 'You have tried this one before, so your puzzle rating stays the same.';
    return `Your puzzle rating: ${stats.r} (${d < 0 ? '−' : '+'}${Math.abs(d)}).`;
  }
  function play({ from, to, promotion }) {
    if (mode !== 'play') return;
    const r = answer(p, step, chess, { from, to, promotion }); if (!r) return;
    last = r.move; board.clearShapes(); playMoveSound(r.move, { as: r.ok ? r.solved ? 'solved' : 'correct' : 'wrong' }); marks = [[to, r.ok]];
    if (!r.ok) { mode = 'bad'; clean = false; draw(); text('Not this one. Try again, or see how it goes.', count(false) || $('pzSub').textContent); return buttons(); }
    step++;
    if (r.solved) { mode = 'done'; draw(); text(chess.isCheckmate() ? 'Checkmate. Solved!' : 'Solved!', (count(clean && !hints) + (r.instead ? ` The main line plays ${r.instead}.` : '') + ' A new one comes tomorrow.').trim()); if (r.instead) $('pzSub').innerHTML = $('pzSub').innerHTML.replace(` ${r.instead}.`, () => ` ${moveNote(r.instead)}.`); return buttons(); }
    marks = []; draw(); mode = 'wait'; text('Good. Keep going.'); buttons();
    later(() => { auto(); mode = 'play'; text(`${side()} to move, ${left()} left.`); buttons(); }, 500);
  }
  $('pzHint').onclick = () => {
    if (mode !== 'play') return; const m = moveOf(sol[step]); hints++;
    const t = count(false); if (t) $('pzSub').textContent = t;
    text(hints === 1 ? 'Look at this piece.' : 'This is the move.'); board.shapes = [{ from: m.from, to: hints === 1 ? m.from : m.to, color: '#3fae5a' }]; board.drawShapes();
  };
  $('pzAgain').onclick = () => { start(); counted = true; };
  $('pzShow').onclick = () => {
    run++; count(false); chess = new Chess(p[1]); step = 0; last = null; marks = []; auto(); mode = 'wait'; text('The solution.'); $('pzAgain').hidden = $('pzShow').hidden = true;
    const go = () => { auto(); if (step < sol.length) return later(go, 800); mode = 'done'; text('That was the solution.'); buttons(); }; later(go, 700);
  };
  daily().then(x => {
    p = x; sol = p[2].split(' '); chess = new Chess(p[1]); me = chess.turn() === 'w' ? 'b' : 'w'; board.setOrientation(me === 'w' ? 'white' : 'black'); draw();
    text(`${side()} to move. Find the best ${many(sol.length / 2, 'move')}.`); status();
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); start(true); } }, { threshold: .4 }); io.observe($('daily'));
  }).catch(() => { text('Today\'s puzzle could not be loaded.', 'Check your connection, or pick one on the puzzle page.'); $('pzHint').hidden = true; });
  return { refresh() { if (p && mode !== 'done' && mode !== 'bad') status(); } };
})();

// ---------- The course map ----------
// courses/map.json: every course's branches and the names of their lines. The member's progress colours it in
let COURSES = null;
const learned = (p, ids) => ids.filter(id => p[id] && p[id].l).length;
const lineIds = c => c.f.flatMap(f => f[2].split(' '));
function current() {   // the course studied last, if any
  if (!COURSES) return null; let best = null;
  for (const c of COURSES) { const p = progress(c.id), t = Math.max(0, ...Object.values(p).map(x => +(x && x.t) || (x && x.l ? 1 : 0))); if (t && (!best || t > best.t)) best = { c, p, t }; }
  return best;
}
const title = c => c.name.startsWith('The ') ? c.name : 'the ' + c.name;
function showLearn() {
  if (!COURSES) return;
  const cur = current(), c = cur ? cur.c : COURSES.find(x => x.id === 'italian-game'), p = cur ? cur.p : {}, ids = lineIds(c), n = learned(p, ids);
  $('lrGo').href = 'course?c=' + c.id; $('lrGo').textContent = (n && n < ids.length ? 'Continue ' : n ? 'Review ' : 'Start ') + title(c);
  $('lrText').textContent = cur ? `${c.name} for ${c.side === 'w' ? 'White' : 'Black'}: ${n} of ${ids.length} lines learned.` : 'Every branch is a reply you will meet. Lines you have learned light up, and you always know what comes next.';
  $('lrBar').hidden = !cur; $('lrBar').firstElementChild.style.width = n / ids.length * 100 + '%';
  const eg = Object.entries(progress('endgames')).filter(([k, v]) => !k.includes('.') && v && v.l).length, pr = Object.values(progress('practice')).filter(v => v && v.l).length;
  $('lrOpen').textContent = `${COURSES.length} courses for White and Black`;
  $('lrEnd').textContent = eg ? `${eg} of 30 lessons completed` : '30 lessons on the positions every player meets';
  $('lrPrac').textContent = pr ? `${pr} of 50 positions solved` : '50 positions with a goal to reach';
  const due = Object.entries(p).filter(([, v]) => v && v.l && window.reviewDue && reviewDue(v)).length;
  $('lrDue').hidden = !due; $('lrDue').href = `course?c=${c.id}&mode=drill`; $('lrDue').textContent = `${many(due, 'line')} to review today`;
  drawMap($('map'), c, p);
}
// Drawn as a route map: thicker where there is more to learn, teal where it is learned, orange for what comes next
function drawMap(el, c, p) {
  let F = c.f.map(([n, m, ids], i) => { const l = ids.split(' '); return { n, m, i, t: l.length, d: learned(p, l) }; });
  const rest = F.length > 10 ? [...F].sort((a, b) => a.t - b.t).slice(0, F.length - 9) : []; F = F.filter(f => !rest.includes(f));
  if (rest.length) F.push({ n: `${rest.length} more branches`, m: '', t: rest.reduce((s, f) => s + f.t, 0), d: rest.reduce((s, f) => s + f.d, 0) });
  const now = F.some(f => f.d) && F.find(f => f.d && f.d < f.t) || F.some(f => f.d) && F.find(f => f.d < f.t) || null; if (now) now.now = true;
  // Branches that begin with the same move share a stem
  const key = f => (/^\d+\.{1,3}[^\s,]+/.exec(f.m) || [''])[0], size = {}; F.forEach(f => { const k = key(f); size[k] = (size[k] || 0) + 1; });
  F.forEach(f => { f.r = size[key(f)] > 1 && key(f) || ''; }); const order = [...new Set(F.map(f => f.r).filter(Boolean)), '']; F.sort((a, b) => order.indexOf(a.r) - order.indexOf(b.r));
  // "Two Knights: ..." three times on one stem: once is enough
  F.forEach(f => { const pre = f.n.split(': ')[0] + ': '; if (f.r && f.n.includes(': ') && F.filter(x => x.r === f.r).every(x => x.n.startsWith(pre))) f.short = f.n.slice(pre.length); });
  const W = el.clientWidth, small = W < 560, row = small ? 46 : 50, H = F.length * row + 14, y = i => 7 + row * (i + .5);
  const G = order.map(r => { const ix = F.map((f, i) => f.r === r ? i : -1).filter(i => i >= 0); return { r, ix, y: ix.reduce((s, i) => s + y(i), 0) / ix.length }; }).filter(g => g.ix.length);
  const x1 = small ? 6 : 14, x2 = small ? 42 : W * .27, x3 = small ? 104 : W * .48, x4 = small ? 128 : W * .55, mid = Math.min(H - 60, G[0].y + (G.length > 1 ? 40 : 0));
  const elbow = (xa, ya, xb, yb) => { const d = Math.min(Math.abs(yb - ya), (xb - xa) * .45), k = Math.sign(yb - ya); return `M${xa} ${ya}V${yb - k * d}L${xa + d} ${yb}H${xb}`; };
  const ln = (d, k, w) => `<path d="${d}" fill="none" stroke="var(--cv-${k})" stroke-width="${w}"/>`, col = f => f.now ? 'next,var(--cv-orange)' : f.d ? 'teal' : 'dust', any = F.some(f => f.d), trunk = any ? 'teal' : 'ivory';
  let s = ln(`M${x1} ${mid}H${x2}`, trunk, small ? 7 : 9);
  G.slice().reverse().forEach(g => { s += ln(elbow(x2, mid, x3, g.y), g.ix.some(i => F[i].d) ? 'teal' : 'dust', 7); });
  G.forEach(g => g.ix.slice().sort((a, b) => (F[a].d > 0) - (F[b].d > 0) || !!F[a].now - !!F[b].now).forEach(i => { s += ln(elbow(x3, g.y, x4, y(i)), col(F[i]), Math.min(8, 2 + F[i].t / 5)); }));
  F.forEach((f, i) => { s += `<rect x="${x4 - 7}" y="${y(i) - 7}" width="14" height="14" fill="var(--cv-${f.d === f.t ? 'teal' : 'ink'})" stroke="var(--cv-${col(f)})" stroke-width="3"/>`; });
  if (!small) { const T = c.t.slice(0, 5); T.forEach((m, i) => { const x = x1 + (x2 - x1 - 26) * (T.length > 1 ? i / (T.length - 1) : .4); s += `<rect x="${x - 6}" y="${mid - 6}" width="12" height="12" fill="var(--cv-ink)" stroke="var(--cv-${trunk})" stroke-width="3"/><text x="${x}" y="${mid + (i % 2 ? 32 : -20)}" text-anchor="${i || T.length < 2 ? 'middle' : 'start'}">${escapeHTML(m)}</text>`; }); }
  el.innerHTML = `<svg width="${W}" height="${H}" aria-hidden="true">${s}${small ? '' : G.filter(g => g.r).map(g => `<text x="${x3 - 8}" y="${g.y - 13}" text-anchor="end">${escapeHTML(g.r)}</text>`).join('')}</svg><ul aria-label="Branches of ${escapeHTML(title(c))}">${F.map((f, i) => `<li style="left:${x4 + 20}px;top:${y(i)}px"${f.now ? ' class="now"' : ''}><b>${escapeHTML(f.short || f.n)}</b><small>${f.now ? 'Next for you, ' : ''}${f.d === f.t ? 'all ' + f.t + ' learned' : f.d ? f.d + ' of ' + f.t : many(f.t, 'line')}</small></li>`).join('')}</ul>`;
  el.style.height = H + 'px'; el.dataset.w = W;
}
const catalogue = fetch('courses/map.json?v=1').then(r => r.json()).then(c => { COURSES = c; showLearn(); }).catch(() => { $('map').hidden = true; });
let wait = 0; new ResizeObserver(() => { if (COURSES && +$('map').dataset.w !== $('map').clientWidth) { clearTimeout(wait); wait = setTimeout(showLearn, 60); } }).observe($('map'));

// ---------- Where a game turned ----------
// Morphy against the Duke of Brunswick and Count Isouard, Paris 1858 (the Opera Game): move, evaluation in hundredths of a
// pawn from White's side (Stockfish 19 lite), and Game Review's grade
(() => {
  const GAME = [["",39,""],["e4",28,"book"],["e5",20,"book"],["Nf3",32,"book"],["d6",52,"book"],["d4",43,"book"],["Bg4",102,"inaccuracy"],["dxe5",109,"best"],["Bxf3",165,"good"],["Qxf3",132,"best"],["dxe5",136,"best"],["Bc4",169,"excellent"],["Nf6",231,"good"],["Qb3",236,"great"],["Qe7",326,"inaccuracy"],["Nc3",235,"inaccuracy"],["c6",224,"best"],["Bg5",225,"best"],["b5",489,"mistake"],["Nxb5",460,"brilliant"],["cxb5",554,"good"],["Bxb5+",618,"best"],["Nbd7",733,"good"],["O-O-O",684,"great"],["Rd8",753,"excellent"],["Rxd7",722,"brilliant"],["Rxd7",768,"excellent"],["Rd1",748,"great"],["Qe6",1215,"good"],["Bxd7+",1119,"best"],["Nxd7",9998,"excellent"],["Qb8+",9999,"brilliant"],["Nxb8",9999,"best"],["Rd8#",9999,"great"]];
  // The same drawings as in studyui.js (move-symbols.svg)
  const KINDS = {
    brilliant: ['Brilliant', '<circle cx="50" cy="50" r="47" fill="#1fa89b" /><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".25"/><path d="M32 25 H68 L81 42 Q83 44 80 47 L53 77 Q50 81 47 77 L20 47 Q17 44 19 42 Z" fill="#ffffff" /><path d="M21 43 H79 M32 26 L50 76 L68 26 M32 26 L50 43 L68 26" fill="none" stroke="#1fa89b" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>'],
    great: ['Great', '<circle cx="50" cy="50" r="47" fill="#7fa6e6" /><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".25"/><path d="M53 20 Q56 17 58 21 L54 43 H72 Q77 43 74 48 L46 80 Q42 84 43 78 L47 56 H29 Q24 56 27 51 Z" fill="#ffffff" />'],
    inaccuracy: ['Inaccuracy', '<circle cx="50" cy="50" r="47" fill="#e2b324" /><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".25"/><path d="M22 35 C22 20 49 20 49 36 C49 48 35 47 35 57" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><circle cx="35" cy="72" r="5.5" fill="#ffffff" /><path d="M65 28 Q65 24 70 24 Q75 24 75 28 L73 56 Q70 61 67 56 Z" fill="#ffffff" /><circle cx="70" cy="72" r="5.5" fill="#ffffff" />'],
    mistake: ['Mistake', '<circle cx="50" cy="50" r="47" fill="#ec8a2e" /><circle cx="50" cy="50" r="44" fill="none" stroke="#ffffff" stroke-width="1.5" opacity=".25"/><path d="M33 35 C33 15 69 15 69 36 C69 50 50 49 50 59" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="75" r="6" fill="#ffffff" />']
  };
  const el = $('graph'), n = GAME.length - 1, x = i => i / n * 100, y = i => 50 - 48 * Math.tanh(GAME[i][1] / 450);
  const no = i => i % 2 ? `${(i + 1) / 2}.` : `${i / 2}...`, num = c => c > 9000 ? 'Forced mate' : (c > 0 ? '+' : '') + (c / 100).toFixed(1);
  el.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon class="w" points="0,100 ${GAME.map((g, i) => `${x(i).toFixed(2)},${y(i).toFixed(1)}`).join(' ')} 100,100"/><path class="mid" d="M0 50H100"/></svg>` +
    GAME.map(([, , k], i) => KINDS[k] ? `<i class="cv-mark1" style="left:${Math.max(1.5, Math.min(98.5, x(i)))}%;top:${Math.max(12, Math.min(88, y(i)))}%;--k:none;outline:0" title="${KINDS[k][0]}"><svg width="18" height="18" viewBox="0 0 100 100" style="background:none;box-shadow:none;width:18px;height:18px" aria-hidden="true">${KINDS[k][1]}</svg></i>` : '').join('');
  const off = () => el.querySelectorAll('.at,.cv-tip').forEach(q => q.remove());
  el.addEventListener('pointermove', e => { off(); const r = el.getBoundingClientRect(), i = Math.max(0, Math.min(n, Math.round((e.clientX - r.left) / r.width * n))); el.insertAdjacentHTML('beforeend', `<div class="at" style="left:${x(i)}%"></div><span class="cv-tip" style="left:${Math.max(14, Math.min(86, x(i)))}%">${i ? no(i) + ' ' + GAME[i][0] : 'Start'}&ensp;${i === n ? 'Checkmate' : num(GAME[i][1])}</span>`); });
  el.addEventListener('pointerleave', off);
  $('graphGo').href = 'review?moves=' + GAME.slice(1).map(g => encodeURIComponent(g[0])).join('.') + '&r=1-0';
})();

// ---------- Members ----------
// Quick game: remember the last time picked
function pickTc(base, inc, keep) {
  if (keep) localStorage.setItem('playTimeControl', JSON.stringify({ base, inc }));
  $('tcs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.base === base && +b.dataset.inc === inc));
  $('tcGo').href = `play?base=${base}&inc=${inc}&go=1`;
}
const readTc = () => { const t = stored('playTimeControl'); pickTc(t && t.base ? t.base : 180, t && t.base ? t.inc || 0 : 0); };
$('tcs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pickTc(+b.dataset.base, +b.dataset.inc, true); });
readTc();

let ME = null, live = [];
const KIND = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', bot: 'Computer' };
const mins = g => `${g.base_seconds >= 60 ? g.base_seconds / 60 : (g.base_seconds / 60).toFixed(1)}+${g.increment_seconds}`;

// The one thing to go on with, and what else is open
function showNext() {
  if (!ME) return;
  const list = [], me = ME.id;
  live.filter(g => g.status === 'active').map(g => ({ g, mine: ((g.moves || []).length % 2 === 0) === (g.white === me) })).sort((a, b) => b.mine - a.mine)
    .forEach(({ g, mine }) => list.push([`Back to your game with ${g.opp}`, 'game?id=' + g.id, mine ? `Your move against ${g.opp}.` : `Your game with ${g.opp} is running.`]));
  const bot = stored('computerGame');
  if (bot && bot.pgn) { const c = CHARACTERS[bot.botId] || charByLevel(bot.level); list.push([`Continue against ${c.name}`, 'computer', `Your game with ${c.name} is waiting.`]); }
  const cur = current(); if (cur) { const ids = lineIds(cur.c), n = learned(cur.p, ids); if (n < ids.length) list.push([`Continue ${title(cur.c)}`, 'course?c=' + cur.c.id, `You know ${n} of ${ids.length} lines of ${title(cur.c)}.`]); }
  if (Object.values(progress('practice')).some(v => v && v.a && !v.l)) list.push(['Continue practice', 'training', 'A practice position is still open.']);
  const top = list[0];
  $('meLead').textContent = top ? top[2] : 'Pick a time and play, or start with today\'s puzzle.';
  $('meGo').hidden = !top; if (top) { $('meGo').textContent = top[0]; $('meGo').href = top[1]; }
  $('tcGo').classList.toggle('main', !top);
  $('meAlso').innerHTML = list.slice(1, 3).map(l => `<a class="cv-link" href="${escapeHTML(l[1])}">${escapeHTML(l[0])}</a>`).join('') + '<a class="cv-link" href="play">More time controls</a><a class="cv-link" href="play?view=friend">Play a friend</a>';
}
// Ratings and puzzles: "not rated yet" until there are enough games
function showMine() {
  if (!ME) return; const u = playerURL(ME.username) + '#stats', s = readStats();
  const stat = (v, n, h) => `<a class="cv-stat" href="${h}"><b>${v}</b><span>${n}</span></a>`;
  $('stats').innerHTML = ['bullet', 'blitz', 'rapid'].map(k => stat((ME['games_' + k] || 0) >= RATED_AFTER ? ME['rating_' + k] : '–', KIND[k] + ((ME['games_' + k] || 0) >= RATED_AFTER ? '' : ', not rated yet'), u)).join('') + stat(s.n ? s.r : '–', s.n ? `Puzzles, ${s.s} of ${s.n} solved` : 'Puzzles, not tried yet', 'puzzles');
}
window.showMine = showMine;

async function loadMember(session, profile) {
  const me = session.user.id; ME = { id: me, username: '', ...profile }; ME.id = me;
  if (profile) { $('meHi').textContent = `Welcome back, ${profile.username}.`; $('meAll').href = playerURL(profile.username) + '#games'; }
  showMine(); showNext();
  const mine = `white.eq.${me},black.eq.${me}`;
  const [open, online, bots, fr] = await Promise.all([
    sb.from('games').select('id, white, black, status, challenger, moves, base_seconds, increment_seconds, rated').or(mine).in('status', ['pending', 'active']).order('created_at', { ascending: false }).limit(20),
    sb.from('games').select('id, white, black, result, time_class, variant, moves, white_accuracy, black_accuracy, ended_at, created_at').or(mine).eq('status', 'finished').order('ended_at', { ascending: false }).limit(8),
    sb.from('bot_games').select('id, level, my_color, result, moves, my_accuracy, created_at').order('created_at', { ascending: false }).limit(8),
    sb.from('friendships').select('requester, addressee').eq('status', 'accepted').or(`requester.eq.${me},addressee.eq.${me}`)
  ]);
  const pals = (fr.data || []).map(f => f.requester === me ? f.addressee : f.requester);
  const ids = [...new Set([...(open.data || []), ...(online.data || [])].flatMap(g => [g.white, g.black]).concat(pals))], ppl = {};
  if (ids.length) { const { data } = await sb.from('profiles').select('id, username, display_name, avatar_url, country, last_seen_at, rating_blitz, games_blitz').in('id', ids); (data || []).forEach(p => ppl[p.id] = p); }
  const nameOf = g => (ppl[g.white === me ? g.black : g.white] || { username: 'a member' }).username;
  live = (open.data || []).map(g => ({ ...g, opp: nameOf(g) })); await catalogue; showNext();

  // The last games, online and against the computer
  const games = [
    ...(online.data || []).map(g => { const w = g.white === me; return { k: g.variant === 'chess960' ? 'chess960' : g.time_class, url: 'review?id=' + g.id, at: g.ended_at || g.created_at, w, r: g.result, opp: nameOf(g), acc: w ? g.white_accuracy : g.black_accuracy, n: (g.moves || []).length }; }),
    ...(bots.data || []).map(g => ({ k: 'bot', url: 'review?bot=' + g.id, at: g.created_at, w: g.my_color === 'w', r: g.result, opp: charByLevel(g.level).name, acc: g.my_accuracy, n: (g.moves || []).length }))
  ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 8);
  const out = g => g.r === '1/2-1/2' ? 'draw' : (g.r === '1-0') === g.w ? 'win' : 'loss';
  $('games').innerHTML = games.length ? `<table class="cv-table hm-games"><thead><tr><th>Result</th><th>Opponent</th><th class="off">Game</th><th class="r off">Moves</th><th class="r">Accuracy</th><th class="r">When</th></tr></thead><tbody>${games.map(g => `<tr data-url="${g.url}"><td class="${out(g)}">${{ win: 'Won', loss: 'Lost', draw: 'Draw' }[out(g)]}</td><td><a href="${g.url}" aria-label="Review the game against ${escapeHTML(g.opp)}">${escapeHTML(g.opp)}</a></td><td class="off">${g.k === 'chess960' ? 'Chess960' : KIND[g.k] || 'Online'}</td><td class="r off">${Math.ceil(g.n / 2)}</td><td class="r">${g.acc == null ? '<span class="cv-sub">Not reviewed</span>' : Number(g.acc).toFixed(1)}</td><td class="r"><small>${timeAgo(g.at)}</small></td></tr>`).join('')}</tbody></table>${games.some(g => g.k === 'bot') ? '<p class="hm-only">Only you can see your games against the computer.</p>' : ''}`
    : '<p class="cv-sub">No games yet. Your finished games will be listed here, each with a review.</p>';

  // The whole line opens the game, in a new tab with Ctrl or the middle button like any link. The name stays a link for keyboards
  const line = e => { const r = e.target.closest('tr[data-url]'); return r && !e.target.closest('a') && (e.ctrlKey || e.metaKey || !String(getSelection())) ? r.dataset.url : ''; };
  $('games').onclick = e => { const u = line(e); if (u) e.ctrlKey || e.metaKey ? window.open(u, '_blank') : location.href = u; };
  $('games').onmousedown = e => { if ((e.ctrlKey || e.metaKey) && line(e)) e.preventDefault(); };   // Firefox would mark the cell
  $('games').onauxclick = e => { const u = e.button === 1 && line(e); if (u) window.open(u, '_blank'); };

  const on = pals.map(id => ppl[id]).filter(isOnline).sort((a, b) => a.username.localeCompare(b.username));
  $('pals').innerHTML = on.length ? on.slice(0, 5).map(f => `<div class="hm-pal">${avatarHTML(f, 36)}<a href="${playerURL(f.username)}">${escapeHTML(f.username)}<small>Blitz ${(f.games_blitz || 0) >= RATED_AFTER ? f.rating_blitz : 'not rated yet'}</small></a><a class="cv-btn small" data-pal="${f.id}" href="play?opponent=${encodeURIComponent(f.username)}">Challenge</a></div>`).join('')
    : `<p class="cv-sub">${pals.length ? 'None of your friends are online right now.' : 'No friends yet. Find members to add and play.'}</p>`;
  // Challenge changes to Watch while the friend is playing
  const shown = on.slice(0, 5), palsLive = async () => {
    const now = await liveGames(shown.map(f => f.id)); if (!now) return;
    shown.forEach(f => { const a = document.querySelector(`[data-pal="${f.id}"]`), g = now[f.id]; if (!a) return; const own = g && [g.white, g.black].includes(me);
      const href = g ? 'game?id=' + g.id : 'play?opponent=' + encodeURIComponent(f.username); if (a.getAttribute('href') === href) return;
      a.href = href; a.innerHTML = g ? '<span class="live-dot" aria-hidden="true"></span>' + (own ? 'Your game' : 'Watch') : 'Challenge'; });
  };
  if (shown.length) { palsLive(); clearInterval(showMine.timer); showMine.timer = setInterval(() => { if (!document.hidden) palsLive(); }, 15000); }
}
addEventListener('accountsync', e => {
  if (e.detail.some(k => k.startsWith('puzzle'))) { puzzle.refresh(); showMine(); }
  if (e.detail.includes('playTimeControl')) readTc();
  if (e.detail.includes('computerGame')) showNext();
});
addEventListener('courseprogress', () => { showLearn(); showNext(); });

const { session, profile } = await getMyProfile();
root.classList.toggle('member', !!session);
if (session) { await accountSync.ready(); readTc(); puzzle.refresh(); showLearn(); loadMember(session, profile).catch(() => { $('games').innerHTML = '<p class="cv-sub">Your games could not be loaded. Check your connection and reload the page.</p>'; $('pals').innerHTML = ''; }); }
// Visitors' games aren't kept: clear the list older versions saved in this browser
else localStorage.removeItem('botGames');
