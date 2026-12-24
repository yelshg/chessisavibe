// Chess Is A Vibe: shared Supabase setup and the header's player bar.
// The publishable key is meant to be public; the database is protected by row-level security rules.
const SUPABASE_URL = 'https://rbjpjizzgrranpmftskc.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Br2H3h5Qyg8TGltJhrT7ZQ_xxAKi9Aj';

// Remember a sign-in error from the URL (e.g. a failed Google sign-in) before Supabase clears it
window.AUTH_URL_ERROR = (() => {
  const p = new URLSearchParams(location.search + '&' + location.hash.slice(1));
  return p.get('error') ? (p.get('error_description') || p.get('error')) : null;
})();
if (window.AUTH_URL_ERROR) sessionStorage.setItem('authError', window.AUTH_URL_ERROR);

window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

const PROFILE_FIELDS = 'id, username, display_name, chesscom_username, chesscom_verified_at, status, country, avatar_url, views, created_at, rating_bullet, rating_blitz, rating_rapid, games_bullet, games_blitz, games_rapid, settings, last_seen_at';
// A player gets a rating in a time control only after this many rated games in it
const RATED_AFTER = 5;

async function getMyProfile() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return { session: null, profile: null };
  const { data: profile } = await sb.from('profiles').select(PROFILE_FIELDS)
    .eq('id', session.user.id).maybeSingle();
  return { session, profile };
}

