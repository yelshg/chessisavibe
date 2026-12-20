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
function playerURL(username) { return 'player.html?u=' + encodeURIComponent(username); }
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
  tournaments: '<svg viewBox="0 0 24 24"><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 14v3.5M8 20.5h8M9.5 17.5h5"/></svg>',
  clubs: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19.5a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9.5" r="2.5"/><path d="M15.8 14.3a4.6 4.6 0 0 1 5.2 4.7"/></svg>',
  fairplay: '<svg viewBox="0 0 24 24"><path d="M12 3.5 19 6v5.5c0 4.3-3 7.6-7 9-4-1.4-7-4.7-7-9V6z"/><path d="m9 12 2 2 4-4"/></svg>'
};
function addNavIcons() {
  document.querySelectorAll('header .links > a:not(.btn):not([data-auth-link])').forEach(a => {
    if (a.querySelector('.nav-ic')) return;
    const h = a.getAttribute('href') || '';
    const key = h.includes('#about') ? 'about' : h.startsWith('play') ? 'play' : h.startsWith('puzzles') ? 'puzzles'
      : h.startsWith('tournament') ? 'tournaments' : h.startsWith('club') ? 'clubs' : h.startsWith('fairplay') ? 'fairplay' : null;
    if (key) a.insertAdjacentHTML('afterbegin', `<span class="nav-ic" aria-hidden="true">${NAV_ICONS[key]}</span>`);
  });
  addPlayMenu();
}

