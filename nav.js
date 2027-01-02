// Chess Is A Vibe: the site's menu, on every page.
// One list (MENU and the two lists under it) draws all of its forms: the open side menu, the closed one with its
// flyouts, the phone's bar and the phone's full menu. To add a feature, add one line to the list, and nothing else:
//   [key, name, what it is for, address, which pages count as "here"]
// List only what exists. Every destination belongs in one place. Styles: design.css (Navigation) and nav.css.
// auth.js tells this file who is signed in (siteNav.account) and how many messages are new (siteNav.badge).
// ---------- Opened as an app (installed, manifest.webmanifest) ----------
// No address bar: the device's own bar above the page is dark like the menu, and the page may use the whole screen. The menu keeps
// clear of the rounded corners by itself (nav.css). Game Review on phones has its own full screen, so the browser keeps the edges free there
window.siteApp = matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: minimal-ui)').matches || navigator.standalone === true;
if (siteApp) {
  document.documentElement.classList.add('app');
  try { window.appOpening = !sessionStorage.getItem('appOpen'); sessionStorage.setItem('appOpen', '1'); } catch {}   // forgotten when the app is closed; for the opening on the home page
  const bar = document.querySelector('meta[name="theme-color"]'), view = document.querySelector('meta[name="viewport"]');
  if (bar) bar.content = '#0d0e0f';
  if (view && !/viewport-fit/.test(view.content) && !/^\/review\b/.test(location.pathname)) { view.content += ', viewport-fit=cover'; document.documentElement.classList.add('app-fit'); }
}

// ---------- The site's colour: orange, or the dark squares of the member's board ("Site colour" in Board and pieces) ----------
// The chosen colour is made lighter or darker, only as far as needed, until text and buttons can be read on each background.
(function () {
  const dec = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), css = c => c.map(v => Math.round(v * 255)).join();
  const lum = c => { const [r, g, b] = c.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const apart = (a, b) => { const x = lum(a) + .05, y = lum(b) + .05; return Math.max(x, y) / Math.min(x, y); };
  const hsl = ([r, g, b]) => { const x = Math.max(r, g, b), n = Math.min(r, g, b), l = (x + n) / 2, d = x - n; if (!d) return [0, 0, l];
    return [(x === r ? (g - b) / d + 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6, d / (1 - Math.abs(2 * l - 1)), l]; };
  const back = ([h, s, l]) => [0, 8, 4].map(n => { const k = (n + h * 2) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); });
  const move = (c, by) => { const [h, s, l] = hsl(c); return back([h, s, Math.max(0, Math.min(1, l + by))]); };
  const until = (c, bg, need, by) => { if (!bg.map) bg = dec(bg); for (let i = 0; i < 100 && apart(c, bg) < need; i++) c = move(c, by); return c; };
  // The piece in the logo, and the one in the app's opening (index.html): their light and shadow, in the board's colour
  const KNIGHT = 'pieces/boxwood/wN.webp', tint = (pic, c) => `{object-position:-999px 0;background:linear-gradient(${c} 0 0),url(${pic}) 50%/contain no-repeat;background-blend-mode:color,normal;-webkit-mask:url(${pic}) 50%/contain no-repeat;mask:url(${pic}) 50%/contain no-repeat}`;
  window.siteColor = function (c) {
    if (c === undefined) try { c = JSON.parse(localStorage.getItem('boardPrefs') || '{}').site; } catch {}
    const on = /^#[0-9a-f]{6}$/i.test(c || ''); let st = document.getElementById('siteColor'); if (!on && !st) return;
    const bar = siteApp ? null : document.querySelector('meta[name="theme-color"]'); if (!on) { st.remove(); if (bar) bar.content = '#fb8b1e'; return; }
    if (!st) { st = document.createElement('style'); st.id = 'siteColor'; document.head.append(st); } else if (st.dataset.c === c) return;
    const f = until(dec(c), '#17191a', 4.5, .01), g = until(f, '#f5f1e8', 2.2, -.01), rgb = x => `rgb(${css(x)})`;
    const text = until(f, '#232628', 4.5, .01), dark = until(dec(c), '#e6e3da', 4.5, -.01);
    // The learning sections, teal with the orange: a deep shade of the same colour, and a pale one for what is learned
    const [h, s] = hsl(dec(c)), deep = (l, m = .45) => back([h, Math.min(s, m), l]), high = deep(.2), study = until(f, high, 4.5, .01);
    const fill = x => `--orange-rgb:${css(x)};--cv-orange:${rgb(x)};--cv-orange-2:${rgb(move(x, .08))};--cv-orange-3:${rgb(move(x, .25))};--accent:${rgb(x)};--accent-2:${rgb(x)};--grad:${rgb(x)};--toast-btn:${rgb(x)};--cv-on-orange:#0d0e0f;--cv-on-orange-2:#383c3f;--accent-ink:#0d0e0f;`;
    st.dataset.c = c; if (bar) bar.content = rgb(f);
    st.textContent = `:root{${fill(f)}--accent-soft:rgba(${css(f)},.14);--accent-text:${rgb(text)}}
html[data-theme="light"]{${fill(g)}--accent-soft:rgba(${css(g)},.16);--accent-text:${rgb(dark)}}
:root,[data-cv="dark"],html[data-theme="light"] [data-cv="turn"]{--cv-accent:${rgb(text)}}
html[data-theme="light"],[data-cv="paper"],html:not([data-theme="light"]) [data-cv="turn"]{--cv-accent:${rgb(dark)}}
[data-cv="study"],html[data-theme="light"] [data-cv="study"]{--cv-ink:${rgb(deep(.125))};--cv-panel:${rgb(deep(.16))};--cv-raised:${rgb(high)};--cv-line:${rgb(deep(.31, .3))};--cv-sand:${rgb(deep(.8, .2))};--cv-dust:${rgb(until(deep(.66, .16), high, 4.5, .01))};--cv-teal:${rgb(deep(.86, .6))};--cv-done:${rgb(deep(.25))};--cv-next:${s < .22 ? '#f4eee3' : rgb(study)};--cv-accent:${rgb(study)}}
.cv-mark img,.hm-mark img${tint(KNIGHT, rgb(f))}
.ap-n img${tint('app-knight.webp', rgb(f))}
.ap-open{--ap-d:${c};--ap-l:${rgb(deep(.84, .6))}}`;   // a grey board: what comes next in ivory, or it would be the darkest line
  };
  siteColor();
  addEventListener('storage', e => { if (e.key === 'boardPrefs' && !window.applyBoardPrefs) siteColor(); });
  addEventListener('pageshow', e => { if (e.persisted) window.applyBoardPrefs ? applyBoardPrefs() : siteColor(); });   // Back can bring up a page in the old colour
})();

