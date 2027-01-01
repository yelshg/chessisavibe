// Phase A previews only: draws the boards, menu and sample content on the pages in this folder. Not used by the website.
// Board colours and piece sets are the site's real ones: every preview page loads ../board.js first.
const IC = {
  home: '<path d="M4 11.5 12 4.5l8 7M6.5 10v9.5h11V10"/>',
  play: '<path d="M9 20h8M10 20l.8-5.5h4.4L16 20M9.5 14.5h7"/><path d="M11 14.5 9.6 10a3.4 3.4 0 1 1 6.8 0L15 14.5"/>',
  puzzles: '<path d="M5 9h3a2 2 0 1 1 4 0h3v3a2 2 0 1 1 0 4v3H12a2 2 0 1 0-4 0H5v-3a2 2 0 1 0 0-4z"/>',
  learn: '<path d="M3.5 6.5c2.8-1 5.6-.8 8.5 1v12c-2.900-1.800-5.700-2-8.500-1zM20.500 6.500c-2.800-1-5.600-.8-8.500 1v12c2.900-1.800 5.700-2 8.500-1z"/>',
  analysis: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M7.8 12.5l2-2.3 1.7 1.6 2.3-3"/>',
  clubs: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9.5" r="2.5"/><path d="M15.8 14.3a4.6 4.6 0 0 1 5.2 4.700"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>',
  board: '<path d="M4 4h16v16H4zM12 4v16M4 12h16"/>',
  more: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  resign: '<path d="M5 21V4M5 4h12l-2.5 4.5L17 13H5"/>',
  draw: '<path d="M7 19 17 5M5 6.500 7.500 5v6M13.500 15a2.200 2.200 0 1 1 3.800 1.600L13.500 20h5"/>',
  flip: '<path d="M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  first: '<path d="M6 5v14M18 5l-8 7 8 7"/>', prev: '<path d="m15 5-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>', last: '<path d="M18 5v14M6 5l8 7-8 7"/>',
  hint: '<path d="M9 17.5h6M10 21h4M8.500 14.500a6 6 0 1 1 7 0V17h-7z"/>', save: '<path d="M6 4h12v16l-6-4-6 4z"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>', tick: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', fold: '<path d="M4 4v16M20 12H9M13 7l-5 5 5 5"/>', unfold: '<path d="M4 4v16M9 12h11M16 7l5 5-5 5"/>'
};
const icon = k => `<svg class="cv-ic" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const isW = p => p === p.toUpperCase(), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const flags = location.hash.slice(1).split(',');   // #light, #mini, #light,mini

// ---------- The member's board and pieces ----------
// The look comes from board.js. The previews start with one example pair and keep their own choice under their own name,
// so trying colours here never changes the settings saved for the website
const LOOK_KEY = 'cvPreviewLook';
let look = { board: 'walnut', pieces: 'boxwood', coords: true, legal: true, highlight: true };
try { look = { ...look, ...JSON.parse(localStorage.getItem(LOOK_KEY) || '{}') }; } catch {}
const code = p => (isW(p) ? 'w' : 'b') + p.toUpperCase();
const src = (p, set = look.pieces) => { const u = pieceSrc(code(p), set); return /^(data|https?):/.test(u) ? u : '../' + u; };
const man = (p, cls = '', alt = '') => { const u = src(p); return `<img class="${cls}" src="${u}" alt="${alt}" draggable="false"${u.startsWith('http') ? ' onerror="cbPieceFallback(this)"' : ''}>`; };
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
const inkOn = h => lum(h) > .179 ? '#0d0e0f' : '#ffffff';   // whichever reads best on this square
function applyLook() {
  applyBoardPrefs(look);
  const t = BOARD_THEMES[look.board], st = document.documentElement.style;
  st.setProperty('--co-l', inkOn(t.l)); st.setProperty('--co-d', inkOn(t.d));
}
applyLook();

// el: data-fen, and optionally data-last="e2e4", data-files="defgh", data-ranks="87654", data-plain (no letters and numbers)
function grid(el, layer) {
  const last = (el.dataset.last || '').match(/../g) || [], files = [...(el.dataset.files || 'abcdefgh')], ranks = [...(el.dataset.ranks || '87654321')], at = {};
  el.dataset.fen.split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const c of row) if (+c) f += +c; else at['abcdefgh'[f++] + (8 - r)] = c; });
  let h = '';
  ranks.forEach((r, y) => files.forEach((f, x) => {
    const s = f + r, p = at[s], light = ('abcdefgh'.indexOf(f) + +r) % 2 === 0;
    const co = layer || 'plain' in el.dataset ? '' : (x === 0 ? `<i class="co r">${r}</i>` : '') + (y === ranks.length - 1 ? `<i class="co f">${f}</i>` : '');
    const img = p && layer !== 'sq' ? (layer === 'men' ? man(p, 'sh') : '') + man(p, '', `${isW(p) ? 'White' : 'Black'} ${NAMES[p.toLowerCase()]} on ${s}`) : '';
    h += `<span class="${light ? 'l' : 'd'}${last.includes(s) ? ' last' : ''}" data-s="${s}">${co}${img}</span>`;
  }));
  return [h, files.length, ranks.length];
}
function paint(el) {
  if (el.classList.contains('cv-light')) {
    el.innerHTML = ['dim', 'lit', 'men'].map(k => { const [h, c, r] = grid(el, k === 'men' ? 'men' : 'sq'); return `<div class="cv-board ${k}" style="--cols:${c};--rows:${r}">${h}</div>`; }).join('');
    return;
  }
  const [h, c, r] = grid(el);
  el.innerHTML = h; el.style.setProperty('--cols', c); el.style.setProperty('--rows', r);
}
const paintAll = () => { $$('[data-fen]').forEach(paint); $$('[data-men]').forEach(e => e.innerHTML = [...e.dataset.men].map(p => man(p)).join('')); };
paintAll();
$$('[data-ic]').forEach(e => e.insertAdjacentHTML('afterbegin', icon(e.dataset.ic)));

// ---------- The menu ----------
// One list draws the side menu, the closed side menu, the phone bar and the phone's full menu.
// It holds today's features (names and descriptions as in auth.js). A new feature is one more line here
const page = document.body.dataset.page, here = document.body.dataset.sub;
const MENU = [
  { k: 'home', n: 'Home', h: 'home.html' },
  { k: 'play', n: 'Play', h: 'game.html', sub: [['online', 'Play online', 'Get matched or challenge a member', 'game.html'], ['computer', 'Play the computer', 'Eight opponents, or any level', 'opponents.html'], ['tournaments', 'Tournaments', 'Arenas and knockouts', '#']] },
  { k: 'puzzles', n: 'Puzzles', h: '#' },
  { k: 'learn', n: 'Learn', h: 'course.html', sub: [['openings', 'Openings', 'Learn lines for White and Black', 'course.html'], ['endgames', 'Endgames', 'Master the final phase of the game', '#'], ['practice', 'Practice', 'Train real-game situations', '#'], ['review', 'Review your games', 'Learn from your own mistakes', '#']] },
  { k: 'analysis', n: 'Analysis', h: 'analysis.html', sub: [['analysis', 'Analysis board', 'Look into any game or position', 'analysis.html'], ['explorer', 'Opening Explorer', 'What people play, and how it scores', '#'], ['editor', 'Board Editor', 'Create and analyze custom positions', '#']] },
  { k: 'clubs', n: 'Clubs', h: '#' }
];
const TOOLS = [
  { k: 'search', n: 'Search', h: '#' },
  { k: 'board', n: 'Board and pieces', act: 'look' },
  { k: 'user', n: 'Account', h: '#', sub: [['profile', 'Profile', 'Your games, ratings and progress', '#'], ['friends', 'Friends', 'Who is online', '#'], ['messages', 'Messages', 'Talk to other members', '#'], ['notifications', 'Notifications', 'Challenges, requests and news', '#'], ['settings', 'Settings', 'Board, sound, account', '#']] }
];
const root = document.documentElement, rail = document.querySelector('.cv-rail'), phone = document.querySelector('.cv-phone');
const cur = (k, s) => (s ? s === here : k === page && !here) ? ' aria-current="page"' : '';
const subLinks = m => m.sub.map(([k, n, d, h]) => `<a href="${h}"${cur(m.k, k)}><span>${n}</span></a>`).join('');
const NAV_KEY = 'cvPreviewNav'; let navState = ''; try { navState = localStorage.getItem(NAV_KEY) || ''; } catch {}
let mini = flags.includes('mini') || root.dataset.nav === 'mini' || navState === 'mini' || (!navState && innerWidth <= 1160);
function drawRail() {
  root.dataset.nav = mini ? 'mini' : 'open';
  const item = m => {
    const on = m.k === page, body = `${icon(m.k)}<span class="t">${m.n}</span>`, a11y = mini ? ` aria-label="${m.n}"` : '';
    const pop = mini && m.sub ? ' aria-haspopup="true" aria-expanded="false"' : '';
    const main = m.act ? `<button type="button" class="go" data-act="${m.act}"${a11y}>${body}</button>` : `<a class="go" href="${m.h}"${cur(m.k)}${a11y}${pop}>${body}</a>`;
    return `<div class="cv-it${on ? ' on' : ''}" data-k="${m.k}">${main}${m.sub ? `<button type="button" class="cv-exp" aria-expanded="${on}" aria-label="${m.n}: show what is inside">${icon('next')}</button>` : ''}</div>${m.sub ? `<div class="cv-sub1"${on ? '' : ' hidden'}>${subLinks(m)}</div>` : ''}`;
  };
  rail.innerHTML = `<a class="cv-mark" href="home.html" aria-label="Chess Is A Vibe"><img src="../pieces/boxwood/wN.webp" alt=""><span class="t">Chess Is A Vibe</span></a><div class="cv-list">${MENU.map(item).join('')}</div><div class="cv-list">${TOOLS.map(item).join('')}<div class="cv-it" data-k="fold"><button type="button" class="go" data-act="fold" aria-expanded="${!mini}" aria-label="${mini ? 'Expand menu' : 'Collapse menu'}">${icon(mini ? 'unfold' : 'fold')}<span class="t">Collapse menu</span></button></div></div>`;
}
if (rail) {
  rail.dataset.cv = 'dark'; drawRail();
  let fly = null, t = 0;
  const shut = () => { clearTimeout(t); if (!fly) return; const o = rail.querySelector('[aria-expanded="true"][aria-haspopup]'); if (o) o.setAttribute('aria-expanded', 'false'); fly.remove(); fly = null; };
  const open = it => {   // closed menu only: the name, or the sub-menu, beside the picture
    if (!mini) return; clearTimeout(t);
    if (fly && fly.dataset.k === it.dataset.k) return; shut();
    const m = [...MENU, ...TOOLS].find(x => x.k === it.dataset.k) || { n: 'Expand menu' };
    fly = document.createElement('div'); fly.className = 'cv-fly' + (m.sub ? '' : ' tip'); fly.dataset.k = it.dataset.k;
    fly.innerHTML = m.sub ? `<b class="h">${m.n}</b>` + m.sub.map(([k, n, d, h]) => `<a href="${h}"${cur(m.k, k)}><span>${n}<small>${d}</small></span></a>`).join('') : m.n;
    if (m.sub) it.querySelector('.go').setAttribute('aria-expanded', 'true'); else fly.setAttribute('role', 'tooltip');
    it.append(fly);
    const r = it.getBoundingClientRect(); fly.style.top = Math.max(8, Math.min(m.sub ? r.top - 6 : r.top + (r.height - 36) / 2, innerHeight - fly.offsetHeight - 8)) + 'px';
  };
  const later = () => { clearTimeout(t); t = setTimeout(shut, 200); };
  rail.addEventListener('pointerover', e => { const it = e.target.closest('.cv-it'); if (it) open(it); else later(); });
  rail.addEventListener('pointerleave', later);
  rail.addEventListener('focusin', e => { const it = e.target.closest('.cv-it'); if (it && e.target.matches(':focus-visible')) open(it); });
  rail.addEventListener('focusout', e => { if (!rail.contains(e.relatedTarget)) shut(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && fly) { const g = fly.parentElement.querySelector('.go'); shut(); if (rail.contains(document.activeElement)) { g.focus(); shut(); } } });
  rail.addEventListener('click', e => {
    const x = e.target.closest('.cv-exp'); if (x) { const on = x.getAttribute('aria-expanded') !== 'true'; x.setAttribute('aria-expanded', on); x.parentElement.nextElementSibling.hidden = !on; return; }
    if (e.target.closest('[data-act="fold"]')) { shut(); mini = !mini; try { localStorage.setItem(NAV_KEY, mini ? 'mini' : 'open'); } catch {} drawRail(); rail.querySelector('[data-act="fold"]').focus({ focusVisible: false }); dispatchEvent(new Event('resize')); }
  });
}
function sheet(title, html) {
  const d = document.createElement('dialog'); d.className = 'cv-sheet'; d.setAttribute('aria-label', title);
  d.innerHTML = `<header><h2 class="cv-h3">${title}</h2><button type="button" class="cv-tool" data-close aria-label="Close">${icon('close')}</button></header><div>${html}</div>`;
  document.body.append(d); d.showModal();
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  d.addEventListener('close', () => d.remove());
  return d;
}
function fullMenu() {
  const group = m => m.sub ? `<section><h3>${m.n}</h3>${m.sub.map(([k, n, d, h]) => `<a href="${h}"${cur(m.k, k)}>${n}<small>${d}</small></a>`).join('')}</section>` : '';
  const single = [...MENU, ...TOOLS].filter(m => !m.sub);
  const d = sheet('Menu', `<div class="cv-all">${[...MENU, ...TOOLS].map(group).join('')}<section><h3>More</h3>${single.map(m => `<a href="${m.h || '#'}"${m.act ? ` data-act="${m.act}"` : ''}${cur(m.k)}>${m.n}</a>`).join('')}</section></div>`);
  d.addEventListener('click', e => { if (e.target.closest('[data-act="look"]')) { e.preventDefault(); e.stopPropagation(); d.close(); boardSheet(); } });
}
function boardSheet() {
  const pair = (l, r) => `<span class="s">${l}${r}</span>`;
  const d = sheet('Board and pieces', `<p class="cv-small cv-sub">Every board colour and piece set on the site today. Trying them here does not change your saved settings.</p>
    <h3>Board</h3><div class="cv-swatches" data-g="board">${Object.entries(BOARD_THEMES).map(([k, t]) => `<button type="button" data-v="${k}" aria-pressed="${k === look.board}"><span class="s"><i style="background:${t.l}"></i><i style="background:${t.d}"></i></span>${t.label}</button>`).join('')}</div>
    <h3>Pieces</h3><div class="cv-swatches" data-g="pieces">${Object.entries(PIECE_SETS).map(([k, t]) => `<button type="button" data-v="${k}" aria-pressed="${k === look.pieces}"><span class="s" style="background:#8d8f8e">${['N', 'q'].map(p => `<img src="${src(p, k)}" alt="" loading="lazy" onerror="cbPieceFallback(this)">`).join('')}</span>${t.label}</button>`).join('')}</div>
    <h3>Show</h3>${[['coords', 'Letters and numbers'], ['legal', 'Dots for possible moves'], ['highlight', 'Last move']].map(([k, n]) => `<label class="cv-switch">${n}<input type="checkbox" data-o="${k}"${look[k] ? ' checked' : ''}></label>`).join('')}`);
  const save = () => { try { localStorage.setItem(LOOK_KEY, JSON.stringify(look)); } catch {} applyLook(); paintAll(); document.dispatchEvent(new Event('cv-look')); };
  d.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; const g = b.parentElement; look[g.dataset.g] = b.dataset.v; $$('button', g).forEach(x => x.setAttribute('aria-pressed', x === b)); save(); });
  d.addEventListener('change', e => { if (e.target.dataset.o) { look[e.target.dataset.o] = e.target.checked; save(); } });
}
if (phone) phone.innerHTML = MENU.slice(0, 4).map(m => `<a href="${m.h}"${m.k === page ? ' aria-current="page"' : ''}>${icon(m.k)}${m.n}</a>`).join('') + `<button type="button" data-act="menu"${['analysis', 'clubs'].includes(page) ? ' aria-current="true"' : ''} aria-haspopup="dialog">${icon('more')}More</button>`;
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]')?.dataset.act;
  if (a === 'menu') fullMenu(); else if (a === 'look' && !e.target.closest('dialog')) boardSheet();
  const l = e.target.closest('a[href="#"]'); if (l) e.preventDefault();   // pages that are not part of the previews
  // Keep the light theme when moving between previews
  const p = e.target.closest('a[href$=".html"]'); if (p && flags.includes('light')) p.href = p.getAttribute('href') + '#light';
});

// ---------- Opponents ----------
const BOTS = [['pip', 'Ollie', 400, 'Brand-new player', 'Just learned how the knight moves. Very excited about it.'], ['bea', 'Pip', 700, 'Park regular', 'Plays every Saturday in the park and loves trading pieces.'], ['rosa', 'Rosa', 1000, 'Patient teacher', 'A kind club coach. Plays fair, explains everything.'], ['dex', 'Dex', 1300, 'Hype attacker', 'All gas, no brakes. Goes for your king every game.'], ['mei', 'Mei', 1650, 'Calm strategist', 'Quiet, solid and patient. Waits for you to slip.'], ['tariq', 'Tariq', 1950, 'Tactics wizard', 'Loves sharp positions, sacrifices and traps.'], ['viktor', 'Otter', 2250, 'Old master', 'Fifty years of tournaments. Says exactly what he thinks.'], ['nova', 'Nova', 2700, 'The prodigy', 'Nobody knows where Nova learned. Rarely talks, rarely loses.']];
$$('.cv-rank').forEach(r => {
  const pick = !!r.dataset.on;
  r.innerHTML = BOTS.map(([id, n, e]) => {
    const inner = `<span class="face"><img src="../avatars/${id}.webp" alt=""></span>${pick ? `<i class="tick">${icon('tick')}</i>` : ''}<span class="plate"><b>${n}</b><span><span class="cv-hide">rated </span>${e}</span></span>`, on = id === r.dataset.on;
    return pick ? `<button type="button" class="cv-seat" role="radio" data-bot="${id}" aria-checked="${on}" tabindex="${on ? 0 : -1}">${inner}</button>` : `<a class="cv-seat" href="opponents.html">${inner}</a>`;
  }).join('');
});

// ---------- Move grades, evaluation bar and graph (the sample game is in opera.js) ----------
// Names, symbols and colours as in Game Review. w: white symbol, where that reads better
const KINDS = { brilliant: ['Brilliant', '!!', '#1fa89b'], great: ['Great', '!', '#7fa6e6'], book: ['Book', 'B', '#b89a78'], best: ['Best', '★', '#4fae70'], excellent: ['Excellent', '✓', '#6bbf82'], good: ['Good', '✓', '#93bf62'], inaccuracy: ['Inaccuracy', '?!', '#e2b324'], miss: ['Miss', '✕', '#e8798d'], mistake: ['Mistake', '?', '#ec8a2e'], blunder: ['Blunder', '??', '#c9302a', 'w'] };
const LOUD = ['brilliant', 'great', 'inaccuracy', 'miss', 'mistake', 'blunder'];
const mark = (k, cls = '') => `<i class="cv-mark1 ${KINDS[k][3] || ''} ${cls}" style="--k:${KINDS[k][2]}" title="${KINDS[k][0]}">${KINDS[k][1]}</i>`;
const fmt = c => Math.abs(c) > 9000 ? (c > 0 ? '' : '-') + 'M' + (10000 - Math.abs(c)) : (c > 0 ? '+' : '') + (c / 100).toFixed(1);
const share = c => 50 + 48 * Math.tanh(c / 450);
const moveNo = i => i % 2 ? `${(i + 1) / 2}.` : `${i / 2}...`;   // i: position after move i
function graph(el, now, pick) {
  const n = GAME.length - 1, x = i => i / n * 100, y = i => 100 - share(GAME[i].c);
  const show = i => `<div class="now" style="left:${x(i)}%"></div>`;
  el.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon class="w" points="0,100 ${GAME.map((g, i) => `${x(i).toFixed(2)},${y(i).toFixed(1)}`).join(' ')} 100,100"/><path class="mid" d="M0 50H100"/></svg>${now ? show(now) : ''}${GAME.map((g, i) => LOUD.includes(g.k) ? mark(g.k).replace('style="', `style="left:${Math.max(1.5, Math.min(98.5, x(i)))}%;top:${Math.max(12, Math.min(88, y(i)))}%;`) : '').join('')}`;
  if (el.dataset.live) { el._pick = pick; return; }
  el.dataset.live = 1; el._pick = pick;
  const at = e => { const r = el.getBoundingClientRect(); return Math.max(0, Math.min(n, Math.round((e.clientX - r.left) / r.width * n))); };
  const off = () => $$('.at,.cv-tip', el).forEach(q => q.remove());
  el.addEventListener('pointermove', e => { off(); const i = at(e); el.insertAdjacentHTML('beforeend', `<div class="at" style="left:${x(i)}%"></div><span class="cv-tip" style="left:${Math.max(12, Math.min(88, x(i)))}%">${i ? moveNo(i) + GAME[i].s : 'Start'}&ensp;${i === n ? 'Checkmate' : fmt(GAME[i].c)}</span>`); });
  el.addEventListener('pointerleave', off);
  if (pick) { el.style.cursor = 'pointer'; el.addEventListener('click', e => el._pick(at(e))); }
}