// ---------- Small helpers shared by the pages ----------
function escapeHTML(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// Flag pictures (emoji flags don't show on Windows)
function flagHTML(code, h) {
  if (!code || !/^[A-Z]{2}$/.test(code)) return '';
  h = h || 18;
  return `<img class="flag" src="https://flagcdn.com/h40/${code.toLowerCase()}.png" alt="${escapeHTML(countryName(code))}" title="${escapeHTML(countryName(code))}" height="${h}" style="height:${h}px;width:auto;border-radius:3px;vertical-align:middle">`;
}
function countryName(code) {
  try { return new Intl.DisplayNames(undefined, { type: 'region' }).of(code); } catch { return code; }
}
function playerURL(username) { return 'player?u=' + encodeURIComponent(username); }
// Online = opened a page in the last 10 minutes (members who hide it have no last_seen_at)
const ONLINE_MS = 10 * 60e3;
function isOnline(p) { return !!(p && p.last_seen_at && Date.now() - new Date(p.last_seen_at) < ONLINE_MS); }
function lastOnlineText(p) {
  if (!p || !p.last_seen_at) return '';
  if (isOnline(p)) return 'Online now';
  return 'Online ' + timeAgo(p.last_seen_at);
}
function avatarHTML(p, size) {
  size = size || 32;
  const name = (p && (p.display_name || p.username)) || '?';
  const av = p && p.avatar_url
    ? `<img class="avatar" src="${escapeHTML(p.avatar_url)}" alt="" width="${size}" height="${size}" referrerpolicy="no-referrer" style="width:${size}px;height:${size}px">`
    // A plain circle with the player's first letter
    : `<span class="avatar avatar-letter" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px">${escapeHTML(name[0].toUpperCase())}</span>`;
  if (!isOnline(p)) return av;
  // A small dot on the bottom-right corner, just over the edge, ringed in the page colour
  const big = size >= 64;
  return `<span class="av-on" style="--d:${Math.max(8, Math.round(size * (big ? 0.14 : 0.2)))}px;--o:${big ? -3 : -2}px;--r:${big ? 3 : 2}px" title="Online now">${av}</span>`;
}
function timeAgo(date) {
  const s = (Date.now() - new Date(date)) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + 'm ago';
  if (s < 86400) return Math.floor(s / 3600) + 'h ago';
  if (s < 7 * 86400) return Math.floor(s / 86400) + 'd ago';
  return new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}
// Find a profile by username, ignoring upper/lower case
async function findProfile(username) {
  const pattern = String(username).replace(/[\\%_]/g, m => '\\' + m);
  const { data } = await sb.from('profiles').select(PROFILE_FIELDS).ilike('username', pattern).maybeSingle();
  return data;
}
Object.assign(window, { escapeHTML, flagHTML, countryName, playerURL, avatarHTML, timeAgo, findProfile, getMyProfile });

// ---------- Header player bar ----------
const ICONS = {
  friends: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.2c3 .2 5 2.3 5 5.3"/></svg>',
  messages: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>',
  notifications: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',
  saved: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4.2-6.5 4.2v-16a1 1 0 0 1 1-1z"/></svg>',
  settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5v.2a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1h-.2a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h.1a1.7 1.7 0 0 0 1-1.5v-.2a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v.1a1.7 1.7 0 0 0 1.5 1h.2a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>'
};

// Icons for the main menu links (shown when the menu is a sidebar on wide screens)
const NAV_ICONS = {
  about: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M9 20h8M10 20l.8-5.5h4.4L16 20M9.5 14.5h7"/><path d="M11 14.5 9.6 10a3.4 3.4 0 1 1 6.8 0L15 14.5"/></svg>',
  puzzles: '<svg viewBox="0 0 24 24"><path d="M5 9h3a2 2 0 1 1 4 0h3v3a2 2 0 1 1 0 4v3H12a2 2 0 1 0-4 0H5v-3a2 2 0 1 0 0-4z"/></svg>',
  learn: '<svg viewBox="0 0 24 24"><path d="M3.5 6.5c2.8-1 5.6-.8 8.5 1v12c-2.9-1.8-5.7-2-8.5-1zM20.5 6.5c-2.8-1-5.6-.8-8.5 1v12c2.9-1.8 5.7-2 8.5-1z"/></svg>',
  analysis: '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5M7.8 12.5l2-2.3 1.7 1.6 2.3-3"/></svg>',
  tournaments: '<svg viewBox="0 0 24 24"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3.5M8 20.5h8M9.5 17.5h5"/></svg>',
  clubs: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9.5" r="2.5"/><path d="M15.8 14.3a4.6 4.6 0 0 1 5.2 4.7"/></svg>',
  fairplay: '<svg viewBox="0 0 24 24"><path d="M12 3.5 19 6v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6z"/><path d="m9 12 2 2 4-4"/></svg>'
};
function addNavIcons() {
  // "Learn" sits after Puzzles on every page (added here, so each page's header doesn't need editing)
  const pz = document.querySelector('header .links > a[href^="puzzles"]');
  if (pz && !document.querySelector('header .links a[href^="learn"]')) pz.insertAdjacentHTML('afterend', '<a href="learn">Learn</a>');
  document.querySelectorAll('header .links > a:not(.btn):not([data-auth-link])').forEach(a => {
    if (a.querySelector('.nav-ic')) return;
    const h = a.getAttribute('href') || '';
    const key = h.includes('#about') ? 'about' : h.startsWith('play') ? 'play' : h.startsWith('puzzles') ? 'puzzles' : h.startsWith('learn') ? 'learn'
      : h.startsWith('analysis') ? 'analysis' : h.startsWith('tournament') ? 'tournaments' : h.startsWith('club') ? 'clubs' : h.startsWith('fairplay') ? 'fairplay' : null;
    if (key) a.insertAdjacentHTML('afterbegin', `<span class="nav-ic" aria-hidden="true">${NAV_ICONS[key]}</span>`);
  });
  addDropMenu('play', PLAY_SUB);
  addDropMenu('learn', LEARN_SUB);
  addDropMenu('analysis', ANALYSIS_SUB);
  addPhoneMenu();
  addMiniButton();
}

// Phones: the menu links don't fit in the header, so a ☰ button opens them all in a panel
// (with Play's, Learn's and Analysis's own pages listed under them)
// This page's name without ".html" ("play", "index" for the home page). Works for /play, /play.html and /
// (GitHub Pages serves play.html at /play, and the site's links leave .html out)
const pageOf = href => (String(href).split(/[?#]/)[0].split('/').pop() || '').toLowerCase().replace(/\.html$/, '') || 'index';
const PAGE_NAME = pageOf(location.pathname);
function addPhoneMenu() {
  const links = document.querySelector('header .links');
  if (!links || links.querySelector('.nav-burger')) return;
  const page = PAGE_NAME;
  const SUBS = { 'play': PLAY_SUB, 'learn': LEARN_SUB, 'analysis': ANALYSIS_SUB };
  const main = [...links.querySelectorAll(':scope > a:not(.btn):not([data-auth-link]), :scope > .nav-drop > a')];
  const row = (href, label, ic, sub) => {
    const cur = pageOf(href) === page && !href.includes('#');
    return `<a href="${href}" class="${sub ? 'nm-sub' : ''}"${cur ? ' aria-current="page"' : ''}>${ic ? `<span class="nm-ic" aria-hidden="true">${ic}</span>` : ''}<span>${escapeHTML(label)}</span></a>`;
  };
  const html = main.map(a => {
    const href = a.getAttribute('href'), ic = a.querySelector('.nav-ic'), label = a.textContent.trim();
    const subs = (SUBS[href] || []).filter(s => s[0] !== href && !main.some(m => m.getAttribute('href') === s[0]));
    return row(href, label, ic ? ic.innerHTML : '', false) + subs.map(s => row(s[0], s[1], '', true)).join('');
  }).join('');
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'nav-burger';
  btn.setAttribute('aria-label', 'Menu'); btn.setAttribute('aria-expanded', 'false');
  btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  const sheet = document.createElement('nav');
  sheet.className = 'nav-menu'; sheet.hidden = true; sheet.setAttribute('aria-label', 'Site menu');
  sheet.innerHTML = html;
  links.appendChild(btn);
  document.body.appendChild(sheet);
  const set = open => {
    sheet.hidden = !open; btn.setAttribute('aria-expanded', open);
    if (open) { const r = document.querySelector('header').getBoundingClientRect(); sheet.style.top = Math.max(0, r.bottom) + 'px'; }
  };
  btn.addEventListener('click', e => { e.stopPropagation(); set(sheet.hidden); });
  document.addEventListener('click', e => { if (!sheet.hidden && !sheet.contains(e.target)) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) { set(false); btn.focus(); } });
  addEventListener('resize', () => { if (!sheet.hidden && matchMedia('(min-width:861px)').matches) set(false); });
}

// Wide screens: a button at the bottom of the side menu shrinks it to icons only, and brings it back.
// The choice is remembered (key 'navMini'), and follows members to their other devices
const MINI_IC = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><path d="M9 4.5v15${on ? 'M13 9.5l2.5 2.5-2.5 2.5' : 'M15.5 9.5 13 12l2.5 2.5'}"/></svg>`;
const isMini = () => document.documentElement.classList.contains('nav-mini');
function showMini(on) {
  const was = isMini();
  document.documentElement.classList.toggle('nav-mini', on);
  const b = document.querySelector('.nav-fold');
  if (b) {
    const label = on ? 'Expand menu' : 'Collapse menu';
    b.innerHTML = `${MINI_IC(on)}<span>Collapse</span>`;
    b.title = on ? label : ''; b.setAttribute('aria-label', label); b.setAttribute('aria-expanded', String(!on));
  }
  // The links have no visible text when collapsed, so name them on hover
  document.querySelectorAll('header .links > a:not(.btn):not([data-auth-link])').forEach(a => { if (on) a.title = a.textContent.trim(); else a.removeAttribute('title'); });
  if (was !== on) dispatchEvent(new Event('resize'));   // boards and panels fit themselves to the new width
}
function setMini(on) {
  try { localStorage.setItem('navMini', on ? '1' : ''); } catch {}
  showMini(on);
}
function addMiniButton() {
  const links = document.querySelector('header .links');
  if (!links || links.querySelector('.nav-fold')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'nav-fold';
  b.addEventListener('click', () => setMini(!isMini()));
  links.appendChild(b);
  showMini(isMini());
}
addEventListener('storage', e => { if (e.key === 'navMini') showMini(e.newValue === '1'); });   // changed in another tab

// "Play" opens a small menu on hover: play online, play the computer, tournaments
const PLAY_SUB = [
  ['play', 'Play online', 'Get matched or challenge a member', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>', /^(play|game)$/],
  ['computer', 'Play the computer', 'Stockfish at any level', '<svg viewBox="0 0 24 24"><rect x="5" y="7" width="14" height="11" rx="3"/><path d="M12 7V4M9.5 12h.01M14.5 12h.01M9.5 15h5"/></svg>', /^computer$/],
  ['tournaments', 'Tournaments', 'Arenas and knockouts', NAV_ICONS.tournaments, /^(tournaments?|events?)$/]
];
// "Learn" opens: openings courses, endgame lessons, practice positions, puzzles, reviewing your own games
const LEARN_SUB = [
  ['openings', 'Openings', 'Learn lines for White and Black', '<svg viewBox="0 0 24 24"><path d="M4 19h16M6 19V9l3 2 3-5 3 5 3-2v10"/></svg>', /^(openings|course)$/],
  ['endgames', 'Endgames', 'Master the final phase of the game', '<svg viewBox="0 0 24 24"><path d="M12 3v5M9.8 5.2h4.4M12 8c-1.6 0-2.6 1.2-2.3 2.6C7.500 9 4.500 10 4.500 12.800c0 2 1.500 3.300 3 4.200h9c1.500-.9 3-2.200 3-4.200 0-2.800-3-3.800-5.200-2.200C14.600 9.200 13.600 8 12 8zM7 20.500h10"/></svg>', /^(endgames|endgame)$/],
  ['training', 'Practice', 'Train real-game situations', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>', /^(training|practice)$/],
  ['puzzles', 'Puzzles', 'Sharpen your tactics', NAV_ICONS.puzzles, /^puzzles$/],
  ['saved', 'Review your games', 'Learn from your own mistakes', '<svg viewBox="0 0 24 24"><path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4.2-6.5 4.2v-16a1 1 0 0 1 1-1z"/></svg>', /^(saved|review)$/]
];
// "Analysis" opens: the analysis board, the opening explorer, the board editor
const ANALYSIS_SUB = [
  ['analysis', 'Analysis board', 'Look into any game or position', NAV_ICONS.analysis, /^analysis$/],
  ['explorer', 'Opening Explorer', 'What people play, and how it scores', '<svg viewBox="0 0 24 24"><path d="M4 19.5h16M6.5 16V9M12 16V4.5M17.5 16v-4.5"/></svg>', /^explorer$/],
  ['editor', 'Board Editor', 'Create and analyze custom positions', '<svg viewBox="0 0 24 24"><path d="M11 20H5.5A1.5 1.5 0 0 1 4 18.5v-13A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5V10M4 12h8M12 4v8"/><path d="m14 20 .6-2.8 5-5 2.2 2.2-5 5z"/></svg>', /^editor$/]
];
// A main-menu link that opens a small menu on hover (Play, Learn, Analysis)
function addDropMenu(href, items) {
  const play = document.querySelector(`header .links > a[href^="${href}"]:not(.btn):not([data-auth-link])`);
  if (!play || play.closest('.nav-drop')) return;
  const page = PAGE_NAME;
  const drop = document.createElement('div');
  drop.className = 'nav-drop';
  play.replaceWith(drop);
  drop.appendChild(play);
  play.setAttribute('aria-haspopup', 'true');
  play.setAttribute('aria-expanded', 'false');
  let here = false;
  const sub = document.createElement('div');
  sub.className = 'nav-sub';
  sub.innerHTML = items.map(([href, name, desc, ic, re]) => {
    const cur = re.test(page); if (cur) here = true;
    return `<a href="${href}"${cur ? ' aria-current="page"' : ''}><span class="ns-ic" aria-hidden="true">${ic}</span><span><b>${name}</b><small>${desc}</small></span></a>`;
  }).join('');
  drop.appendChild(sub);
  if (here && !document.querySelector('header .links > a[aria-current]')) play.setAttribute('aria-current', 'page');
  // Open on hover (with a short grace period so the pointer can travel to the menu), and on keyboard focus
  let t;
  const place = () => {
    if (!matchMedia('(min-width:1061px)').matches) { sub.style.top = ''; return; }
    const r = play.getBoundingClientRect();
    sub.style.top = Math.max(8, Math.min(r.top - 8, innerHeight - sub.offsetHeight - 8)) + 'px';
  };
  const open = () => { clearTimeout(t); drop.classList.add('open'); play.setAttribute('aria-expanded', 'true'); place(); };
  const close = () => { t = setTimeout(() => { drop.classList.remove('open'); play.setAttribute('aria-expanded', 'false'); }, 180); };
  drop.addEventListener('mouseenter', open);
  drop.addEventListener('mouseleave', close);
  drop.addEventListener('focusin', open);
  drop.addEventListener('focusout', e => { if (!drop.contains(e.relatedTarget)) close(); });
  drop.addEventListener('keydown', e => { if (e.key === 'Escape') { drop.classList.remove('open'); play.focus(); } });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addNavIcons); else addNavIcons();

(function addBarStyles() {
  const css = `
  .links a[hidden]{display:none !important}
  .links a[data-auth-link]{display:inline-flex;align-items:center;gap:9px;color:var(--hdr-text,var(--text));font-weight:600;text-decoration:none;white-space:nowrap;padding:4px 10px 4px 4px;border-radius:999px;margin-left:6px}
  .links a[data-auth-link]:hover{background:var(--hdr-soft,var(--soft))}
  .links a[data-auth-link] .avatar{box-shadow:0 0 0 2px var(--hdr,#16161a),0 0 0 3px rgba(251,139,30,.6)}
  .avatar{display:inline-flex;align-items:center;justify-content:center;border-radius:50%;object-fit:cover;flex:none;background:var(--soft2,#2d2d33);color:var(--text,#f4f3f0);font-weight:700;line-height:1}
  .av-on{position:relative;display:inline-flex;flex:none;vertical-align:middle}
  .av-on::after{content:"";position:absolute;right:var(--o,-1px);bottom:var(--o,-1px);width:var(--d);height:var(--d);border-radius:50%;background:#81b64c;box-shadow:0 0 0 var(--r,2px) var(--card,#1c1c21)}
  .avatar-edit .av-on::after{right:4px;bottom:4px}
  .userbar{display:inline-flex;align-items:center;gap:2px;padding-left:6px;margin-left:4px;border-left:1px solid var(--hdr-line,#26262c)}
  .links .userbar a.ub-icon{position:relative;display:inline-flex !important;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border-radius:10px;color:var(--hdr-muted,var(--muted))}
  .links .userbar a.ub-icon:hover,.links .userbar a.ub-icon[aria-current]{color:var(--hdr-text,var(--text));background:var(--hdr-soft,var(--soft));box-shadow:none}
  .links .userbar a.ub-icon[aria-current]{color:var(--accent)}
  .ub-icon svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
  .ub-badge{position:absolute;top:2px;right:1px;min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:linear-gradient(135deg,#ffa23a,#ff6a3d);color:#1a0e02;font-size:.64rem;font-weight:800;line-height:17px;text-align:center;box-shadow:0 0 0 2px var(--hdr,#16161a)}
  @media (max-width:1180px){.links:has(.userbar) .btn[data-member-only]{display:none}}
  @media (max-width:860px){.ub-name{display:none}.links a[data-auth-link]{padding:3px;margin-left:2px}.links .userbar a.ub-icon{width:34px}.links a[href="play"]{display:inline-flex !important}}
  @media (max-width:420px){.links .userbar a.ub-icon{width:28px}.userbar{padding-left:2px;margin-left:2px}header nav.wrap:has(.userbar){gap:6px;padding:0 12px}}
  .toasts{position:fixed;right:16px;bottom:16px;z-index:200;display:grid;gap:10px;width:min(360px,calc(100vw - 32px))}
  .toast{background:#1d1d22;border:1px solid #2e2e35;color:#f4f3f0;border-radius:14px;padding:14px 16px;box-shadow:0 18px 40px rgba(0,0,0,.55);display:flex;gap:12px;align-items:flex-start;font-size:.9rem}
  .toast p{margin:0 0 10px}
  .toast .t-acts{display:flex;gap:6px;flex-wrap:wrap}
  .toast .t-btn{display:inline-block;background:linear-gradient(135deg,#ffa23a,#fb8b1e 45%,#ff6a3d);color:#1a0e02;font-weight:700;text-decoration:none;padding:7px 13px;border-radius:9px;border:0;cursor:pointer;font:inherit;font-size:.84rem;font-weight:700}
  .toast .t-btn.ghost{background:#2d2d33;color:#f4f3f0}
  .toast .t-x{margin-left:auto;background:none;border:0;color:#77767f;cursor:pointer;font-size:1.1rem;line-height:1;padding:0}
  @media (max-width:420px){.links:has(.userbar) .btn{display:none}}
  .links .userbar a.ub-icon[aria-expanded="true"]{color:var(--hdr-text,var(--text));background:var(--hdr-soft,var(--soft))}
  .ub-pop{position:fixed;z-index:60;display:flex;flex-direction:column;background:#1b1b20;color:#f4f3f0;border:1px solid #303038;border-radius:14px;box-shadow:0 24px 60px rgba(0,0,0,.6);overflow:hidden;animation:popIn .14s ease-out;font-size:.9rem}
  @keyframes popIn{from{opacity:0;transform:translateY(6px) scale(.98)}}
  .ub-pop a{text-decoration:none;color:inherit}
  .pop-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px 10px;border-bottom:1px solid #2a2a31}
  .pop-head b{font-size:.98rem}
  .pop-head a{color:#a7a5ad;font-size:.8rem;font-weight:600}.pop-head a:hover{color:#fb8b1e}
  .pop-list{flex:1;overflow-y:auto;padding:6px;min-height:120px;overscroll-behavior:contain}
  .pop-row{display:flex;align-items:center;gap:11px;padding:9px 9px;border-radius:10px;cursor:pointer}
  .pop-row:hover{background:#26262d}
  .pop-row.unread{background:rgba(251,139,30,.07)}.pop-row.unread:hover{background:rgba(251,139,30,.12)}
  .pop-txt{flex:1;min-width:0}
  .pop-t{font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:flex;align-items:center;gap:6px}
  .pop-s{color:#a7a5ad;font-size:.8rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .pop-meta{display:flex;align-items:center;gap:7px;flex:none;color:#8a8892;font-size:.74rem}
  .pop-dot{width:8px;height:8px;border-radius:50%;background:#ff6a3d;box-shadow:0 0 0 3px rgba(255,106,61,.18)}
  .pop-btn{border:0;border-radius:8px;padding:6px 11px;font:inherit;font-size:.78rem;font-weight:700;cursor:pointer;color:#1a0e02;background:linear-gradient(135deg,#ffa23a,#fb8b1e 45%,#ff6a3d)}
  .pop-btn:disabled{background:#2d2d33;color:#81b64c;cursor:default}
  .pop-ic{display:grid;place-items:center;width:30px;height:30px;border-radius:8px;color:#a7a5ad}
  .pop-ic:hover{background:#2d2d33;color:#fb8b1e}
  .pop-ic svg,.pop-dots svg,.pop-menu svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .pop-empty{padding:34px 16px;text-align:center;color:#a7a5ad;line-height:1.6}.pop-empty a{color:#fb8b1e}
  .pop-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 12px 9px 8px;border-top:1px solid #2a2a31}
  .pop-dots{display:grid;place-items:center;width:32px;height:28px;border-radius:8px;color:#a7a5ad}.pop-dots:hover{background:#2d2d33;color:#f4f3f0}
  .pop-dots svg{fill:currentColor;stroke:none;width:20px;height:20px}
  .pop-link{color:#fb8b1e !important;font-weight:650;font-size:.84rem}
  .pop-switch{display:inline-flex;align-items:center;gap:10px;margin:0;color:#d6d4da;font-size:.84rem;font-weight:650;cursor:pointer}
  .pop-switch input{position:absolute;opacity:0;width:1px;height:1px}
  .pop-switch i{position:relative;width:34px;height:20px;border-radius:99px;background:#3a3a42;transition:background .15s}
  .pop-switch i::after{content:"";position:absolute;top:3px;left:3px;width:14px;height:14px;border-radius:50%;background:#d6d4da;transition:transform .15s}
  .pop-switch input:checked + i{background:#fb8b1e}.pop-switch input:checked + i::after{transform:translateX(14px);background:#1a0e02}
  .pop-switch input:focus-visible + i{outline:2px solid #fb8b1e;outline-offset:2px}
  .pop-menu{display:grid;padding:7px}
  .pop-menu a,.pop-menu button{display:flex;align-items:center;gap:13px;padding:11px 12px;border-radius:10px;background:none;border:0;color:#f4f3f0;font:inherit;font-weight:650;font-size:.93rem;text-align:left;cursor:pointer}
  .pop-menu a:hover,.pop-menu button:hover{background:#26262d}
  .pop-menu svg{width:20px;height:20px;color:#fb8b1e}
  .pop-wide{display:none !important}
  @media (min-width:1061px){.pop-wide{display:flex !important}}`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
})();

function ensureBar(link) {
  let bar = link.nextElementSibling;
  if (bar && bar.classList.contains('userbar')) return bar;
  bar = document.createElement('span');
  bar.className = 'userbar';
  const items = [
    ['friends', 'friends', 'Friends'],
    ['messages', 'messages', 'Messages'],
    ['notifications', 'notifications', 'Notifications'],
    ['settings', 'profile', 'Settings']
  ];
  bar.innerHTML = items.map(([key, href, label]) =>
    `<a class="ub-icon" data-ub="${key}" href="${href}" title="${label}" aria-label="${label}" aria-haspopup="dialog" aria-expanded="false">${ICONS[key]}<span class="ub-badge" hidden></span></a>`).join('');
  const here = PAGE_NAME;
  bar.querySelectorAll('a').forEach(a => {
    if (pageOf(a.getAttribute('href')) === here) a.setAttribute('aria-current', 'page');
    // Each icon opens a small panel; the full page is one click further, from the panel
    a.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;   // new tab etc. still opens the page
      e.preventDefault(); togglePop(a.dataset.ub, a);
    });
  });
  link.after(bar);
  return bar;
}

// ---------- Pop-up panels for the bar icons ----------
const POP_IC = {
  gear: ICONS.settings,
  saved: '<svg viewBox="0 0 24 24"><path d="M6.5 3.5h11v17L12 16.5l-5.5 4z"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
  collapse: '<svg viewBox="0 0 24 24"><path d="M4 4v16M20 12H9M13 7l-5 5 5 5"/></svg>',
  expand: '<svg viewBox="0 0 24 24"><path d="M4 4v16M8 12h12M15 7l5 5-5 5"/></svg>',
  sound: '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 3.5 19 6v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6z"/></svg>',
  logout: '<svg viewBox="0 0 24 24"><path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14M10 16l-4-4 4-4M6 12h10"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path d="M4.5 5.5h15v10h-9l-4 3.5v-3.5h-2z"/></svg>',
  swords: '<svg viewBox="0 0 24 24"><path d="M14.5 4.5H19.5V9.5L9 20l-5-5zM4 20l3-3M15 15l5 5M17.5 17.5 20 15"/></svg>',
  dots: '<svg viewBox="0 0 24 24"><circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/></svg>'
};
let popEl = null, popKey = null, popBtn = null;
const popUnread = () => localStorage.getItem('popUnread') === '1';
function closePop() {
  if (!popEl) return;
  popEl.remove(); popEl = null;
  if (popBtn) popBtn.setAttribute('aria-expanded', 'false');
  popKey = popBtn = null;
}
function placePop() {
  if (!popEl || !popBtn) return;
  const vw = innerWidth, vh = innerHeight, w = Math.min(360, vw - 16);
  popEl.style.width = w + 'px';
  const bar = popBtn.closest('.userbar').getBoundingClientRect(), r = popBtn.getBoundingClientRect();
  if (matchMedia('(min-width:1061px)').matches) {          // sidebar: open upwards from the icons, like a sheet
    Object.assign(popEl.style, { left: '8px', right: 'auto', top: 'auto', bottom: (vh - bar.top + 8) + 'px', maxHeight: Math.min(560, bar.top - 16) + 'px' });
  } else {                                                  // top bar: drop down under the icon
    const left = Math.max(8, Math.min(r.right - w + 40, vw - w - 8));
    Object.assign(popEl.style, { left: left + 'px', right: 'auto', bottom: 'auto', top: (r.bottom + 8) + 'px', maxHeight: Math.min(560, vh - r.bottom - 16) + 'px' });
  }
}
function togglePop(key, btn) {
  if (popKey === key) return closePop();
  closePop();
  popKey = key; popBtn = btn;
  btn.setAttribute('aria-expanded', 'true');
  popEl = document.createElement('div');
  popEl.className = 'ub-pop';
  popEl.setAttribute('role', 'dialog');
  popEl.setAttribute('aria-label', btn.title);
  (btn.closest('header') || document.body).appendChild(popEl);
  renderPop();
}
async function renderPop() {
  const key = popKey, el = popEl;
  if (!el) return;
  const full = { friends: ['friends', 'All friends'], messages: ['messages', 'All messages'], notifications: ['notifications', 'All notifications'] }[key];
  const unreadToggle = key === 'messages' || key === 'notifications';
  if (key === 'settings') {
    const light = document.documentElement.dataset.theme === 'light', mini = isMini();
    el.innerHTML = `<div class="pop-menu">
      <a href="profile">${POP_IC.gear}All settings</a>
      <a href="saved">${POP_IC.saved}Saved games</a>
      <a href="sounds">${POP_IC.sound}Sounds</a>
      <button type="button" data-act="theme">${light ? POP_IC.moon : POP_IC.sun}${light ? 'Dark mode' : 'Light mode'}</button>
      <button type="button" data-act="mini" class="pop-wide">${mini ? POP_IC.expand : POP_IC.collapse}${mini ? 'Expand menu' : 'Collapse menu'}</button>
      <a href="fairplay">${POP_IC.shield}Fair play</a>
      <button type="button" data-act="logout">${POP_IC.logout}Log out</button></div>`;
    el.querySelector('[data-act=theme]').onclick = () => { setTheme(light ? 'dark' : 'light'); renderPop(); };
    el.querySelector('[data-act=mini]').onclick = () => { setMini(!mini); closePop(); };
    el.querySelector('[data-act=logout]').onclick = () => logOut();
    placePop(); return;
  }
  el.innerHTML = `<div class="pop-head"><b>${popBtn.title}</b><a href="${full[0]}">${full[1]} →</a></div><div class="pop-list"><div class="pop-empty">Loading…</div></div>
    <div class="pop-foot"><a class="pop-dots" href="${full[0]}" title="${full[1]}" aria-label="${full[1]}">${POP_IC.dots}</a>
    ${unreadToggle ? `<label class="pop-switch">Only show unread<input type="checkbox" ${popUnread() ? 'checked' : ''}><i></i></label>` : '<a class="pop-link" href="friends">Find players</a>'}</div>`;
  placePop();
  const sw = el.querySelector('.pop-switch input');
  if (sw) sw.onchange = () => { localStorage.setItem('popUnread', sw.checked ? '1' : ''); renderPop(); };
  const { data: { session } } = await sb.auth.getSession();
  if (!session || el !== popEl) return;
  const html = await (key === 'friends' ? popFriends : key === 'messages' ? popMessages : popNotifications)(session.user.id);
  if (el !== popEl) return;
  el.querySelector('.pop-list').innerHTML = html;
  wirePop(el, session.user.id);
}
const popRow = (url, av, title, sub, time, unread, acts) => `<div class="pop-row${unread ? ' unread' : ''}" data-url="${url}">${av}
  <div class="pop-txt"><div class="pop-t">${title}</div><div class="pop-s">${sub}</div></div>
  <div class="pop-meta">${time ? `<span>${time}</span>` : ''}${unread ? '<i class="pop-dot"></i>' : ''}${acts || ''}</div></div>`;
const shortAgo = d => { const s = timeAgo(d); return s === 'just now' ? 'now' : s.replace(/ ago$/, '').replace(/, \d{4}$/, ''); };

async function popProfiles(ids, extra) {
  const out = {};
  if (!ids.length) return out;
  const { data } = await sb.from('profiles').select('id, username, display_name, avatar_url, country, last_seen_at' + (extra || '')).in('id', ids);
  (data || []).forEach(p => out[p.id] = p);
  return out;
}
async function popFriends(me) {
  const { data: fr } = await sb.from('friendships').select('id, requester, addressee, status').or(`requester.eq.${me},addressee.eq.${me}`);
  const rows = fr || [];
  const incoming = rows.filter(f => f.status === 'pending' && f.addressee === me);
  const friends = rows.filter(f => f.status === 'accepted');
  const ppl = await popProfiles([...new Set([...incoming.map(f => f.requester), ...friends.map(f => f.requester === me ? f.addressee : f.requester)])], ', rating_blitz, games_blitz');
  const list = friends.map(f => ppl[f.requester === me ? f.addressee : f.requester]).filter(Boolean)
    .sort((a, b) => isOnline(b) - isOnline(a) || new Date(b.last_seen_at || 0) - new Date(a.last_seen_at || 0));
  let html = incoming.map(f => { const p = ppl[f.requester]; if (!p) return '';
    return popRow(playerURL(p.username), avatarHTML(p, 36), escapeHTML(p.username), 'Wants to be your friend', '', true,
      `<button class="pop-btn" data-fr-accept="${f.id}">Accept</button>`); }).join('');
  html += list.map(p => popRow(playerURL(p.username), avatarHTML(p, 36), escapeHTML(p.username) + ' ' + flagHTML(p.country, 12), lastOnlineText(p) || 'Friend', '', false,
    `<a class="pop-ic" href="messages?u=${encodeURIComponent(p.username)}" title="Message">${POP_IC.chat}</a><a class="pop-ic" href="play?opponent=${encodeURIComponent(p.username)}" title="Challenge">${POP_IC.swords}</a>`)).join('');
  return html || '<div class="pop-empty">No friends yet.<br><a href="friends">Find players to add</a></div>';
}
// Checks on a message you sent: one = sent, two = delivered, two in blue = seen
function msgTick(m) {
  const state = m.read_at ? 'Seen' : m.delivered_at ? 'Delivered' : 'Sent';
  const at = m.read_at || m.delivered_at;
  const label = state + (at ? ' ' + new Date(at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
  return `<span class="tick${m.read_at ? ' seen' : ''}" role="img" aria-label="${label}" title="${label}"><svg viewBox="0 0 20 12" aria-hidden="true"><path d="${state === 'Sent' ? 'm5 6.5 3.5 3.5L16 2' : 'm1.5 6.5 3.5 3.5L12.5 2M9 9l1 1 7.5-8'}"/></svg></span>`;
}
window.msgTick = msgTick;
// Tell senders that their messages reached this player
function markDelivered() { return sb.rpc('mark_messages_delivered').then(() => {}, () => {}); }
window.markDelivered = markDelivered;
async function popMessages(me) {
  const { data } = await sb.from('messages').select('*').or(`sender.eq.${me},recipient.eq.${me}`).order('created_at', { ascending: false }).limit(300);
  const convs = new Map();
  (data || []).forEach(m => {
    const other = m.sender === me ? m.recipient : m.sender;
    if (!convs.has(other)) convs.set(other, { last: m, unread: 0 });
    if (m.recipient === me && !m.read_at) convs.get(other).unread++;
  });
  let list = [...convs.entries()];
  if (popUnread()) list = list.filter(([, c]) => c.unread);
  const ppl = await popProfiles(list.map(([id]) => id));
  const html = list.slice(0, 30).map(([id, c]) => { const p = ppl[id] || { username: 'Player' };
    const mine = c.last.sender === me, snip = (mine ? 'You: ' : '') + c.last.body;
    return popRow('messages?u=' + encodeURIComponent(p.username), avatarHTML(p, 36), escapeHTML(p.username),
      c.unread > 1 ? `${c.unread} new messages` : (mine ? msgTick(c.last) : '') + escapeHTML(snip.length > 60 ? snip.slice(0, 60) + '…' : snip), shortAgo(c.last.created_at), c.unread > 0); }).join('');
  return html || `<div class="pop-empty">${popUnread() ? 'No unread messages.' : 'No messages yet.'}</div>`;
}
async function popNotifications(me) {
  let q = sb.from('notifications').select('id, actor, type, created_at, read_at, game_id, tournament_id, event_id, club_id').eq('user_id', me).order('created_at', { ascending: false }).limit(30);
  if (popUnread()) q = q.is('read_at', null);
  const { data } = await q;
  const notes = data || [];
  const ids = k => [...new Set(notes.map(n => n[k]).filter(Boolean))];
  const pick = async (table, cols, list) => { const o = {}; if (list.length) { const { data: r } = await sb.from(table).select(cols).in('id', list); (r || []).forEach(x => o[x.id] = x); } return o; };
  const [ppl, games, arenas, events, clubs, pend] = await Promise.all([
    popProfiles(ids('actor')), pick('games', 'id, status, base_seconds, increment_seconds, rated', ids('game_id')), pick('tournaments', 'id, name', ids('tournament_id')),
    pick('events', 'id, name', ids('event_id')), pick('clubs', 'id, slug, name', ids('club_id')),
    sb.from('friendships').select('id, requester').eq('addressee', me).eq('status', 'pending')
  ]);
  const pendingBy = {}; (pend.data || []).forEach(r => pendingBy[r.requester] = r.id);
  const tc = x => `${x.base_seconds >= 60 ? x.base_seconds / 60 : (x.base_seconds / 60).toFixed(1)}+${x.increment_seconds}`;
  const html = notes.map(n => {
    const p = ppl[n.actor] || { username: 'Chess Is A Vibe' }, who = escapeHTML(p.username);
    let title = who, sub = '', url = 'notifications', acts = '';
    const g = games[n.game_id], a = arenas[n.tournament_id], e = events[n.event_id], c = clubs[n.club_id];
    const clubURL = c ? 'club?c=' + encodeURIComponent(c.slug) : 'clubs';
    switch (n.type) {
      case 'friend_request': sub = 'Sent you a friend request'; url = playerURL(p.username);
        if (pendingBy[n.actor]) acts = `<button class="pop-btn" data-fr-accept="${pendingBy[n.actor]}">Accept</button>`; break;
      case 'friend_accepted': sub = 'Accepted your friend request'; url = playerURL(p.username); break;
      case 'new_member': sub = 'Just joined Chess Is A Vibe'; url = playerURL(p.username); break;
      case 'challenge': sub = g ? `Challenged you to a ${tc(g)} ${g.rated ? 'rated' : 'casual'} game` : 'Challenged you'; url = g ? 'game?id=' + g.id : url;
        if (g && g.status === 'pending') acts = `<button class="pop-btn" data-ch-accept="${g.id}">Accept</button>`; break;
      case 'challenge_accepted': sub = g ? `Accepted your ${tc(g)} challenge` : 'Accepted your challenge'; url = g ? 'game?id=' + g.id : url; break;
      case 'challenge_declined': sub = 'Declined your challenge'; break;
      case 'arena_invite': title = a ? escapeHTML(a.name) : 'Arena'; sub = `${who} invited you to this arena`; url = a ? 'tournament?id=' + a.id : 'tournaments'; break;
      case 'event_invite': title = e ? escapeHTML(e.name) : 'Knockout'; sub = `${who} invited you to this knockout`; url = e ? 'event?id=' + e.id : 'tournaments'; break;
      case 'event_started': title = e ? escapeHTML(e.name) : 'Knockout'; sub = 'The bracket is ready'; url = e ? 'event?id=' + e.id : 'tournaments'; break;
      case 'club_invite': title = c ? escapeHTML(c.name) : 'Club'; sub = `${who} invited you to join`; url = clubURL; break;
      case 'club_request': title = c ? escapeHTML(c.name) : 'Club'; sub = `${who} asked to join`; url = clubURL + (c ? '&tab=settings' : ''); break;
      case 'club_accepted': title = c ? escapeHTML(c.name) : 'Club'; sub = "You're now a member"; url = clubURL; break;
      case 'club_post': title = c ? escapeHTML(c.name) : 'Club'; sub = `New announcement from ${who}`; url = clubURL; break;
      default: sub = escapeHTML(String(n.type).replace(/_/g, ' '));
    }
    const av = c && n.type.startsWith('club_') && typeof clubBadge === 'function' ? clubBadge(c, 36) : avatarHTML(p, 36);
    return popRow(url, av, title, sub, shortAgo(n.created_at), !n.read_at, acts);
  }).join('');
  // Seen now: clear the bell's badge (the dots stay until the panel closes)
  if (notes.some(n => !n.read_at)) sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', me).is('read_at', null).then(() => refreshBadges());
  return html || `<div class="pop-empty">${popUnread() ? 'No unread notifications.' : "You're all caught up."}</div>`;
}
function wirePop(el) {
  el.querySelectorAll('.pop-row').forEach(r => r.onclick = e => { if (!e.target.closest('a,button')) location.href = r.dataset.url; });
  el.querySelectorAll('[data-fr-accept]').forEach(b => b.onclick = async () => {
    b.disabled = true; await sb.from('friendships').update({ status: 'accepted' }).eq('id', b.dataset.frAccept); b.textContent = 'Friends ✓';
  });
  el.querySelectorAll('[data-ch-accept]').forEach(b => b.onclick = async () => {
    b.disabled = true; const { error } = await sb.rpc('respond_challenge', { p_game: +b.dataset.chAccept, p_accept: true });
    if (!error) location.href = 'game?id=' + b.dataset.chAccept; else { b.textContent = 'Not started'; showToast('<div><p>' + escapeHTML(error.message) + '</p></div>'); }
  });
}
document.addEventListener('click', e => { if (popEl && !popEl.contains(e.target) && !(popBtn && popBtn.contains(e.target))) closePop(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && popEl) { const b = popBtn; closePop(); b && b.focus(); } });
addEventListener('resize', placePop);
// Collapsed sidebar, remembered per browser
try { if (localStorage.getItem('navMini') === '1') document.documentElement.classList.add('nav-mini'); } catch (e) {}

function setBadge(key, n) {
  document.querySelectorAll(`.userbar [data-ub="${key}"] .ub-badge`).forEach(b => {
    b.hidden = !n;
    b.textContent = n > 99 ? '99+' : n;
    b.parentElement.setAttribute('aria-label', b.parentElement.title + (n ? ` (${n} new)` : ''));
  });
}

async function refreshBadges() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return;
  const me = session.user.id;
  const [msgs, notes] = await Promise.all([
    sb.from('messages').select('id', { count: 'exact', head: true }).eq('recipient', me).is('read_at', null),
    sb.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', me).is('read_at', null)
  ]);
  setBadge('messages', msgs.count || 0);
  if (msgs.count) markDelivered();
  setBadge('notifications', notes.count || 0);
}
window.refreshBadges = refreshBadges;

async function updateAuthLink() {
  const links = document.querySelectorAll('[data-auth-link]');
  const memberOnly = document.querySelectorAll('[data-member-only]');
  if (!links.length && !memberOnly.length) return;
  const { session, profile } = await getMyProfile();
  // Things only for signed-in members, e.g. "Join on Chess.com", which visitors could mistake for signing up here
  memberOnly.forEach(el => { el.hidden = !session; });
  // Members don't need the "About" link in the menu
  document.querySelectorAll('.links a[href$="#about"]').forEach(a => { a.hidden = !!session; });
  // Parts of a page meant only for visitors who aren't members yet (e.g. "Create an account")
  document.querySelectorAll('[data-guest-only]').forEach(el => { el.hidden = !!session; });
  links.forEach(el => {
    if (session) {
      const name = profile ? profile.username : 'My profile';
      el.innerHTML = (profile ? avatarHTML({ ...profile, last_seen_at: null }, 28) : '') + `<span class="ub-name">${escapeHTML(name)}</span>`;
      el.href = profile ? playerURL(profile.username) : 'profile';
      el.title = 'My profile';
      ensureBar(el);
    } else {
      el.textContent = 'Log in';
      el.href = 'account';
      el.removeAttribute('title');
      const bar = el.nextElementSibling;
      if (bar && bar.classList.contains('userbar')) bar.remove();
    }
  });
  if (session) { refreshBadges(); listenForNotifications(); addAdminLink(); accountSync.useAccount(session.user.id); accountSync.start(); syncCourseProgress(); }
}
window.updateAuthLink = updateAuthLink;

// ---------- Light / dark mode ----------
// 'dark' (default), 'light' or 'system' (follow the device). Each page also sets it in <head> so it doesn't flash.
const themeChoice = () => { const t = localStorage.getItem('theme'); return t === 'light' || t === 'system' ? t : 'dark'; };
const lightQuery = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;
function applyTheme() {
  const c = themeChoice();
  document.documentElement.dataset.theme = c === 'system' ? (lightQuery && lightQuery.matches ? 'light' : 'dark') : c;
}
function setTheme(c) {
  try { localStorage.setItem('theme', c); } catch {}
  applyTheme(); accountSync.sync();   // save it to the account now: people often change it and leave the page
}
// Going Back can bring up a page exactly as it was left, still in the old mode: catch up
addEventListener('pageshow', e => {
  if (!e.persisted) return;
  applyTheme();
  accountSync.sync();
});
if (lightQuery && lightQuery.addEventListener) lightQuery.addEventListener('change', applyTheme);
window.addEventListener('storage', e => { if (e.key === 'theme') applyTheme(); });
applyTheme();
Object.assign(window, { themeChoice, setTheme, applyTheme });

// ---------- Everything saved follows the member to every device (supabase/023_member_data.sql) ----------
// Pages keep preferences and progress in localStorage. For members, the items below are also kept in their
// account: every change is noticed here (no page has to remember to upload it) and sent a moment later, and
// changes made on other devices are fetched when a page opens or you come back to it.
// To make a new saved item follow the member, add its localStorage key to this list.
const SYNC_KEYS = ['boardPrefs', 'boardSize', 'soundPick', 'sound', 'theme', 'notation', 'navMini', 'popUnread',
  'botOptions', 'computerBot', 'computerGame', 'botUse', 'coach', 'playTimeControl', 'practiceAssist', 'learnSettings',
  'reviewLines', 'puzzleStats', 'puzzleSeen', 'puzzleSetup', 'analysisPrefs', 'analysisEngine', 'analysisLast', 'analysisSaved', 'explorerPrefs', 'repertoire'];
// Items a page reads only once, when it opens: if one of them changes, the page starts again with the new value
// (unless you're already using it). Everything else is applied straight away.
const SYNC_RELOAD = {
  computer: ['botOptions', 'computerBot', 'computerGame'], practice: ['practiceAssist', 'botUse', 'computerBot', 'notation'],
  analysis: ['analysisPrefs', 'analysisEngine'], review: ['reviewLines', 'coach'], course: ['learnSettings', 'notation'],
  play: ['playTimeControl'], index: ['playTimeControl'], profile: ['boardPrefs', 'soundPick', 'sound'], sounds: ['soundPick']
};
const SYNC_LISTEN = { puzzles: ['puzzleStats', 'puzzleSeen', 'puzzleSetup'] };   // pages that update themselves ('accountsync')
const accountSync = (() => {
  const META = 'accountSync';   // { owner, fresh, k: { item: { r: version last seen, d: 1 if changed here since, ids } } }
  const rawSet = Storage.prototype.setItem, rawRemove = Storage.prototype.removeItem, tracked = new Set(SYNC_KEYS);
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const put = (k, v) => { try { v == null ? rawRemove.call(localStorage, k) : rawSet.call(localStorage, k, v); return true; } catch { return false; } };
  const parse = (s, d) => { try { const v = JSON.parse(s); return v && typeof v === 'object' ? v : d; } catch { return d; } };
  const meta = () => { const m = parse(get(META), {}); m.k = m.k || {}; return m; };
  const setMeta = m => put(META, JSON.stringify(m));
  const page = typeof PAGE_NAME === 'string' && PAGE_NAME ? PAGE_NAME : 'index';
  const pageKeys = [...(SYNC_RELOAD[page] || []), ...(SYNC_LISTEN[page] || [])];
  let touched = false, timer = 0, token = null, available = null;
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { touched = true; }, { capture: true, once: true });

  // Notice every change to a tracked item
  const isLocal = s => { try { return s === localStorage; } catch { return false; } };
  Storage.prototype.setItem = function (k, v) {
    const mine = tracked.has(k) && isLocal(this) && get(k) !== String(v);
    rawSet.call(this, k, v);
    if (mine) changedHere(k);
  };
  Storage.prototype.removeItem = function (k) {
    const mine = tracked.has(k) && isLocal(this) && get(k) !== null;
    rawRemove.call(this, k);
    if (mine) changedHere(k);
  };
  function changedHere(k) {
    const m = meta(); (m.k[k] = m.k[k] || { r: 0 }).d = 1; setMeta(m);
    clearTimeout(timer); timer = setTimeout(() => sync(), 800);
  }

  // Changed on this device and on another since they last agreed: combine lists and counts, otherwise this device wins
  const savedIds = v => Object.fromEntries((Array.isArray(parse(v, [])) ? parse(v, []) : []).map(x => [x.id, x.date || '']));
  function combine(k, mine, theirs, m) {
    if (theirs == null) return mine;
    if (mine == null) return k === 'analysisSaved' || k === 'repertoire' || k === 'puzzleSeen' || k === 'puzzleStats' ? theirs : mine;
    if (k === 'puzzleSeen') { const a = parse(theirs, []), b = parse(mine, []); return JSON.stringify([...new Set([...a, ...b])].slice(-6000)); }
    if (k === 'puzzleStats') return (parse(mine, {}).n || 0) >= (parse(theirs, {}).n || 0) ? mine : theirs;
    if (k === 'botUse') { const a = parse(theirs, {}), b = parse(mine, {}); for (const id in b) a[id] = Math.max(a[id] || 0, b[id]); return JSON.stringify(a); }
    if (k === 'repertoire') {   // entry by entry, the newest wins (a removed entry stays marked as removed, see explorer.js)
      const a = parse(theirs, {}), b = parse(mine, {}); for (const id in b) if (!a[id] || (b[id].t || 0) >= (a[id].t || 0)) a[id] = b[id]; return JSON.stringify(a);
    }
    if (k === 'analysisSaved') {
      const base = m.ids || {}, L = new Map(parse(mine, []).map(x => [x.id, x])), S = new Map(parse(theirs, []).map(x => [x.id, x])), out = [];
      for (const id of new Set([...L.keys(), ...S.keys()])) {
        const l = L.get(id), s = S.get(id);
        if (l && s) out.push((l.date || '') >= (s.date || '') ? l : s);
        else { const x = l || s; if (base[id] === undefined || base[id] !== (x.date || '')) out.push(x); }   // else: deleted on the other side
      }
      return JSON.stringify(out.sort((x, y) => (y.date || '').localeCompare(x.date || '')).slice(0, 100));
    }
    return mine;
  }

  // Someone else signed in on this device: put the previous member's items aside so the two never mix
  function useAccount(uid) {
    let m = meta();
    if (m.owner === uid) return;
    if (m.owner) {
      const keys = [...SYNC_KEYS, ...Object.keys(localStorage).filter(k => k.startsWith('learn:'))], vals = {};
      for (const k of keys) { const v = get(k); if (v != null) vals[k] = v; put(k, null); }
      put('syncStash:' + m.owner, JSON.stringify({ m, vals }));
      const back = parse(get('syncStash:' + uid), null);
      put('syncStash:' + uid, null);
      if (back && back.vals && back.m) { for (const k in back.vals) put(k, back.vals[k]); m = back.m; } else m = { owner: uid, fresh: 1, k: {} };
      setMeta(m); applied(SYNC_KEYS);
    } else { m.owner = uid; m.fresh = 1; m.k = m.k.theme ? { theme: m.k.theme } : {}; setMeta(m); }   // used signed out until now: the account's items win (except light/dark mode chosen here), the rest is added to it
  }

  function applied(keys) {
    if (!keys.length) return;
    const has = k => keys.includes(k);
    if (has('theme')) applyTheme();
    if (has('navMini')) showMini(get('navMini') === '1');
    if ((has('boardPrefs') || has('soundPick')) && window.applyBoardPrefs) window.applyBoardPrefs();
    dispatchEvent(new CustomEvent('accountsync', { detail: keys }));
    if (!touched && (SYNC_RELOAD[page] || []).some(has)) {
      const last = +sessionStorage.getItem('syncReload') || 0;
      if (Date.now() - last > 8000) { sessionStorage.setItem('syncReload', Date.now()); location.reload(); }
    }
  }

  async function run(tries) {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) { token = null; return { error: null, local: true }; }
    token = session.access_token; useAccount(session.user.id);
    const { data: list, error } = await sb.from('member_data').select('key, rev');
    if (error) { available = false; return { error }; }
    available = true;
    const server = Object.fromEntries(list.map(r => [r.key, r.rev]));
    let m = meta();
    // First time with this account: settings saved before member_data existed
    if (m.fresh && SYNC_KEYS.some(k => !server[k])) {
      const { data: p } = await sb.from('profiles').select('settings').eq('id', session.user.id).maybeSingle();
      const old = legacyItems(p && p.settings);
      m = meta(); const was = [];
      for (const k in old) if (!server[k] && !(m.k[k] || {}).d && !(k === 'theme' && get(k))) { if (get(k) !== old[k]) { put(k, old[k]); was.push(k); } m.k[k] = { r: 0, d: 1 }; }
      setMeta(m); applied(was);
    }
    // Fetch what changed elsewhere
    const need = SYNC_KEYS.filter(k => server[k] && server[k] !== (m.k[k] || {}).r);
    let rows = [];
    if (need.length) {
      const got = await sb.from('member_data').select('key, value, rev').in('key', need);
      if (got.error) return { error: got.error };
      rows = got.data;
    }
    m = meta(); const changed = [], fresh = m.fresh;
    if (m.owner !== session.user.id) return { error: null };
    for (const { key: k, value, rev } of rows) {
      const it = m.k[k] || { r: 0 }, mine = get(k);
      let next = value;
      if (mine !== value) {
        if (fresh && !it.d) { if (['puzzleSeen', 'puzzleStats', 'botUse', 'analysisSaved', 'repertoire'].includes(k) || value == null) next = combine(k, mine, value, {}); }
        else if (it.d) next = combine(k, mine, value, it);
        else if (touched && pageKeys.includes(k)) continue;   // in use on this page right now: leave it for the next page
        if (next !== mine) { if (!put(k, next)) continue; changed.push(k); }
      }
      m.k[k] = { r: rev, ...(next !== value ? { d: 1 } : {}), ...(k === 'analysisSaved' ? { ids: savedIds(value) } : {}) };
    }
    for (const k of SYNC_KEYS) {
      const it = m.k[k];
      if (!server[k] && get(k) != null && (fresh || (it && it.r))) m.k[k] = { r: 0, d: 1 };   // only this device has it
    }
    delete m.fresh; setMeta(m); applied(changed);
    // Send what changed here
    let again = false;
    for (const k of SYNC_KEYS) {
      const it = meta().k[k]; if (!it || !it.d) continue;
      const v = get(k);
      const { data: rev, error: err } = await sb.rpc('save_member_data', { p_key: k, p_value: v, p_rev: it.r || 0 });
      if (err) return { error: err };
      if (rev == null) { again = true; continue; }
      const n = meta(); if (n.owner !== session.user.id) return { error: null };
      n.k[k] = { r: rev, ...(get(k) !== v ? { d: 1 } : {}), ...(k === 'analysisSaved' ? { ids: savedIds(v) } : {}) }; setMeta(n);
    }
    return again && tries > 0 ? run(tries - 1) : { error: null };
  }
  let chain = Promise.resolve();
  const sync = () => { clearTimeout(timer); return chain = chain.then(() => run(3)).catch(error => ({ error })); };

  // Leaving the page: send what's still waiting (small items; the rest goes with the next page)
  function flush() {
    const m = meta(); if (!token || !available) return;
    for (const k of SYNC_KEYS) {
      const it = m.k[k], v = get(k);
      if (!it || !it.d || (v && v.length > 15000)) continue;
      fetch(SUPABASE_URL + '/rest/v1/rpc/save_member_data', { method: 'POST', keepalive: true, body: JSON.stringify({ p_key: k, p_value: v, p_rev: it.r || 0 }),
        headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' } }).catch(() => {});
    }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); else if (token) sync(); });
  addEventListener('pagehide', flush);

  let first = null;
  return {
    sync, useAccount,
    start: () => first || (first = sync()),
    // Wait for the account's latest items (but never long): pages that show them call this first
    ready: (ms = 2500) => Promise.race([first || (first = sync()), new Promise(r => setTimeout(r, ms))]),
    works: () => available
  };
})();
window.accountSync = accountSync;

// Settings used to be one small record on the profile; still read once per member, and used if member_data isn't there
function legacyItems(s) {
  const out = {}; if (!s || typeof s !== 'object') return out;
  const obj = (k, v) => { if (v && typeof v === 'object' && Object.keys(v).length) out[k] = JSON.stringify(v); };
  obj('boardPrefs', s.board); obj('soundPick', s.sounds); obj('puzzleStats', s.puzzles); obj('learnSettings', s.learn); obj('practiceAssist', s.practice);
  if (['fig', 'letter'].includes(s.notation)) out.notation = s.notation;
  if (['on', 'off'].includes(s.sound)) out.sound = s.sound;
  if (['dark', 'light', 'system'].includes(s.theme)) out.theme = s.theme;
  return out;
}
async function saveSettingsToAccount() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return { error: null, local: true };
  const r = await accountSync.sync();
  if (accountSync.works() !== false) return r;
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch { return {}; } };
  const settings = { board: read('boardPrefs'), sounds: read('soundPick'), sound: localStorage.getItem('sound') || 'on', theme: themeChoice() };
  const puzzles = read('puzzleStats'); if (puzzles && puzzles.n) settings.puzzles = puzzles;
  const learn = read('learnSettings'); if (Object.keys(learn).length) settings.learn = learn;
  const practice = read('practiceAssist'); if (Object.keys(practice).length) settings.practice = practice;
  if (['fig', 'letter'].includes(localStorage.getItem('notation'))) settings.notation = localStorage.getItem('notation');
  const { error } = await sb.from('profiles').update({ settings }).eq('id', session.user.id);
  return { error };
}
window.saveSettingsToAccount = saveSettingsToAccount;

// Club admins get a "Fair play" link in the menu
async function addAdminLink() {
  if (document.querySelector('.links a[data-admin-link]')) return;
  const { data } = await sb.rpc('is_admin');
  if (data !== true || document.querySelector('.links a[data-admin-link]')) return;
  const auth = document.querySelector('.links [data-auth-link]');
  if (!auth) return;
  const a = document.createElement('a');
  a.href = 'fairplay'; a.textContent = 'Fair play'; a.setAttribute('data-admin-link', '');
  auth.before(a);
  addNavIcons();
}

// ---------- Member search in the header ----------
(function addHeaderSearch() {
  const css = `
  .hsearch{position:relative;flex:1 1 170px;min-width:150px;max-width:280px;margin:0 auto 0 20px}
  .hsearch input{width:100%;height:38px;padding:0 12px 0 36px;border-radius:11px;border:1px solid transparent;background:var(--hdr-soft,var(--soft));color:var(--hdr-text,var(--text));font:inherit;font-size:.88rem}
  .hsearch input:hover{border-color:#34343b}
  .hsearch input:focus{outline:none;border-color:var(--accent);background:#1d1d22;box-shadow:0 0 0 3px rgba(251,139,30,.18)}
  .hsearch input::placeholder{color:#8a8992}
  .hsearch svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:16px;height:16px;fill:none;stroke:#8a8992;stroke-width:2;stroke-linecap:round;pointer-events:none}
  .hs-btn{display:none;background:none;border:0;color:var(--hdr-muted,var(--muted));width:36px;height:36px;border-radius:10px;cursor:pointer;padding:0;align-items:center;justify-content:center}
  .hs-btn:hover{background:var(--hdr-soft,var(--soft));color:var(--hdr-text,var(--text))}
  .hs-btn svg{position:static;transform:none;width:19px;height:19px;stroke:currentColor}
  .hs-list{position:absolute;left:0;right:0;top:44px;background:#1d1d22;border:1px solid #2e2e35;border-radius:12px;box-shadow:0 18px 40px rgba(0,0,0,.55);padding:5px;z-index:50;max-height:360px;overflow-y:auto}
  .hs-list a{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:8px;color:#f4f3f0;text-decoration:none;font-size:.88rem;font-weight:600}
  .hs-list a:hover,.hs-list a.on{background:#2d2d33;color:var(--accent)}
  .hs-list .hs-sub{color:#8a8992;font-size:.76rem;font-weight:400}
  .hs-list .hs-empty{padding:10px;color:#a9a8b0;font-size:.86rem}
  @media (max-width:1060px){
    .hsearch{flex:0 0 auto;min-width:0;margin:0 0 0 auto;max-width:none}
    .hsearch .hs-btn{display:inline-flex}
    .hsearch .hs-box{display:none;position:fixed;left:12px;right:12px;top:66px}
    .hsearch.open .hs-box{display:block}
    .hsearch .hs-list{top:42px}
  }`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const start = () => {
    const logo = document.querySelector('header nav .logo');
    if (!logo || document.querySelector('.hsearch')) return;
    const icon = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';
    const box = document.createElement('div');
    box.className = 'hsearch';
    box.innerHTML = `<button type="button" class="hs-btn" aria-label="Search members">${icon}</button>
      <div class="hs-box">${icon}<input type="search" placeholder="Search members" autocomplete="off" aria-label="Search members" role="combobox" aria-expanded="false" aria-controls="hsList">
      <div class="hs-list" id="hsList" role="listbox" hidden></div></div>`;
    logo.after(box);
    const input = box.querySelector('input'), list = box.querySelector('.hs-list');
    box.querySelector('.hs-btn').onclick = () => { box.classList.toggle('open'); if (box.classList.contains('open')) input.focus(); };
    let timer, seq = 0, active = -1;
    const close = () => { list.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; };
    async function run() {
      const q = input.value.trim().replace(/[^\p{L}\p{N}_ .-]/gu, '');
      if (!q) return close();
      const my = ++seq;
      const { data } = await sb.from('profiles').select('id, username, display_name, avatar_url, rating_blitz, games_blitz, last_seen_at')
        .not('username', 'is', null)
        .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`).order('username').limit(8);
      if (my !== seq) return;   // a newer search already answered
      const people = data || [];
      // Exact and starts-with matches first
      const ql = q.toLowerCase(), score = p => p.username.toLowerCase() === ql ? 0 : p.username.toLowerCase().startsWith(ql) ? 1 : 2;
      people.sort((a, b) => score(a) - score(b));
      list.innerHTML = people.length ? people.map(p => `<a href="${playerURL(p.username)}" role="option">${avatarHTML(p, 26)}<span>${escapeHTML(p.username)}<div class="hs-sub">${p.display_name ? escapeHTML(p.display_name) + ' · ' : ''}Blitz ${(p.games_blitz || 0) >= RATED_AFTER ? p.rating_blitz : 'unrated'}</div></span></a>`).join('')
        : '<div class="hs-empty">No members found.</div>';
      list.hidden = false; input.setAttribute('aria-expanded', 'true'); active = -1;
    }
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 200); });
    input.addEventListener('focus', () => { if (input.value.trim()) run(); });
    input.addEventListener('keydown', e => {
      const items = [...list.querySelectorAll('a')];
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!items.length) return;
        e.preventDefault();
        active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach((a, i) => a.classList.toggle('on', i === active));
      } else if (e.key === 'Enter') {
        const pick = items[active >= 0 ? active : 0];
        if (pick) location.href = pick.href;
      } else if (e.key === 'Escape') { close(); box.classList.remove('open'); input.blur(); }
    });
    document.addEventListener('click', e => { if (!box.contains(e.target)) { close(); box.classList.remove('open'); } });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

// ---------- Stockfish engine ----------
// Stockfish 19 (WebAssembly, single-threaded), served from this site: engine/ (see engine/README.md).
// The .js file runs as a worker and loads the .wasm file next to it.
const STOCKFISH_URL = 'engine/stockfish-19-lite-single.js';
function makeStockfish() {
  if (typeof WebAssembly === 'object') return new Worker(STOCKFISH_URL);
  return makeStockfishOld();
}
// Fallback for browsers without WebAssembly: the older Stockfish 10 (plain JavaScript).
// It is downloaded with an integrity check, so a changed or tampered file is refused.
const STOCKFISH = { url: 'https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js', integrity: 'sha384-VtbI9eXlyH0iLETxBo+yJZD0egEZcin9R4ntQlcrrKjRYSTQmdhoiY/jGV9SGw4Q' };
function makeStockfishOld() {
  // Messages sent before the engine has loaded are kept and passed on once it's ready
  const boot = 'var q=[];onmessage=function(e){q.push(e)};' +
    'fetch(' + JSON.stringify(STOCKFISH.url) + ',{integrity:' + JSON.stringify(STOCKFISH.integrity) + '})' +
    '.then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.text()})' +
    '.then(function(t){importScripts(URL.createObjectURL(new Blob([t],{type:"application/javascript"})));var h=self.onmessage;q.forEach(function(e){h.call(self,e)});q=null})' +
    '.catch(function(e){postMessage("info string engine failed to load: "+e.message)});';
  return new Worker(URL.createObjectURL(new Blob([boot], { type: 'application/javascript' })));
}
window.makeStockfish = makeStockfish;

// ---------- Opening review schedule (spaced repetition) ----------
// Each learned line keeps { due: day number, iv: days until the next review }.
// A clean review waits longer each time (1 → 3 → 7 → 16 → 35 → 75 days…); a miss brings it back tomorrow.
const REVIEW_STEPS = [1, 3, 7, 16, 35, 75, 150];
const reviewToday = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
function reviewDue(p) {                       // is this line's progress due for review today?
  if (!p || !p.l) return false;
  return p.due == null || p.due <= reviewToday();   // learned before reviews existed: due now
}
function reviewGrade(p, clean) {               // record a review; returns the days until the next one
  const today = reviewToday();
  if (p.last === today && p.due > today) return p.due - today;   // a second try the same day doesn't count
  const k = Math.max(0, REVIEW_STEPS.indexOf(Math.max(1, p.iv || 0)));   // the first review counts as the 1-day step
  p.iv = clean ? REVIEW_STEPS[Math.min(k + 1, REVIEW_STEPS.length - 1)] : 1;
  p.due = today + p.iv; p.last = today; p.n = (p.n || 0) + 1;
  return p.iv;
}
function reviewSchedule(p) {                   // a newly learned line: first review tomorrow
  if (p.due == null) { p.iv = 0; p.due = reviewToday() + 1; }
}
function courseDue(course, prog) {             // the lines of a course that are due today, soonest first
  const lines = course.chapters.flatMap(ch => ch.lines);
  return lines.filter(l => reviewDue(prog[l.id])).sort((a, b) => (prog[a.id].due ?? 0) - (prog[b.id].due ?? 0));
}
Object.assign(window, { reviewToday, reviewDue, reviewGrade, reviewSchedule, courseDue });

// ---------- Course progress saved to the member's account (supabase/022_course_progress.sql) ----------
// Progress lives in the browser ('learn:<course>') and, for members, in course_progress too.
// The two are merged line by line, keeping the newer record (t = when it last changed).
const COURSE_ID = /^[a-z0-9-]{1,40}$/;
const readJSON = k => { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
function mergeLineProgress(a, b) {
  const out = { ...a };
  const rank = x => [x.t || 0, x.last || 0, x.n || 0, (x.p || 0) + (x.l || 0)];
  for (const [id, r] of Object.entries(b || {})) {
    if (!r || typeof r !== 'object') continue;
    if (!out[id]) { out[id] = r; continue; }
    const ra = rank(out[id]), rb = rank(r);
    const i = ra.findIndex((v, k) => v !== rb[k]);
    if (i >= 0 && rb[i] > ra[i]) out[id] = r;
  }
  return out;
}
const sameLines = (a, b) => Object.keys({ ...a, ...b }).every(id => JSON.stringify(a[id]) === JSON.stringify(b[id]));
const progressChanged = courses => { if (courses.length) window.dispatchEvent(new CustomEvent('courseprogress', { detail: courses })); };
const signedIn = async () => { const { data: { session } } = await sb.auth.getSession(); return !!session; };

// On sign-in: bring the account's progress into this browser, and save anything only this browser had
let courseSync = null;
function syncCourseProgress() {
  return courseSync || (courseSync = (async () => {
    if (!await signedIn()) { courseSync = null; return; }
    const { data, error } = await sb.from('course_progress').select('course, progress');
    if (error) return;                                   // not set up yet, or offline: progress stays on this device
    const server = Object.fromEntries((data || []).map(r => [r.course, r.progress || {}]));
    const local = Object.keys(localStorage).filter(k => k.startsWith('learn:')).map(k => k.slice(6));
    const changed = [];
    for (const c of new Set([...Object.keys(server), ...local])) {
      if (!COURSE_ID.test(c)) continue;
      const mine = readJSON('learn:' + c), theirs = server[c] || {};
      const merged = mergeLineProgress(mine, theirs);
      if (!sameLines(merged, mine)) { try { localStorage.setItem('learn:' + c, JSON.stringify(merged)); } catch {} changed.push(c); }
      if (!sameLines(merged, theirs) && Object.keys(merged).length) await sb.rpc('save_course_progress', { p_course: c, p_progress: merged });
    }
    progressChanged(changed);
  })());
}
// After a change: merge with the account's latest copy (another device may have saved since), then save
const courseSaveTimers = {};
function saveCourseProgress(c) {
  if (!COURSE_ID.test(c)) return;
  clearTimeout(courseSaveTimers[c]);
  courseSaveTimers[c] = setTimeout(async () => {
    if (!await signedIn()) return;
    const { data, error } = await sb.from('course_progress').select('progress').eq('course', c).maybeSingle();
    if (error) return;
    const mine = readJSON('learn:' + c);
    const merged = mergeLineProgress(mine, data ? data.progress : {});
    if (!sameLines(merged, mine)) { try { localStorage.setItem('learn:' + c, JSON.stringify(merged)); } catch {} progressChanged([c]); }
    await sb.rpc('save_course_progress', { p_course: c, p_progress: merged });
  }, 1000);
}
// "Delete my progress": from this browser and from the account
async function deleteCourseProgress(c) {
  clearTimeout(courseSaveTimers[c]);
  try { localStorage.removeItem('learn:' + c); } catch {}
  if (await signedIn()) await sb.from('course_progress').delete().eq('course', c);
}
Object.assign(window, { syncCourseProgress, saveCourseProgress, deleteCourseProgress });

// ---------- Pop-up notices for challenges ----------
function showToast(html, wire) {
  let box = document.querySelector('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status');
  t.innerHTML = html + '<button class="t-x" aria-label="Close">×</button>';
  t.querySelector('.t-x').onclick = () => t.remove();
  box.appendChild(t);
  if (wire) wire(t);
  setTimeout(() => t.remove(), 60000);
}
window.showToast = showToast;

async function onNewNotification(n) {
  refreshBadges();
  if (n.type === 'new_member' && n.actor) {
    const { data: who } = await sb.from('profiles').select('id, username, display_name, avatar_url').eq('id', n.actor).maybeSingle();
    if (who) showToast(avatarHTML(who, 36) + '<div><p><b>' + escapeHTML(who.username) + '</b> just signed up</p><div class="t-acts"><a class="t-btn" href="' +
      playerURL(who.username) + '">See profile</a></div></div>');
    return;
  }
  if (n.type === 'arena_invite' && n.tournament_id) {
    const [{ data: actor }, { data: t }] = await Promise.all([
      sb.from('profiles').select('id, username, display_name, avatar_url').eq('id', n.actor).maybeSingle(),
      sb.from('tournaments').select('id, name').eq('id', n.tournament_id).maybeSingle()
    ]);
    if (actor && t) showToast(avatarHTML(actor, 36) + '<div><p><b>' + escapeHTML(actor.username) + '</b> invited you to the arena <b>' +
      escapeHTML(t.name) + '</b></p><div class="t-acts"><a class="t-btn" href="tournament?id=' + t.id + '">Open arena</a></div></div>');
    return;
  }
  if ((n.type === 'event_invite' || n.type === 'event_started') && n.event_id) {
    const [{ data: actor }, { data: e }] = await Promise.all([
      sb.from('profiles').select('id, username, display_name, avatar_url').eq('id', n.actor).maybeSingle(),
      sb.from('events').select('id, name').eq('id', n.event_id).maybeSingle()
    ]);
    if (!actor || !e) return;
    showToast(avatarHTML(actor, 36) + '<div><p>' + (n.type === 'event_invite'
      ? '<b>' + escapeHTML(actor.username) + '</b> invited you to the knockout event <b>' + escapeHTML(e.name) + '</b>'
      : 'The knockout event <b>' + escapeHTML(e.name) + '</b> has started!') +
      '</p><div class="t-acts"><a class="t-btn" href="event?id=' + e.id + '">' + (n.type === 'event_invite' ? 'Open event' : 'See bracket') + '</a></div></div>');
    return;
  }
  if (n.type && n.type.startsWith('club_') && n.club_id) {
    const [{ data: actor }, { data: c }] = await Promise.all([
      sb.from('profiles').select('id, username, display_name, avatar_url').eq('id', n.actor).maybeSingle(),
      sb.from('clubs').select('id, slug, name').eq('id', n.club_id).maybeSingle()
    ]);
    if (!actor || !c) return;
    const who = '<b>' + escapeHTML(actor.username) + '</b>', club = '<b>' + escapeHTML(c.name) + '</b>';
    const text = { club_invite: who + ' invited you to join the club ' + club, club_request: who + ' asked to join ' + club,
      club_accepted: 'Welcome! You\'re now a member of ' + club, club_post: who + ' posted an announcement in ' + club }[n.type];
    if (!text) return;
    const tab = n.type === 'club_request' ? '&tab=settings' : '';
    showToast(avatarHTML(actor, 36) + '<div><p>' + text + '</p><div class="t-acts"><a class="t-btn" href="club?c=' +
      encodeURIComponent(c.slug) + tab + '">' + (n.type === 'club_request' ? 'Review' : 'Open club') + '</a></div></div>');
    return;
  }
  if (!n.game_id || !['challenge', 'challenge_accepted'].includes(n.type)) return;
  const [{ data: actor }, { data: g }] = await Promise.all([
    sb.from('profiles').select('id, username, display_name, avatar_url').eq('id', n.actor).maybeSingle(),
    sb.from('games').select('id, base_seconds, increment_seconds, rated, status').eq('id', n.game_id).maybeSingle()
  ]);
  if (!actor || !g) return;
  const tc = (g.base_seconds >= 60 ? g.base_seconds / 60 : (g.base_seconds / 60).toFixed(1)) + '+' + g.increment_seconds;
  const who = '<b>' + escapeHTML(actor.username) + '</b>';
  const here = PAGE_NAME;
  if (typeof window.onGameNotice === 'function' && window.onGameNotice(n, g)) return;   // the page shows it itself (a rematch offer)
  if (n.type === 'challenge' && g.status === 'pending') {
    showToast(avatarHTML(actor, 36) + '<div><p>' + who + ' challenged you to a ' + tc + ' ' + (g.rated ? 'rated' : 'casual') + ' game</p><div class="t-acts"><button class="t-btn" data-a="yes">Accept</button><button class="t-btn ghost" data-a="no">Decline</button></div></div>', t => {
      t.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
        b.disabled = true;
        const { error } = await sb.rpc('respond_challenge', { p_game: g.id, p_accept: b.dataset.a === 'yes' });
        t.remove();
        if (error) showToast('<div><p>' + escapeHTML(error.message) + '</p></div>');
        else if (b.dataset.a === 'yes') location.href = 'game?id=' + g.id;
        refreshBadges();
      });
    });
  } else if (n.type === 'challenge_accepted' && g.status === 'active' && !(here === 'game' && location.search.includes('id=' + g.id))) {
    showToast(avatarHTML(actor, 36) + '<div><p>' + who + ' accepted your ' + tc + ' challenge</p><div class="t-acts"><a class="t-btn" href="game?id=' + g.id + '">Play now</a></div></div>');
  }
}

let notifyChannel = null;
async function listenForNotifications() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session || notifyChannel) return;
  notifyChannel = sb.channel('notify-' + session.user.id)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + session.user.id }, p => onNewNotification(p.new))
    .subscribe();
}

// Note when this member was last on the site (for "recently online" sorting); at most every 5 minutes
async function touchLastSeen() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return;
  const k = 'seenAt:' + session.user.id, last = +sessionStorage.getItem(k) || 0;
  if (Date.now() - last < 5 * 60e3) return;
  sessionStorage.setItem(k, Date.now());
  sb.rpc('touch_last_seen').then(() => {}, () => {});
}
setTimeout(touchLastSeen, 1500);

// Phones: pinching the page doesn't zoom it (double-tap is switched off in pages.css). Safari needs this as well.
['gesturestart', 'gesturechange'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));

// Holding a back or forward arrow runs quickly through the moves until it's let go or the game's first or last move.
// window.fastMoves is true meanwhile: no sounds or gliding pieces (board.js), and pages can skip slow drawing.
(function () {
  const HOLD = '#prev,button#next,button#prevBtn,[data-hold],[data-nav="prev"],[data-nav="next"]';
  let timer = 0, swallow = false;
  const stop = () => {
    clearTimeout(timer); timer = 0;
    if (window.fastMoves) { window.fastMoves = false; document.dispatchEvent(new Event('fastmovesend')); }
  };
  document.addEventListener('pointerdown', e => {
    stop(); swallow = false;
    const b = e.target.closest && e.target.closest(HOLD);
    if (!b || b.disabled || e.button) return;
    let wait = 90;
    const step = () => {
      if (b.disabled || !b.isConnected) return stop();
      window.fastMoves = swallow = true;
      b.click();
      wait = Math.max(30, wait - 6);
      timer = setTimeout(step, wait);
    };
    timer = setTimeout(step, 380);
  });
  ['pointerup', 'pointercancel'].forEach(t => document.addEventListener(t, stop));
  addEventListener('blur', stop);
  document.addEventListener('visibilitychange', stop);
  // Letting go also counts as a click: that would be one move too many
  document.addEventListener('click', e => { if (swallow && e.isTrusted) { swallow = false; if (e.target.closest(HOLD)) { e.preventDefault(); e.stopPropagation(); } } }, true);
  document.addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest(HOLD)) e.preventDefault(); });
})();

// ---------- Signed in or not ----------
// The page always shows the truth: if this device's session ends (logged out in another tab, "Sign out everywhere"
// on another device, or expired), or someone else signs in here, the page starts again as it should look now.
const WAS_IN = 'wasSignedIn';   // set while signed in, removed when the member logs out here: if it's still there without a session, tell them
let authUser, leaving = false, lastCheck = 0;   // authUser: member id, null when signed out, undefined until known
const authStore = (area, k, v) => { try { v === undefined ? 0 : v === null ? area.removeItem(k) : area.setItem(k, v); return area.getItem(k); } catch { return null; } };

function authIs(id) {
  const was = authUser; authUser = id;
  if (leaving) return;
  if (id) authStore(localStorage, WAS_IN, '1');
  if (was === undefined) { if (!id && authStore(localStorage, WAS_IN)) signedOutNotice(); return; }
  if (was !== id && (was || PAGE_NAME !== 'account')) { leaving = true; location.reload(); }
}
function signedOutNotice() {
  authStore(localStorage, WAS_IN, null);
  if (PAGE_NAME === 'account') return;   // already where they can log in
  const show = () => showToast('<div><p><b>You\'ve been signed out</b></p><p>Log in again to carry on.</p><div class="t-acts"><a class="t-btn" href="account">Log in</a></div></div>', t => {
    t.querySelector('a').onclick = () => authStore(sessionStorage, 'afterLogin', JSON.stringify({ to: location.pathname + location.search, at: Date.now() }));
  });
  if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
}
// After logging in from that notice: back to the page they were on (only ever a page of this site)
function afterLogin() {
  let n = null; try { n = JSON.parse(authStore(sessionStorage, 'afterLogin')); } catch {}
  authStore(sessionStorage, 'afterLogin', null);
  if (!n || typeof n.to !== 'string' || Date.now() - n.at > 30 * 60e3) return null;
  try { const u = new URL(n.to, location.origin); return u.origin === location.origin && !/^\/(account|profile)(\.html)?$/.test(u.pathname) ? u.pathname + u.search : null; } catch { return null; }
}
// Remove the session from this device even if the server can't be reached
async function forgetSession() {
  const { error } = await sb.auth.signOut({ scope: 'local' }).catch(error => ({ error }));
  if (error) authStore(localStorage, sb.auth.storageKey, null);
}
// Log out on this device only; the member's other devices stay signed in
async function logOut(to) {
  leaving = true; authStore(localStorage, WAS_IN, null);
  await forgetSession();
  location.replace(to || '/');
}
// Sign out on every device. Nothing changes if the server can't do it.
async function signOutEverywhere() {
  leaving = true;
  const { error } = await sb.auth.signOut({ scope: 'global' }).catch(error => ({ error }));
  if (error) { leaving = false; return { error }; }
  authStore(localStorage, WAS_IN, null); location.replace('/'); return { error: null };
}
// Ask the server whether this session still counts: when a page opens, on coming back to it (at most once a minute),
// and when a move is refused. A bad connection never signs anyone out.
async function checkSession(now) {
  const { data: { session } } = await sb.auth.getSession();
  const id = session ? session.user.id : null;
  if (leaving || authUser === undefined) return;
  if (id !== authUser) return authIs(id);
  if (!id || (!now && Date.now() - lastCheck < 60000)) return;
  lastCheck = Date.now();
  const refused = e => e && (e.name === 'AuthSessionMissingError' || (e.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429));
  if (!refused((await sb.auth.getUser()).error)) return;
  // Perhaps only the short-lived pass is out of date: try to renew it before giving up
  if (!refused((await sb.auth.refreshSession()).error)) return;
  await forgetSession(); authIs(null);
}
Object.assign(window, { logOut, signOutEverywhere, checkSession, afterLogin });
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkSession(); });
addEventListener('pageshow', e => { if (e.persisted) checkSession(); });
setTimeout(checkSession, 1200);

// Run Supabase calls outside the auth callback to avoid blocking it
sb.auth.onAuthStateChange((event, session) => { setTimeout(() => { authIs(session ? session.user.id : null); if (!leaving) updateAuthLink(); }, 0); });
updateAuthLink();
// Check for new messages and notifications every minute while the page is open
setInterval(() => { if (!document.hidden) refreshBadges(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshBadges(); });