(function () {
  const IC = {
    help: '<circle cx="12" cy="12" r="8.500"/><path d="M9.600 9.700a2.500 2.500 0 1 1 3.700 2.200c-.9.500-1.300 1-1.300 1.900M12 16.800v.01"/>',
    home: '<path d="M4 11.5 12 4.5l8 7M6.5 10v9.5h11V10"/>',
    dashboard: '<path d="M4 20h16M6.5 16.500v-4M11 16.500V6M15.500 16.500V9.500M19.500 16.500v-5"/>',
    play: '<path d="M9 20h8M10 20l.8-5.5h4.4L16 20M9.5 14.5h7"/><path d="M11 14.5 9.6 10a3.4 3.4 0 1 1 6.8 0L15 14.5"/>',
    watch: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
    puzzles: '<path d="M5 9h3a2 2 0 1 1 4 0h3v3a2 2 0 1 1 0 4v3H12a2 2 0 1 0-4 0H5v-3a2 2 0 1 0 0-4z"/>',
    learn: '<path d="M3.5 6.5c2.8-1 5.6-.8 8.500 1v12c-2.900-1.800-5.700-2-8.500-1zM20.500 6.500c-2.800-1-5.600-.8-8.500 1v12c2.900-1.800 5.700-2 8.500-1z"/>',
    analysis: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M7.8 12.5l2-2.3 1.7 1.6 2.3-3"/>',
    clubs: '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9.5" r="2.5"/><path d="M15.8 14.3a4.6 4.6 0 0 1 5.2 4.7"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    board: '<path d="M4 4h16v16H4zM12 4v16M4 12h16"/>',
    friends: '<circle cx="10" cy="8.5" r="3.4"/><path d="M4 20a6 6 0 0 1 12 0M18.500 8v6M15.500 11h6"/>',
    messages: '<path d="M4 5.5h16v11H10l-4.500 3.500v-3.500H4z"/>',
    notifications: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15z"/><path d="M10 20.500a2 2 0 0 0 4 0"/>',
    user: '<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    login: '<path d="M10 4H5.500v16H10M14 16l4-4-4-4M18 12H9"/>',
    share: '<path d="M12 14V3.500M8.500 7 12 3.500 15.500 7M8 10.500H5.500v10h13v-10H16"/>', dots: '<path d="M12 5.500v.01M12 12v.01M12 18.500v.01" stroke-width="3"/>',
    more: '<path d="M4 7h16M4 12h16M4 17h16"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>', next: '<path d="m9 5 7 7-7 7"/>',
    fold: '<path d="M4 4v16M20 12H9M13 7l-5 5 5 5"/>', unfold: '<path d="M4 4v16M9 12h11M16 7l5 5-5 5"/>',
    // Small signs used on the pages: siteNav.sign('trophy'), or <span data-ic="trophy"></span> in the page itself
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 5.500H4.500a3.500 3.500 0 0 0 3.700 4M16 5.500h3.500a3.500 3.500 0 0 1-3.700 4M12 13v4M8 20h8M9.500 17h5"/>',
    bolt: '<path d="M13 3 5.500 13.500H12L11 21l7.500-10.500H12z"/>', flame: '<path d="M12 3c.8 3.600 5.500 5.600 5.500 10.500a5.500 5.500 0 0 1-11 0c0-2 .9-3.400 2-4.500.4 1.600 1.200 2.300 2 2.500C10.200 8.300 10.500 5.500 12 3z"/>',
    lock: '<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>', key: '<circle cx="8" cy="15.500" r="4"/><path d="m11 12.500 8.500-8.500M16 7.500l3 3"/>',
    place: '<path d="M12 21s-6.500-6.200-6.500-11a6.500 6.500 0 0 1 13 0C18.500 14.800 12 21 12 21z"/><circle cx="12" cy="10" r="2.300"/>',
    pin: '<path d="M9 4h6M10 4v6l-3 4h10l-3-4V4M12 14v6"/>', flag: '<path d="M6 21V4M6 5h12l-2.500 4L18 13H6"/>', pause: '<path d="M9 5.500v13M15 5.500v13"/>',
    check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', pencil: '<path d="M5 19l1-4L16 5l3 3L9 18z"/>', note: '<path d="M10 17.500V5l8-1.500V16"/><circle cx="7.500" cy="17.500" r="2.500"/><circle cx="15.500" cy="16" r="2.500"/>',
    // The phone's full menu: a picture for every line
    bot: '<path d="M5 9h14v9.500H5zM12 9V5.500M9.500 13.200v.6M14.500 13.200v.6M3 12.500v3M21 12.500v3"/><circle cx="12" cy="4.500" r="1"/>', crown: '<path d="M5 18.500h14M5.500 15.500 4 7.500l4.500 3L12 5l3.500 5.500 4.500-3-1.500 8z"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.500"/><path d="M12 12v.01"/>', again: '<path d="M4.500 12a7.500 7.500 0 1 0 2.500-5.600M4.500 4v4h4M12 8v4.500l3 1.800"/>',
    compass: '<circle cx="12" cy="12" r="8.500"/><path d="m15.500 8.500-2 5-5 2 2-5z"/>', shield: '<path d="M12 3.500 5 6v5.500c0 4.500 3 7.500 7 9 4-1.500 7-4.500 7-9V6z"/><path d="m9 12 2.200 2.200L15 10"/>',
    volume: '<path d="M4 9.500h3.500L12 5.500v13l-4.500-4H4zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/>', install: '<path d="M12 4v11M8 11.500l4 4 4-4M5 19.500h14"/>', info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11.500v5M12 8v.01"/>',
    out: '<path d="M14 4h4.500v16H14M8 16l-4-4 4-4M4.500 12H14"/>',
    half: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>'
  };
  const ROW_IC = { online: 'play', computer: 'bot', tournaments: 'trophy', learnhome: 'learn', openings: 'learn', endgames: 'crown', practice: 'target', review: 'again', analysisboard: 'analysis', explorer: 'compass', editor: 'pencil', me: 'user', sounds: 'volume', theme: 'half', fairplay: 'shield', about: 'info', logout: 'out' };
  const icon = k => `<svg class="cv-ic" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
  const sign = k => icon(k).replace('cv-ic', 'cv-ic sign');
  const signs = () => document.querySelectorAll('[data-ic]:empty').forEach(e => { e.innerHTML = sign(e.dataset.ic); });
  signs(); document.addEventListener('DOMContentLoaded', signs);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- The list ----------
  // own: a line of its own in the phone's full menu, straight to its page. bar: also in the phone's bar, leading to that address.
  const MENU = [
    { k: 'home', n: 'Home', h: '/', on: /^index$/, bar: '/' },
    { k: 'dashboard', n: 'Dashboard', h: 'dashboard', on: /^dashboard$/, admin: true, d: 'How the site is doing' },   // only the site admin sees it; the database checks too
    { k: 'play', n: 'Play', bar: 'play', sub: [
      ['online', 'Play online', 'Get matched or challenge a member', 'play', /^(play|game)$/],
      ['computer', 'Play the computer', 'Eight opponents, or any level', 'computer', /^computer$/],
      ['tournaments', 'Tournaments', 'Arenas and knockouts', 'tournaments', /^(tournaments?|events?)$/]
    ] },
    { k: 'watch', n: 'Watch', h: 'watch', on: /^watch$/, own: true, d: 'Live games between members' },
    { k: 'puzzles', n: 'Puzzles', h: 'puzzles', on: /^puzzles$/, bar: 'puzzles' },
    { k: 'learn', n: 'Learn', bar: 'learn', sub: [
      ['learnhome', 'Overview', 'Everything you can study', 'learn', /^learn$/],
      ['openings', 'Openings', 'Learn lines for White and Black', 'openings', /^(openings|course)$/],
      ['endgames', 'Endgames', 'Master the final phase of the game', 'endgames', /^endgames?$/],
      ['practice', 'Practice', 'Train real-game situations', 'training', /^(training|practice)$/],
      ['review', 'Review your games', 'Learn from your own mistakes', 'saved', /^(saved|review)$/]
    ] },
    { k: 'analysis', n: 'Analysis', sub: [
      ['analysisboard', 'Analysis board', 'Look into any game or position', 'analysis', /^analysis$/],
      ['explorer', 'Opening Explorer', 'What people play, and how it scores', 'explorer', /^explorer$/],
      ['editor', 'Board Editor', 'Create and analyze custom positions', 'editor', /^editor$/]
    ] },
    { k: 'clubs', n: 'Clubs', h: 'clubs', on: /^clubs?$/ }
  ];
  const menu = () => MENU.filter(m => !m.admin || who.admin);
  const FIND = { k: 'search', n: 'Search members', act: 'search' }, LOOK = { k: 'board', n: 'Board and pieces', act: 'look' }, HELP = { k: 'help', n: 'Help and support', act: 'help', h: 'help/', on: /^help$/ };
  const SETTINGS = ['settings', 'Settings', 'Board, appearance, profile', 'profile', /^profile$/], SOUNDS = ['sounds', 'Sounds', 'Packs and volume', null, /^sounds$/, 'sound'];
  const themeLine = () => ['theme', document.documentElement.dataset.theme === 'light' ? 'Dark mode' : 'Light mode', 'Change how the site looks', null, null, 'theme'];
  // Not inside the app itself. It never asks by itself: only this line does
  const APP = siteApp ? [] : [['install', 'Install the app', 'On your phone or computer', null, null, 'install']];
  function tools() {
    if (!who.in) return [FIND, LOOK, HELP,
      { k: 'settings', n: 'Settings', sub: [[...SETTINGS.slice(0, 1), 'All settings', ...SETTINGS.slice(2)], SOUNDS, themeLine(), ...APP, ['fairplay', 'Fair play', 'The rules, and how we check them', 'fairplay', /^fairplay$/], ['about', 'About the club', 'Who we are', '/#about', null]] },
      { k: 'login', n: 'Log in or sign up', short: 'Log in', h: 'account', on: /^account$/, cls: 'join' }];
    return [FIND, LOOK,
      { k: 'inbox', row: [['help', 'Help and support', 'Ask a question', 'help/', /^help$/, 'help'], ['friends', 'Friends', 'Who is online', 'friends', /^friends$/], ['messages', 'Messages', 'Talk to other members', 'messages', /^messages$/], ['notifications', 'Notifications', 'Requests and club news', 'notifications', /^notifications$/]] },
      { k: 'account', n: who.name || 'Account', group: 'Account', sub: [
        ['me', 'My profile', 'Your games, ratings and progress', who.name ? 'player?u=' + encodeURIComponent(who.name) : 'profile', null],
        SETTINGS, SOUNDS, themeLine(), ...APP,
        ['fairplay', 'Fair play', who.admin ? 'The rules, and reports for admins' : 'The rules, and how we check them', 'fairplay', /^fairplay$/],
        ['logout', 'Log out', '', null, null, 'logout']] }];
  }

  // ---------- Where am I ----------
  // This page's name without ".html" ("play", "index" for the home page). Works for /play, /play.html and /
  const pageOf = href => (String(href).replace(/^\w+:\/\/[^/]+/, '').split(/[?#]/)[0].split('/').filter(Boolean)[0] || '').toLowerCase().replace(/\.html$/, '') || 'index';
  const PAGE = pageOf(location.pathname);
  const myPage = () => PAGE === 'player' && who.name && (pageQuery().get('u') || who.name).toLowerCase() === who.name.toLowerCase();
  const isHere = s => s[0] === 'me' ? !!myPage() : !!(s[4] && s[4].test(PAGE));
  const holdsHere = m => m.sub ? m.sub.some(isHere) : m.row ? m.row.some(isHere) : !!(m.on && m.on.test(PAGE));
  const exact = h => h && pageOf(h) === PAGE;
  const CUR = (on, h) => on ? ` aria-current="${exact(h) ? 'page' : 'true'}"` : '';   // "page": this very page; "true": a page inside it

  // ---------- What is remembered ----------
  const root = document.documentElement, header = document.querySelector('header.site-nav');
  if (!header) return;
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  // Signed in or not is known before the page draws, from the saved session; auth.js fills in the rest
  const who = { in: false, name: '', html: '', admin: false }, count = { messages: 0, notifications: 0 };
  try { who.in = Object.keys(localStorage).some(k => /^sb-.*-auth-token$/.test(k) && localStorage.getItem(k)); } catch {}
  const narrow = matchMedia('(max-width:1160px)');   // here the open menu lies over the page, for a moment only
  let wantMini = get('navMini') === '1', peek = false;
  const mini = () => narrow.matches ? !peek : wantMini;


  // ---------- Drawing ----------
  header.innerHTML = '<a class="cv-skip" href="#content">Skip to the page</a><nav class="cv cv-rail" data-cv="dark" aria-label="Site"></nav><div class="nav-scrim" hidden></div><nav class="cv cv-phone" data-cv="dark" aria-label="Site, phone"></nav>';
  const rail = header.querySelector('.cv-rail'), phone = header.querySelector('.cv-phone'), scrim = header.querySelector('.nav-scrim');
  const badge = k => `<span class="nav-badge" data-badge="${k}" hidden></span>`;
  // A red light beside Watch while members are playing each other. Only the site admin gets it (auth.js asks and calls siteNav.live)
  const LIVE = '<span class="nav-live" data-live hidden><span class="cv-hide"> games are being played</span></span>'; let liveNow = 0;
  function showLive() { document.querySelectorAll('[data-live]').forEach(e => { e.hidden = !liveNow; }); }
  const ext = h => /^https?:/.test(h || '') ? ' target="_blank" rel="noopener"' : '';
  let off = null;   // pages paused during a live game (guard.js)
  const isOff = h => !!(off && h && off.has(pageOf(h))), OFF = h => isOff(h) ? ' data-off aria-disabled="true"' : '';
  const line = (s, big) => {   // one destination inside a group
    const [k, n, d0, h, , act] = s, d = isOff(h) ? 'Unavailable during your game' : d0, body = big ? `<span>${esc(n)}${k in count ? badge(k) : ''}${d ? `<small>${esc(d)}</small>` : ''}</span>` : `<span>${esc(n)}</span>`;
    return act ? `<button type="button" data-act="${act}">${body}</button>` : `<a href="${esc(h)}"${ext(h)}${CUR(isHere(s), h)}${OFF(h)}>${body}</a>`;
  };
  function drawRail() {
    const m0 = mini(), top = (rail.querySelector('.cv-list') || {}).scrollTop; shut();
    root.dataset.nav = m0 ? 'mini' : 'open';
    root.classList.toggle('nav-mini', m0);
    scrim.hidden = !(narrow.matches && peek) || playing;
    room(narrow.matches && peek ? 232 : 0);
    const item = m => {
      if (m.row) return `<div class="nav-row">${m.row.map(s => `<div class="cv-it${isHere(s) ? ' on' : ''}" data-k="${s[0]}"><a class="go" data-pop="${s[0]}" data-name="${s[1]}" href="${s[3]}" aria-label="${s[1]}" aria-haspopup="dialog" aria-expanded="false"${CUR(isHere(s), s[3])}>${icon(s[0])}${badge(s[0])}</a></div>`).join('')}</div>`;
      const on = holdsHere(m), face = m.k === 'account' && who.html ? `<span class="nav-face">${who.html}</span>` : icon(m.k === 'account' ? 'user' : m.k);
      const body = `${face}<span class="t">${esc(m.n)}</span>${m.k === 'watch' ? LIVE : ''}`, name = ` aria-label="${esc(m.group && m.n !== m.group ? m.group + ', ' + m.n : m.n)}"`;
      const cls = `cv-it${on ? ' on' : ''}${m.cls ? ' ' + m.cls : ''}`;
      if (!m.sub) return `<div class="${cls}" data-k="${m.k}">${m.act ? `<button type="button" class="go" data-act="${m.act}"${name}>${body}</button>` : `<a class="go" href="${m.h}"${name}${CUR(on, m.h)}${OFF(m.h)}>${body}</a>`}</div>`;
      return `<div class="${cls}" data-k="${m.k}"><button type="button" class="go" data-group="${m.k}" aria-expanded="false" aria-haspopup="true"${name}${on ? ' aria-current="true"' : ''}>${body}<span class="t nav-ar">${icon('next')}</span></button></div>`;
    };
    rail.innerHTML = `<a class="cv-mark" href="/" aria-label="Chess Is A Vibe, home"><img src="pieces/boxwood/wN.webp" alt="" width="44" height="44"><span class="t">Chess Is A Vibe</span></a>
      <div class="cv-list">${menu().map(item).join('')}</div>
      <div class="cv-list">${tools().map(item).join('')}<div class="cv-it" data-k="fold"><button type="button" class="go" data-act="fold" aria-expanded="${!m0}" aria-label="${m0 ? 'Expand menu' : 'Collapse menu'}">${icon(m0 ? 'unfold' : 'fold')}<span class="t">Collapse menu</span></button></div></div>`;
    // Low windows: keep the list where it was, and the current page in sight
    const list = rail.querySelector('.cv-list'), now = list.querySelector('[aria-current]');
    list.scrollTop = top || 0;
    if (top == null && now) { const a = now.getBoundingClientRect(), b = list.getBoundingClientRect(); if (a.bottom > b.bottom) list.scrollTop = a.bottom - b.bottom + 8; }
    showBadges();
  }
  function drawPhone() {
    const bar = MENU.filter(m => m.bar), inBar = bar.some(holdsHere);
    phone.innerHTML = bar.map(m => `<a href="${m.bar}"${CUR(holdsHere(m), m.bar)}${OFF(m.bar)}>${icon(m.k)}<span class="n">${m.n}</span></a>`).join('') +
      `<button type="button" data-act="menu" aria-haspopup="dialog"${!inBar && PAGE !== 'index' ? ' aria-current="true"' : ''}>${icon('more')}<span class="n">More</span>${badge('all')}${LIVE}</button>`;
    homeName(); showBadges();
  }
  // While a page is read downwards the phone's bar is one round Home button; upwards, at the top, or after a tap on it, it is whole again
  // (float.css, bar-home). Not on pages with a board in use: there it never moves
  const FOLDS = !/^(play|game|computer|puzzles|course|endgame|practice|review|analysis|explorer|editor|messages)$/.test(PAGE), floats = matchMedia('(max-width:860px) and (orientation:portrait),(max-width:860px) and (min-height:501px)');   // the floating bar, as in float.css; held sideways the menu stands at the left
  let folded = false, lastY = scrollY, turnY = scrollY, down = false;
  function homeName() { const h = phone.querySelector('a'); if (folded) h.setAttribute('aria-label', 'Show the menu'); else h.removeAttribute('aria-label'); }
  function foldBar(on) { on = on && floats.matches; if (on === folded) return; folded = on; root.classList.toggle('bar-home', on); homeName(); }
  if (FOLDS) addEventListener('scroll', () => {
    const most = root.scrollHeight - innerHeight, y = Math.max(0, Math.min(scrollY, most)), by = y - lastY;   // iPhones let a page bounce past its ends
    if (!by) return; lastY = y;
    if (y < 40 || most < 160) { turnY = y; return foldBar(false); }
    if (Math.abs(by) > innerHeight * .9) { turnY = y; return; }   // a jump (Back, a link within the page), not a swipe
    if (by > 0 !== down) { down = by > 0; turnY = y - by; }
    if (down && y - turnY > 30) foldBar(true); else if (!down && turnY - y > 14) foldBar(false);
  }, { passive: true });
  phone.addEventListener('click', e => { if (!folded) return; e.preventDefault(); e.stopImmediatePropagation(); turnY = lastY; foldBar(false); }, true);
  floats.addEventListener('change', () => foldBar(false));
  phone.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) foldBar(false); });   // with a keyboard every button is in reach
  function showBadges() {
    showLive();
    const all = count.messages + count.notifications;
    document.querySelectorAll('[data-badge]').forEach(b => {
      const n = b.dataset.badge === 'all' ? all : count[b.dataset.badge] || 0, own = b.closest('[data-name]');
      b.hidden = !n; b.innerHTML = (n > 99 ? '99+' : n) + '<span class="cv-hide"> new</span>';
      if (own) own.setAttribute('aria-label', own.dataset.name + (n ? ` (${n} new)` : ''));
    });
  }

  // ---------- Open and closed ----------
  const redraw = keep => { const f = keep && rail.contains(document.activeElement) && (document.activeElement.closest('.cv-it') || {}).dataset; drawRail(); if (f) { const b = rail.querySelector(`.cv-it[data-k="${f.k}"] .go`); if (b) b.focus({ focusVisible: false }); } };
  function setMini(on) {
    if (narrow.matches) { peek = !on; redraw(true); return; }   // over the page: not a lasting choice
    wantMini = on; put('navMini', on ? '1' : ''); redraw(true);
    dispatchEvent(new Event('resize'));                          // boards and panels fit themselves to the new width
  }
  const endPeek = () => { if (peek) { peek = false; redraw(true); } };
  scrim.addEventListener('click', endPeek);
  narrow.addEventListener('change', () => { peek = false; redraw(); });
  addEventListener('storage', e => { if (e.key === 'navMini') sync(); });   // changed in another tab
  function sync() {
    const was = mini(); wantMini = get('navMini') === '1';
    redraw(true); if (was !== mini()) dispatchEvent(new Event('resize'));
  }

  // ---------- While a game is running ----------
  // Nothing from the menu may lie over the board, the clocks or the game's buttons. What opens takes the
  // menu's own place, and the page moves over by the little that is missing (nav.css, nav-room). Notices wait (auth.js)
  let playing = false;
  function room(w) {
    const on = !!(playing && w && rail.offsetWidth); root.classList.toggle('nav-room', on);
    if (on) root.style.setProperty('--navw', Math.max(w, rail.offsetWidth) + 'px'); else root.style.removeProperty('--navw');
  }

  // Pressing elsewhere closes what is open. During a game only once the press is over: closing makes the board larger again,
  // and a piece must land on the square the player aimed at
  const soon = fn => { if (!playing) return fn(); const go = () => { removeEventListener('pointerup', go); removeEventListener('pointercancel', go); setTimeout(fn, 30); }; addEventListener('pointerup', go); addEventListener('pointercancel', go); };

  // ---------- Beside the menu ----------
  // A name appears on hover and focus and lets clicks through. Sub-menus open when a mouse rests on them for a moment, and
  // close soon after it has left; pressed, they stay open (held). During a game only pressing opens them, so that the
  // pointer passing by never covers the board
  let fly = null, tip = null, held = false, wait = 0;
  const later = (ms, fn) => { clearTimeout(wait); wait = setTimeout(fn, ms); };
  const place = (el, it) => { const r = it.getBoundingClientRect(); el.style.top = Math.max(8, Math.min(el === tip ? r.top + (r.height - 36) / 2 : r.top - 6, innerHeight - el.offsetHeight - 8)) + 'px'; };
  const noTip = () => { if (tip) { tip.remove(); tip = null; } };
  function shut(back) {
    clearTimeout(wait); noTip(); if (!fly) return;
    const b = fly.parentElement && fly.parentElement.querySelector('.go'); fly.remove(); fly = null; room(0);
    if (b) { b.setAttribute('aria-expanded', 'false'); if (back) b.focus(); }
  }
  const find = k => [...MENU, ...tools()].find(m => m.k === k);
  function showTip(it) {
    if (tip && tip.parentElement === it) return; noTip();
    const go = it.querySelector('.go'); if (!go || (go.dataset.group && !playing && matchMedia('(hover:hover)').matches && !go.matches(':focus-visible')) || (fly && fly.parentElement === it) || (!mini() && !it.closest('.nav-row'))) return;
    tip = document.createElement('div'); tip.className = 'cv-fly tip'; tip.setAttribute('role', 'tooltip');
    tip.textContent = go.getAttribute('aria-label'); it.append(tip); place(tip, it);
    if (!mini()) { const r = it.getBoundingClientRect(); tip.style.left = r.left + 'px'; tip.style.top = r.top - 40 + 'px'; }   // open menu: over the three small pictures
  }
  function showFly(it, byKey, byHover) {
    const m = find(it.dataset.k), same = fly && fly.parentElement === it; shut(); if (same || !m) return; held = !byHover;
    fly = document.createElement('div'); fly.className = 'cv-fly'; fly.setAttribute('role', 'group'); fly.setAttribute('aria-label', m.group || m.n);
    fly.innerHTML = `<b class="h">${esc(m.group || m.n)}</b><button type="button" class="nav-x" data-shut aria-label="Close">${icon('close')}</button>` + m.sub.map(s => line(s, true)).join('');
    it.append(fly); it.querySelector('.go').setAttribute('aria-expanded', 'true'); place(fly, it);
    room(fly.offsetWidth);
    if (byKey) fly.querySelector('a,button:not(.nav-x)').focus();
  }
  rail.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || e.buttons || playing) return;
    const it = e.target.closest('.cv-it'), own = fly && fly.parentElement === it;
    if (own) clearTimeout(wait);
    else if (it && it.querySelector(':scope > [data-group]')) later(fly ? 200 : 110, () => { if (it.isConnected && !playing && !(fly && fly.parentElement === it)) showFly(it, false, true); });   // longer when one is open: the way into it may cross others
    else if (fly && !held) later(200, shut); else clearTimeout(wait);
  });
  rail.addEventListener('pointerleave', () => { clearTimeout(wait); if (fly && !held) later(300, shut); });
  rail.addEventListener('pointerover', e => { const it = e.target.closest('.cv-it'); if (it && e.pointerType === 'mouse' && !e.buttons && !e.target.closest('.cv-fly:not(.tip)')) showTip(it); else noTip(); });
  rail.addEventListener('pointerleave', noTip);
  rail.addEventListener('focusin', e => { const it = e.target.closest('.cv-it'); if (fly && !fly.contains(e.target) && fly.parentElement !== it) shut(); if (it && e.target.matches('.go:focus-visible')) showTip(it); else noTip(); });
  rail.addEventListener('focusout', e => { noTip(); if (fly && e.relatedTarget && !rail.contains(e.relatedTarget)) shut(); });
  rail.addEventListener('scroll', () => shut(), true);
  document.addEventListener('pointerdown', e => { if (fly && !fly.parentElement.contains(e.target)) soon(shut); if (peek && playing && !rail.contains(e.target)) soon(endPeek); }, true);
  addEventListener('resize', () => shut());
  rail.addEventListener('click', e => {
    if (e.target.closest('[data-shut]')) return shut(true);
    const g = e.target.closest('[data-group]'); if (!g) return;
    const it = g.closest('.cv-it'); if (fly && fly.parentElement === it && !held) { held = true; return; }   // opened by hovering: pressing keeps it
    showFly(it, !e.detail);
  });
  // Up, Down, Home and End walk through the menu. Nothing pressed here reaches the board behind it
  rail.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (fly) { shut(true); e.stopPropagation(); } else if (peek) { endPeek(); e.stopPropagation(); } else noTip(); return; }
    if (['ArrowUp', 'ArrowDown', 'Home', 'End', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.stopPropagation();
    const box = fly && fly.contains(e.target) ? fly : rail, all = [...box.querySelectorAll('a,button')].filter(x => x.offsetParent !== null || x.getClientRects().length), i = all.indexOf(e.target);
    const go = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: all.length - 1 }[e.key];
    if (go != null) { e.preventDefault(); all[(go + all.length) % all.length].focus(); return; }
    const g = e.target.closest('[data-group]');
    if (e.key === 'ArrowRight' && g && g.getAttribute('aria-expanded') !== 'true') g.click();
    if (e.key === 'ArrowLeft') { if (fly) shut(true); else if (g && g.getAttribute('aria-expanded') === 'true') g.click(); }
  });
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (fly) shut(true); else if (peek) endPeek(); });   // also when the focus is elsewhere

  // The frame around a button helps people who use the keyboard. After a tap or a click it stays away
  addEventListener('pointerdown', () => root.classList.add('by-tap'), true);
  addEventListener('keydown', e => { if (!e.ctrlKey && !e.metaKey && !e.altKey) root.classList.remove('by-tap'); }, true);

  // ---------- Sheets: the phone's full menu, search, board and pieces ----------
  function sheet(title, html, cls = '') {
    const d = document.createElement('dialog'); d.className = 'cv cv-sheet ' + cls; d.setAttribute('aria-label', title);
    d.innerHTML = `<header><h2 class="cv-h3">${title}</h2><button type="button" class="cv-tool" data-close aria-label="Close">${icon('close')}</button></header><div>${html}</div>`;
    document.body.append(d);
    const board = playing && document.querySelector('.cb');
    if (board) beside(d, board); else { d.showModal(); still(d); }
    d.addEventListener('click', e => {
      if (e.target !== d && !e.target.closest('[data-close]')) return;
      if (cls !== 'top' || board || innerWidth > 860) return d.close();
      d.classList.add('away'); setTimeout(() => d.close(), 180);   // the full menu slides away first
    });
    d.addEventListener('keydown', e => { e.stopPropagation(); if (board && e.key === 'Escape') d.close(); });   // arrow keys belong to the sheet, not to the board behind it
    d.addEventListener('close', () => d.remove());
    return d;
  }
  // While a sheet covers the page on a phone, a swipe moves the sheet or nothing, never the page behind it. Safari on
  // iPhones passes a swipe on to the page when the sheet itself has nothing (more) to scroll, so that swipe is stopped here
  function still(d) {
    let x = 0, y = 0; root.classList.add('cv-still');
    d.addEventListener('touchstart', e => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
    d.addEventListener('touchmove', e => {
      if (e.touches.length > 1 || !e.cancelable || e.target.matches('input')) return;   // the volume slider keeps its own swipe
      const p = e.touches[0], dy = y - p.clientY, r = d.getBoundingClientRect(), inside = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      for (let el = e.target; inside && el; el = el === d ? null : el.parentElement) {
        const o = getComputedStyle(el);
        if (Math.abs(p.clientX - x) > Math.abs(dy) && el.scrollWidth > el.clientWidth && /auto|scroll/.test(o.overflowX)) return;
        if (el.scrollHeight > el.clientHeight && /auto|scroll/.test(o.overflowY) && (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0)) return;
      }
      e.preventDefault();
    }, { passive: false });
    d.addEventListener('close', () => { if (![...document.querySelectorAll('.cv-sheet[open]:not(.aside)')].some(o => o !== d)) root.classList.remove('cv-still'); });
  }
  // During a game a sheet leaves the board in sight and playable: beside the menu on computers, under or next to the board
  // on phones. Pressing anywhere else closes it, and that press still counts, so a move can be made straight away
  function beside(d, board) {
    const back = document.activeElement, b = board.getBoundingClientRect(), wide = rail.offsetWidth, low = Math.max(b.bottom, ...[...document.querySelectorAll('main .clock,main .pbar,main .pg-p')].map(x => x.getBoundingClientRect().bottom)) + 6; d.classList.add('aside');
    if (wide) { room(340); Object.assign(d.style, { left: '0', top: '0', bottom: '0', width: '340px' }); }
    else if (innerWidth > innerHeight && document.querySelector('.pg-mid')) {   // between the two clocks
      const m = document.querySelector('.pg-mid').getBoundingClientRect(); Object.assign(d.style, { left: b.right + 8 + 'px', right: '0', top: m.top + 'px', height: m.height + 'px', width: 'auto' });
    } else if (innerWidth > innerHeight) Object.assign(d.style, { left: Math.min(b.right + 8, innerWidth - 240) + 'px', right: '0', top: '0', bottom: '0', width: 'auto' });
    else Object.assign(d.style, { left: '0', right: '0', bottom: '0', width: 'auto', top: Math.min(Math.max(low, innerHeight * .4), innerHeight - 220) + 'px' });
    d.show();
    const off = e => { if (!d.contains(e.target)) soon(() => d.close()); }, esc = e => { if (e.key === 'Escape') d.close(); };
    document.addEventListener('pointerdown', off, true); document.addEventListener('keydown', esc);
    d.addEventListener('close', () => { document.removeEventListener('pointerdown', off, true); document.removeEventListener('keydown', esc); if (!document.querySelector('.cv-sheet.aside[open]')) room(0); if (back && back.isConnected && d.contains(document.activeElement)) back.focus({ focusVisible: false }); });
  }
  function fullMenu() {
    // Everything on one long page: boxes with one line for each destination. The bar's own destinations are left out,
    // unless the bar is hidden (during a game)
    const noBar = !phone.offsetParent && getComputedStyle(phone).display === 'none', inBar = h => !noBar && MENU.some(m => m.bar && m.bar === h);
    const T = tools(), one = m => m.act ? [m.k, m.n, '', null, null, m.act] : [m.k, m.n, '', m.h, m.on], of = k => { const m = MENU.find(x => x.k === k); return m.sub || [one(m)]; };
    const login = T.find(m => m.k === 'login'), inbox = T.find(m => m.row), acc = T.find(m => m.k === 'account' || m.k === 'settings'), my = k => acc.sub.find(s => s[0] === k);
    const row = s => { const [k, name, , h, , act] = s, body = `<span class="ic">${icon(ROW_IC[k] || k)}${k in count ? badge(k) : ''}${k === 'watch' ? LIVE : ''}</span><span class="n">${esc(name)}${isOff(h) ? '<small>Unavailable during your game</small>' : ''}</span>${icon('next')}`;
      return act ? `<button type="button" data-act="${act}">${body}</button>` : `<a href="${esc(h)}"${ext(h)}${CUR(isHere(s), h)}${OFF(h)}>${body}</a>`; };
    const part = (name, list) => { const rows = list.filter(s => s && !inBar(s[3])); return rows.length ? `<section><h3>${esc(name)}</h3><div class="cv-box">${rows.map(row).join('')}</div></section>` : ''; };
    const box = k => inbox && inbox.row.find(s => s[0] === k);
    const d = sheet('Menu', `${login ? `<a class="cv-btn main nav-join" href="account">${login.n}</a>` : ''}<div class="cv-all">` +
      // the member's own lines first
      (inbox ? part(acc.n, [my('me'), box('messages'), box('notifications'), my('settings'), who.admin && one(MENU.find(m => m.k === 'dashboard'))]) : '') +
      part('Play', [...(noBar ? of('home') : []), ...of('play'), ...of('watch'), ...of('puzzles')]) +
      part('Learn', of('learn')) +
      part('Tools', of('analysis')) +
      part('Community', [one(MENU.find(m => m.k === 'clubs')), box('friends'), one(FIND)]) +
      part('Look and sound', [one(LOOK), my('sounds'), my('theme'), ...(inbox ? [] : [my('settings')])]) +
      part('More', [my('install'), one(HELP), my('fairplay'), my('about'), my('logout')]) + '</div>', 'top');
    if (!noBar && !d.classList.contains('aside')) {   // the bar stays in reach below the open menu; More closes it again
      const b = document.createElement('div'); b.className = 'cv-phone in'; b.dataset.cv = 'dark'; b.innerHTML = phone.innerHTML; b.querySelectorAll('[aria-current]').forEach(x => x.removeAttribute('aria-current'));
      const m = b.querySelector('[data-act]'); m.removeAttribute('data-act'); m.removeAttribute('aria-haspopup'); m.dataset.close = ''; m.setAttribute('aria-current', 'true'); m.setAttribute('aria-label', 'Close the menu'); d.append(b);
    }
    if (!d.classList.contains('aside')) { d.tabIndex = -1; d.focus(); }   // not the close button, which Safari would outline
    showBadges(); return d;
  }
  function lookSheet() {
    if (PAGE === 'profile') { location.hash = '#board'; return; }   // the settings page has all of it already
    if (!window.setBoardPrefs) {                                    // a page without a board: fetch the board's file first
      const s = document.createElement('script'); s.src = 'board.js?v=49'; s.onload = lookSheet; document.head.append(s); return;
    }
    const now = getBoardPrefs(), pic = (k, c) => { const u = pieceSrc(c, k); return `<img src="${u}" alt="" loading="lazy"${u.startsWith('http') ? ' onerror="cbPieceFallback(this)"' : ''}>`; };
    const d = sheet('Board and pieces', `<h3>Board</h3><div class="cv-swatches" data-g="board">${Object.entries(BOARD_THEMES).map(([k, t]) => `<button type="button" data-v="${k}" aria-pressed="${k === now.board}"><span class="s"><i style="background:${squareCSS(t, 0, 0)}"></i><i style="background:${squareCSS(t, 1, 0)}"></i></span>${esc(t.label)}</button>`).join('')}</div>
      <h3>Site colour</h3><div class="cv-swatches one" data-g="site"><button type="button" data-v="" aria-pressed="${!now.site}"><span class="s"><i style="background:#fb8b1e"></i></span>Orange</button><button type="button" data-v="board" aria-pressed="${!!now.site}"><span class="s"><i style="background:var(--sq-d)"></i></span>Match my board</button></div>
      <h3>Pieces</h3><div class="cv-swatches" data-g="pieces">${Object.entries(PIECE_SETS).map(([k, t]) => `<button type="button" data-v="${k}" aria-pressed="${k === now.pieces}"><span class="s men">${pic(k, 'wN')}${pic(k, 'bQ')}</span>${esc(t.label)}</button>`).join('')}</div>
      <h3>Show</h3>${[['coords', 'Letters and numbers'], ['legal', 'Dots for possible moves'], ['highlight', 'Last move']].map(([k, n]) => `<label class="cv-switch">${n}<input type="checkbox" data-o="${k}"${now[k] ? ' checked' : ''}></label>`).join('')}
      <h3>Playing</h3>${[['premove', 'Premoves: choose your next move while your opponent is thinking'], ['autoQueen', 'Always promote to a queen'], ['confirmResign', 'Ask before resigning']].map(([k, n]) => `<label class="cv-switch">${n}<input type="checkbox" data-o="${k}"${now[k] ? ' checked' : ''}></label>`).join('')}
      <h3>Premove colour</h3><div class="cv-swatches pre" data-g="premoveColor">${Object.entries(PREMOVE_COLORS).map(([k, t]) => `<button type="button" data-v="${k}" aria-pressed="${k === now.premoveColor}"><span class="s"><i style="background:${t.c}"></i><i style="background:${t.c}"></i></span>${t.label}</button>`).join('')}</div>`);
    // Saved like on the settings page: at once, and to the account for members
    d.addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; setBoardPrefs({ [b.parentElement.dataset.g]: b.dataset.v }); b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    d.addEventListener('change', e => { if (e.target.dataset.o) setBoardPrefs({ [e.target.dataset.o]: e.target.checked }); });
  }

  // The sound settings (soundpanel.js). A page without sounds fetches the sound system first
  function soundSheet() {
    if (PAGE === 'sounds') return;   // already there
    if (window.openSoundSettings) return openSoundSettings();
    const s = document.createElement('script'); s.src = 'sound.js?v=8'; s.onload = () => openSoundSettings(); s.onerror = () => { location.href = 'sounds'; }; document.head.append(s);
  }

  // Help and support: the chat that finds answers (help.js), fetched when it's first opened. Without it, the help page
  function help() {
    if (window.siteHelp) return siteHelp.open();
    const s = document.createElement('script'); s.src = 'help.js?v=7'; s.onload = () => siteHelp.open(); s.onerror = () => { location.href = 'help/'; }; document.head.append(s);
  }

  // ---------- Install the app ----------
  // Chrome, Edge and other browsers of that family can ask right away (kept here until the member wants it). The others have it in
  // their own menus, so the way there is shown, for this device first
  let ask = null;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });
  addEventListener('appinstalled', () => { ask = null; });
  function install() {
    if (ask) { const e = ask; ask = null; e.prompt(); return; }
    const ua = navigator.userAgent, touch = navigator.maxTouchPoints > 1, on = k => `<span class="cv-key">${icon(k)}</span>`;
    const WAYS = [
      ['ios', 'iPhone and iPad', [`Open chessisavibe.com in Safari.`, `Tap Share ${on('share')}. If you don't see it, tap the three dots first.`, `Scroll down and tap <b>Add to Home Screen</b>.`, `Tap <b>Add</b>.`]],
      ['android', 'Android', [`Open chessisavibe.com in Chrome.`, `Tap the three dots ${on('dots')} at the top.`, `Tap <b>Add to Home screen</b> or <b>Install app</b>, and confirm.`]],
      ['computer', 'Windows, Mac or Chromebook', [`Open chessisavibe.com in Chrome or Edge.`, `Click the install sign at the right end of the address bar. Or open the browser's menu and look for <b>Install</b>, under Apps or under Save and share.`, `On a Mac, Safari can do it too: <b>File</b>, then <b>Add to Dock</b>.`]]
    ];
    const mine = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch) ? 'ios' : /Android/.test(ua) ? 'android' : 'computer';
    const list = w => `<ol class="cv-how">${w[2].map(x => `<li><span>${x}</span></li>`).join('')}</ol>`;
    sheet('Install the app', `<div class="cv-app"><img src="/app-192.png" alt="" width="64" height="64"><p>Open the club from your home screen, on the whole screen, without the address bar. It's free, and it's the same club with the same account.</p></div>` +
      WAYS.filter(w => w[0] === mine).map(w => `<h3>${w[1]}</h3>${list(w)}`).join('') +
      WAYS.filter(w => w[0] !== mine).map(w => `<details class="cv-more"><summary>${w[1]}</summary>${list(w)}</details>`).join('') +
      `<p class="cv-app-note">You may need to log in once more in the app. Already installed? Open it from your home screen or your list of apps.</p>`);
  }

  // Phones: only a tap in the bar fades to the next page. Never from the open menu: Safari's engine can crash on that
  let fade = false;
  phone.addEventListener('click', e => { fade = !!e.target.closest('a'); });
  addEventListener('pageswap', e => { const v = e.viewTransition; if (v && (!fade || document.querySelector('dialog[open]'))) { v.ready.catch(() => {}); v.skipTransition(); } });
  addEventListener('pageshow', () => { fade = false; });

  // Phones: once a page is ready, the bar's other pages are fetched quietly, so that a tap opens them at once
  addEventListener('load', () => setTimeout(() => {
    if (playing || !phone.offsetHeight || (navigator.connection || {}).saveData) return;
    MENU.filter(m => m.bar && !holdsHere(m)).forEach(m => fetch(m.bar, { priority: 'low' }).catch(() => {}));
  }, 1200));

  // ---------- Pressing things ----------
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || !b.closest('.site-nav,.cv-sheet,[data-nav-more]')) return;
    const act = b.dataset.act, d = b.closest('dialog'); if (d) d.close();
    if (act === 'fold') return setMini(!mini());
    if (act === 'theme') { window.setTheme && setTheme(root.dataset.theme === 'light' ? 'dark' : 'light'); redraw(true); return; }
    shut(); if (act !== 'menu') endPeek();
    if (!d) b.focus({ focusVisible: false });   // Safari doesn't focus a pressed button; a closing sheet returns to it
    if (act === 'menu') fullMenu();
    if (act === 'look') lookSheet();
    if (act === 'sound') soundSheet();
    if (act === 'install') install();
    if (act === 'help') help();
    if (act === 'search' && siteNav.search) siteNav.search(sheet);
    if (act === 'logout' && siteNav.logout) siteNav.logout();
  });
  rail.addEventListener('click', e => {   // friends, messages and notifications open a small panel (auth.js); with Ctrl or Shift, the page
    const a = e.target.closest('[data-pop]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    if (a.dataset.pop === 'help') { e.preventDefault(); shut(); a.focus({ focusVisible: false }); return help(); }
    if (!siteNav.pop) return;
    e.preventDefault(); noTip(); siteNav.pop(a.dataset.pop, a);
  });
  header.querySelector('.cv-skip').addEventListener('click', e => { const m = document.querySelector('main'); if (!m) return; e.preventDefault(); m.tabIndex = -1; m.focus({ preventScroll: false }); m.scrollIntoView(); });

  const siteNav = window.siteNav = {
    sign,
    page: PAGE, pageOf, sync, sheet, look: lookSheet,
    account(next) { const was = JSON.stringify(who); Object.assign(who, next); if (JSON.stringify(who) !== was) { redraw(true); drawPhone(); } },
    lock(pages) { off = pages; redraw(true); drawPhone(); },
    live(n) { if (liveNow !== n) { liveNow = n; showLive(); } },
    badge(k, n) { count[k] = n || 0; showBadges(); },
    // During a game on a phone the bar makes way; the game's own buttons then hold a Menu button (menuButton)
    focus(on) { root.classList.toggle('nav-focus', !!on); this.playing(on); },
    // A game is running (also practice and endgame positions): see "While a game is running"
    playing(on) { if (playing === !!on) return; playing = !!on; if (!on) { room(0); if (this.waiting) this.waiting(); } },
    isPlaying: () => playing, room,
    menuButton: `<button class="ib nav-more" type="button" data-nav-more data-act="menu" title="Menu" aria-label="Menu" aria-haspopup="dialog">${icon('more')}</button>`
  };
  drawRail(); drawPhone();
})();

