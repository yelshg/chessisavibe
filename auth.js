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

const PROFILE_FIELDS = 'id, username, display_name, status, country, avatar_url, views, created_at, rating_bullet, rating_blitz, rating_rapid, games_bullet, games_blitz, games_rapid, last_seen_at';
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

// ---------- The menu's account part (the menu itself: nav.js) ----------
const PAGE_NAME = siteNav.page, pageOf = siteNav.pageOf;

(function addBarStyles() {
  const css = `
  .avatar{display:inline-flex;align-items:center;justify-content:center;border-radius:50%;object-fit:cover;flex:none;background:var(--soft2,#2d2d33);color:var(--text,#f4f3f0);font-weight:700;line-height:1}
  .av-on{position:relative;display:inline-flex;flex:none;vertical-align:middle}
  .av-on::after{content:"";position:absolute;right:var(--o,-1px);bottom:var(--o,-1px);width:var(--d);height:var(--d);border-radius:50%;background:#81b64c;box-shadow:0 0 0 var(--r,2px) var(--card,#1c1c21)}
  .avatar-edit .av-on::after{right:4px;bottom:4px}
  .toasts{position:fixed;right:16px;bottom:calc(16px + var(--navb,0px));z-index:200;display:grid;gap:10px;width:min(360px,calc(100vw - 32px))}
  .toast{background:#1d1d22;border:1px solid #2e2e35;color:#f4f3f0;border-radius:14px;padding:14px 16px;box-shadow:0 18px 40px rgba(0,0,0,.55);display:flex;gap:12px;align-items:flex-start;font-size:.9rem}
  .toast p{margin:0 0 10px}
  .toast .t-acts{display:flex;gap:6px;flex-wrap:wrap}
  .toast .t-btn{display:inline-block;background:var(--toast-btn,linear-gradient(135deg,#ffa23a,#fb8b1e 45%,#ff6a3d));color:#1a0e02;font-weight:700;text-decoration:none;padding:7px 13px;border-radius:9px;border:0;cursor:pointer;font:inherit;font-size:.84rem;font-weight:700}
  .toast .t-btn.ghost{background:#2d2d33;color:#f4f3f0}
  .toast .t-x{margin-left:auto;background:none;border:0;color:#77767f;cursor:pointer;font-size:1.1rem;line-height:1;padding:0}
  .ch-ban{display:flex;align-items:center;gap:12px;padding:12px;background:var(--cv-ivory,#f5efe4);color:var(--cv-ink,#141414);box-shadow:0 18px 40px rgba(0,0,0,.45);animation:ch-in .28s cubic-bezier(.2,.8,.2,1)}
  .ch-ban>div{flex:1;min-width:0} .ch-ban p{margin:0;font-weight:600;line-height:1.3;overflow-wrap:anywhere} .ch-ban a{color:inherit} .ch-ban small{display:block;margin-top:2px;font-size:.8rem;line-height:1.35}
  .ch-ban button{display:grid;place-items:center;flex:none;width:48px;height:48px;padding:0;border:2px solid currentColor;border-radius:2px;background:none;color:inherit;cursor:pointer}
  .ch-ban button svg{width:24px;height:24px;stroke-width:2.4} .ch-ban button[data-yes]{background:var(--cv-orange,#ff8f1f);border-color:var(--cv-orange,#ff8f1f);color:#141414} .ch-ban button:disabled{opacity:.5} .ch-ban button:focus-visible{outline:3px solid var(--cv-ink,#141414);outline-offset:2px}
  .ch-ban.warn{border-left:6px solid #e2a324} .ch-ban.warn button{width:40px;height:40px;border:0}
  @keyframes ch-in{from{opacity:0;transform:translateY(16px)}} @media (prefers-reduced-motion:reduce){.ch-ban{animation:none}}
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);
})();

// ---------- Small panels for friends, messages and notifications ----------
const POP_IC = {
  chat: '<svg viewBox="0 0 24 24"><path d="M4.5 5.5h15v10h-9l-4 3.5v-3.5h-2z"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/></svg>',
  swords: '<svg viewBox="0 0 24 24"><path d="M14.5 4.5H19.5V9.5L9 20l-5-5zM4 20l3-3M15 15l5 5M17.5 17.5 20 15"/></svg>'
};
let popEl = null, popKey = null, popBtn = null;
const popUnread = () => localStorage.getItem('popUnread') === '1';
function closePop() {
  if (!popEl) return;
  popEl.remove(); popEl = null; siteNav.room(0);
  if (popBtn) popBtn.setAttribute('aria-expanded', 'false');
  popKey = popBtn = null;
}
function placePop() {
  if (!popEl || !popBtn) return;
  const r = popBtn.getBoundingClientRect();
  if (!r.width) return closePop();   // the window became phone-sized: the side menu is gone
  // Beside the menu, never wider than 340, and ending where the button ends
  const left = siteNav.isPlaying() ? 0 : document.querySelector('.cv-rail').getBoundingClientRect().right + 6;
  Object.assign(popEl.style, { left: left + 'px', width: Math.min(340, innerWidth - left - 8) + 'px', bottom: Math.max(8, innerHeight - r.bottom) + 'px', maxHeight: Math.min(560, r.bottom - 16) + 'px' });
  siteNav.room(popEl.offsetWidth);
}
function togglePop(key, btn) {
  if (popKey === key) return closePop();
  closePop();
  popKey = key; popBtn = btn;
  btn.setAttribute('aria-expanded', 'true');
  popEl = document.createElement('div');
  popEl.className = 'ub-pop';
  popEl.setAttribute('role', 'dialog');
  popEl.setAttribute('aria-label', btn.dataset.name); popEl.tabIndex = -1;
  btn.closest('header').appendChild(popEl);
  renderPop();
  if (btn.matches(':focus-visible')) popEl.focus();
}
async function renderPop() {
  const key = popKey, el = popEl;
  if (!el) return;
  const full = { friends: ['friends', 'All friends'], messages: ['messages', 'All messages'], notifications: ['notifications', 'All notifications'] }[key];
  const unreadToggle = key === 'messages' || key === 'notifications';
  el.innerHTML = `<div class="pop-head"><b>${popBtn.dataset.name}</b><a href="${full[0]}">${full[1]} →</a><button type="button" class="nav-x" aria-label="Close"><svg class="cv-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="pop-list"><div class="pop-empty">Loading…</div></div>
    <div class="pop-foot">${unreadToggle ? `<label class="pop-switch">Only show unread<input type="checkbox" ${popUnread() ? 'checked' : ''}><i></i></label>` : '<a class="pop-link" href="friends">Find players</a>'}</div>`;
  placePop();
  el.querySelector('.nav-x').onclick = () => { const b = popBtn; closePop(); if (b) b.focus({ focusVisible: false }); };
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
  const live = await liveGames(list.map(p => p.id)) || {};
  const play = p => { const g = live[p.id], own = g && [g.white, g.black].includes(me), name = escapeHTML(p.username);
    return g ? `<a class="pop-ic" href="game?id=${g.id}" title="${own ? 'Your game' : 'Watch'}" aria-label="${own ? 'Open your game with' : 'Watch the game of'} ${name}">${POP_IC.eye}</a>`
      : `<a class="pop-ic" href="play?opponent=${encodeURIComponent(p.username)}" title="Challenge" aria-label="Challenge ${name}">${POP_IC.swords}</a>`; };
  let html = incoming.map(f => { const p = ppl[f.requester]; if (!p) return '';
    return popRow(playerURL(p.username), avatarHTML(p, 36), escapeHTML(p.username), 'Wants to be your friend', '', true,
      `<button class="pop-btn" data-fr-accept="${f.id}">Accept</button>`); }).join('');
  html += list.map(p => popRow(playerURL(p.username), avatarHTML(p, 36), escapeHTML(p.username) + ' ' + flagHTML(p.country, 12), live[p.id] ? 'Playing now' : lastOnlineText(p) || 'Friend', '', false,
    `<a class="pop-ic" href="messages?u=${encodeURIComponent(p.username)}" title="Message" aria-label="Message ${escapeHTML(p.username)}">${POP_IC.chat}</a>${play(p)}`)).join('');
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
// ---------- What a notification about a tournament says (database update 055 adds the details in n.info) ----------
// name: the tournament's name. Answers { name, text, url, go } with safe HTML, or null when it is another kind of notification.
const TOUR_NOTES = /^(event_(invite|changed|started|waiting|next|soon|result|undone|removed|cancelled)|arena_(invite|soon|ended|cancelled))$/;
function tournamentNote(n, name, who) {
  if (!TOUR_NOTES.test(n.type)) return null;
  const i = n.info || {}, ev = n.type.startsWith('event_'), gone = ev ? !n.event_id : !n.tournament_id;
  const clock = d => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const date = d => new Date(d).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
  const at = d => (sameDay(d, Date.now()) ? 'today' : date(d)) + ' at ' + clock(d);
  const was = (o, d) => sameDay(o, d) ? clock(o) : date(o) + ', ' + clock(o);
  const tc = x => `${x[0] >= 60 ? x[0] / 60 : (x[0] / 60).toFixed(2).replace(/0$/, '')}+${x[1]}`;
  const vs = (x, start) => x.opp ? `${start} against ${escapeHTML(x.opp)}` : start;
  const url = gone ? 'tournaments' : (ev ? 'event?id=' + n.event_id : 'tournament?id=' + n.tournament_id);
  const out = (text, tab, go) => ({ name: escapeHTML(i.name || name || (ev ? 'Knockout' : 'Tournament')), text, url: url + (tab && !gone ? '#' + tab : ''), go: gone ? '' : go || 'Open' });
  const change = (c, all) => {
    const has = k => all.find(x => x.k === k);
    switch (c.k) {
      case 'starts': return c.new ? `It now starts ${at(c.new)}${c.old ? ` (was ${was(c.old, c.new)})` : ''}.` : 'It has no start time now.';
      case 'match': return c.new ? (c.old ? `${vs(c, 'Your match')} moved from ${was(c.old, c.new)} to ${sameDay(c.old, c.new) ? `${clock(c.new)}, ${sameDay(c.new, Date.now()) ? 'today' : date(c.new)}` : `${date(c.new)}, ${clock(c.new)}`}.` : `${vs(c, 'Your match')} is ${at(c.new)}.`) : `${vs(c, 'Your match')} has no planned time now.`;
      case 'clocks': return Array.isArray(c.new) ? `Clocks of a match: ${c.new.map(p => `${+p.m} min of ${tc([p.b, p.i])}`).join(', then ')}.` : 'One clock for the whole match now.';
      case 'tc': return has('clocks') && has('clocks').new ? '' : `Time control: ${tc(c.new)}${c.old ? ` (was ${tc(c.old)})` : ''}.`;
      case 'minutes': return has('clocks') && has('clocks').new ? '' : `A match lasts ${+c.new} minutes${c.old ? ` (was ${+c.old})` : ''}.`;
      case 'rated': return c.new ? 'The games are rated now.' : 'The games are unrated now.';
      case 'format': return c.new === 'double' ? 'Double elimination now: you are out after two lost matches.' : 'Single elimination now: you are out after one lost match.';
      case 'weekend': return c.new ? 'One round a day now, on weekends.' : 'The rounds follow each other on the same day now.';
      case 'times': return 'The match times changed. See the Schedule tab.';
      case 'lock': return c.new ? `The players will be locked ${c.new % 60 ? `${+c.new} minutes` : c.new % 1440 ? `${c.new / 60} hour${c.new === 60 ? '' : 's'}` : `${c.new / 1440} day${c.new === 1440 ? '' : 's'}`} before the start. Nobody can join or leave after that.` : 'The players are locked when it starts, not earlier.';
      case 'unlocked': return 'It is open again: players can join and leave, and new pairings are made later.';
    }
    return '';
  };
  switch (n.type) {
    case 'event_changed': {
      const all = Array.isArray(i.changes) ? i.changes : [], text = all.map(c => change(c, all)).filter(Boolean);
      return out(text.join(' ') || 'Changed: please check the time and the rules.', all.some(c => c.k === 'match' || c.k === 'times') ? 'schedule' : '');
    }
    case 'event_started':
      if (i.opp) return out(`The pairings are final. You play against ${escapeHTML(i.opp)}${i.at ? ', ' + at(i.at) : ''}.`, 'schedule', 'See bracket');
      if (i.free) return out(`The pairings are final. You have a free first round.${i.at ? ` Your next match is ${at(i.at)}.` : ''}`, 'schedule', 'See bracket');
      return out('The bracket is ready.', 'bracket', 'See bracket');
    case 'event_next': return out(`You play against ${escapeHTML(i.opp || 'your next opponent')} next${i.at ? ', ' + at(i.at) : ''}.`, 'schedule', 'See match');
    case 'event_soon': return out(i.match ? `${vs(i, 'Reminder: your match')} begins ${at(i.at)}.` : `Reminder: it starts ${at(i.at)}.`, i.match ? 'schedule' : '');
    case 'event_result': return out(`The organizer set the result of your match${i.opp ? ` against ${escapeHTML(i.opp)}` : ''}: you ${i.won ? 'won' : 'lost'}.`, 'bracket', 'See bracket');
    case 'event_undone': return out(`The organizer took back the result of your match${i.opp ? ` against ${escapeHTML(i.opp)}` : ''}. It is open again.`, 'bracket', 'See bracket');
    case 'event_removed': return out('The organizer removed you from this knockout.');
    case 'event_cancelled': return out(`This knockout was cancelled.${i.at && new Date(i.at) > new Date(n.created_at) ? ` It was planned for ${date(i.at)}.` : ''}`);
    case 'event_waiting': return out('It did not start by itself: too few players. Start it, or choose a new time.');
    case 'event_invite': return out(`${who || 'A player'} invited you to this knockout.`);
    case 'arena_invite': return i.event ? out(`Your match${i.opp ? ` against ${escapeHTML(i.opp)}` : ''} is ready. It begins ${at(i.at)}.`, '', 'Go to match') : out(gone ? 'This tournament was cancelled.' : `${who || 'A player'} invited you to this tournament.`);
    case 'arena_soon': return out(`Reminder: it starts ${at(i.at)}.`);
    case 'arena_ended': return out('The organizer ended this tournament early.', '', 'See results');
    case 'arena_cancelled': return out(`This tournament was cancelled.${i.at ? ` It was planned for ${at(i.at)}.` : ''}`);
  }
}
async function popNotifications(me) {
  let q = sb.from('notifications').select('*').eq('user_id', me).neq('type', 'challenge').order('created_at', { ascending: false }).limit(30);
  if (popUnread()) q = q.is('read_at', null);
  const { data } = await q;
  const notes = data || [];
  const ids = k => [...new Set(notes.map(n => n[k]).filter(Boolean))];
  const pick = async (table, cols, list) => { const o = {}; if (list.length) { const { data: r } = await sb.from(table).select(cols).in('id', list); (r || []).forEach(x => o[x.id] = x); } return o; };
  const [ppl, games, arenas, events, clubs, pend] = await Promise.all([
    popProfiles(ids('actor')), pick('games', 'id, status, base_seconds, increment_seconds, rated, variant', ids('game_id')), pick('tournaments', 'id, name', ids('tournament_id')),
    pick('events', 'id, name', ids('event_id')), pick('clubs', 'id, slug, name, icon, color, picture', ids('club_id')),
    sb.from('friendships').select('id, requester').eq('addressee', me).eq('status', 'pending')
  ]);
  const pendingBy = {}; (pend.data || []).forEach(r => pendingBy[r.requester] = r.id);
  const tc = x => `${x.base_seconds >= 60 ? x.base_seconds / 60 : (x.base_seconds / 60).toFixed(1)}+${x.increment_seconds}`;
  const html = notes.map(n => {
    const p = ppl[n.actor] || { username: 'Chess Is A Vibe' }, who = escapeHTML(p.username);
    let title = who, sub = '', url = 'notifications', acts = '';
    const g = games[n.game_id], a = arenas[n.tournament_id], e = events[n.event_id], c = clubs[n.club_id];
    const clubURL = c ? 'club?c=' + encodeURIComponent(c.slug) : 'clubs';
    const tn = tournamentNote(n, (e || a || {}).name, who);
    const fn = feedNote(n);
    if (fn) { sub = fn.text[0].toUpperCase() + fn.text.slice(1); url = fn.url; }
    else if (tn) { title = tn.name; sub = `<span style="display:block;white-space:normal">${tn.text}</span>`; url = tn.url; }
    else switch (n.type) {
      case 'friend_request': sub = 'Sent you a friend request'; url = playerURL(p.username);
        if (pendingBy[n.actor]) acts = `<button class="pop-btn" data-fr-accept="${pendingBy[n.actor]}">Accept</button>`; break;
      case 'friend_accepted': sub = 'Accepted your friend request'; url = playerURL(p.username); break;
      case 'new_follower': sub = 'Started following you'; url = playerURL(p.username); break;
      case 'new_member': sub = 'Just joined Chess Is A Vibe'; url = playerURL(p.username); break;
      case 'challenge': sub = g ? `Challenged you to a ${tc(g)} ${g.variant === 'chess960' ? 'Chess960' : g.rated ? 'rated' : 'casual'} game` : 'Challenged you'; url = g ? 'game?id=' + g.id : url;
        if (g && g.status === 'pending') acts = `<button class="pop-btn" data-ch-accept="${g.id}">Accept</button>`; break;
      case 'challenge_accepted': sub = g ? `Accepted your ${tc(g)} challenge` : 'Accepted your challenge'; url = g ? 'game?id=' + g.id : url; break;
      case 'challenge_declined': sub = 'Declined your challenge'; break;
      case 'club_invite': title = c ? escapeHTML(c.name) : 'Club'; sub = `${who} invited you to join`; url = clubURL; break;
      case 'club_request': title = c ? escapeHTML(c.name) : 'Club'; sub = `${who} asked to join`; url = clubURL + (c ? '&tab=settings' : ''); break;
      case 'club_accepted': title = c ? escapeHTML(c.name) : 'Club'; sub = "You're now a member"; url = clubURL; break;
      case 'club_check_asked': title = c ? escapeHTML(c.name) : 'Club'; sub = `${who} asks for the checkmark`; url = clubURL; break;
      case 'club_check_yes': title = c ? escapeHTML(c.name) : 'Club'; sub = 'Your club is now a verified club'; url = clubURL; break;
      case 'club_check_no': title = c ? escapeHTML(c.name) : 'Club'; sub = 'No checkmark yet. See why'; url = clubURL + (c ? '&tab=settings#checkmark' : ''); break;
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
    b.disabled = true; await sb.from('friendships').update({ status: 'accepted' }).eq('id', b.dataset.frAccept); b.innerHTML = siteNav.sign('check') + ' Friends';
  });
  el.querySelectorAll('[data-ch-accept]').forEach(b => b.onclick = async () => {
    b.disabled = true; const { error } = await sb.rpc('respond_challenge', { p_game: +b.dataset.chAccept, p_accept: true });
    if (!error) location.href = 'game?id=' + b.dataset.chAccept; else { b.textContent = 'Not started'; showToast('<div><p>' + escapeHTML(error.message) + '</p></div>'); }
  });
}
document.addEventListener('click', e => { if (popEl && !popEl.contains(e.target) && !(popBtn && popBtn.contains(e.target))) closePop(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && popEl) { const b = popBtn; closePop(); b && b.focus(); } });
addEventListener('resize', placePop);
siteNav.pop = togglePop;
siteNav.logout = () => logOut();

const setBadge = siteNav.badge;

async function refreshBadges() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return;
  const me = session.user.id;
  const [msgs, notes] = await Promise.all([
    sb.from('messages').select('id', { count: 'exact', head: true }).eq('recipient', me).is('read_at', null),
    sb.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', me).neq('type', 'challenge').is('read_at', null)
  ]);
  setBadge('messages', msgs.count || 0);
  if (msgs.count) markDelivered();
  setBadge('notifications', notes.count || 0);
}
window.refreshBadges = refreshBadges;

async function updateAuthLink() {
  const memberOnly = document.querySelectorAll('[data-member-only]');
  const { session, profile } = await getMyProfile();
  // Things only for signed-in members, e.g. "Join on Chess.com", which visitors could mistake for signing up here
  memberOnly.forEach(el => { el.hidden = !session; });
  // Parts of a page meant only for visitors who aren't members yet (e.g. "Create an account")
  document.querySelectorAll('[data-guest-only]').forEach(el => { el.hidden = !!session; });
  siteNav.account(session ? { in: true, name: profile ? profile.username : '', html: profile ? avatarHTML({ ...profile, last_seen_at: null }, 25) : '' } : { in: false, name: '', html: '', admin: false });
  if (!session) { closePop(); Challenges.stop(); liveLight.stop(); }
  if (session) { refreshBadges(); listenForNotifications(); Challenges.start(session.user.id); checkAdmin(); accountSync.useAccount(session.user.id); accountSync.start(); syncCourseProgress(); }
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
const SYNC_KEYS = ['boardPrefs', 'boardSize', 'soundPick', 'sound', 'theme', 'notation', 'navMini', 'navGroups', 'popUnread',
  'botOptions', 'computerBot', 'computerGame', 'botUse', 'coach', 'playTimeControl', 'practiceAssist', 'learnSettings',
  'reviewLines', 'puzzleStats', 'puzzleSeen', 'puzzleSetup', 'analysisPrefs', 'analysisEngine', 'analysisLast', 'analysisSaved', 'explorerPrefs', 'repertoire'];
// Items a page reads only once, when it opens: if one of them changes, the page starts again with the new value
// (unless you're already using it). Everything else is applied straight away.
const SYNC_RELOAD = {
  computer: ['botOptions', 'computerBot', 'computerGame'], practice: ['practiceAssist', 'botUse', 'computerBot', 'notation'],
  analysis: ['analysisPrefs', 'analysisEngine'], review: ['reviewLines', 'coach'], course: ['learnSettings', 'notation'],
  play: ['playTimeControl'], index: ['playTimeControl'], profile: ['boardPrefs']
};
const SYNC_LISTEN = { puzzles: ['puzzleStats', 'puzzleSeen', 'puzzleSetup'] };   // pages that update themselves ('accountsync')
// New members start with the Oak board and the Staunty pieces. Whoever joined before this moment keeps what they had
const NEW_LOOK = { since: '2026-12-28T06:00:00Z', board: 'oak', pieces: 'cburnett', soundSince: '2027-01-01T03:00:00Z', sound: 'crystal' };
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
    if (has('navMini') || has('navGroups')) siteNav.sync();
    if (has('boardPrefs')) window.applyBoardPrefs ? applyBoardPrefs() : window.siteColor && siteColor();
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
    // What counts for whatever this member never chose: the start of the day they joined, on every device
    const wasNew = window.newHere && newHere(), isNew = Date.parse(session.user.created_at) > Date.parse(NEW_LOOK.soundSince);
    if (get('start') !== (isNew ? '2' : '1')) { put('start', isNew ? '2' : '1'); applied(['boardPrefs', 'soundPick'].filter(k => get(k) == null)); }
    let m = meta();
    // First time with this account: settings saved before member_data existed
    if (m.fresh && SYNC_KEYS.some(k => !server[k])) {
      const { data: p } = await sb.from('profiles').select('settings').eq('id', session.user.id).maybeSingle();
      const old = legacyItems(p && p.settings);
      m = meta(); const was = [];
      for (const k in old) if (!server[k] && !(m.k[k] || {}).d && !(k === 'theme' && get(k))) { if (get(k) !== old[k]) { put(k, old[k]); was.push(k); } m.k[k] = { r: 0, d: 1 }; }
      // A new member who hasn't picked a board or pieces, also not before signing up
      const look = parse(get('boardPrefs'), {});
      if (!server.boardPrefs && !old.boardPrefs && Date.parse(session.user.created_at) > Date.parse(NEW_LOOK.since)
        && (look.board || 'sand') === 'sand' && (look.pieces || 'cburnett') === 'cburnett' && !look.site && !(wasNew && look.board)) {
        put('boardPrefs', JSON.stringify({ ...look, board: NEW_LOOK.board, pieces: NEW_LOOK.pieces })); was.push('boardPrefs'); m.k.boardPrefs = { r: 0, d: 1 };
      }
      if (isNew && !server.soundPick && !old.soundPick && get('soundPick') == null) {
        put('soundPick', JSON.stringify(Object.fromEntries(['move', 'capture', 'castle', 'check', 'end', 'lowtime'].map(k => [k, NEW_LOOK.sound])))); was.push('soundPick'); m.k.soundPick = { r: 0, d: 1 };
      }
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

// A red light beside Watch for the site admin: on as long as the Watch page has a game to show. The same games as there:
// running, between two members, not in a tournament, both have made a move. Asked every 15 seconds while the page is in sight
const liveLight = (() => {
  let on = 0, busy = 0;
  const show = n => { siteNav.live(n); try { n ? sessionStorage.setItem('liveNow', n) : sessionStorage.removeItem('liveNow'); } catch {} };
  async function ask() {
    if (!on || document.hidden || Date.now() - busy < 8e3) return; busy = Date.now();
    try { const { data, error } = await sb.from('games').select('id, second:moves->1').eq('status', 'active').is('tournament_id', null).order('started_at', { ascending: false }).limit(50); if (!error && on) show(data.filter(g => g.second != null).length); } catch {}   // no connection: the light stays as it is
    busy = 0;
  }
  for (const ev of ['visibilitychange', 'online', 'pageshow']) addEventListener(ev, ask);
  return {
    start() { if (on) return; try { siteNav.live(+sessionStorage.getItem('liveNow') || 0); } catch {} on = setInterval(ask, 15e3); ask(); },   // from page to page the light doesn't go out
    stop() { clearInterval(on); on = 0; show(0); }
  };
})();
// Club admins get a "Fair play" line in the menu
async function checkAdmin() {
  const { data } = await sb.rpc('is_admin');
  if (data === true) { siteNav.account({ admin: true }); liveLight.start(); } else liveLight.stop();
}

// ---------- Search members (opened from the menu) ----------
siteNav.search = sheet => {
  const d = sheet('Search members', `<input class="cv-find" type="search" placeholder="Name or username" autocomplete="off" aria-label="Search members" role="combobox" aria-expanded="false" aria-controls="findList" autofocus><div class="cv-found" id="findList" role="listbox"></div>`, 'find');
  const input = d.querySelector('input'), list = d.querySelector('.cv-found');
  let timer, seq = 0, active = -1;
  async function run() {
    const q = input.value.trim().replace(/[^\p{L}\p{N}_ .-]/gu, ''), my = ++seq;
    if (!q) { list.innerHTML = ''; input.setAttribute('aria-expanded', 'false'); return; }
    const { data } = await sb.from('profiles').select('id, username, display_name, avatar_url, rating_blitz, games_blitz, last_seen_at')
      .not('username', 'is', null)
      .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`).order('username').limit(8);
    if (my !== seq) return;   // a newer search already answered
    // Exact and starts-with matches first
    const people = data || [], ql = q.toLowerCase(), score = p => p.username.toLowerCase() === ql ? 0 : p.username.toLowerCase().startsWith(ql) ? 1 : 2;
    people.sort((a, b) => score(a) - score(b)); active = -1;
    list.innerHTML = people.length ? people.map((p, i) => `<a href="${playerURL(p.username)}" role="option" id="find${i}">${avatarHTML(p, 34)}<span>${escapeHTML(p.username)}<small>${p.display_name ? escapeHTML(p.display_name) + ' · ' : ''}Blitz ${(p.games_blitz || 0) >= RATED_AFTER ? p.rating_blitz : 'unrated'}</small></span></a>`).join('')
      : '<p>No members found.</p>';
    input.setAttribute('aria-expanded', String(!!people.length));
  }
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 200); });
  input.addEventListener('keydown', e => {
    const items = [...list.querySelectorAll('a')]; if (!items.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      active = active < 0 && e.key === 'ArrowUp' ? items.length - 1 : (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((a, i) => { a.classList.toggle('on', i === active); a.setAttribute('aria-selected', i === active); });
      input.setAttribute('aria-activedescendant', 'find' + active);
    } else if (e.key === 'Enter') location.href = items[Math.max(0, active)].href;
  });
};

