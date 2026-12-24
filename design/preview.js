// Phase A previews only: draws the boards, menu and sample content on the pages in this folder. Not used by the website.
const IC = {
  home: '<path d="M4 11.5 12 4.5l8 7M6.5 10v9.5h11V10"/>',
  play: '<path d="M9 20h8M10 20l.8-5.5h4.4L16 20M9.5 14.5h7"/><path d="M11 14.5 9.6 10a3.4 3.4 0 1 1 6.8 0L15 14.5"/>',
  puzzles: '<path d="M5 9h3a2 2 0 1 1 4 0h3v3a2 2 0 1 1 0 4v3H12a2 2 0 1 0-4 0H5v-3a2 2 0 1 0 0-4z"/>',
  learn: '<path d="M3.5 6.5c2.8-1 5.6-.8 8.5 1v12c-2.9-1.8-5.7-2-8.5-1zM20.5 6.5c-2.8-1-5.6-.8-8.5 1v12c2.9-1.8 5.7-2 8.5-1z"/>',
  analysis: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M7.8 12.5l2-2.3 1.7 1.6 2.3-3"/>',
  clubs: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9.5" r="2.5"/><path d="M15.8 14.3a4.6 4.6 0 0 1 5.2 4.7"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  board: '<path d="M4 4h16v16H4zM12 4v16M4 12h16"/>',
  more: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/>',
  resign: '<path d="M5 21V4M5 4h12l-2.5 4.5L17 13H5"/>',
  draw: '<path d="M7 19 17 5M5 6.5 7.5 5v6M13.5 15a2.2 2.2 0 1 1 3.8 1.6L13.5 20h5"/>',
  flip: '<path d="M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  first: '<path d="M6 5v14M18 5l-8 7 8 7"/>', prev: '<path d="m15 5-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>', last: '<path d="M18 5v14M6 5l8 7-8 7"/>',
  hint: '<path d="M9 17.5h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0V17h-7z"/>', save: '<path d="M6 4h12v16l-6-4-6 4z"/>'
};
const icon = k => `<svg class="cv-ic" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const isW = p => p === p.toUpperCase();
const src = p => `../pieces/boxwood/${isW(p) ? 'w' : 'b'}${p.toUpperCase()}.webp`;

// el: data-fen, and optionally data-last="e2e4", data-files="defgh", data-ranks="87654", data-plain (no letters and numbers)
function grid(el, layer) {
  const last = (el.dataset.last || '').match(/../g) || [], files = [...(el.dataset.files || 'abcdefgh')], ranks = [...(el.dataset.ranks || '87654321')], at = {};
  el.dataset.fen.split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const c of row) if (+c) f += +c; else at['abcdefgh'[f++] + (8 - r)] = c; });
  let h = '';
  ranks.forEach((r, y) => files.forEach((f, x) => {
    const s = f + r, p = at[s], light = ('abcdefgh'.indexOf(f) + +r) % 2 === 0;
    const co = layer || 'plain' in el.dataset ? '' : (x === 0 ? `<i class="co r">${r}</i>` : '') + (y === ranks.length - 1 ? `<i class="co f">${f}</i>` : '');
    const img = p && layer !== 'sq' ? (layer === 'men' ? `<img class="sh" src="${src(p)}" alt="">` : '') + `<img src="${src(p)}" alt="${isW(p) ? 'White' : 'Black'} ${NAMES[p.toLowerCase()]} on ${s}">` : '';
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
document.querySelectorAll('[data-fen]').forEach(paint);
document.querySelectorAll('[data-ic]').forEach(e => e.insertAdjacentHTML('afterbegin', icon(e.dataset.ic)));

// The menu as proposed for the navigation phase. Here only so the pages look complete
const page = document.body.dataset.page;
const NAV = [['home', 'Home', 'home.html'], ['play', 'Play', 'game.html'], ['puzzles', 'Puzzles', '#'], ['learn', 'Learn', 'course.html'], ['analysis', 'Analysis', 'analysis.html'], ['clubs', 'Clubs', '#']];
const navLink = ([k, n, h]) => `<a href="${h}"${k === page ? ' aria-current="page"' : ''}>${icon(k)}${n}</a>`;
const rail = document.querySelector('.cv-rail'), phone = document.querySelector('.cv-phone');
if (rail) rail.innerHTML = `<a class="cv-mark" href="home.html" aria-label="Chess Is A Vibe"><img src="../pieces/boxwood/wN.webp" alt=""></a>${NAV.map(navLink).join('')}<a class="cv-gap" href="#">${icon('search')}Search</a><a href="#">${icon('board')}Board</a><a href="#">${icon('sound')}Sound</a><a href="#">${icon('user')}Account</a>`;
if (phone) phone.innerHTML = NAV.slice(0, 4).map(navLink).join('') + `<a href="#">${icon('more')}More</a>`;

// Keep the light theme when moving between previews
if (location.hash === '#light') document.querySelectorAll('a[href$=".html"]').forEach(l => l.href += '#light');

const BOTS = [['pip', 'Pip', 400, 'Brand-new player', 'Just learned how the knight moves. Very excited about it.'], ['bea', 'Bea', 700, 'Park regular', 'Plays every Saturday in the park and loves trading pieces.'], ['rosa', 'Rosa', 1000, 'Patient teacher', 'A kind club coach. Plays fair, explains everything.'], ['dex', 'Dex', 1300, 'Hype attacker', 'All gas, no brakes. Goes for your king every game.'], ['mei', 'Mei', 1650, 'Calm strategist', 'Quiet, solid and patient. Waits for you to slip.'], ['tariq', 'Tariq', 1950, 'Tactics wizard', 'Loves sharp positions, sacrifices and traps.'], ['viktor', 'Viktor', 2250, 'Old master', 'Fifty years of tournaments. Says exactly what he thinks.'], ['nova', 'Nova', 2700, 'The prodigy', 'Nobody knows where Nova learned. Rarely talks, rarely loses.']];
document.querySelectorAll('.cv-rank').forEach(r => {
  r.innerHTML = BOTS.map(([id, n, e]) => `<button type="button" class="cv-seat" data-bot="${id}" aria-pressed="${id === r.dataset.on}"><img src="../avatars/${id}.webp" alt=""><span><b>${n}</b>${e}</span></button>`).join('');
});

// Opera Game, Morphy against the Duke of Brunswick and Count Isouard, Paris 1858.
// Evaluations by Stockfish 19 (lite), in hundredths of a pawn from White's side, one for every position
const OPERA = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#'.split(' ');
const EV = [39, 28, 20, 32, 52, 43, 102, 109, 165, 132, 136, 169, 231, 236, 326, 235, 224, 225, 489, 460, 554, 618, 733, 684, 753, 722, 768, 748, 1215, 1119, 9998, 9999, 9999, 9999];
document.querySelectorAll('.cv-graph').forEach(g => {
  const n = EV.length - 1, y = c => 50 - 48 * Math.tanh(c / 450), now = +g.dataset.now;
  const pts = EV.map((c, i) => `${(i / n * 100).toFixed(2)},${y(c).toFixed(1)}`).join(' ');
  g.setAttribute('viewBox', '0 0 100 100'); g.setAttribute('preserveAspectRatio', 'none');
  g.innerHTML = `<rect class="b" width="100" height="100"/><polygon class="w" points="0,100 ${pts} 100,100"/>${now ? `<path class="now" d="M${now / n * 100} 0V100"/>` : ''}`;
});
document.querySelectorAll('[data-opera]').forEach(m => {
  const cur = +m.dataset.opera, note = { 18: "Morphy gives a knight to open lines while Black's king is still in the middle." };
  let h = '';
  for (let i = 0; i < OPERA.length; i += 2) {
    h += `<i>${i / 2 + 1}</i>` + [i, i + 1].map(k => `<b class="${k === cur ? 'cur' : ''}">${OPERA[k] || ''}</b>`).join('');
    if (note[i]) h += `<p>${note[i]}</p>`;
  }
  m.innerHTML = h;
});
