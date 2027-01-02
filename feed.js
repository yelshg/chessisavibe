// Chess Is A Vibe: posts, comments, replies, tags and reactions in the Activity feed on a profile (activity.js puts them between
// the milestone cards). Needs database update 058; before it, and for visitors who aren't signed in, nothing of this shows.
// You post on your own feed and on your friends' feeds. Every text is checked and limited by the database.
const Feed = (() => {
  const esc = escapeHTML, MAX = 2000, DEEP = 6, FLAT = 3;   // replies deeper than this aren't moved further to the right; on a phone from the second number on, on a very small one a step earlier
  let on = false, me = null, my = null, owner = null, canPost = false, blocked = false, more = false, oldest = null, touch = false;
  const cards = new Map();
  addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; }, true);

  // ---------- The six reactions, drawn for this site ----------
  const ink = 'fill="none" stroke="#1d2a33" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"';
  const REACT = {
    like: ['Like', '#3f8cf0', `<path fill="#dcebff" d="M7.500 15h2.800v9H7.500zM10.300 15.500l4.200-7.300c1.700.1 2.500 1.400 2.100 3l-.8 2.900h5.300c1.500 0 2.400 1.300 2 2.700l-1.600 5.500c-.3 1.100-1.200 1.700-2.200 1.700h-9z"/><path ${ink} d="M7.500 15h2.800v9H7.500zM10.300 15.500l4.200-7.300c1.700.1 2.500 1.400 2.100 3l-.8 2.900h5.300c1.500 0 2.400 1.300 2 2.700l-1.600 5.500c-.3 1.100-1.200 1.700-2.200 1.700h-9"/>`],
    celebrate: ['Celebrate', '#5fb04c', `<g transform="rotate(-32 16 18)"><path fill="#e2f6d8" d="M11 14V9.500a1.300 1.300 0 0 1 2.600 0V8a1.300 1.300 0 0 1 2.600 0v1a1.300 1.300 0 0 1 2.600 0v1.500a1.300 1.300 0 0 1 2.600 0V19c0 3.500-2 5.500-5 5.500-2.500 0-4-1-5.200-3.200l-2.400-4.500c-.7-1.400 1-2.500 2-1.300z"/><path ${ink} d="M11 14V9.500a1.300 1.300 0 0 1 2.600 0V8a1.300 1.300 0 0 1 2.600 0v1a1.300 1.300 0 0 1 2.600 0v1.500a1.300 1.300 0 0 1 2.600 0V19c0 3.500-2 5.500-5 5.500-2.500 0-4-1-5.200-3.200l-2.400-4.500c-.7-1.400 1-2.500 2-1.300zM13.600 10v4M16.200 9.500V14M18.800 10.500V14"/></g><path ${ink} d="M20.500 5.200l-.6 2M24 7.500l-1.700 1.300M25.600 11.400l-2 .2"/>`],
    support: ['Support', '#a992d6', `<path fill="#f26d5b" d="M17.800 14.800c-3-2-4.600-3.600-4.600-5.400 0-1.400 1-2.400 2.300-2.400 1 0 1.800.5 2.300 1.400.5-.9 1.300-1.400 2.300-1.400 1.300 0 2.300 1 2.300 2.400 0 1.800-1.600 3.400-4.600 5.400z"/><path ${ink} d="M17.800 14.800c-3-2-4.600-3.600-4.600-5.400 0-1.400 1-2.400 2.300-2.400 1 0 1.800.5 2.300 1.400.5-.9 1.300-1.400 2.300-1.400 1.300 0 2.300 1 2.300 2.400 0 1.800-1.600 3.400-4.600 5.400z"/><path fill="#f1eafc" d="M6.500 18.500l3-1c1.500-.5 2.700-.3 4 .5l1.300.8h2.700c1.600 0 1.600 2.200 0 2.200h1l4.300-2.300c1.500-.7 2.500 1 1.300 2L19 24c-1 .7-1.800.8-3 .6l-5.500-1-4 .9z"/><path ${ink} d="M6.500 18.500l3-1c1.500-.5 2.700-.3 4 .5l1.300.8h2.700c1.600 0 1.600 2.200 0 2.200h-3.500M18.500 21l4.300-2.300c1.500-.7 2.500 1 1.300 2L19 24c-1 .7-1.800.8-3 .6l-5.500-1-4 .9"/>`],
    love: ['Love', '#e2604a', `<path fill="#ffe9e2" d="M16 24.300c-5.600-3.700-8.300-6.700-8.300-10 0-2.600 1.900-4.500 4.300-4.500 1.700 0 3.100.9 4 2.500.9-1.600 2.300-2.500 4-2.500 2.400 0 4.300 1.900 4.300 4.500 0 3.300-2.700 6.300-8.300 10z"/><path ${ink} d="M16 24.300c-5.600-3.700-8.300-6.700-8.300-10 0-2.600 1.900-4.500 4.300-4.500 1.700 0 3.100.9 4 2.500.9-1.600 2.300-2.500 4-2.500 2.400 0 4.300 1.900 4.300 4.500 0 3.300-2.700 6.300-8.300 10z"/>`],
    insightful: ['Insightful', '#f0b73f', `<path fill="#fff6dc" d="M13 20.500c0-2-3-3.400-3-7.200a6 6 0 0 1 12 0c0 3.800-3 5.200-3 7.200z"/><path ${ink} d="M13 20.500c0-2-3-3.400-3-7.200a6 6 0 0 1 12 0c0 3.800-3 5.200-3 7.200zM13.300 23h5.400M14.500 25.300h3M14 13.500l2 1.600 2-1.600M16 15.100v5.200"/>`],
    funny: ['Funny', '#3fb9c9', `<circle cx="16" cy="16" r="8.700" fill="#dff8fb"/><path fill="#1d2a33" d="M10.700 16.700h10.600c-.2 3.400-2.300 5.300-5.300 5.300s-5.100-1.900-5.300-5.300z"/><path fill="#f26d5b" d="M12.700 20.900c.9-1 2-1.400 3.300-1.400s2.400.4 3.300 1.400c-.9.700-2 1.100-3.300 1.100s-2.400-.4-3.300-1.100z"/><path ${ink} d="M10.800 13.300l2.500 1-2.300 1.100M21.200 13.300l-2.500 1 2.300 1.100"/><circle ${ink} cx="16" cy="16" r="8.700"/>`]
  };
  const icon = k => `<svg class="fd-ri" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="15.500" fill="${REACT[k][1]}"/>${REACT[k][2]}</svg>`;
  const line = d => `<svg class="fd-ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IC = { like: line('<path d="M3.500 11h3.700v9H3.500zM7.200 11.500 12 3.500c1.700 0 2.700 1.400 2.300 3.200L13.500 10H19c1.600 0 2.600 1.400 2.200 2.900l-1.500 5.300c-.3 1.100-1.300 1.800-2.400 1.800H7.200"/>'), comment: line('<path d="M4 5h16v11.500h-8.500L7 20.500v-4H4z"/>'), dots: line('<path d="M5.500 12v.01M12 12v.01M18.500 12v.01" stroke-width="2.800"/>') };

  // ---------- Small helpers ----------
  const make = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  async function call(f, args) {
    const { data, error } = await sb.rpc(f, args); if (!error) return data;
    throw new Error(error.code === 'P0001' ? error.message + '.' : 'That didn\'t work. Check your connection and try again.');
  }
  const oops = e => showToast('<div><p>' + esc(e.message) + '</p></div>');
  const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
  const face = (p, px) => avatarHTML({ ...p, last_seen_at: null }, px);
  const name = p => `<a class="fd-name" href="${playerURL(p.username)}">${esc(p.username)}</a>`;
  // The text, with the members it names as links. Only names the database knows are links
  function rich(x) {
    const known = new Map((x.tags || []).map(t => [t.toLowerCase(), t]));
    return esc(x.body).replace(/(^|[^\w@.])@(\w{3,20})(?!\w)/g, (all, a, n) => known.has(n.toLowerCase()) ? `${a}<a class="fd-tag" href="${playerURL(known.get(n.toLowerCase()))}">@${known.get(n.toLowerCase())}</a>` : all);
  }
  function sure(title, text, ok, input) {
    return new Promise(done => {
      const d = make(`<dialog class="fd-dialog" aria-labelledby="fdT"><form method="dialog"><h2 id="fdT">${esc(title)}</h2><p>${esc(text)}</p>${input ? `<textarea rows="3" maxlength="500" aria-label="${esc(input)}" placeholder="${esc(input)}"></textarea>` : ''}<div class="row"><button class="btn small" value="ok">${esc(ok)}</button><button class="btn small ghost" value="">Cancel</button></div></form></dialog>`);
      d.onclose = () => { const a = d.returnValue === 'ok' ? { text: input ? d.querySelector('textarea').value.trim() : '' } : null; d.remove(); done(a); };
      document.body.append(d); d.showModal();
    });
  }

  // ---------- Writing: one field for posts, comments, replies and changes, with names after @ ----------
  let fields = 0;
  function editor({ label, ok, text = '', send, cancel, slim }) {
    const id = 'fdList' + ++fields, el = make(`<form class="fd-edit${slim ? ' slim' : ''}">${face(my, slim ? 30 : 40)}<div class="fd-field"><textarea rows="1" maxlength="${MAX}" placeholder="${esc(label)}" aria-label="${esc(label)}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}"></textarea>
      <ul class="fd-names" id="${id}" role="listbox" aria-label="Members" hidden></ul><div class="fd-row" hidden><span class="fd-hint">Type @ to tag someone</span><button type="button" class="btn small ghost" data-x>Cancel</button><button class="btn small" disabled>${esc(ok)}</button></div><p class="fd-err" role="alert" hidden></p></div></form>`);
    const t = el.querySelector('textarea'), row = el.querySelector('.fd-row'), list = el.querySelector('.fd-names'), go = row.querySelector('button:not([type])'), err = el.querySelector('.fd-err'), hint = el.querySelector('.fd-hint');
    let names = [], at = 0, asked = 0, busy = false;
    const grow = () => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; go.disabled = busy || !t.value.trim(); hint.textContent = MAX - t.value.length < 200 ? `${MAX - t.value.length} left` : 'Type @ to tag someone'; };
    const shut = () => { asked++; names = []; list.hidden = true; t.setAttribute('aria-expanded', 'false'); t.removeAttribute('aria-activedescendant'); };
    const word = () => { const m = /(^|[^\w@.])@(\w{0,20})$/.exec(t.value.slice(0, t.selectionStart)); return m && t.selectionStart === t.selectionEnd ? m[2] : null; };
    const show = () => {
      list.innerHTML = names.map((p, i) => `<li role="option" id="${id}-${i}" data-i="${i}" aria-selected="${i === at}">${face(p, 28)}<b>${esc(p.username)}</b></li>`).join('');
      list.hidden = !names.length; t.setAttribute('aria-expanded', String(!!names.length)); names.length ? t.setAttribute('aria-activedescendant', id + '-' + at) : t.removeAttribute('aria-activedescendant');
      if (names.length) list.scrollIntoView({ block: 'nearest' });
    };
    const look = () => {
      const w = word(), n = ++asked; if (w === null) return shut();
      setTimeout(async () => { if (n !== asked) return; const l = await call('feed_names', { p_start: w }).catch(() => []); if (n !== asked) return; names = Array.isArray(l) ? l : []; at = 0; show(); }, 120);
    };
    const pick = p => { const w = word(); if (w === null) return shut(); const a = t.selectionStart - w.length; t.setRangeText(p.username + ' ', a, t.selectionStart, 'end'); shut(); grow(); t.focus(); };
    const close = () => { shut(); err.hidden = true; if (cancel) return cancel(); t.value = ''; row.hidden = true; grow(); t.blur(); };
    t.onfocus = () => { row.hidden = false; }; t.oninput = () => { err.hidden = true; grow(); look(); }; t.onclick = look; t.onblur = () => setTimeout(shut, 200);
    t.onkeydown = e => {
      if (names.length) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : names.length - 1)) % names.length; return show(); }
        if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); return pick(names[at]); }
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return shut(); }
      }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); el.requestSubmit(); }
      if (e.key === 'Escape' && !t.value.trim()) close();
    };
    list.onpointerdown = e => e.preventDefault();   // the field keeps the keyboard
    list.onclick = e => { const li = e.target.closest('li'); if (li) pick(names[+li.dataset.i]); };
    row.querySelector('[data-x]').onclick = close;
    el.onsubmit = async e => {
      e.preventDefault(); const v = t.value.trim(); if (!v || busy) return; busy = true; go.disabled = true; err.hidden = true;
      try { await send(v); busy = false; shut(); t.value = ''; row.hidden = true; grow(); t.blur(); } catch (x) { busy = false; err.textContent = x.message; err.hidden = false; grow(); }
    };
    el.fill = v => { t.value = v; row.hidden = false; grow(); t.focus(); t.setSelectionRange(v.length, v.length); };
    if (text) requestAnimationFrame(() => el.fill(text));
    return el;
  }

  // ---------- Like button and the six choices ----------
  // x: { id, card, react: { like: 2 }, mine }. With a mouse the choices come up over the button and a click is a Like; with a finger, a tap opens them
  const ready = async x => x.id || (x.id = await (x.asking ||= call('feed_card', { p_owner: owner.id, p_card: x.card }).finally(() => { x.asking = null; })));
  let openPick = null;
  const shutPick = () => { if (openPick) openPick(); };
  addEventListener('pointerdown', e => { if (!e.target.closest || !e.target.closest('.fd-like')) shutPick(); }, true);
  addEventListener('keydown', e => { if (e.key === 'Escape') shutPick(); });
  function likeButton(x, changed) {
    const el = make(`<span class="fd-like"><button type="button" class="fd-btn" aria-haspopup="true" aria-expanded="false"></button><span class="fd-pick" role="group" aria-label="Reactions" hidden>${Object.keys(REACT).map(k => `<button type="button" data-k="${k}" aria-label="${REACT[k][0]}">${icon(k)}<i>${REACT[k][0]}</i></button>`).join('')}</span></span>`);
    const b = el.firstElementChild, box = el.lastElementChild; let wait = 0;
    const draw = () => { const k = x.mine; b.innerHTML = (k ? icon(k) : IC.like) + `<span>${k ? REACT[k][0] : 'Like'}</span>`; b.classList.toggle('on', !!k); b.style.setProperty('--k', k ? REACT[k][1] : ''); b.setAttribute('aria-pressed', String(!!k)); box.querySelectorAll('button').forEach(c => c.setAttribute('aria-pressed', String(c.dataset.k === k))); };
    const shut = () => { clearTimeout(wait); box.hidden = true; b.setAttribute('aria-expanded', 'false'); if (openPick === shut) openPick = null; };
    const open = () => {
      clearTimeout(wait); if (!box.hidden) return; shutPick(); openPick = shut; box.hidden = false; b.setAttribute('aria-expanded', 'true');
      const r = el.getBoundingClientRect(), room = document.documentElement.clientWidth - 8 - box.offsetWidth; box.style.left = Math.max(8, Math.min(r.left, room)) - r.left + 'px'; box.classList.toggle('low', r.top < 130);   // always inside the window, not under the top bar
    };
    const set = async k => {
      shut(); const r = x.react; if (x.mine === k) k = null; if (x.saved === undefined) x.saved = x.mine || null;
      const put = (a, z) => { if (a && !--r[a]) delete r[a]; if (z) r[z] = (r[z] || 0) + 1; x.mine = z || null; draw(); changed(); };
      put(x.mine, k); const n = x.turn = (x.turn || 0) + 1;   // one after another: only the last choice counts
      x.queue = (x.queue || Promise.resolve()).then(async () => { if (n !== x.turn) return; try { await call('feed_react', { p_post: await ready(x), p_kind: k }); x.saved = k; } catch (e) { if (n === x.turn) put(x.mine, x.saved); oops(e); } });
    };
    b.onclick = () => touch ? (box.hidden ? open() : shut()) : set(x.mine || 'like');
    b.onkeydown = e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); open(); box.firstElementChild.focus(); } };
    box.onkeydown = e => { const l = [...box.children], i = l.indexOf(document.activeElement), to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null; if (to !== null) { e.preventDefault(); l[(to + l.length) % l.length].focus(); } if (e.key === 'Escape') b.focus(); };
    box.onclick = e => { const c = e.target.closest('[data-k]'); if (c) set(c.dataset.k); };
    el.onpointerenter = e => { if (e.pointerType === 'mouse') { clearTimeout(wait); wait = setTimeout(open, 250); } };
    el.onpointerleave = e => { if (e.pointerType === 'mouse') { clearTimeout(wait); wait = setTimeout(shut, 350); } };
    draw(); return el;
  }
  // "3 reactions": the kinds, the most used first
  function counts(x) {
    const l = Object.entries(x.react).sort((a, b) => b[1] - a[1]), n = l.reduce((s, r) => s + r[1], 0); if (!n) return '';
    const all = l.map(([k, c]) => `${c} ${REACT[k][0]}`).join(', '); return `<span class="fd-sum" role="img" title="${all}" aria-label="${all}">${l.slice(0, 3).map(([k]) => icon(k)).join('')}<b aria-hidden="true">${n}</b></span>`;
  }

  // ---------- Edit, delete, report ----------
  function dots(x, { change, gone }) {
    const acts = [x.own && ['Edit', change], x.can_delete && ['Delete', async () => { if (!await sure(x.root ? 'Delete this post?' : 'Delete this comment?', x.root ? 'Its comments and reactions go too. This can\'t be undone.' : 'Its text is erased. Replies to it stay.', 'Delete')) return; await call('feed_delete', { p_post: x.id }); gone(); }],
      !x.own && ['Report', async () => { const a = await sure('Report this?', 'The site admins get a copy of the text and your note. The writer isn\'t told.', 'Report', 'What is wrong with it? (optional)'); if (!a) return; await call('feed_report', { p_post: x.id, p_reason: a.text }); showToast('<div><p>Thank you. The site admins will look at it.</p></div>'); }]].filter(Boolean);
    const el = make(`<details class="fd-more"><summary aria-label="More">${IC.dots}</summary><div role="group">${acts.map((a, i) => `<button type="button" data-i="${i}">${a[0]}</button>`).join('')}</div></details>`);
    el.onclick = e => { const b = e.target.closest('[data-i]'); if (b) { el.open = false; Promise.resolve(acts[+b.dataset.i][1]()).catch(oops); } };
    el.onkeydown = e => { if (e.key === 'Escape' && el.open) { el.open = false; el.firstElementChild.focus(); } };
    return el;
  }
  addEventListener('click', e => document.querySelectorAll('.fd-more[open]').forEach(d => { if (!d.contains(e.target)) d.open = false; }));
  // Changing a text: the field takes its place for a moment
  function change(x, text, draw) {
    const ed = editor({ label: 'Change the text', ok: 'Save', text: x.body, slim: true, cancel: () => { ed.replaceWith(text); }, send: async v => { Object.assign(x, await call('feed_edit', { p_post: x.id, p_body: v }), { root: x.root }); ed.replaceWith(text); draw(); } });
    ed.classList.add('bare'); text.replaceWith(ed);
  }

  // ---------- Comments, and replies to replies ----------
  function thread(x, told) {
    const el = make('<div class="fd-thread"><ul class="fd-list"></ul></div>'), top = el.firstElementChild, lists = new Map([[null, top]]), people = new Map(); let loaded = false;
    const level = new Map();
    function put(c) {
      const up = lists.has(c.parent) ? c.parent : null, deep = up === null ? 0 : level.get(up) + 1; level.set(c.id, deep); people.set(c.id, c);
      const li = make(`<li class="fd-c" data-c="${c.id}" tabindex="-1"><div class="fd-one"></div><ul class="fd-list${deep >= DEEP ? ' flat' : ''}"></ul></li>`), one = li.firstElementChild; lists.set(c.id, li.lastElementChild); lists.get(up).append(li);
      const drop = () => { told(-1); if (li.lastElementChild.children.length) { c.gone = true; draw(); } else { const p = li.parentElement.closest('.fd-c'); li.remove(); lists.delete(c.id); if (p && !p.lastElementChild.children.length && people.get(+p.dataset.c).gone) p.remove(); } };
      function draw() {
        if (c.gone) { one.innerHTML = '<p class="fd-gone">This comment isn\'t available.</p>'; return; }
        const to = deep >= FLAT && people.get(up); one.innerHTML = `${face(c.author, 30)}<div class="fd-in"><div class="fd-head">${name(c.author)}${to && to.author ? `<span class="fd-to${deep > DEEP ? '' : deep > FLAT ? ' phone' : ' small'}">to ${esc(to.author.username)}</span>` : ''}<time title="${esc(new Date(c.at).toLocaleString())}">${timeAgo(c.at)}${c.edited ? ' · edited' : ''}</time></div><p class="fd-text">${rich(c)}</p><div class="fd-acts"></div></div>`;
        const acts = one.querySelector('.fd-acts'), text = one.querySelector('.fd-text'), sum = make('<span class="fd-sums"></span>'), say = make('<button type="button" class="fd-btn">Reply</button>'), tally = () => { sum.innerHTML = counts(c); };
        acts.append(likeButton(c, tally), say, sum); tally(); one.querySelector('.fd-head').append(dots(c, { change: () => change(c, text, draw), gone: drop }));
        say.onclick = () => {
          const old = one.querySelector('.fd-in > .fd-edit:not(.bare)'); if (old) return old.remove();
          const ed = editor({ label: `Reply to ${c.author.username}`, ok: 'Reply', slim: true, cancel: () => { ed.remove(); say.focus(); }, send: async v => { const n = await call('feed_comment', { p_parent: c.id, p_body: v }); ed.remove(); told(1); put(n).focus({ preventScroll: true }); } });
          acts.after(ed); ed.querySelector('textarea').focus();
        };
      }
      draw(); return li;
    }
    const write = editor({ label: 'Write a comment', ok: 'Comment', slim: true, send: async v => { const n = await call('feed_comment', { p_parent: await ready(x), p_body: v }); told(1); put(n).scrollIntoView({ block: 'nearest' }); } });
    el.prepend(write); el.write = write;
    el.load = async () => {
      if (loaded || !x.id) return; loaded = true; top.innerHTML = '<li class="fd-wait">Loading…</li>';
      try { const l = await call('feed_thread', { p_post: x.id }); top.innerHTML = ''; l.forEach(put); } catch (e) { loaded = false; top.innerHTML = `<li class="fd-wait">${esc(e.message)}</li>`; }
    };
    return el;
  }

  // Under a post and under a milestone card: how many, Like, Comment, and the comments
  function foot(el, x) {
    x.react ||= {}; x.comments ||= 0; const box = make('<div class="fd-foot"><div class="fd-sums"></div><div class="fd-acts"></div></div>'), sums = box.firstElementChild, acts = box.lastElementChild; let th = null;
    const c = make(`<button type="button" class="fd-btn" aria-expanded="false">${IC.comment}<span>Comment</span></button>`);
    const draw = () => { const n = counts(x); sums.innerHTML = n + (x.comments ? `<button type="button" class="fd-n">${many(x.comments, 'comment')}</button>` : ''); sums.hidden = !sums.innerHTML; };
    const show = async (write, only) => {
      if (!th) { th = thread(x, d => { x.comments += d; draw(); }); box.append(th); } else if (!only) th.hidden = !th.hidden;
      if (only) th.hidden = false; c.setAttribute('aria-expanded', String(!th.hidden)); if (th.hidden) return; if (write) th.write.querySelector('textarea').focus({ preventScroll: false }); await th.load();
    };
    c.onclick = () => show(!x.comments || !touch); sums.onclick = e => { if (e.target.closest('.fd-n')) show(false); };
    acts.append(likeButton(x, draw), c); draw(); el.append(box); el.openThread = () => show(false, true);
  }
  function article(x, gone) {
    x.root = true;
    const el = make(`<article class="af fd-post" data-post="${x.id}"><header>${face(x.author, 40)}<div>${name(x.author)} ${flagHTML(x.author.country, 13)}<time datetime="${x.at}" title="${esc(new Date(x.at).toLocaleString())}"></time></div></header><p class="fd-text"></p></article>`), text = el.querySelector('.fd-text');
    const draw = () => { text.innerHTML = rich(x); el.querySelector('time').textContent = timeAgo(x.at) + (x.edited ? ' · edited' : ''); };
    draw(); el.firstElementChild.append(dots(x, { change: () => change(x, text, draw), gone })); foot(el, x); return el;
  }

  // ---------- Loading ----------
  async function page(before, one) {
    const d = await call('feed_page', { p_owner: owner.id, ...(before ? { p_before: before } : {}), ...(one ? { p_post: one } : {}) });
    if (!d || !Array.isArray(d.posts)) throw new Error('no feed'); return d;
  }
  // Answers the newest posts, or null when there is nothing of this to show (signed out, or before update 058)
  async function start(player, mine, one) {
    on = false; if (!mine) return null; me = mine.id; my = mine; owner = player; cards.clear();
    let d; try { d = await page(null, one); } catch { return null; }
    on = true; canPost = d.can_post; blocked = d.blocked; more = d.more; oldest = d.posts.length ? d.posts[d.posts.length - 1].id : null; (d.cards || []).forEach(c => cards.set(c.card, c));
    return d.one && !d.posts.some(p => p.id === d.one.id) ? [...d.posts, d.one] : d.posts;
  }
  async function next() { const d = await page(oldest); more = d.more; if (d.posts.length) oldest = d.posts[d.posts.length - 1].id; else more = false; return d.posts; }
  const composer = added => canPost ? editor({ label: owner.id === me ? 'Write a post' : `Write on ${owner.username}'s feed`, ok: 'Post', send: async v => added(await call('feed_post', { p_owner: owner.id, p_body: v })) }) : null;
  return { start, next, composer, article, foot, card: k => cards.get(k) || { card: k }, get on() { return on && !blocked; }, get more() { return more; }, get oldest() { return oldest; } };
})();