// ---------- Stockfish engine ----------
// Stockfish 19 (WebAssembly, single-threaded), served from this site: engine/ (see engine/README.md).
// The .js file runs as a worker and loads the .wasm file next to it.
const STOCKFISH_URL = 'engine/stockfish-19-lite-single.js';
// During a live game against a member it waits until the game is over (guard.js), unless `use` is allowed there:
// 'admin' for the club admins' check of finished games.
const rawStockfish = () => typeof WebAssembly === 'object' ? new Worker(STOCKFISH_URL) : makeStockfishOld();
function makeStockfish(use) {
  const e = FairPlay.engine(use, rawStockfish), post = e.postMessage; let on = false;
  // Positions with Chess960 castling rights (chess960.js) need the engine's Chess960 setting; for all others it stays off
  e.postMessage = m => {
    const f = /^position fen \S+ [wb] (\S+)/.exec(m), now = f ? /[A-Ha-h]/.test(f[1]) : on;
    if (now !== on) { on = now; post.call(e, 'setoption name UCI_Chess960 value ' + on); }
    post.call(e, m);
  };
  return e;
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
// During a game they wait, so nothing covers the clocks or the buttons; the menu's number shows them at once
let toastsHeld = [];
siteNav.waiting = () => { const l = toastsHeld.slice(-3); toastsHeld = []; l.forEach(t => showToast(...t)); Challenges.sync(); };
function toastBox() {
  let box = document.querySelector('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
  return box;
}
function showToast(html, wire) {
  if (siteNav.isPlaying()) { toastsHeld.push([html, wire]); return; }
  const box = toastBox();
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status');
  t.innerHTML = html + '<button class="t-x" aria-label="Close">×</button>';
  t.querySelector('.t-x').onclick = () => t.remove();
  box.appendChild(t);
  if (wire) wire(t);
  setTimeout(() => t.remove(), 60000);
}
window.showToast = showToast;

// ---------- Challenges: a banner in the lower right corner ----------
// It stays, on every page, until this member answers or the challenger cancels. Challenges aren't listed among the notifications.
// During a live game against a member it waits for the end, so it never covers the clocks or the buttons.
const Challenges = (() => {
  const on = new Map(); let me = null, timer = 0, busy = false, again = false;
  let live = PAGE_NAME === 'game';   // game page: held back until the page says whether a game is running (seen)
  const cross = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  const check = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 12.5l5 5 10-11"/></svg>';
  const held = () => live;
  // The page shows this one itself: the challenge's own page, or a rematch offer after a game
  const inPage = g => (PAGE_NAME === 'game' && +pageQuery().get('id') === g.id)
    || (typeof window.onGameNotice === 'function' && window.onGameNotice({ type: 'challenge', actor: g.challenger }, g));
  function drop(id) { const x = on.get(id); if (!x) return; on.delete(id); x.el.remove(); sb.removeChannel(x.ch); dispatchEvent(new Event('challengeschange')); }
  // The banner stays, so it moves up above a page's own bar at the bottom of the screen instead of covering its buttons
  const BARS = '.pg-ctl,.op-go,.ls-ctl,.ls-acts,.pz-start,.rv-start,.st-nav,.eg-foot'; let tick = 0;
  function lift() {
    const box = document.querySelector('.toasts'), any = !!document.querySelector('.ch-ban');
    if (any && !tick) tick = setInterval(lift, 700); else if (!any && tick) { clearInterval(tick); tick = 0; }
    if (!box) return; if (!any) { box.style.bottom = ''; return; }
    const old = box.style.bottom; box.style.bottom = ''; const own = box.getBoundingClientRect(); let end = own.bottom;
    const bars = [...document.querySelectorAll(BARS)].map(x => x.getBoundingClientRect()).filter(r => r.height && r.width && r.right > own.left && r.left < own.right).sort((x, y) => y.bottom - x.bottom);
    bars.forEach(r => { if (r.top < end && r.bottom > end - own.height && r.top - 8 - own.height > 8) end = r.top - 8; });
    const now = end < own.bottom ? Math.round(innerHeight - end) + 'px' : ''; box.style.bottom = now; return old !== now;
  }
  function show(g, p) {
    const el = document.createElement('div'), name = escapeHTML(p.username);
    const tc = (g.base_seconds >= 60 ? +(g.base_seconds / 60).toFixed(1) : (g.base_seconds / 60).toFixed(1)) + '+' + g.increment_seconds;
    el.className = 'ch-ban'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Challenge from ' + p.username);
    el.innerHTML = avatarHTML(p, 40) + `<div role="status"><p><a href="${playerURL(p.username)}">${name}</a> challenges you</p><small>${tc} ${g.variant === 'chess960' ? 'Chess960 ' : ''}${escapeHTML(g.time_class || '')}, ${g.rated ? 'rated' : 'casual'}. You play ${g.white === me ? 'White' : 'Black'}.</small></div>
      <button type="button" data-yes aria-label="Accept" title="Accept">${check}</button><button type="button" data-no aria-label="Decline" title="Decline">${cross}</button>`;
    const answer = async yes => {
      el.querySelectorAll('button').forEach(b => b.disabled = true);
      const { error } = await sb.rpc('respond_challenge', { p_game: g.id, p_accept: yes });
      if (error) { el.querySelectorAll('button').forEach(b => b.disabled = false); showToast('<div><p>' + escapeHTML(error.message) + '</p></div>'); return sync(); }
      drop(g.id); if (yes) location.href = 'game?id=' + g.id;
    };
    el.querySelector('[data-yes]').onclick = () => answer(true); el.querySelector('[data-no]').onclick = () => answer(false);
    toastBox().appendChild(el);
    const ch = sb.channel('challenge-' + g.id).on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'games', filter: 'id=eq.' + g.id }, x => { if (x.new.status !== 'pending') drop(g.id); }).subscribe();
    on.set(g.id, { el, ch }); dispatchEvent(new Event('challengeschange'));
  }
  async function sync() {
    if (!me) return; if (busy) { again = true; return; } busy = true;
    try {
      const { data, error } = await sb.from('games').select('id, white, black, challenger, base_seconds, increment_seconds, time_class, rated, variant, status')
        .or(`white.eq.${me},black.eq.${me}`).eq('status', 'pending').neq('challenger', me).order('created_at', { ascending: false }).limit(3);
      if (error || !me) return;   // no connection: what is shown stays
      const list = held() ? [] : data.filter(g => !inPage(g)), fresh = list.filter(g => !on.has(g.id));
      [...on.keys()].forEach(id => { if (!list.some(g => g.id === id)) drop(id); });
      if (fresh.length) {
        const { data: ps } = await sb.from('profiles').select('id, username, display_name, avatar_url').in('id', fresh.map(g => g.challenger));
        if (me && !held()) fresh.reverse().forEach(g => { const p = (ps || []).find(x => x.id === g.challenger); if (p && !on.has(g.id)) show(g, p); });
      }
      lift();
    } finally {
      busy = false; clearTimeout(timer); if (on.size) timer = setTimeout(sync, 20000);   // in case a live update was missed
      if (again) { again = false; sync(); }
    }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });
  addEventListener('resize', lift); addEventListener('scroll', () => { if (tick) lift(); }, { passive: true });
  if (live) setTimeout(() => { if (live && !siteNav.isPlaying()) { live = false; sync(); } }, 8000);   // a game that can't be opened
  return { sync, lift, seen(playing) { if (live !== playing) { live = playing; sync(); } }, start(id) { if (me !== id) { [...on.keys()].forEach(drop); me = id; } sync(); }, stop() { me = null; [...on.keys()].forEach(drop); } };
})();
window.Challenges = Challenges;

