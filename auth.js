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

const PROFILE_FIELDS = 'id, username, display_name, chesscom_username, status, country, avatar_url, views, created_at';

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
function avatarHTML(p, size) {
  size = size || 32;
  const name = (p && (p.display_name || p.username)) || '?';
  if (p && p.avatar_url) {
    return `<img class="avatar" src="${escapeHTML(p.avatar_url)}" alt="" width="${size}" height="${size}" referrerpolicy="no-referrer" style="width:${size}px;height:${size}px">`;
  }
  // A coloured circle with the player's first letter
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `<span class="avatar avatar-letter" style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.45)}px;background:hsl(${h} 45% 32%)">${escapeHTML(name[0].toUpperCase())}</span>`;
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
  settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/></svg>'
};

(function addBarStyles() {
  const css = `
  .links a[data-auth-link]{display:inline-flex;align-items:center;gap:8px;color:var(--text);font-weight:600;text-decoration:none;white-space:nowrap}
  .avatar{display:inline-flex;align-items:center;justify-content:center;border-radius:8px;object-fit:cover;flex:none;color:#fff;font-weight:700;line-height:1}
  .userbar{display:inline-flex;align-items:center;gap:2px}
  .links .userbar a.ub-icon{position:relative;display:inline-flex !important;align-items:center;justify-content:center;width:36px;height:36px;border-radius:10px;color:var(--muted)}
  .links .userbar a.ub-icon:hover,.links .userbar a.ub-icon[aria-current]{color:var(--text);background:rgba(255,255,255,.06)}
  .ub-icon svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .ub-badge{position:absolute;top:1px;right:0;min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:#e5533d;color:#fff;font-size:.68rem;font-weight:700;line-height:17px;text-align:center}
  @media (max-width:760px){.links{gap:12px !important}.ub-name{display:none}.links .userbar a.ub-icon{width:32px}}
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
  if (!links.length) return;
  const { session, profile } = await getMyProfile();
  links.forEach(el => {
    if (session) {
      const name = profile ? profile.username : 'My profile';
      el.innerHTML = (profile ? avatarHTML(profile, 28) : '') + `<span class="ub-name">${escapeHTML(name)}</span>`;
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
  if (session) refreshBadges();
}
window.updateAuthLink = updateAuthLink;

// Run Supabase calls outside the auth callback to avoid blocking it
sb.auth.onAuthStateChange(() => setTimeout(updateAuthLink, 0));
updateAuthLink();
// Check for new messages and notifications every minute while the page is open
setInterval(() => { if (!document.hidden) refreshBadges(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshBadges(); });