// ---------- Appearing on scroll ----------
// What lies below the screen rises softly into place when it is scrolled into view. Only on pages for looking around, never
// on boards in use. Nothing is hidden without this script, for members who asked their device for less motion, or on paper
(() => {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const WHAT = '.hm-mine>div,.hm-all>a,.hm-opp>header,.hm-opp .cv-rank>*,.hm-learn>div,.hm-two>*,.hm-rev>h2,.hm-rev>.cv-graph,.hm-club>div,' +
    '.lu-row,.lu-grp,.lu-sec>h2,.club-row';
  const seen = new WeakSet();
  const io = new IntersectionObserver(list => {
    let n = 0;
    for (const e of list) {
      if (!e.isIntersecting && e.boundingClientRect.top >= 0) continue;
      const el = e.target; io.unobserve(el); el.classList.remove('cv-wait');
      if (!e.isIntersecting) continue;   // already scrolled past, after the Back button for example
      el.animate([{ opacity: 0, translate: '0 34px' }, { opacity: 1, translate: '0 0' }], { duration: 760, delay: Math.min(n++, 5) * 80, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
    }
  });
  let due = 0;
  const look = () => {
    due = 0;
    const main = document.querySelector('main'); if (!main) return;
    const fresh = [...main.querySelectorAll(WHAT)].filter(el => !seen.has(el) && el.offsetHeight).map(el => [el, el.getBoundingClientRect().top]);
    for (const [el, top] of fresh) { seen.add(el); if (top > innerHeight) { el.classList.add('cv-wait'); io.observe(el); } }
  };
  addEventListener('DOMContentLoaded', () => {
    const main = document.querySelector('main'); if (!main) return;
    look(); new MutationObserver(() => { due = due || requestAnimationFrame(look); }).observe(main, { childList: true, subtree: true });
  });
})();