// ---------- Leaving games before they start ----------
// The server's rule (028_first_move_draws.sql): 3 within an hour means a wait of 5 minutes, 5 longer for each further one, 30 at most.
async function abortWarning(me) {
  const { count, error } = await sb.from('games').select('id', { count: 'exact', head: true }).eq('aborted_by', me).is('tournament_id', null)
    .in('termination', ['aborted', 'nofirstmove']).gt('ended_at', new Date(Date.now() - 3600e3).toISOString());
  if (error || !(count >= 2)) return;
  const old = document.querySelector('.ch-ban.warn'); if (old) old.remove();
  const el = document.createElement('div'); el.className = 'ch-ban warn'; el.setAttribute('role', 'alert');
  el.innerHTML = `<div><p>${count === 2 ? 'Careful: too many aborted games' : 'Too many aborted games'}</p><small>${count === 2 ? 'You left 2 games before they started. One more within the hour, and you wait 5 minutes before your next game.'
    : `You left ${count} games before they started. You can start a new game in ${Math.min(30, (count - 2) * 5)} minutes.`}</small></div><button type="button" aria-label="Close" title="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  el.querySelector('button').onclick = () => { el.remove(); Challenges.lift(); }; toastBox().appendChild(el); Challenges.lift();
}
window.abortWarning = abortWarning;

// ---------- Who is playing right now ----------
// The live games of these members against other members: { memberId: { id, white, black } }, or null without a connection.
// Challenge buttons change to Watch with it. Games against the computer aren't in this table.
async function liveGames(ids) {
  if (!ids.length) return {};
  const { data, error } = await sb.from('games').select('id, white, black').eq('status', 'active')
    .or(`white.in.(${ids.join(',')}),black.in.(${ids.join(',')})`).order('started_at', { ascending: false });
  if (error || !data) return null;
  const out = {};
  data.filter(g => g.id).forEach(g => [g.white, g.black].forEach(p => { if (ids.includes(p) && !out[p]) out[p] = g; }));
  return out;
}
window.liveGames = liveGames;

// Posts, comments, tags and reactions in the Activity feed on a profile (feed.js). who: the member's name as HTML
function feedNote(n) {
  const i = n.info || {}; if (!/^feed_/.test(n.type) || !i.owner) return null;
  const text = { feed_post: 'wrote on your feed', feed_tag: `mentioned you in a ${i.what === 'post' ? 'post' : 'comment'}`, feed_reply: 'replied to your comment',
    feed_comment: i.mine ? `commented on your ${i.on === 'milestone' ? 'milestone' : 'post'}` : `commented on a ${i.on === 'milestone' ? 'milestone' : 'post'} on your feed`, feed_react: `reacted to your ${i.what === 'milestone' ? 'milestone' : i.what === 'post' ? 'post' : 'comment'}` }[n.type];
  const url = playerURL(i.owner); return text && { text, url: `${url}${url.includes('?') ? '&' : '?'}post=${+i.root}${+n.post_id !== +i.root ? '&c=' + (+n.post_id) : ''}` };
}

async function onNewNotification(n) {
  if (n.type === 'challenge') return Challenges.sync();
  refreshBadges();
  if (n.type === 'new_member' && n.actor) {
    const { data: who } = await sb.from('profiles').select('id, username, display_name, avatar_url').eq('id', n.actor).maybeSingle();
    if (who) showToast(avatarHTML(who, 36) + '<div><p><b>' + escapeHTML(who.username) + '</b> just signed up</p><div class="t-acts"><a class="t-btn" href="' +
      playerURL(who.username) + '">See profile</a></div></div>');
    return;
  }
  const fn = feedNote(n);
  if (fn) {
    const { data: who } = await sb.from('profiles').select('id, username, display_name, avatar_url').eq('id', n.actor).maybeSingle();
    if (who) showToast(avatarHTML(who, 36) + '<div><p><b>' + escapeHTML(who.username) + '</b> ' + fn.text + '</p><div class="t-acts"><a class="t-btn" href="' + fn.url + '">See it</a></div></div>');
    return;
  }
  if (TOUR_NOTES.test(n.type)) {
    const one = (t, id) => id ? sb.from(t).select(t === 'profiles' ? 'id, username, display_name, avatar_url' : 'id, name').eq('id', id).maybeSingle() : { data: null };
    const [{ data: actor }, { data: x }] = await Promise.all([one('profiles', n.actor), n.event_id ? one('events', n.event_id) : one('tournaments', n.tournament_id)]);
    if ((n.event_id || n.tournament_id) && !x) return;   // deleted in the meantime
    const tn = tournamentNote(n, x && x.name, actor && '<b>' + escapeHTML(actor.username) + '</b>'), key = n.type + (n.event_id || '');
    // Several changes in a row: the newest message has them all
    if (n.type === 'event_changed') document.querySelectorAll('.toast [data-tn="' + key + '"]').forEach(b => b.closest('.toast').remove());
    showToast((actor ? avatarHTML(actor, 36) : '') + '<div data-tn="' + key + '"><p><b>' + tn.name + '</b><br>' + tn.text + '</p>' + (tn.go ? '<div class="t-acts"><a class="t-btn" href="' + tn.url + '">' + tn.go + '</a></div>' : '') + '</div>');
    return;
  }
  if (n.type && n.type.startsWith('club_') && n.club_id) {
    const [{ data: actor }, { data: c }] = await Promise.all([
      sb.from('profiles').select('id, username, display_name, avatar_url').eq('id', n.actor).maybeSingle(),
      sb.from('clubs').select('id, slug, name').eq('id', n.club_id).maybeSingle()
    ]);
    if (c && (n.type === 'club_check_yes' || n.type === 'club_check_no')) {   // an answer from the site: no player's name or picture
      const yes = n.type === 'club_check_yes';
      return showToast('<div><p><b>' + escapeHTML(c.name) + '</b> ' + (yes ? 'is now a verified club' : 'did not get the checkmark yet') + '</p><div class="t-acts"><a class="t-btn" href="club?c=' + encodeURIComponent(c.slug) + (yes ? '' : '&tab=settings#checkmark') + '">' + (yes ? 'Open club' : 'See why') + '</a></div></div>');
    }
    if (!actor || !c) return;
    const who = '<b>' + escapeHTML(actor.username) + '</b>', club = '<b>' + escapeHTML(c.name) + '</b>';
    const text = { club_invite: who + ' invited you to join the club ' + club, club_request: who + ' asked to join ' + club,
      club_check_asked: who + ' asks for the checkmark for ' + club, club_accepted: 'Welcome! You\'re now a member of ' + club, club_post: who + ' posted an announcement in ' + club }[n.type];
    if (!text) return;
    const tab = n.type === 'club_request' ? '&tab=settings' : '';
    showToast(avatarHTML(actor, 36) + '<div><p>' + text + '</p><div class="t-acts"><a class="t-btn" href="club?c=' +
      encodeURIComponent(c.slug) + tab + '">' + (n.type === 'club_request' ? 'Review' : 'Open club') + '</a></div></div>');
    return;
  }
  if (!n.game_id || n.type !== 'challenge_accepted') return;
  const [{ data: actor }, { data: g }] = await Promise.all([
    sb.from('profiles').select('id, username, display_name, avatar_url').eq('id', n.actor).maybeSingle(),
    sb.from('games').select('id, base_seconds, increment_seconds, rated, status').eq('id', n.game_id).maybeSingle()
  ]);
  if (!actor || !g) return;
  const tc = (g.base_seconds >= 60 ? g.base_seconds / 60 : (g.base_seconds / 60).toFixed(1)) + '+' + g.increment_seconds;
  const who = '<b>' + escapeHTML(actor.username) + '</b>';
  const here = PAGE_NAME;
  if (typeof window.onGameNotice === 'function' && window.onGameNotice(n, g)) return;   // the page shows it itself (a rematch offer)
  if (n.type === 'challenge_accepted' && g.status === 'active' && !(here === 'game' && pageQuery().get('id') === String(g.id))) {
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
// It also fires when the page opens, often twice in a row: those are answered once
let linkSoon = 0;
sb.auth.onAuthStateChange((event, session) => {
  setTimeout(() => authIs(session ? session.user.id : null), 0);
  clearTimeout(linkSoon); linkSoon = setTimeout(() => { if (!leaving) updateAuthLink(); }, 30);
});
// Check for new messages and notifications every minute while the page is open
setInterval(() => { if (!document.hidden) refreshBadges(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshBadges(); });
