// The overview page of a tournament: banner, quick facts, players, schedule, format, prizes, place and earlier champions.
// The page fills in what the site knows. The organizer writes the rest in the settings (database update 053).
// Used by event.html (knockouts) and tournament.html (arenas, Swiss, club battles).
(() => {
  const E = s => escapeHTML(String(s == null ? '' : s)), $$ = (r, q) => [...r.querySelectorAll(q)];
  const ic = d => `<svg class="cv-ic" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IC = {
    format: ic('<path d="M4 5h5v5h6M4 19h5v-5M15 12h5M15 10v4"/>'), clock: ic('<circle cx="12" cy="13" r="7.500"/><path d="M12 9v4l2.500 2M9.500 3h5"/>'),
    date: ic('<path d="M4.500 6h15v13.500h-15zM4.500 10.500h15M8.500 3.500V7M15.500 3.500V7"/>'), prize: ic('<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 5.500H4.500a3.500 3.500 0 0 0 3.700 4M16 5.500h3.500a3.500 3.500 0 0 1-3.700 4M12 13v4M8 20h8M9.500 17h5"/>'),
    people: ic('<circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 19.500c.5-4 3-6 6.500-6s6 2 6.500 6M15.500 5.300a3.500 3.500 0 0 1 0 6.400M17.500 14c2.300.8 3.700 2.600 4 5.500"/>'),
    place: ic('<path d="M12 21c4.500-5 6.500-8.300 6.500-11.500a6.500 6.500 0 0 0-13 0C5.500 12.700 7.500 16 12 21z"/><circle cx="12" cy="9.500" r="2.300"/>'), crown: ic('<path d="M4 8l4 4 4-7 4 7 4-4-1.500 10h-13zM5.500 21h13"/>')
  };
  // Is there a place to keep it? (053)
  let ready = null;
  const overviewReady = () => ready ||= sb.from('tournaments').select('overview').limit(1).then(({ error }) => !error, () => false);
  const bannerURL = path => /^[0-9a-f-]{36}\/tournaments\/[a-z0-9-]+\.jpg$/.test(path || '') ? sb.storage.from('avatars').getPublicUrl(path).data.publicUrl : '';
  const text = s => s ? `<p class="ov-text">${E(s)}</p>` : '';

  // d: { ov, name, eyebrow, date, tiles: [[icon, small, big]], intro, players: [{ p, sub }], total, playersEmpty, onPlayers, rounds: [[name, when]], zone, onSchedule, formatLine, edit }
  function drawOverview(box, d) {
    const o = d.ov || {}, pic = bannerURL(o.banner), S = [];
    const sec = (k, icon, title, html) => S.push({ k, title, html: `<section class="ov-sec" id="ov-${k}" tabindex="-1" aria-labelledby="ovh-${k}"><h2 id="ovh-${k}">${IC[icon]}<span>${title}</span></h2>${html}</section>` });
    const btn = (k, label) => `<button class="btn ghost ov-more" type="button" data-ov-go="${k}">${label}</button>`;
    const table = (heads, rows) => `<div class="ov-table"><table><thead><tr>${heads.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${heads.map((h, i) => `<td>${E(r[i]) || '–'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

    sec('players', 'people', 'Players', text(o.players) + (d.players.length
      ? `<div class="ov-faces">${d.players.slice(0, 8).map(x => `<a href="${playerURL(x.p.username)}"><span class="ov-fr">${avatarHTML(x.p, 160)}${x.sub ? `<small>${x.sub}</small>` : ''}</span><b>${E(x.p.display_name || x.p.username)}</b></a>`).join('')}</div>`
      : `<p class="ov-none">${d.playersEmpty}</p>`) + (d.total > 8 || d.players.length && d.allPlayers ? btn('players', d.total > 8 ? `All ${d.total} players` : 'Player list') : ''));
    sec('schedule', 'date', 'Schedule', text(o.schedule) + (d.rounds.length ? `<ul class="ov-rounds">${d.rounds.map(([n, w]) => `<li><b>${E(n)}</b><span>${E(w)}</span></li>`).join('')}</ul><p class="ov-small">Times are shown in your time zone${d.zone ? ` (${E(d.zone)})` : ''}.</p>` : '') + (d.onSchedule ? btn('schedule', 'Full schedule') : ''));
    const stages = o.stages || [], fold = (title, small, inner, open) => `<details class="ov-fold"${open ? ' open' : ''}><summary><span><b>${title}</b>${small ? `<small>${small}</small>` : ''}</span><i aria-hidden="true"></i></summary><div>${inner}</div></details>`;
    sec('format', 'format', 'Format', text(o.format || d.formatLine) + stages.map(s => fold(E(s.t), E(s.w), text(s.d))).join('') + fold('Rules', 'Points, clocks and who can join', '<div data-rules></div>', !stages.length));
    const places = o.places || [], winners = o.winners || [];
    if (o.purse || o.prizes || places.length) sec('prizes', 'prize', 'Prizes', (o.purse ? `<p class="ov-purse">${E(o.purse)}</p>` : '') + text(o.prizes) + (places.length ? table(['Place', 'Prize'], places) : '') + '<p class="ov-small">Prizes are given by the organizer.</p>');
    if (o.location) sec('location', 'place', 'Location', text(o.location));
    if (o.champions || winners.length) sec('champions', 'crown', 'Previous champions', text(o.champions) + (winners.length ? table(['Winner', 'Runner-up', 'Year'], winners) : ''));

    const tiles = o.purse ? [...d.tiles.slice(0, 3), ['prize', 'Prizes', E(o.purse)]] : d.tiles;
    const head = pic
      ? `<div class="ov-banner pic"><img src="${E(pic)}" alt="${E(o.headline || d.name)}">${o.headline ? `<div class="ov-words"><h2>${E(o.headline)}</h2></div>` : ''}</div>`
      : `<div class="ov-banner"><div class="ov-board" aria-hidden="true"></div><img class="ov-knight" src="app-knight.webp" alt="" width="300" height="300"><div class="ov-words"><span>${E(d.eyebrow)}</span><h2>${E(o.headline || d.name)}</h2>${d.date ? `<b>${E(d.date)}</b>` : ''}</div></div>`;
    const html = `${head}<nav class="ov-jump" aria-label="On this page">${S.map(s => `<button type="button" data-ov-to="${s.k}">${s.k === 'champions' ? 'Champions' : s.title}</button>`).join('')}</nav>
      ${d.edit ? '<div class="ov-edit"><span>Only you see this line. You are the organizer.</span><button class="btn small" type="button" data-ov-edit>Edit this page</button></div>' : ''}
      <div class="ov-tiles">${tiles.map(([i, a, b]) => `<div>${IC[i]}<span>${a}</span><b>${b}</b></div>`).join('')}</div>
      ${d.intro ? `<p class="ov-intro">${E(d.intro)}</p>` : ''}${S.map(s => s.html).join('')}`;
    if (box.ovHTML !== html) {   // drawn again only when something changed, and what was open stays open
      const open = {}; $$(box, '.ov-fold').forEach(f => open[f.querySelector('b').textContent] = f.open);
      const rules = box.querySelector('[data-rules]'), kept = rules && [...rules.childNodes];
      box.innerHTML = box.ovHTML = html;
      if (kept) box.querySelector('[data-rules]').append(...kept);
      $$(box, '.ov-fold').forEach(f => { const k = f.querySelector('b').textContent; if (k in open) f.open = open[k]; });
      box.querySelector('.ov-banner.pic img')?.addEventListener('error', e => e.target.closest('.ov-banner').hidden = true);
    }
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    $$(box, '[data-ov-to]').forEach(b => b.onclick = () => { const s = box.querySelector('#ov-' + b.dataset.ovTo); s.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); s.focus({ preventScroll: true }); });
    $$(box, '[data-ov-go]').forEach(b => b.onclick = b.dataset.ovGo === 'players' ? d.onPlayers : d.onSchedule);
    const e = box.querySelector('[data-ov-edit]'); if (e) e.onclick = d.edit;
  }

  // ---------- The settings of this page, for the organizer ----------
  const wide = file => new Promise((resolve, reject) => {   // cut to 16:9 around the middle, at most 1600 wide
    if (file.size > 15 * 1024 * 1024) return reject(new Error('That picture is too big. Please choose one under 15 MB.'));
    const img = new Image();
    img.onload = () => {
      const w = Math.min(img.width, img.height * 16 / 9), h = w * 9 / 16, W = Math.round(Math.min(1600, w)), c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = W; c.height = Math.round(W * 9 / 16); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high';
      x.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, 0, 0, c.width, c.height); URL.revokeObjectURL(img.src);
      c.toBlob(b => b ? resolve(b) : reject(new Error('Could not read that picture')), 'image/jpeg', .85);
    };
    img.onerror = () => reject(new Error('That file isn\'t a picture we can read'));
    img.src = URL.createObjectURL(file);
  });
  const area = (k, label, hint, n = 1000, rows = 3) => `<div><label for="ovf-${k}">${label}</label><textarea id="ovf-${k}" maxlength="${n}" rows="${rows}" placeholder="${hint}"></textarea></div>`;
  const ROWS = {
    stages: { max: 6, add: 'Add a part', cols: [['t', 'Name', 60, 'Knockout rounds'], ['w', 'When', 60, 'Jan 9 and 10'], ['d', 'What happens', 1000, 'Explain this part in a few sentences', true]] },
    places: { max: 20, add: 'Add a place', cols: [[0, 'Place', 24, '1st'], [1, 'Prize', 60, 'A chess book']] },
    winners: { max: 30, add: 'Add a champion', cols: [[0, 'Winner', 60, 'Name'], [1, 'Runner-up', 60, 'Name'], [2, 'Year', 12, '2026']] }
  };
  let dlg = null, now = null, pic = null, dirty = false;
  function row(k, v) {
    const r = document.createElement('div'); r.className = 'ovf-row ' + k;
    r.innerHTML = ROWS[k].cols.map(([c, label, n, hint, big]) => big ? `<textarea data-c="${c}" aria-label="${label}" maxlength="${n}" rows="2" placeholder="${hint}"></textarea>` : `<input data-c="${c}" aria-label="${label}" maxlength="${n}" placeholder="${label}: ${hint}" autocomplete="off">`).join('') + '<button class="linkbtn" type="button">Remove</button>';
    $$(r, '[data-c]').forEach(f => f.value = (v || {})[f.dataset.c] ?? '');
    r.querySelector('button').onclick = () => { const box = r.parentNode; r.remove(); dirty = true; full(k); box.nextElementSibling.focus(); };
    return r;
  }
  const full = k => { dlg.querySelector(`[data-add=${k}]`).hidden = dlg.querySelector(`[data-rows=${k}]`).children.length >= ROWS[k].max; };
  function build() {
    const rows = k => `<div class="ovf-rows" data-rows="${k}"></div><button class="btn small ghost" type="button" data-add="${k}" style="align-self:flex-start">${ROWS[k].add}</button>`;
    dlg = document.createElement('dialog'); dlg.className = 'ev-dialog ev-edit ovf'; dlg.setAttribute('aria-labelledby', 'ovfTitle');
    dlg.innerHTML = `<div class="ev-dlg-head"><h2 id="ovfTitle"></h2><button class="linkbtn" type="button" data-close aria-label="Close">✕</button></div>
      <div><div class="ovf-tabs" hidden><button type="button" data-settings>Settings</button><button type="button" aria-current="true">Overview page</button></div>
      <form novalidate><p class="meta" style="margin:0">Everything is optional. A part you leave empty is not shown. Players, dates and rules fill in by themselves.</p>
        <fieldset><legend>Banner</legend><div class="ovf-pic"><div data-pic></div><div><div class="row"><button class="btn small" type="button" data-choose>Choose a picture</button><button class="btn small ghost" type="button" data-drop>Use the drawn banner</button></div><input type="file" accept="image/*" hidden><p class="help" style="margin:8px 0 0">Best: 1600 × 900. Taller pictures are cut at the top and bottom. Only use pictures you may use.</p></div></div>
          <div><label for="ovf-headline">Big words on the banner</label><input id="ovf-headline" maxlength="60" autocomplete="off"></div></fieldset>
        <fieldset><legend>Introduction</legend>${area('intro', 'What this tournament is about', 'One or two sentences', 600)}</fieldset>
        <fieldset><legend>Players</legend>${area('players', 'Text above the pictures', 'Who plays, who are the favourites?')}</fieldset>
        <fieldset><legend>Schedule</legend>${area('schedule', 'Text above the dates', 'Anything players should know about the times')}</fieldset>
        <fieldset><legend>Format</legend>${area('format', 'How it is played', 'Empty: a sentence written by the site')}<label class="ovf-l">Parts people can open</label>${rows('stages')}</fieldset>
        <fieldset><legend>Prizes</legend><div><label for="ovf-purse">In short</label><input id="ovf-purse" maxlength="24" placeholder="Shown large, for example: Three books" autocomplete="off"></div>${area('prizes', 'About the prizes', 'Who gets what, and how', 1000, 2)}<label class="ovf-l">List of prizes</label>${rows('places')}</fieldset>
        <fieldset><legend>Location</legend>${area('location', 'Where it takes place', 'Online, or the place you meet', 1000, 2)}</fieldset>
        <fieldset><legend>Previous champions</legend>${area('champions', 'About earlier editions', 'The story so far', 1000, 2)}<label class="ovf-l">List of champions</label>${rows('winners')}</fieldset>
        <div class="ovf-end"><button class="btn" type="submit">Save changes</button><button class="btn ghost" type="button" data-close>Cancel</button></div></form></div>
      <div class="msg" role="status"></div>`;
    document.body.append(dlg);
    const f = dlg.querySelector('form'), file = dlg.querySelector('input[type=file]');
    f.addEventListener('input', () => dirty = true);
    $$(dlg, '[data-close]').forEach(b => b.onclick = () => dlg.close());
    $$(dlg, '[data-add]').forEach(b => b.onclick = () => { const k = b.dataset.add, r = row(k); dlg.querySelector(`[data-rows=${k}]`).append(r); dirty = true; full(k); r.querySelector('[data-c]').focus(); });
    dlg.querySelector('[data-choose]').onclick = () => file.click();
    file.onchange = async () => { const x = file.files[0]; file.value = ''; if (!x) return; try { pic = { blob: await wide(x) }; dirty = true; showPic(); } catch (e) { note(e.message); } };
    dlg.querySelector('[data-drop]').onclick = () => { pic = null; dirty = true; showPic(); };
    dlg.querySelector('[data-settings]').onclick = () => { dlg.close(); now.settings(); };
    f.addEventListener('submit', save);
  }
  const note = t => { const m = dlg.querySelector('.msg'); m.textContent = t; m.className = 'msg show err'; m.scrollIntoView({ block: 'nearest' }); };
  function showPic() {
    const box = dlg.querySelector('[data-pic]'), url = pic && (pic.blob ? URL.createObjectURL(pic.blob) : bannerURL(pic.path));
    box.innerHTML = url ? `<img src="${E(url)}" alt="Your banner">` : '<span>Drawn banner</span>'; dlg.querySelector('[data-drop]').hidden = !url;
  }
  // x: { rpc, key, id, title, ov, intro, name, shared (the picture is used by other tournaments too), settings (opens the other settings), saved }
  function editOverview(x, keep) {
    if (!dlg) build();
    if (keep && now) { now = x; return dlg.showModal(); }   // back from the other settings: what was typed is still there
    now = x; const o = x.ov || {}; dirty = false; pic = o.banner ? { path: o.banner } : null;
    dlg.querySelector('#ovfTitle').textContent = x.title; dlg.querySelector('.ovf-tabs').hidden = !x.settings; dlg.querySelector('.msg').className = 'msg';
    $$(dlg, '[id^=ovf-]').forEach(f => f.value = (f.id === 'ovf-intro' ? x.intro : o[f.id.slice(4)]) || '');
    dlg.querySelector('#ovf-headline').placeholder = x.name;
    Object.keys(ROWS).forEach(k => { dlg.querySelector(`[data-rows=${k}]`).replaceChildren(...(o[k] || []).map(v => row(k, v))); full(k); });
    showPic(); dlg.querySelector('[type=submit]').disabled = false; dlg.showModal(); dlg.scrollTop = 0;
  }
  async function save(e) {
    e.preventDefault();
    const go = dlg.querySelector('[type=submit]'), o = {}, box = sb.storage.from('avatars'), was = (now.ov || {}).banner || null; let path = pic && pic.path || null, put = null;
    $$(dlg, '[id^=ovf-]').forEach(f => { if (f.id !== 'ovf-intro' && f.value.trim()) o[f.id.slice(4)] = f.value.trim(); });
    for (const k of Object.keys(ROWS)) {
      const list = $$(dlg, `[data-rows=${k}] .ovf-row`).map(r => { const v = k === 'stages' ? {} : []; $$(r, '[data-c]').forEach(f => v[f.dataset.c] = f.value.trim()); return v; }).filter(v => Object.values(v).some(Boolean));
      if (k === 'stages' && list.some(s => !s.t)) return note('Give every part of the format a name.');
      if (list.length) o[k] = list;
    }
    go.disabled = true;
    try {
      if (pic && pic.blob) { put = path = `${now.me}/tournaments/${now.key}-${now.id}-${Date.now()}.jpg`; const { error } = await box.upload(path, pic.blob, { contentType: 'image/jpeg' }); if (error) throw error; }
      if (path) o.banner = path;
      const { error } = await sb.rpc(now.rpc, { [now.key === 'event' ? 'p_e' : 'p_t']: now.id, p_overview: o, p_intro: dlg.querySelector('#ovf-intro').value.trim() || null });
      if (error) { if (put) await box.remove([put]); throw error; }
    } catch (x) { go.disabled = false; return note(x.message); }
    if (was && was !== path && !now.shared) box.remove([was]);
    dirty = false; dlg.close(); now.saved();
  }
  Object.assign(window, { overviewReady, drawOverview, editOverview, overviewOpen: () => dirty });
})();