// "Play" opens a small menu on hover: play online, play the computer, tournaments
const PLAY_SUB = [
  ['play.html', 'Play online', 'Get matched or challenge a member', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>', /^(play|game)\.html$/],
  ['computer.html', 'Play the computer', 'Stockfish at any level', '<svg viewBox="0 0 24 24"><rect x="5" y="7" width="14" height="11" rx="3"/><path d="M12 7V4M9.5 12h.01M14.5 12h.01M9.5 15h5"/></svg>', /^computer\.html$/],
  ['tournaments.html', 'Tournaments', 'Arenas and knockouts', NAV_ICONS.tournaments, /^(tournaments?|events?)\.html$/]
];
function addPlayMenu() {
  const play = document.querySelector('header .links > a[href^="play.html"]:not(.btn)');
  if (!play || play.closest('.nav-drop')) return;
  const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
  const drop = document.createElement('div');
  drop.className = 'nav-drop';
  play.replaceWith(drop);
  drop.appendChild(play);
  play.setAttribute('aria-haspopup', 'true');
  play.setAttribute('aria-expanded', 'false');
  let here = false;
  const sub = document.createElement('div');
  sub.className = 'nav-sub';
  sub.innerHTML = PLAY_SUB.map(([href, name, desc, ic, re]) => {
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
  @media (max-width:860px){.ub-name{display:none}.links a[data-auth-link]{padding:3px;margin-left:2px}.links .userbar a.ub-icon{width:34px}.links a[href="play.html"]{display:inline-flex !important}}
  @media (max-width:420px){.links .userbar a.ub-icon{width:30px}.userbar{padding-left:2px;margin-left:2px}}
  .toasts{position:fixed;right:16px;bottom:16px;z-index:200;display:grid;gap:10px;width:min(360px,calc(100vw - 32px))}
  .toast{background:#1d1d22;border:1px solid #2e2e35;color:#f4f3f0;border-radius:14px;padding:14px 16px;box-shadow:0 18px 40px rgba(0,0,0,.55);display:flex;gap:12px;align-items:flex-start;font-size:.9rem}
  .toast p{margin:0 0 10px}
  .toast .t-acts{display:flex;gap:6px;flex-wrap:wrap}
  .toast .t-btn{display:inline-block;background:linear-gradient(135deg,#ffa23a,#fb8b1e 45%,#ff6a3d);color:#1a0e02;font-weight:700;text-decoration:none;padding:7px 13px;border-radius:9px;border:0;cursor:pointer;font:inherit;font-size:.84rem;font-weight:700}
  .toast .t-btn.ghost{background:#2d2d33;color:#f4f3f0}
  .toast .t-x{margin-left:auto;background:none;border:0;color:#77767f;cursor:pointer;font-size:1.1rem;line-height:1;padding:0}
  @media (max-width:420px){.links:has(.userbar) .btn{display:none}}`;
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
    ['friends', 'friends.html', 'Friends'],
    ['messages', 'messages.html', 'Messages'],
    ['notifications', 'notifications.html', 'Notifications'],
    ['saved', 'saved.html', 'Saved games'],
    ['settings', 'profile.html', 'Settings']
  ];
  bar.innerHTML = items.map(([key, href, label]) =>
    `<a class="ub-icon" data-ub="${key}" href="${href}" title="${label}" aria-label="${label}">${ICONS[key]}<span class="ub-badge" hidden></span></a>`).join('');
  const here = location.pathname.split('/').pop();
  bar.querySelectorAll('a').forEach(a => { if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page'); });
  link.after(bar);
  return bar;
}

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
      el.href = profile ? playerURL(profile.username) : 'profile.html';
      el.title = 'My profile';
      ensureBar(el);
    } else {
      el.textContent = 'Log in';
      el.href = 'account.html';
      el.removeAttribute('title');
      const bar = el.nextElementSibling;
      if (bar && bar.classList.contains('userbar')) bar.remove();
    }
  });
  if (session) { refreshBadges(); listenForNotifications(); addAdminLink(); syncSettings(profile); }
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
function setTheme(c) { localStorage.setItem('theme', c); applyTheme(); }
if (lightQuery && lightQuery.addEventListener) lightQuery.addEventListener('change', applyTheme);
window.addEventListener('storage', e => { if (e.key === 'theme') applyTheme(); });
applyTheme();
Object.assign(window, { themeChoice, setTheme, applyTheme });

// A member's saved Settings (board, pieces, sounds, gameplay, theme) follow them to every device
function syncSettings(profile) {
  const s = profile && profile.settings;
  if (!s || typeof s !== 'object') return;
  let changed = false;
  const put = (key, val) => { if (val && typeof val === 'object') { const j = JSON.stringify(val); if (localStorage.getItem(key) !== j) { localStorage.setItem(key, j); changed = true; } } };
  put('boardPrefs', s.board);
  put('soundPick', s.sounds);
  put('puzzleStats', s.puzzles);
  if (typeof s.sound === 'string' && localStorage.getItem('sound') !== s.sound) { localStorage.setItem('sound', s.sound); changed = true; }
  if (['dark', 'light', 'system'].includes(s.theme) && localStorage.getItem('theme') !== s.theme) { localStorage.setItem('theme', s.theme); applyTheme(); }
  if (changed && window.applyBoardPrefs) window.applyBoardPrefs();
}
async function saveSettingsToAccount() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return { error: null, local: true };
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch { return {}; } };
  const settings = { board: read('boardPrefs'), sounds: read('soundPick'), sound: localStorage.getItem('sound') || 'on', theme: themeChoice() };
  const puzzles = read('puzzleStats'); if (puzzles && puzzles.n) settings.puzzles = puzzles;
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
  a.href = 'fairplay.html'; a.textContent = 'Fair play'; a.setAttribute('data-admin-link', '');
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
  if (n.type === 'arena_invite' && n.tournament_id) {
    const [{ data: actor }, { data: t }] = await Promise.all([
      sb.from('profiles').select('id, username, display_name, avatar_url').eq('id', n.actor).maybeSingle(),
      sb.from('tournaments').select('id, name').eq('id', n.tournament_id).maybeSingle()
    ]);
    if (actor && t) showToast(avatarHTML(actor, 36) + '<div><p><b>' + escapeHTML(actor.username) + '</b> invited you to the arena <b>' +
      escapeHTML(t.name) + '</b></p><div class="t-acts"><a class="t-btn" href="tournament.html?id=' + t.id + '">Open arena</a></div></div>');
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
      '</p><div class="t-acts"><a class="t-btn" href="event.html?id=' + e.id + '">' + (n.type === 'event_invite' ? 'Open event' : 'See bracket') + '</a></div></div>');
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
    showToast(avatarHTML(actor, 36) + '<div><p>' + text + '</p><div class="t-acts"><a class="t-btn" href="club.html?c=' +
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
  const here = location.pathname.split('/').pop();
  if (typeof window.onGameNotice === 'function' && window.onGameNotice(n, g)) return;   // the page shows it itself (a rematch offer)
  if (n.type === 'challenge' && g.status === 'pending') {
    showToast(avatarHTML(actor, 36) + '<div><p>' + who + ' challenged you to a ' + tc + ' ' + (g.rated ? 'rated' : 'casual') + ' game</p><div class="t-acts"><button class="t-btn" data-a="yes">Accept</button><button class="t-btn ghost" data-a="no">Decline</button></div></div>', t => {
      t.querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
        b.disabled = true;
        const { error } = await sb.rpc('respond_challenge', { p_game: g.id, p_accept: b.dataset.a === 'yes' });
        t.remove();
        if (!error && b.dataset.a === 'yes') location.href = 'game.html?id=' + g.id;
        refreshBadges();
      });
    });
  } else if (n.type === 'challenge_accepted' && g.status === 'active' && !(here === 'game.html' && location.search.includes('id=' + g.id))) {
    showToast(avatarHTML(actor, 36) + '<div><p>' + who + ' accepted your ' + tc + ' challenge</p><div class="t-acts"><a class="t-btn" href="game.html?id=' + g.id + '">Play now</a></div></div>');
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

// Run Supabase calls outside the auth callback to avoid blocking it
sb.auth.onAuthStateChange(() => setTimeout(updateAuthLink, 0));
updateAuthLink();
// Check for new messages and notifications every minute while the page is open
setInterval(() => { if (!document.hidden) refreshBadges(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshBadges(); });
