// Private messages between two members (messages.html). Needs auth.js.
// Reactions, replies, edit, delete, blocking and reports appear once the database knows them (update 035).
(function () {
  const $ = id => document.getElementById(id), esc = escapeHTML;
  const PAGE = 100, EDIT_MS = 15 * 60e3, touch = matchMedia('(pointer:coarse)');
  let me = null, other = null, people = {}, peopleAt = 0, full = null, live = false, blocked = new Set();
  let list = [], limit = PAGE, sig = '', quoted = {}, pending = null, reply = null, editing = null, missed = 0, convSig = '', convs = null, view = 0;

  // ---------- Icons, drawn for this site ----------
  const face = x => `<circle cx="12" cy="12" r="10" fill="#f6c344"/>${x}`;
  const eyes = '<circle cx="8.500" cy="9.500" r="1.400"/><circle cx="15.500" cy="9.500" r="1.400"/>';
  const REACT = {
    like: ['Like', '<path fill="#5b9bf0" d="M2 11h4.200v10H2zM8 11l4-8.500c1.900 0 3 1.300 2.700 3.200L14.200 9h5.300c1.600 0 2.600 1.300 2.300 2.800l-1.400 7c-.3 1.300-1.300 2.200-2.600 2.200H8z"/>'],
    love: ['Love', '<path fill="#ec5b62" d="M12 21C5 16 2 12.500 2 8.600 2 5.500 4.300 3.500 7 3.500c2.100 0 3.900 1.100 5 3 1.100-1.900 2.900-3 5-3 2.700 0 5 2 5 5.100 0 3.900-3 7.400-10 12.400z"/>'],
    laugh: ['Funny', face('<path fill="none" stroke="#4a3208" stroke-width="1.700" stroke-linecap="round" d="M6.500 10.300q1.700-2.800 3.400 0M14.100 10.300q1.700-2.800 3.400 0"/><path fill="#4a3208" d="M6.300 13.200h11.400c-.4 3.600-2.700 5.300-5.700 5.300s-5.300-1.700-5.700-5.300z"/>')],
    wow: ['Wow', face(`<g fill="#4a3208">${eyes}<ellipse cx="12" cy="16" rx="2.500" ry="3"/></g>`)],
    sad: ['Sad', face(`<g fill="#4a3208">${eyes}</g><path fill="none" stroke="#4a3208" stroke-width="1.700" stroke-linecap="round" d="M8.300 17.200q3.700-3.600 7.400 0"/><path fill="#5b9bf0" d="M17 12.200c1.200 1.700 1.700 2.500 1.700 3.300a1.700 1.700 0 0 1-3.400 0c0-.8.5-1.600 1.700-3.300z"/>`)],
    brilliant: ['Brilliant', '<circle cx="12" cy="12" r="10" fill="#1f9c8c"/><g fill="#fff"><path d="M7.600 5.500h3.200l-.6 8.300H8.200zM13.200 5.500h3.200l-.6 8.300h-2z"/><circle cx="9.200" cy="16.800" r="1.500"/><circle cx="14.800" cy="16.800" r="1.500"/></g>']
  };
  const svg = (x, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${x}</svg>`;
  const rIcon = k => svg(REACT[k][1], 'ms-ri');
  const IC = Object.fromEntries(Object.entries({
    more: '<path d="M12 5.500v.01M12 12v.01M12 18.500v.01" stroke-width="2.800"/>', reply: '<path d="M9 6 4 11l5 5M4.500 11H14c3.500 0 6 2.500 6 6v1"/>',
    copy: '<path d="M9 9h11v11H9zM15 5.500V4H4v11h1.500"/>', edit: '<path d="M4 20l1-4.500L16 4.500 19.500 8 8.500 19zM13.500 7 17 10.500"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5.500M14 11v5.500"/>',
    flag: '<path d="M5 21V4M5 4.500h13l-3 4.300 3 4.200H5"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>', back: '<path d="M14.500 5 7.500 12l7 7"/>', down: '<path d="M12 5v13.500M6 13l6 6 6-6"/>',
    send: '<path d="M4 12 20 4.500 15.500 20l-4-6.500zM11.500 13.500 20 4.500"/>', eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>', swords: '<path d="M5 4h3l10 11M19 4h-3L6 15M4 14.500l5.500 5M20 14.500l-5.500 5M6 17.500 3.500 20M18 17.500l2.500 2.500"/>',
    person: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c.8-4 3.700-6 7.500-6s6.700 2 7.500 6"/>', stop: '<circle cx="12" cy="12" r="8.500"/><path d="m6 6 12 12"/>'
  }).map(([k, v]) => [k, svg(v, 'ms-ic')]));

  // ---------- Small helpers ----------
  const nameOf = id => id === me ? 'You' : (people[id] || { username: 'Player' }).username;
  const clock = d => new Date(d).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const fullTime = d => new Date(d).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  function dayName(d) {
    const day = x => { const y = new Date(x); y.setHours(0, 0, 0, 0); return y; }, n = Math.round((day(Date.now()) - day(d)) / 864e5);
    if (n <= 0) return 'Today';
    if (n === 1) return 'Yesterday';
    return new Date(d).toLocaleDateString(undefined, n < 7 ? { weekday: 'long' } : { weekday: 'short', month: 'short', day: 'numeric', year: new Date(d).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  }
  // Web addresses become links; everything else stays plain text
  function linked(text) {
    let out = '', at = 0;
    for (const m of text.matchAll(/https?:\/\/[^\s<>"]+/gi)) {
      const url = m[0].replace(/[.,!?;:'")\]]+$/, ''); let u; try { u = new URL(url); } catch { continue; }
      const own = u.hostname === location.hostname;
      out += esc(text.slice(at, m.index)) + `<a href="${esc(u.href)}"${own ? '' : ' target="_blank" rel="noopener noreferrer nofollow"'}>${esc(url)}</a>`;
      at = m.index + url.length;
    }
    return out + esc(text.slice(at));
  }
  const draftKey = () => 'msDraft:' + me + ':' + other.id;
  const saveDraft = v => { try { v ? sessionStorage.setItem(draftKey(), v) : sessionStorage.removeItem(draftKey()); } catch { /* private window */ } };
  const readDraft = () => { try { return sessionStorage.getItem(draftKey()) || ''; } catch { return ''; } };
  const why = e => /fetch|network|load failed/i.test(e.message || '') ? 'Check your connection and try again.' : e.message;
  const say = t => { $('msSay').textContent = ''; setTimeout(() => { $('msSay').textContent = t; }, 50); };
  // Before update 035 a reply carries its quote in the text: a last line "> words of the message". It is shown as a quote
  // only when an earlier message really starts with these words, so nobody can put words in someone's mouth
  const QUOTE = /^([\s\S]*\S)\n> ([^\n]+)$/, flat = t => t.replace(/\s+/g, ' ').trim();
  function split(m) {
    const q = !m.deleted_at && !m.reply_to && QUOTE.exec(m.body); if (!q) return { text: m.body, to: m.reply_to };
    for (let i = list.length - 1; i >= 0; i--) if (list[i].id < m.id && !list[i].deleted_at && flat(own(list[i])).startsWith(q[2])) return { text: q[1], to: list[i].id };
    return { text: m.body, to: null };
  }
  const own = m => m.reply_to ? m.body : m.body.replace(QUOTE, '$1');
  const mineReact = m => m.sender === me ? m.sender_react : m.recipient_react;

  // A small question. Answers null when it is closed, otherwise { text, check }
  function ask({ title, text, ok, danger, input, check }) {
    return new Promise(done => {
      const d = document.createElement('dialog'); d.className = 'ms-dialog'; d.setAttribute('aria-labelledby', 'msDlgT');
      d.innerHTML = `<form method="dialog"><h2 id="msDlgT">${esc(title)}</h2><p>${esc(text)}</p>${input ? `<textarea rows="3" maxlength="500" aria-label="${esc(input)}" placeholder="${esc(input)}"></textarea>` : ''}
        ${check ? `<label class="check"><input type="checkbox"> ${esc(check)}</label>` : ''}<div class="row"><button class="btn small${danger ? ' danger' : ''}" value="ok">${esc(ok)}</button><button class="btn small ghost" value="">Cancel</button></div></form>`;
      d.addEventListener('close', () => { const a = d.returnValue === 'ok' ? { text: input ? d.querySelector('textarea').value.trim() : '', check: !!check && d.querySelector('input').checked } : null; d.remove(); done(a); });
      document.body.append(d); d.showModal();
    });
  }

  // ---------- Start ----------
  async function start() {
    const { session, profile } = await getMyProfile();
    if (!session) return location.replace('account');
    me = session.user.id; hideMe = !!profile && !profile.last_seen_at;
    await checkUpdate();
    $('loading').hidden = true; $('chat').hidden = false;
    $('msFind').addEventListener('input', drawConvos);
    await Promise.all([loadConvos(), route()]);
    // New messages arrive through the live channel. Without it the page looks every 8 seconds
    if (full) listen();
    let n = 0;
    setInterval(() => { if (!document.hidden && (!live || ++n % 5 === 0)) refresh(); }, 8000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });   // seen only while the page is on screen
  }
  function refresh() { loadConvos(); if (other) loadThread(true); }
  async function checkUpdate() {
    const { error } = await sb.from('messages').select('id, deleted_at').limit(1);
    full = !error;
    if (full) { const { data } = await sb.from('message_blocks').select('blocked'); blocked = new Set((data || []).map(b => b.blocked)); }
  }
  function listen() {
    let soon = 0; const news = () => { clearTimeout(soon); soon = setTimeout(() => { if (!document.hidden) refresh(); }, 80); };
    const c = sb.channel('dm-' + me);
    ['recipient', 'sender'].forEach(f => ['INSERT', 'UPDATE'].forEach(event => c.on('postgres_changes', { event, schema: 'public', table: 'messages', filter: f + '=eq.' + me }, news)));
    c.subscribe(s => { const was = live; live = s === 'SUBSCRIBED'; if (live && !was) news(); });
  }
  // The address decides which conversation is open: messages?u=name
  async function route() {
    const u = pageQuery().get('u'), v = ++view;
    if (!u) return closeThread();
    let p = Object.values(people).find(x => x.username.toLowerCase() === u.toLowerCase());
    if (!p) p = await findProfile(u);
    if (v !== view) return;
    if (!p || p.id === me) { closeThread(); if (!p) $('thread').innerHTML = `<div class="empty ms-mid">There is no member called ${esc(u)}.</div>`; return; }
    people[p.id] = p; openThread(p);
  }
  window.addEventListener('popstate', route);
  window.addEventListener('pagehide', () => tell(false));

  // ---------- Conversations ----------
  async function loadConvos() {
    const { data, error } = await sb.from('messages').select('*').or(`sender.eq.${me},recipient.eq.${me}`).order('created_at', { ascending: false }).limit(500);
    if (error) { if (!convs) $('convos').innerHTML = '<div class="empty">Your conversations couldn\'t be loaded. We\'ll keep trying.</div>'; return; }
    const by = new Map();
    data.forEach(m => {
      const o = m.sender === me ? m.recipient : m.sender;
      if (!by.has(o)) by.set(o, { id: o, last: m, n: 0 });
      if (m.recipient === me && !m.read_at) by.get(o).n++;
    });
    if (data.some(m => m.recipient === me && m.delivered_at === null)) markDelivered();
    const stale = Date.now() - peopleAt > 60e3, ids = [...by.keys()].filter(id => stale || !people[id]);   // who is online: once a minute
    if (stale && other && !ids.includes(other.id)) ids.push(other.id);
    if (ids.length) {
      const { data: ps } = await sb.from('profiles').select('id, username, display_name, avatar_url, country, last_seen_at').in('id', ids);
      (ps || []).forEach(p => { people[p.id] = { ...people[p.id], ...p }; }); if (stale && ps) peopleAt = Date.now();
      if (other) { other = people[other.id]; drawStatus(); }
    }
    convs = [...by.values()]; drawConvos();
  }
  function drawConvos() {
    if (!convs) return;   // not loaded yet
    const q = $('msFind').value.trim().toLowerCase(); let l = convs.filter(c => people[c.id]);
    if (other && !l.some(c => c.id === other.id)) l.unshift({ id: other.id, last: null, n: 0 });
    $('msFindBox').hidden = l.length < 2 && !q;
    if (q) l = l.filter(c => (people[c.id].username + ' ' + (people[c.id].display_name || '')).toLowerCase().includes(q));
    const html = l.map(({ id, last: m, n }) => {
      const p = people[id], open = other && other.id === id;
      const text = !m ? 'New conversation' : m.deleted_at ? 'Message deleted' : (m.sender === me ? 'You: ' : '') + own(m);
      return `<a class="person${n && !open ? ' unread' : ''}" href="messages?u=${encodeURIComponent(p.username)}" data-id="${id}"${open ? ' aria-current="true"' : ''}>${avatarHTML(p, 40)}
        <span class="who"><b>${esc(p.username)}</b><span class="sub2">${blocked.has(id) ? 'Blocked' : (m && m.sender === me && !m.deleted_at ? msgTick(m) : '') + esc(text.slice(0, 120))}</span></span>
        <span class="ms-side">${m ? `<time>${timeAgo(m.created_at).replace(' ago', '')}</time>` : ''}${n && !open ? `<b class="ms-n" aria-label="${n} new">${n > 99 ? '99+' : n}</b>` : ''}</span></a>`;
    }).join('') || `<div class="empty">${q ? 'No conversation with that name.' : 'No conversations yet. Start one from your <a href="friends">friends list</a>.'}</div>`;
    if (html !== convSig) {
      const f = document.activeElement && document.activeElement.closest('#convos a'), id = f && f.dataset.id;
      convSig = html; $('convos').innerHTML = html;
      if (id) { const a = $('convos').querySelector(`[data-id="${id}"]`); if (a) a.focus({ preventScroll: true }); }
    }
  }
  $('convos').addEventListener('click', e => {
    const a = e.target.closest('a.person'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); if (other && other.id === a.dataset.id) return;
    history.pushState(null, '', a.href); view++; openThread(people[a.dataset.id]);
  });

  // ---------- One conversation ----------
  function closeThread() {
    closeMenu(); leaveTyping(); other = null; list = []; reply = editing = pending = null;
    $('chat').classList.remove('has-thread'); document.documentElement.classList.remove('ms-open'); fit();
    $('thread').innerHTML = '<div class="empty ms-mid">Choose a conversation, or start one from a player\'s profile or your <a href="friends">friends list</a>.</div>';
    if (me) drawConvos();
  }
  function openThread(p) {
    closeMenu(); leaveTyping(); other = p; list = []; limit = PAGE; sig = ''; reply = editing = pending = null; missed = 0; quoted = {};
    $('chat').classList.add('has-thread'); document.documentElement.classList.add('ms-open'); setTimeout(fit, 300);
    const name = esc(p.username);
    $('thread').innerHTML = `<div class="thread-head"><a href="messages" class="ms-tool" id="back" aria-label="All conversations">${IC.back}</a>
        <a class="ms-who" href="${playerURL(p.username)}"><span id="msAv"></span><span><b>${name}</b><small id="msOn"></small></span></a>
        <a class="ms-tool wide" id="msPlay"></a>
        <button type="button" class="ms-tool" id="msMore" aria-haspopup="menu" aria-label="More options">${IC.more}</button></div>
      <div class="ms-area"><div class="bubbles" id="bubbles" tabindex="0" role="group" aria-label="Messages with ${name}"><div class="empty ms-mid">Loading…</div></div>
        <button type="button" class="ms-down" id="msDown" hidden></button></div>
      <div id="msFoot"></div>`;
    $('back').onclick = e => { e.preventDefault(); history.pushState(null, '', 'messages'); view++; closeThread(); };
    $('msMore').onclick = headMenu;
    $('msDown').onclick = () => { const b = $('bubbles'); b.scrollTop = b.scrollHeight; };
    $('bubbles').addEventListener('scroll', () => { if (menuFor && Math.abs($('bubbles').scrollTop - menuTop) > 24) closeMenu(); drawDown(); }, { passive: true });
    drawPlay(null); checkPlay(); drawStatus(); drawFoot(); drawConvos(); loadThread(false);
    if (!touch.matches && $('body')) $('body').focus();
  }
  // Challenge, or Watch while the other one is playing
  function drawPlay(g) {
    const a = $('msPlay'); if (!a || !other) return; const now = other.id + ':' + (g ? g.id : ''); if (a.dataset.now === now) return;
    a.dataset.now = now; const own = g && [g.white, g.black].includes(me), what = own ? 'Your game' : 'Watch';
    a.href = g ? 'game?id=' + g.id : 'play?opponent=' + encodeURIComponent(other.username);
    a.innerHTML = g ? `<i class="live-dot" aria-hidden="true"></i>${IC.eye}<span>${what}</span>` : IC.swords + '<span>Challenge</span>';
    a.title = g ? (own ? 'Open your game in progress' : other.username + ' is playing now') : 'Challenge to a game';
    a.setAttribute('aria-label', g ? (own ? 'Open your game with ' + other.username : `Watch the game ${other.username} is playing`) : `Challenge ${other.username} to a game`);
  }
  async function checkPlay() { const o = other; if (!o) return; const live = await liveGames([o.id]); if (live && other && other.id === o.id) drawPlay(live[o.id]); }
  setInterval(() => { if (!document.hidden) checkPlay(); }, 15000);
  function drawStatus() { if ($('msAv')) { $('msAv').innerHTML = avatarHTML(other, 38); $('msOn').textContent = writes ? 'typing…' : lastOnlineText(other); $('msOn').classList.toggle('on', writes); } }
  const atEnd = () => { const b = $('bubbles'); return b.scrollHeight - b.scrollTop - b.clientHeight < 70; };
  function drawDown() {
    const b = $('msDown'); if (!b) return; if (atEnd()) missed = 0;
    b.hidden = atEnd(); b.innerHTML = IC.down + (missed ? `<span>${missed === 1 ? '1 new message' : missed + ' new messages'}</span>` : ''); b.setAttribute('aria-label', missed ? missed + ' new, go to the latest message' : 'Go to the latest message');
  }

  async function loadThread(quiet) {
    const o = other;
    const { data, error } = await sb.from('messages').select('*').or(`and(sender.eq.${me},recipient.eq.${o.id}),and(sender.eq.${o.id},recipient.eq.${me})`)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(limit);
    if (!other || other.id !== o.id) return;
    if (error) {
      if (!sig) { $('bubbles').innerHTML = '<div class="empty ms-mid">Your messages couldn\'t be loaded.<br><button type="button" class="btn small ghost" id="msRetry">Try again</button></div>'; $('msRetry').onclick = () => { $('bubbles').innerHTML = '<div class="empty ms-mid">Loading…</div>'; loadThread(false); }; }
      return;
    }
    const next = data.reverse(), last = list.length ? list[list.length - 1].id : 0, fresh = sig ? next.filter(m => m.sender !== me && m.id > last && !m.deleted_at) : [];
    // Quoted messages from before the part that is shown
    const lost = [...new Set(next.map(m => m.reply_to).filter(id => id && !quoted[id] && !next.some(m => m.id === id)))];
    if (lost.length) { const { data: q } = await sb.from('messages').select('*').in('id', lost); (q || []).forEach(m => { quoted[m.id] = m; }); if (!other || other.id !== o.id) return; }
    list = next;
    if (fresh.length) { if (!atEnd() || document.hidden) missed += fresh.length; say(`${o.username}: ${own(fresh[fresh.length - 1])}`); typing(false); }
    drawThread(quiet === 'older' ? 'older' : quiet ? 'keep' : 'end');
    joinTyping();
    if (next.some(m => m.recipient === me && !m.read_at) && !document.hidden) {
      const { error: e } = await sb.from('messages').update({ read_at: new Date().toISOString() }).eq('recipient', me).eq('sender', o.id).is('read_at', null);
      if (!e) { refreshBadges(); loadConvos(); }
    }
  }

  // ---------- "… is typing": the two open pages tell each other directly, nothing is stored ----------
  // The channel's name comes from the exact time of the first message, which only these two members can read
  let line = null, lineFor = null, hideMe = false, writes = false, writesT = 0, toldAt = 0;
  async function joinTyping() {
    const o = other; if (!o || lineFor === o.id || !list.length || blocked.has(o.id) || !window.crypto || !crypto.subtle) return;
    lineFor = o.id; let first = list[0];
    if (list.length >= limit) { const { data } = await sb.from('messages').select('id, created_at').or(`and(sender.eq.${me},recipient.eq.${o.id}),and(sender.eq.${o.id},recipient.eq.${me})`).order('created_at').order('id').limit(1); first = data && data[0]; }
    const h = first && await crypto.subtle.digest('SHA-256', new TextEncoder().encode(['typing', ...[me, o.id].sort(), first.id, first.created_at].join('|')));
    if (!other || other.id !== o.id || lineFor !== o.id || line) return;
    if (!h) { lineFor = null; return; }
    const name = [...new Uint8Array(h)].map(x => x.toString(16).padStart(2, '0')).join('');
    line = sb.channel('typing-' + name).on('broadcast', { event: 'typing' }, ({ payload: p }) => { if (p && other && p.id === other.id) typing(!!p.on); });
    // Closed by the server (a restart, an out-of-date login): that channel never comes back by itself, so join again
    const mine = line; mine.subscribe(s => { if (s !== 'CLOSED' || line !== mine) return; line = lineFor = null; toldAt = 0; setTimeout(joinTyping, 3000); });
  }
  function leaveTyping() { tell(false); const l = line; line = lineFor = null; if (l) sb.removeChannel(l); toldAt = 0; clearTimeout(writesT); writes = false; }
  // Tell the other page, at most every 2.5 seconds. Members who hide when they are online don't show this either
  function tell(on) {
    if (!line || line.state !== 'joined' || hideMe || (on ? Date.now() - toldAt < 2500 : !toldAt)) return;
    toldAt = on ? Date.now() : 0; line.send({ type: 'broadcast', event: 'typing', payload: { id: me, on } });
  }
  function typing(on) { clearTimeout(writesT); if (on) writesT = setTimeout(() => typing(false), 6000); if (on === writes) return; writes = on; drawStatus(); drawTyping(); }
  function drawTyping() {
    const box = $('bubbles'), old = $('msTyping'); if (!box || !!old === writes) return; const end = atEnd();
    if (old) old.remove(); else box.insertAdjacentHTML('beforeend', `<div class="ms-row first last" id="msTyping"><div class="bubble ms-typing" role="img" aria-label="${esc(other.username)} is typing"><i></i><i></i><i></i></div></div>`);
    if (end) box.scrollTop = box.scrollHeight;
  }

  function quoteHTML(id) {
    const m = list.find(x => x.id === id) || quoted[id];
    return `<button type="button" class="ms-q" data-go="${id}"><b>${esc(m ? nameOf(m.sender) : 'Message')}</b><span>${esc(!m ? 'Earlier message' : m.deleted_at ? 'Message deleted' : own(m).slice(0, 140))}</span></button>`;
  }
  function reactHTML(m) {
    const a = m.sender_react, b = m.recipient_react; if (!REACT[a] && !REACT[b]) return '';
    const pill = (k, ids) => `<button type="button" class="ms-pill${ids.includes(me) ? ' on' : ''}" data-pill="${k}" aria-pressed="${ids.includes(me)}" title="${esc(ids.map(nameOf).join(', '))}" aria-label="${REACT[k][0]}: ${esc(ids.map(nameOf).join(' and '))}">${rIcon(k)}${ids.length > 1 ? '<i>2</i>' : ''}</button>`;
    return `<div class="ms-pills">${a && a === b ? pill(a, [m.sender, m.recipient]) : (REACT[a] ? pill(a, [m.sender]) : '') + (REACT[b] ? pill(b, [m.recipient]) : '')}</div>`;
  }
  function drawThread(where) {
    const box = $('bubbles'), s = JSON.stringify([list.map(m => [m.id, m.body, m.read_at ? 2 : m.delivered_at ? 1 : 0, m.edited_at, m.deleted_at, m.sender_react, m.recipient_react, m.reply_to]), pending, limit, dayName(Date.now() - 864e5), new Date().toDateString()]);
    if (s === sig && where === 'keep') return drawDown();
    const end = where === 'end' || (where === 'keep' && atEnd()), top = box.scrollTop, height = box.scrollHeight; sig = s;
    const near = (a, b) => a && b && a.sender === b.sender && dayName(a.created_at) === dayName(b.created_at) && Math.abs(new Date(b.created_at) - new Date(a.created_at)) < 5 * 60e3;
    let day = '', html = list.length >= limit ? '<button type="button" class="btn small ghost ms-older" id="msOlder">Show earlier messages</button>' : '';
    list.forEach((m, i) => {
      const d = dayName(m.created_at), mine = m.sender === me, { text, to } = split(m); if (d !== day) { day = d; html += `<div class="ms-day"><span>${esc(d)}</span></div>`; }
      const first = !near(list[i - 1], m), last = !near(m, list[i + 1]);
      html += `<div class="ms-row${mine ? ' mine' : ''}${first ? ' first' : ''}${last ? ' last' : ''}" data-id="${m.id}"><div class="ms-line"><div class="bubble${mine ? ' mine' : ''}${m.deleted_at ? ' gone' : ''}" title="${esc(fullTime(m.created_at))}">${to && !m.deleted_at ? quoteHTML(to) : ''}${m.deleted_at ? 'Message deleted' : linked(text)}</div>
        ${m.deleted_at ? '' : `<button type="button" class="ms-dots" aria-haspopup="menu" aria-label="Options for: ${esc(text.slice(0, 60))}">${IC.more}</button>`}</div>${m.deleted_at ? '' : reactHTML(m)}
        ${last || m.edited_at ? `<div class="b-meta">${m.edited_at ? '<span>Edited</span>' : ''}<time>${clock(m.created_at)}</time>${mine && !m.deleted_at ? msgTick(m) : ''}</div>` : ''}</div>`;
    });
    if (pending) html += `<div class="ms-row mine first last"><div class="ms-line"><div class="bubble mine wait">${linked(pending)}</div></div><div class="b-meta"><span>Sending…</span></div></div>`;
    box.innerHTML = html || `<div class="empty ms-mid">Say hello to ${esc(other.username)}!</div>`;
    if ($('msOlder')) $('msOlder').onclick = e => { e.target.disabled = true; limit += PAGE; loadThread('older'); };
    drawTyping();
    box.scrollTop = end ? box.scrollHeight : where === 'older' ? box.scrollHeight - height + top : top;
    if (menuFor) mark(menuFor);
    drawDown();
  }
  const rowOf = id => $('bubbles') && $('bubbles').querySelector(`.ms-row[data-id="${id}"]`);
  const msgOf = el => { const r = el.closest('.ms-row[data-id]'); return r && list.find(m => m.id === +r.dataset.id); };

  // ---------- Writing ----------
  function drawFoot() {
    const f = $('msFoot'), name = esc(other.username);
    if (blocked.has(other.id)) {
      f.innerHTML = `<div class="ms-blocked"><span>You blocked ${name}. You can't message each other.</span><button type="button" class="btn small ghost" id="msUnblock">Unblock</button></div>`;
      $('msUnblock').onclick = () => setBlock(false); return;
    }
    f.innerHTML = `<div class="msg err" id="msErr" role="alert"></div><div class="ms-ctx" id="msCtx" hidden></div>
      <form class="composer" id="composer"><textarea id="body" rows="1" maxlength="2000" enterkeyhint="send" placeholder="Write a message" aria-label="Message to ${name}"></textarea>
      <span class="ms-left" id="msLeft" hidden></span><button class="btn ms-send" type="submit" aria-label="Send" title="Send">${IC.send}</button></form>`;
    const b = $('body'); b.value = readDraft(); grow();
    b.addEventListener('input', () => { if (!editing) { saveDraft(b.value); tell(!!b.value.trim()); } grow(); });
    b.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('composer').requestSubmit(); }
      if (e.key === 'Escape' && (reply || editing)) { e.preventDefault(); cancelCtx(); }
      if (e.key === 'ArrowUp' && !b.value && !reply && full) { const m = [...list].reverse().find(canEdit); if (m) { e.preventDefault(); startEdit(m); } }
    });
    $('composer').onsubmit = send;
  }
  function grow() {
    const b = $('body'); if (!b) return; const end = atEnd(); b.style.height = 'auto'; b.style.height = Math.min(140, b.scrollHeight + 2) + 'px'; if (end) $('bubbles').scrollTop = $('bubbles').scrollHeight;
    $('msLeft').hidden = b.value.length < 1800; $('msLeft').textContent = 2000 - b.value.length;
  }
  let errT = 0;
  function fail(text) { const d = $('msErr'); if (!d) return showToast('<div><p>' + esc(text) + '</p></div>'); d.textContent = text; d.classList.add('show'); clearTimeout(errT); errT = setTimeout(() => d.classList.remove('show'), 7000); }
  function drawCtx() {
    const c = $('msCtx'), m = reply || editing; if (!c) return; const end = atEnd(), keep = () => { if (end) $('bubbles').scrollTop = $('bubbles').scrollHeight; };
    c.hidden = !m; if (!m) return keep();
    c.innerHTML = `${editing ? IC.edit : IC.reply}<span><b>${editing ? 'Edit your message' : 'Reply to ' + esc(m.sender === me ? 'yourself' : other.username)}</b><span>${esc(own(m).slice(0, 140))}</span></span><button type="button" class="ms-tool" aria-label="Cancel">${IC.close}</button>`;
    c.querySelector('button').onclick = cancelCtx; keep();
  }
  function startReply(m) { if (editing) cancelCtx(); reply = m; drawCtx(); $('body').focus(); }
  function startEdit(m) { reply = null; editing = m; $('body').value = m.body; drawCtx(); grow(); $('body').focus(); }
  function cancelCtx() { const was = editing; reply = editing = null; if (was) $('body').value = readDraft(); drawCtx(); grow(); $('body').focus(); }

  function withQuote(text, m) { const q = [...flat(own(m))].slice(0, 100).join('').slice(0, 2000 - text.length - 3).trim(); return q.length > 2 || q === flat(own(m)) && q ? text + '\n> ' + q : text; }
  let busy = false;
  async function send(e) {
    e.preventDefault();
    const b = $('body'), text = b.value.trim(), o = other; if (!text || busy) return;
    busy = true; $('msErr').classList.remove('show');
    try {
      if (editing) {
        const m = editing, { error } = await sb.rpc('message_edit', { p_msg: m.id, p_body: text });
        if (other !== o && (!other || other.id !== o.id)) return;
        if (error) return fail('Not changed: ' + why(error));
        if (editing === m) cancelCtx(); loadThread(true); loadConvos(); return;
      }
      // The field empties at once, so a second Enter can't send the same text again. If sending fails, the text comes back
      const to = reply; tell(false); b.value = ''; saveDraft(''); reply = null; drawCtx(); grow(); pending = text; drawThread('end');
      const { error } = await sb.from('messages').insert({ recipient: o.id, body: to && !full ? withQuote(text, to) : text, ...(to && full ? { reply_to: to.id } : {}) });
      if (!other || other.id !== o.id) { if (error) { try { const k = 'msDraft:' + me + ':' + o.id; sessionStorage.setItem(k, text); } catch { /* private window */ } showToast(`<div><p>Your message to ${esc(o.username)} wasn't sent. ${esc(why(error))}</p></div>`); } return; }
      pending = null;
      if (error) { const f = $('body'); if (f) { f.value = text + (f.value ? '\n' + f.value : ''); saveDraft(f.value); grow(); } reply = to; drawCtx(); drawThread('keep'); return fail('Not sent: ' + why(error)); }
      await loadThread(false); loadConvos();
    } finally { busy = false; }
  }

  // ---------- Reactions, delete, report, block ----------
  const canEdit = m => full && m.sender === me && !m.deleted_at && Date.now() - new Date(m.created_at) < EDIT_MS;
  async function react(m, k) {
    const f = m.sender === me ? 'sender_react' : 'recipient_react', old = m[f], now = old === k ? null : k;
    const put = v => { const x = list.find(y => y.id === m.id); if (x) { x[f] = v; drawThread('keep'); } };
    put(now); say(now ? REACT[k][0] + ' added' : 'Reaction removed');
    const { error } = await sb.rpc('message_react', { p_msg: m.id, p_react: now });
    if (error) { put(old); fail('Reaction not saved: ' + why(error)); }
  }
  async function remove(m) {
    if (!await ask({ title: 'Delete this message?', text: 'It is deleted for both of you and can\'t be brought back.', ok: 'Delete', danger: true })) return;
    const { error } = await sb.rpc('message_delete', { p_msg: m.id }); if (error) return fail('Not deleted: ' + why(error));
    if ((editing || reply) && (editing || reply).id === m.id) cancelCtx();
    say('Message deleted'); if (other) loadThread(true); loadConvos();
  }
  async function report(m) {
    const o = other, a = await ask({ title: 'Report this message?', text: `The site admins will see this one message and your note, nothing else from your conversation. ${o.username} isn't told.`, ok: 'Send report', input: 'What is wrong with it? (optional)', check: blocked.has(o.id) ? '' : `Also block ${o.username}` });
    if (!a) return;
    const { error } = await sb.rpc('report_message', { p_msg: m.id, p_reason: a.text }); if (error) return fail('Not reported: ' + why(error));
    if (a.check && other && other.id === o.id) await setBlock(true, true);
    showToast('<div><p>Thank you. The site admins will look at this message.</p></div>');
  }
  async function setBlock(on, sure) {
    const o = other;
    if (on && !sure && !await ask({ title: `Block ${o.username}?`, text: 'You won\'t be able to message each other. Your old messages stay. You can unblock at any time.', ok: 'Block', danger: true })) return;
    const { error } = await sb.rpc('block_player', { p_player: o.id, p_on: on }); if (error) return showToast('<div><p>' + esc(why(error)) + '</p></div>');
    on ? blocked.add(o.id) : blocked.delete(o.id); drawConvos();
    if (other && other.id === o.id) { if (on) { typing(false); leaveTyping(); } else joinTyping(); reply = editing = null; drawFoot(); say(on ? 'Blocked' : 'Unblocked'); if (!on && !touch.matches) $('body').focus(); }
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); say('Copied'); }
    catch { const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) return fail('The text couldn\'t be copied.'); say('Copied'); }
  }

  // ---------- The menu: right click, hold, or the three dots ----------
  let menu = null, menuFor = null, menuBack = null, menuTop = 0;
  const mark = id => document.querySelectorAll('.ms-row').forEach(r => r.classList.toggle('picked', +r.dataset.id === id));
  function closeMenu(focus) {
    if (!menu) return; menu.remove(); menu = null; menuFor = null; mark(-1);
    document.removeEventListener('pointerdown', outside, true); window.removeEventListener('resize', closeMenu);
    if (focus === true && menuBack && menuBack.isConnected) menuBack.focus({ preventScroll: true });
  }
  function outside(e) { if (menu && !menu.contains(e.target)) closeMenu(); }
  // items: [icon, text, what it does, danger]; at: the element it belongs to; px: where the pointer is
  function openMenu(items, at, back, bar = '', px) {
    closeMenu(); menuBack = back;
    menu = document.createElement('div'); menu.className = 'ms-menu'; menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', 'Message options');
    menu.innerHTML = bar + `<div class="ms-items">${items.map(([ic, t, , bad], i) => `<button type="button" role="menuitem" data-i="${i}"${bad ? ' class="bad"' : ''}>${IC[ic]}${esc(t)}</button>`).join('')}</div>`;
    menu.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { const f = items[b.dataset.i][2]; closeMenu(true); f(); } });
    menu.addEventListener('contextmenu', e => e.preventDefault());
    menu.addEventListener('keydown', e => {
      const l = [...menu.querySelectorAll('button')], i = l.indexOf(document.activeElement), go = n => { e.preventDefault(); l[(n + l.length) % l.length].focus(); };
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeMenu(true); } else if (e.key === 'Tab') closeMenu(true);
      else if (['ArrowDown', 'ArrowRight'].includes(e.key)) go(i + 1); else if (['ArrowUp', 'ArrowLeft'].includes(e.key)) go(i - 1); else if (e.key === 'Home') go(0); else if (e.key === 'End') go(l.length - 1);
    });
    document.body.append(menu);
    const w = menu.offsetWidth, h = menu.offsetHeight, vv = window.visualViewport, H = vv ? vv.height + vv.offsetTop : innerHeight; let x, y;
    const r = at.getBoundingClientRect(), right = at.closest('.mine') || at.id === 'msMore', row = at.closest('.ms-row'), low = row && row.querySelector('.ms-pills') ? 26 : 6;   // below the message, or above it
    x = px !== undefined ? px : right ? r.right - w : r.left; y = r.bottom + low; if (y + h > H - 8) y = r.top - h - 6; menu.classList.toggle('right', px === undefined && !!right);
    menu.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + 'px'; menu.style.top = Math.max(8, Math.min(y, H - h - 8)) + 'px';
    document.addEventListener('pointerdown', outside, true); window.addEventListener('resize', closeMenu);
    menu.querySelector('button').focus({ preventScroll: true });
  }
  function msgMenu(m, at, back, px) {
    if (!m || m.deleted_at) return;
    const mine = m.sender === me, free = !blocked.has(other.id), open = full && free, mineIs = mineReact(m);
    const items = [free && ['reply', 'Reply', () => startReply(m)], ['copy', 'Copy text', () => copy(split(m).text)],
      open && canEdit(m) && ['edit', 'Edit', () => startEdit(m)], full && mine && ['trash', 'Delete for both', () => remove(m), true], full && !mine && ['flag', 'Report message', () => report(m), true]].filter(Boolean);
    const bar = open ? `<div class="ms-bar" role="group" aria-label="Reactions">${Object.keys(REACT).map(k => `<button type="button" role="menuitemradio" aria-checked="${mineIs === k}" data-react="${k}" aria-label="${REACT[k][0]}" title="${REACT[k][0]}">${rIcon(k)}</button>`).join('')}</div>` : '';
    openMenu(items, at, back, bar, px); menuFor = m.id; menuTop = $('bubbles').scrollTop; mark(m.id);
    menu.querySelectorAll('[data-react]').forEach(b => { b.onclick = () => { const k = b.dataset.react; closeMenu(true); react(m, k); }; });
  }
  function headMenu() {
    const o = other, l = [['person', 'See profile', () => { location.href = playerURL(o.username); }]];
    if (full) l.push(blocked.has(o.id) ? ['stop', 'Unblock', () => setBlock(false)] : ['stop', 'Block ' + o.username, () => setBlock(true), true]);
    openMenu(l, $('msMore'), $('msMore'));
  }
  const thread = $('thread');
  thread.addEventListener('click', e => {
    if (held) { held = false; e.preventDefault(); return; }   // letting go after holding isn't a click
    const dots = e.target.closest('.ms-dots'), pill = e.target.closest('[data-pill]'), q = e.target.closest('[data-go]');
    if (dots) msgMenu(msgOf(dots), dots.previousElementSibling, dots);
    else if (pill && !blocked.has(other.id)) react(msgOf(pill), pill.dataset.pill);
    else if (q) goTo(+q.dataset.go);
  });
  async function goTo(id) {
    const o = other;
    for (let i = 0; i < 6 && !rowOf(id) && list.length >= limit; i++) { limit += PAGE; await loadThread('older'); if (other !== o) return; }
    const r = rowOf(id); if (!r) return fail('This message is too far back to show.');
    r.scrollIntoView({ block: 'center' }); r.classList.remove('flash'); void r.offsetWidth; r.classList.add('flash');
  }
  thread.addEventListener('contextmenu', e => {
    const b = e.target.closest('.bubble, .ms-dots'), m = b && msgOf(b); if (!m) return;
    if (menuFor === m.id) return e.preventDefault();   // phones that send this after holding: the menu is already open
    const s = getSelection();
    if (!touch.matches && (e.target.closest('a') || (s && !s.isCollapsed && b.contains(s.anchorNode)))) return;   // links and selected text keep the browser's own menu
    e.preventDefault(); const key = !e.clientX && !e.clientY || e.target.closest('.ms-dots'), line = b.closest('.ms-line');
    msgMenu(m, line.querySelector('.bubble'), line.querySelector('.ms-dots'), key ? undefined : e.clientX);
  });
  // Holding a message on a touch screen
  let holdT = 0, hx = 0, hy = 0, held = false;
  thread.addEventListener('pointerdown', e => {
    held = false; clearTimeout(holdT); if (e.pointerType === 'mouse' || !e.isPrimary) return;
    const b = e.target.closest('.bubble'), m = b && msgOf(b); if (!m) return; hx = e.clientX; hy = e.clientY;
    holdT = setTimeout(() => { const now = rowOf(m.id); if (!now) return; held = true; if (navigator.vibrate) navigator.vibrate(10); msgMenu(list.find(x => x.id === m.id), now.querySelector('.bubble'), now.querySelector('.ms-dots')); }, 430);
  });
  thread.addEventListener('pointermove', e => { if (Math.hypot(e.clientX - hx, e.clientY - hy) > 10) clearTimeout(holdT); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => thread.addEventListener(t, () => clearTimeout(holdT)));

  // Phones: while the cursor is in the message field (or the keyboard is open) the menu bar is away and the conversation fills exactly
  // the part of the screen that is in view. Some phones make the page itself smaller for the keyboard, others lay it over the page
  function fit() {
    const root = document.documentElement, v = window.visualViewport, end = $('bubbles') && atEnd(), plain = !v || v.scale < 1.1;
    const on = touch.matches && root.classList.contains('ms-open') && (!!$('body') && document.activeElement === $('body') || !!v && plain && innerHeight - v.height > 120);
    root.classList.toggle('ms-keys', on);
    if (on) { if (scrollY) scrollTo(0, 0); root.style.setProperty('--ms-vh', (v && plain ? v.height : innerHeight) + 'px'); root.style.setProperty('--ms-top', (v && plain ? Math.max(0, v.offsetTop) : 0) + 'px'); }
    if (end && $('bubbles')) $('bubbles').scrollTop = $('bubbles').scrollHeight;
  }
  if (window.visualViewport) { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', () => { if (document.documentElement.classList.contains('ms-keys')) fit(); }); }
  let fitT = 0; const fitSoon = ms => { clearTimeout(fitT); fitT = setTimeout(fit, ms); };
  $('chat').addEventListener('focusin', e => { if (e.target.id === 'body') { clearTimeout(fitT); fit(); } });
  $('chat').addEventListener('focusout', e => { if (e.target.id === 'body') fitSoon(250); });   // a little later: a tap on Send must not find the button moved
  start();
})();
