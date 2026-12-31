// Chess Is A Vibe: shared helpers for the arena tournament pages
(function () {
  // The same choices Lichess offers for arenas
  const ARENA_CLOCKS = [15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 420, 600, 900, 1200, 1500, 1800, 2400, 3000, 3600];
  const ARENA_INCS = [0, 1, 2, 3, 4, 5, 6, 7, 10, 15, 20, 25, 30, 40, 50, 60];
  const ARENA_LENGTHS = [20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80, 90, 100, 110, 120, 150, 180, 210, 240, 270, 300, 330, 360, 420, 480, 540, 600, 720];

  const clockLabel = s => ({ 15: '¼', 30: '½', 45: '¾', 90: '1.5' })[s] || String(s / 60);
  const timeClassOf = (b, i) => { const e = b + 40 * i; return e < 180 ? 'bullet' : e < 600 ? 'blitz' : 'rapid'; };
  const fmtClock = window.formatClock || (ms => {
    ms = Math.max(0, ms); const s = Math.floor(ms / 1000), m = Math.floor(s / 60);
    return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`;
  });
  // Countdown: "13d 5h 08m 07s", "5h 08m 07s", and under an hour "12:05"
  const countdown = ms => {
    const s = Math.floor(Math.max(0, ms) / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), two = n => String(n).padStart(2, '0');
    return d || h ? `${d ? d + 'd ' : ''}${h}h ${two(m)}m ${two(s % 60)}s` : `${m}:${two(s % 60)}`;
  };
  // Tie-break: performance rating (average opponent rating + 500 × (wins − losses) / games)
  const arenaPerf = p => p.games ? Math.round(p.opp_rating_sum / p.games + 500 * (p.wins - p.losses) / p.games) : 0;

  // Every arena column members may read (the entry code stays secret on the server)
  const ARENA_FIELDS = 'id, created_by, name, description, base_seconds, increment_seconds, time_class, rated, starts_at, ends_at, ' +
    'minutes, berserkable, streaks, chat, min_rated_games, min_rating, max_rating, min_account_days, allowed_usernames, created_at, event_id, club_id';

  // Knockout events
  const MATCH_LENGTHS = [5, 8, 10, 12, 15, 20, 25, 30, 40, 45, 60, 90, 120];
  const EVENT_FIELDS = 'id, created_by, name, description, format, third_place, bracket_reset, seeding, time_class, rated, max_players, ' +
    'base_seconds, increment_seconds, match_minutes, starts_at, status, champion, started_at, finished_at, created_at, club_id';

  // ---------- Several clocks in one match: [{ m: minutes, b: clock in seconds, i: increment, p: minutes of break after it }, ...] ----------
  // The columns come with database update 034. Until then the pages ask for one clock, as before.
  let ready;
  const clocksReady = () => ready ||= sb.from('events').select('clocks').limit(1).then(({ error }) => !error, () => false);
  const clockCols = async fields => fields + (await clocksReady() ? ', clocks' : '');
  // Knockouts that run by themselves come with database update 040. Until then the choice isn't shown.
  let selfReady;
  const autoReady = () => selfReady ||= sb.from('events').select('auto').limit(1).then(({ error }) => !error, () => false);
  const AUTO_MIN = 4;   // players it needs to start by itself, as in the database
  // One round per day, only on Saturdays and Sundays: comes with database update 041. Until then the choice isn't shown.
  let daysReady;
  const weekendReady = () => daysReady ||= sb.from('events').select('weekend_zone').limit(1).then(({ error }) => !error, () => false);
  // Locking a knockout before its start comes with database update 054. Until then nothing of it is shown.
  let locksReady;
  const lockReady = () => locksReady ||= sb.from('events').select('locked_at').limit(1).then(({ error }) => !error, () => false);
  const eventCols = async () => await clockCols(EVENT_FIELDS) + (await lockReady() ? ', lock_minutes, locked_at' : '');
  // The bracket is drawn, but the first match is still to come
  const lockedNow = (e, at = Date.now()) => e.status === 'running' && !!e.locked_at && +new Date(e.starts_at) > at;
  const LOCKS = [['', 'When it starts'], [5, '5 minutes before the start'], [10, '10 minutes before the start'], [15, '15 minutes before the start'], [30, '30 minutes before the start'], [60, '1 hour before the start'], [120, '2 hours before the start'], [720, '12 hours before the start'], [1440, '1 day before the start']];
  const lockOptions = v => (!v || LOCKS.some(x => x[0] === v) ? LOCKS : [...LOCKS, [v, `${v} minutes before the start`]]).map(([m, t]) => `<option value="${m}"${m === (v || '') ? ' selected' : ''}>${t}</option>`).join('');
  const lockText = m => (LOCKS.find(x => x[0] === m) || [m, `${m} minutes before the start`])[1];
  const myZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };
  // The time on the wall in a time zone, as if it were UTC, and back
  const wallTime = (at, zone) => {
    const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(at)).forEach(x => p[x.type] = +x.value);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  };
  const fromWall = (wall, zone) => { let at = wall; for (let i = 0; i < 2; i++) at += wall - wallTime(at, zone); return at; };
  const isWeekend = (at, zone) => [0, 6].includes(new Date(wallTime(at, zone)).getUTCDay());
  // When each round is played: the start, then every next Saturday or Sunday at the same time of day
  function weekendDays(start, zone, rounds) {
    const out = [+new Date(start)]; let wall = wallTime(start, zone);
    while (out.length < rounds) { do wall += 864e5; while (![0, 6].includes(new Date(wall).getUTCDay())); out.push(fromWall(wall, zone)); }
    return out.map(x => new Date(x));
  }
  const roundCount = (format, players) => { const k = Math.max(1, Math.ceil(Math.log2(players))); return format === 'double' ? 2 * k : k; };
  // The line under the choice, in both forms: which days it will be
  function weekendNote(on, start, format, players, zone) {
    if (!on) return 'Off: the rounds follow each other on the same day';
    if (!start) return 'Choose a Saturday or Sunday for the start';
    if (!isWeekend(start, zone)) return 'The start must be a Saturday or Sunday';
    const d = weekendDays(start, zone, roundCount(format, players)).map(x => x.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }));
    return `With ${players} players: ${d.length > 4 ? `${d.length} days, ${d[0]} to ${d[d.length - 1]}` : d.join(' · ')}`;
  }
  const oneClock = (b, i) => `${clockLabel(b)}+${i}`;
  const clockText = x => x.clocks ? x.clocks.map(p => oneClock(p.b, p.i)).join(' → ') : oneClock(x.base_seconds, x.increment_seconds);
  const clockParts = x => x.clocks.map((p, n) => `${p.m} min of ${oneClock(p.b, p.i)}${p.p && n < x.clocks.length - 1 ? `, ${p.p} min break` : ''}`).join(', then ');
  const breakMinutes = x => (x.clocks || []).reduce((s, p) => s + (p.p || 0), 0);
  // Same as arena_part on the server: the part that is on, or the break after it, and when that ends. x: seconds the last game ran on
  function clockNow(t, at) {
    let s = +new Date(t.starts_at);
    for (let i = 0; ; i++) {
      const p = t.clocks[i], end = s + p.m * 60000;
      if (i === t.clocks.length - 1 || at < end) return { i, pause: false, end };
      s = end + (p.p || 0) * 60000 + (p.x || 0) * 1000;
      if (at < s) return { i, pause: true, end: s };
    }
  }
  const clocksEnd = t => +new Date(t.starts_at) + t.clocks.reduce((s, p) => s + (p.m + (p.p || 0)) * 60000 + (p.x || 0) * 1000, 0);
  // The choice in a form. hide: the fields for one clock, which are not needed while several are chosen
  function clockEditor(box, value, hide) {
    const BREAK = [0, 1, 2, 3, 5, 10, 15, 20, 30, 45, 60], PART = [3, 5, 8, 10, 12, 15, 20, 25, 30, 40, 45, 60, 90];
    let list = (value || [{ m: 15, b: 300, i: 1, p: 10 }, { m: 10, b: 180, i: 1, p: 10 }, { m: 5, b: 60, i: 1, p: 0 }]).map(p => ({ m: p.m, b: p.b, i: p.i, p: p.p || 0 })), on = !!value;
    const sel = (k, n, all, v, text, name) => { if (!all.includes(v)) all = [...all, v].sort((a, b) => a - b); return `<select data-k="${k}" data-n="${n}" aria-label="Part ${n + 1}: ${name}">${all.map(a => `<option value="${a}"${a === v ? ' selected' : ''}>${text(a)}</option>`).join('')}</select>`; };
    const rest = () => breakMinutes({ clocks: list });
    const total = () => list.reduce((s, p) => s + p.m, 0);
    function draw() {
      hide.forEach(e => e.hidden = on);
      box.className = 'ck';
      box.innerHTML = `<label class="check"><input type="checkbox" data-on${on ? ' checked' : ''}> <span><b>Several clocks in one match</b><br><span class="meta">The games get faster, for example 5+1, then 3+1, then 1+1</span></span></label>` + (on ? `
        <div class="ck-row ck-top" aria-hidden="true"><span>Part (min)</span><span>Clock (min)</span><span>Increment (sec)</span><span></span></div>` + list.map((p, n) => `<div class="ck-row">${sel('m', n, PART, p.m, a => a, 'length in minutes')}${sel('b', n, ARENA_CLOCKS, p.b, clockLabel, 'clock in minutes')}${sel('i', n, ARENA_INCS, p.i, a => a, 'increment in seconds')}
          <button type="button" data-del="${n}" aria-label="Remove part ${n + 1}"${list.length < 3 ? ' disabled' : ''}>✕</button></div>${n < list.length - 1 ? `<div class="ck-break"><span>Break</span>${sel('p', n, BREAK, p.p, a => a ? a + ' min' : 'No break', 'break after it')}</div>` : ''}`).join('') + `
        <div class="ck-end">${list.length < 4 ? '<button type="button" class="linkbtn" data-add>Add a part</button>' : '<span></span>'}<span class="meta">${total()} minutes${rest() ? ` and ${rest()} of breaks` : ''}: ${clockText({ clocks: list })}</span></div><p class="meta ck-note">Games follow each other until the time of a part runs out. The break starts when the last game ends, and the next part starts by itself.</p>` : '');
      const q = s => [...box.querySelectorAll(s)];
      q('[data-on]')[0].onchange = e => { on = e.target.checked; draw(); q('[data-on]')[0].focus(); };
      q('select').forEach(x => x.onchange = () => { list[x.dataset.n][x.dataset.k] = +x.value; const { k, n } = x.dataset; draw(); q(`select[data-k="${k}"][data-n="${n}"]`)[0].focus(); });
      q('[data-del]').forEach(x => x.onclick = () => { list.splice(+x.dataset.del, 1); list[list.length - 1].p = 0; draw(); });
      q('[data-add]').forEach(x => x.onclick = () => { list[list.length - 1].p = list[list.length - 2].p; list.push({ ...list[list.length - 1], p: 0 }); draw(); });
    }
    draw();
    return {
      get value() { return on ? list.map(p => ({ ...p })) : null; },
      get total() { return total(); },
      get fault() { return on && (total() > 120 ? 'The parts together can last at most 120 minutes.' : total() < 5 ? 'The parts together last at least 5 minutes.' : ''); }
    };
  }

  // ---------- Kinds of tournaments: arena, Swiss, club battle, Chess960 ----------
  // The columns come with database update 039. Until then every tournament is an ordinary arena, as before.
  let kinds;
  const kindsReady = () => kinds ||= sb.from('tournaments').select('format').limit(1).then(({ error }) => !error, () => false);
  const kindCols = async fields => fields + (await kindsReady() ? ', format, variant, rounds, round, round_at, top_n, max_clubs, open_clubs, repeats, series' : '');
  const KIND = { arena: 'Arena', swiss: 'Swiss', battle: 'Club battle', ko: 'Knockout' };
  // Swiss points are stored double, so that there are no half numbers in the database
  const pointsText = (t, n) => t.format === 'swiss' ? (n >> 1 || (n % 2 ? '' : '0')) + (n % 2 ? '½' : '') : String(n);
  // Swiss: the players at the start decide how many rounds there are (same as swiss_rounds on the server). Until then rounds is empty
  const swissRounds = players => Math.min(11, Math.max(3, Math.ceil(Math.log2(Math.max(2, players)))));
  const roundsText = t => t.rounds ? `${t.rounds} rounds` : 'Rounds set at the start';
  // First place first: points, then the opponents' points (Swiss) or the performance rating (arena)
  const byPlace = (a, b) => b.score - a.score || (b.tiebreak || 0) - (a.tiebreak || 0) || arenaPerf(b) - arenaPerf(a) || new Date(a.joined_at) - new Date(b.joined_at);
  // Club battles: the points of each club's best players added up, the leading club first
  function clubScores(t, players, clubs) {
    return clubs.map(id => {
      const own = players.filter(p => p.club_id === id).sort((a, b) => b.score - a.score);
      return { id, players: own.length, score: own.slice(0, t.top_n || 5).reduce((s, p) => s + p.score, 0) };
    }).sort((a, b) => b.score - a.score || b.players - a.players);
  }

  // Clubs
  const CLUB_FIELDS = 'id, slug, name, description, icon, color, location, owner, join_policy, time_class, min_rating, max_rating, ' +
    'min_rated_games, min_account_days, chat, member_count, created_at, verified_at, picture';
  // A club's picture is a file in our own storage, named <club>/<time>.jpg. Under it stays the icon, for when it can't be loaded.
  const clubPicture = c => /^\d+\/\d+\.jpg$/.test(c.picture || '') ? sb.storage.from('club-pictures').getPublicUrl(c.picture).data.publicUrl : '';
  const clubBadge = (c, size) => { const pic = clubPicture(c); return `<span class="club-badge" style="--cc:${/^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#fb8b1e'};width:${size}px;height:${size}px;font-size:${Math.round(size * .55)}px">${escapeHTML(c.icon || '♞')}${pic ? `<img src="${escapeHTML(pic)}" alt="" onerror="this.remove()">` : ''}</span>`; };
  // Any picture becomes a 512 x 512 square (the middle of it) before it is uploaded
  const squarePicture = file => new Promise((resolve, reject) => {
    if (file.size > 15 * 1024 * 1024) return reject(new Error('That picture is too big. Please choose one under 15 MB.'));
    const img = new Image();
    img.onload = () => {
      const size = Math.min(img.width, img.height), c = document.createElement('canvas'), x = c.getContext('2d');
      c.width = c.height = 512; x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 512); x.imageSmoothingQuality = 'high';
      x.drawImage(img, (img.width - size) / 2, (img.height - size) / 2, size, size, 0, 0, 512, 512); URL.revokeObjectURL(img.src);
      c.toBlob(b => b ? resolve(b) : reject(new Error('Could not read that picture')), 'image/jpeg', .9);
    };
    img.onerror = () => reject(new Error('That file isn\'t a picture we can read'));
    img.src = URL.createObjectURL(file);
  });
  // Uploads a new picture for the club (or removes it, without a file), then deletes the older files
  async function saveClubPicture(club, file) {
    const box = sb.storage.from('club-pictures'); let path = null;
    if (file) { path = `${club}/${Date.now()}.jpg`; const { error } = await box.upload(path, await squarePicture(file), { contentType: 'image/jpeg' }); if (error) throw error; }
    const { error } = await sb.rpc('club_set_picture', { p_club: club, p_picture: path });
    if (error) { if (path) await box.remove([path]); throw error; }
    const { data } = await box.list(String(club)), old = (data || []).map(f => `${club}/${f.name}`).filter(p => p !== path);
    if (old.length) await box.remove(old);
    return path;
  }
  // The checkmark of a verified club (given by the site admin): an orange seal with the tick cut out. As a button it can explain itself.
  const SEAL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M21.75 12L22.45 14.96Q22.81 16.48 21.48 17.3L18.89 18.89L17.3 21.48Q16.48 22.81 14.96 22.45L12 21.75L9.04 22.45Q7.52 22.81 6.7 21.48L5.11 18.89L2.52 17.3Q1.19 16.48 1.55 14.96L2.25 12L1.55 9.04Q1.19 7.52 2.52 6.7L5.11 5.11L6.7 2.52Q7.52 1.19 9.04 1.55L12 2.25L14.96 1.55Q16.48 1.19 17.3 2.52L18.89 5.11L21.48 6.7Q22.81 7.52 22.45 9.04ZM6.42 10.78L4.58 12.62L10.2 18.24L19.42 9.02L17.58 7.18L10.2 14.56Z"/></svg>';
  const clubCheck = (c, button) => !c || !c.verified_at ? '' : button ? `<button type="button" class="ck" id="ckBtn" aria-label="Verified club: what does this mean?" aria-expanded="false">${SEAL}</button>` : `<span class="ck" role="img" aria-label="Verified club" title="Verified club">${SEAL}</span>`;
  const clubURL = c => 'club?c=' + encodeURIComponent(c.slug);

  Object.assign(window, { lockReady, eventCols, lockedNow, lockOptions, lockText, kindsReady, kindCols, KIND, pointsText, swissRounds, roundsText, byPlace, clubScores, weekendReady, weekendDays, weekendNote, isWeekend, myZone, autoReady, AUTO_MIN, clocksReady, clockCols, clockText, clockParts, clockNow, clocksEnd, breakMinutes, clockEditor, CLUB_FIELDS, clubBadge, squarePicture, saveClubPicture, clubCheck, clubURL, MATCH_LENGTHS, EVENT_FIELDS, ARENA_FIELDS, ARENA_CLOCKS, ARENA_INCS, ARENA_LENGTHS, clockLabel, timeClassOf, countdown, arenaPerf });
  if (!window.formatClock) window.formatClock = fmtClock;
})();
