// Chess Is A Vibe: the Activity feed on a player's profile (player.html). It celebrates milestones: rating gains, new
// highs, many wins in a day, winning streaks, strong opponents beaten, games played and tournaments won.
// Everything is worked out from the rated games and tournament results that anyone can see already. Brilliant moves are saved by
// Game Review (games.brilliant_moves, update 057). A card opens its game at the moment it is about.
// Posts of this player and their friends, and the reactions and comments under everything, come from feed.js.
const activityFeed = (() => {
  const LABEL = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid' };
  const STEP = 50, GAIN = 20, MANY = 5, UPSET = 100, FIRST = 5, MORE = 10;
  const COUNTS = new Set([10, 25, 50, 100, 250, 500]), num = n => n.toLocaleString();
  const dayOf = t => new Date(t).toDateString(), esc = escapeHTML;

  // Where a card leads: the game at a move (ply: half-moves played), or where it ended, seen from this player's side
  const at = (g, ply) => `review?id=${g.id}&at=${ply || 'end'}${g.w ? '' : '&o=b'}`;

  // ---------- What is worth celebrating ----------
  // games: the rated games, oldest first (see ratings.js). cups: [{ t, name, place, field, url }], best: [{ id, ply, san }]. Newest first in the answer
  function milestones(games, cups, joined, best_ = []) {
    const out = [], days = new Map(), best = {}, highs = new Map();
    let run = 0, wins = 0, top = 0;
    const streaks = [];
    games.forEach((g, i) => {
      const n = i + 1, key = dayOf(g.t) + g.c, won = g.res === 'win';
      if (!days.has(key)) days.set(key, []);
      days.get(key).push(g);
      // Rating: the first one, then each new 50 (only the highest of a day)
      if (g.r != null) {
        if (best[g.c] == null) { best[g.c] = g.r; out.push({ kind: 'first', t: g.t, c: g.c, r: g.r, url: at(g) }); }
        else if (g.r > best[g.c]) { const s = Math.floor(g.r / STEP) * STEP; if (s > best[g.c]) highs.set(key, { kind: 'high', t: g.t, c: g.c, r: s, url: at(g) }); best[g.c] = g.r; }
      }
      // Wins in a row, in all time controls
      run = won ? run + 1 : 0;
      if (run && run % 5 === 0) streaks.push({ kind: 'streak', id: g.id, t: g.t, n: run, key, url: at(g) });
      if (won && ++wins === 1) out.push({ kind: 'win1', t: g.t, id: g.id, url: at(g), w: g.w, key: 'end' + g.id });
      // The strongest opponent beaten so far, clearly stronger than this player
      if (won && g.or != null) { if (g.b != null && g.or - g.b >= UPSET && g.or > top) out.push({ kind: 'upset', t: g.t, c: g.c, r: g.or, id: g.id, url: at(g), w: g.w, key: 'end' + g.id }); top = Math.max(top, g.or); }
      if (COUNTS.has(n) || n % 1000 === 0) out.push({ kind: 'count', t: g.t, n, url: at(g) });
    });
    out.push(...highs.values());
    // A good day in one time control: many wins, or a good gain
    const many = new Set();
    for (const [key, l] of days) {
      const a = l[0], z = l[l.length - 1], up = a.b != null && z.r != null ? z.r - a.b : null, won = l.filter(g => g.res === 'win'), w = won.length, url = at(won[w - 1] || z);   // the day's last win
      if (w >= MANY && (up == null || up > 0)) { many.add(key); out.push({ kind: 'many', day: a.id, t: z.t, c: z.c, n: w, r: z.r, up, all: l.map(g => g.res), url }); }
      else if (up >= GAIN) out.push({ kind: 'gain', day: a.id, t: z.t, c: z.c, r: z.r, up, n: w, url });
    }
    for (const x of best_) { const g = games.find(g => g.id === x.id); if (g && (x.ply % 2 === 1) === g.w) out.push({ kind: 'best', t: g.t, c: g.c, san: x.san, ply: x.ply, id: g.id, w: g.w, url: at(g, x.ply), key: 'ply' + g.id + '-' + x.ply }); }
    out.push(...streaks.filter(s => s.n >= 10 || !many.has(s.key)));   // five in a row on a day with its own card: said once
    // A tournament: the last game won in it, where there is one in the list; the deciding game of a knockout ends it
    cups.forEach(c => { const g = [...games].reverse().find(g => g.res === 'win' && (c.tid ? g.tid === c.tid : Math.abs(g.t - c.t) < 3e5)); out.push({ kind: 'cup', ...c, page: c.url, url: g ? at(g) : c.url }); });
    if (joined) out.push({ kind: 'joined', t: +new Date(joined) });
    const rank = ['best', 'gain', 'many', 'high', 'upset', 'streak', 'cup', 'count', 'first', 'win1', 'joined'];   // at the same moment
    return out.sort((a, b) => b.t - a.t || rank.indexOf(a.kind) - rank.indexOf(b.kind));
  }

  // ---------- Pictures, drawn for this site ----------
  const stars = '<path class="s" d="M22 30l2.400 5.600L30 38l-5.600 2.400L22 46l-2.400-5.600L14 38l5.600-2.400zM136 22l2 4.800 4.800 2-4.800 2-2 4.800-2-4.800-4.800-2 4.800-2zM142 84l1.600 3.800 3.800 1.600-3.800 1.600-1.600 3.800-1.600-3.800-3.800-1.600 3.800-1.600z"/><circle class="s" cx="30" cy="88" r="2.200"/><circle class="s" cx="120" cy="56" r="1.800"/>';
  const pawn = (x, s = 1) => `<g transform="translate(${x} 0) scale(${s})"><path class="p" d="M80 44a15 15 0 0 1 9.500 26.600c-.6 15 6.500 24 16.500 32.400H54c10-8.400 17.100-17.400 16.500-32.400A15 15 0 0 1 80 44z"/><path class="q" d="M80 44a15 15 0 0 1 9.500 26.600c-.6 15 6.500 24 16.500 32.400H88c-5-10-7-20-6-32 5-4 6-16-2-27z"/><rect class="p" x="48" y="106" width="64" height="12" rx="5"/></g>`;
  const ART = {
    high: `<svg viewBox="0 0 160 130" aria-hidden="true">${stars}${pawn(0)}<path class="g" d="M62 40l-5-20 12 8 11-14 11 14 12-8-5 20z"/></svg>`,
    cup: `<svg viewBox="0 0 160 130" aria-hidden="true">${stars}<path class="h" d="M56 32H40c0 20 6 30 22 32M104 32h16c0 20-6 30-22 32"/><path class="g" d="M54 22h52c0 30-6 50-22 54v18h14v10H62V94h14V76c-16-4-22-24-22-54z"/><rect class="p" x="52" y="106" width="56" height="12" rx="4"/></svg>`,
    joined: `<svg viewBox="0 0 160 130" aria-hidden="true">${stars}${pawn(0)}</svg>`
  };
  const row = n => `<span class="af-pawns" aria-hidden="true">${Array(Math.min(n, 10)).fill('<svg viewBox="46 42 68 78">' + pawn(0) + '</svg>').join('')}</span>`;

  const GEM = '<svg class="af-gem" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="#1fa89b"/><path d="M32 25H68L81 42Q83 44 80 47L53 77Q50 81 47 77L20 47Q17 44 19 42Z" fill="#fff"/><path d="M21 43H79M32 26L50 76 68 26M32 26L50 43 68 26" fill="none" stroke="#1fa89b" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const board = m => `<span class="af-board" data-board="${m.key}" aria-hidden="true"></span>`;
  // The whole card is one link, on its headline; a link inside the card (the tournament's page) stays on top of it
  const opens = (m, html) => m.url ? html.replace(/<h3([^>]*)>(.*?)<\/h3>/, (_, a, t) => `<h3${a}><a class="af-open" href="${esc(m.url)}">${t}</a></h3>`) : html;
  const GO = '<svg class="af-go" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';

  // The name a card keeps in the database, for its reactions and comments
  const cardOf = m => ({ gain: 'day:' + m.day, many: 'day:' + m.day, high: `high:${m.c}-${m.r}`, first: 'first:' + m.c, streak: 'streak:' + m.id, upset: 'upset:' + m.id, best: `best:${m.id}-${m.ply}`, count: 'count:' + m.n, cup: 'cup:' + m.cup })[m.kind] || m.kind;

  let icons = {}, who = null, own = false, list = [], shown = FIRST, boards = {}, played = {}, look = Promise.resolve({});
  const ico = c => `<span class="af-ico rt-${c}" aria-hidden="true">${icons[c]}</span>`;
  const big = c => `<span class="af-big" aria-hidden="true">${icons[c]}</span>`;
  const rating = (m, up) => m.r == null ? '' : `<p class="af-r">${ico(m.c)}<b>${m.r}</b>${up && m.up ? ` <span class="up">+${m.up}</span>` : ''}</p>`;
  const winsText = n => `${n} ${n === 1 ? 'win' : 'wins'}`;
  const TH = { 1: '1st', 2: '2nd', 3: '3rd' };
  const VIEW = {
    gain: m => [`<h3>Gained <em>+${m.up}</em> in ${LABEL[m.c]}!</h3>${rating(m)}<p class="af-tag">${winsText(m.n)}</p>`, big(m.c)],
    many: m => [`<h3>Won ${m.n} Games!</h3><p class="af-strip" role="img" aria-label="${LABEL[m.c]}: ${m.all.filter(r => r === 'win').length} won, ${m.all.filter(r => r === 'draw').length} drawn, ${m.all.filter(r => r === 'loss').length} lost">${m.all.slice(-30).map(r => `<i class="${r}"></i>`).join('')}</p>${rating(m, true) || `<p class="af-sub">${LABEL[m.c]}</p>`}`, big(m.c)],
    high: m => [`<h3 class="hi">New Rating Milestone!</h3><p class="af-n">${ico(m.c)}<b>${m.r}</b></p><p class="af-sub">${LABEL[m.c]}</p>`, ART.high],
    first: m => [`<h3>First ${LABEL[m.c]} Rating!</h3><p class="af-n">${ico(m.c)}<b>${m.r}</b></p>`, big(m.c)],
    streak: m => [`<h3>${m.n} Wins in a Row!</h3>${row(m.n)}`, ''],
    win1: m => ['<h3>First Win!</h3><p class="af-sub">In a rated game</p>', board(m)],
    upset: m => [`<h3>Beat a <em>${m.r}</em> Player!</h3><p class="af-sub">The strongest opponent beaten so far, in ${LABEL[m.c]}</p>`, board(m)],
    best: m => [`<h3 class="br">A Brilliant Move!</h3><p class="af-n">${GEM}<b>${esc(m.san)}</b></p><p class="af-sub">${LABEL[m.c]}</p>`, board(m)],
    count: m => [`<h3>Played ${num(m.n)} Rated Games!</h3>`, ART.joined],
    cup: m => [`<h3 class="hi">${m.place === 1 ? 'Won a Tournament!' : TH[m.place] + ' Place!'}</h3><p class="af-name"><a class="af-link" href="${esc(m.page)}">${esc(m.name)}</a></p>${m.field ? `<p class="af-sub">${num(m.field)} players</p>` : ''}`, ART.cup],
    joined: () => ['<h3>Joined Chess Is A Vibe!</h3><p class="af-sub">Welcome to the club</p>', ART.joined]
  };

  // One milestone card. Made once, so that what is open or being written in it stays
  function cardEl(m) {
    const [text, art] = VIEW[m.kind](m), pic = avatarHTML({ ...who, last_seen_at: null }, 40), d = document.createElement('div');
    d.innerHTML = `<article class="af af-${m.kind}"><header>${pic}<div><b>${esc(who.username)}</b> ${flagHTML(who.country, 13)}<time datetime="${new Date(m.t).toISOString()}" title="${esc(new Date(m.t).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }))}">${timeAgo(m.t)}</time></div>${m.url ? GO : ''}</header><div class="af-body"><div class="af-text">${opens(m, text)}</div><div class="af-art">${art}</div></div></article>`;
    if (Feed.on) Feed.foot(d.firstChild, Feed.card(cardOf(m)));
    return d.firstChild;
  }
  const postItem = x => { const m = { kind: 'post', t: +new Date(x.at), x }; m.el = Feed.article(x, () => { list = list.filter(y => y !== m); draw(); }); return m; };
  // What may show now: nothing older than the oldest post that is loaded, while there are more posts
  const ready = () => { const o = list.find(m => m.x && m.x.id === Feed.oldest); return Feed.more && o ? list.filter(m => m.pin || m.t >= o.t) : list; };
  const sort = () => list.sort((a, b) => !!b.pin - !!a.pin || b.t - a.t);   // stable: milestones of the same moment keep their order

  function draw() {
    const box = document.getElementById('activityBox'), all = ready(), part = all.slice(0, shown); part.forEach(m => { m.el ||= cardEl(m); });
    box.replaceChildren(...part.map(m => m.el));
    if (own && list.every(m => m.kind === 'joined')) box.insertAdjacentHTML('beforeend', '<p class="af-none">Play rated games and your milestones will show up here. <a href="play">Play a game</a></p>');
    if (all.length > shown || Feed.more) box.insertAdjacentHTML('beforeend', '<button type="button" class="af-more">Show more</button>');
    const more = box.querySelector('.af-more');
    if (more) more.onclick = async () => {
      const at = Math.min(shown, all.length); more.disabled = true;
      try { while (ready().length < at + MORE && Feed.more) { const have = new Set(list.map(m => m.x && m.x.id)); list.push(...(await Feed.next()).filter(x => !have.has(x.id)).map(postItem)); sort(); } }
      catch (e) { more.disabled = false; return showToast('<div><p>' + esc(e.message) + '</p></div>'); }
      shown = at + MORE; draw(); const a = box.querySelectorAll('.af')[at]; if (a) { a.tabIndex = -1; a.focus({ preventScroll: true }); }
    };
    fillBoards(part.filter(m => m.key && m.kind !== 'post' && VIEW[m.kind](m)[1].includes('data-board')));
  }
  // From a notification: that post or card comes first, with its comments open
  async function openAt(post, comment) {
    const m = list.find(m => m.x ? m.x.id === post : Feed.card(cardOf(m)).id === post); if (!m) return showToast('<div><p>This post isn\'t available any more.</p></div>');
    m.pin = true; sort(); draw(); m.el.classList.add('here'); m.el.scrollIntoView({ block: 'start' });
    if (!comment) return; await m.el.openThread(); const c = m.el.querySelector(`[data-c="${comment}"]`); if (c) { c.classList.add('here'); c.firstElementChild.scrollIntoView({ block: 'center' }); }
  }
  // ---------- Small boards ----------
  // Always in the board and pieces of the member whose profile this is, seen from their side.
  // A win plays its last moves and ends with the crown and the fallen king; a brilliant move stands still at that move
  const LAST = 6, STEP_MS = 850, END_MS = 4200, TIMES = 3, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const cells = fen => fen.split(' ')[0].split('/').flatMap(r => [...r].flatMap(x => /\d/.test(x) ? Array(+x).fill('') : [(x === x.toLowerCase() ? 'b' : 'w') + x.toUpperCase()]));
  async function fillBoards(want) {
    const ends = want.filter(m => m.kind !== 'best' && !boards[m.key]).map(m => m.id), need = want.some(m => !boards[m.key]);
    if (need) try {
      const [{ Chess }, { data }] = await Promise.all([import('./chess960.js?v=1'), ends.length ? sb.from('games').select('id, fen, moves, start_fen').in('id', ends) : { data: [] }]);
      const play = (g, n, keep) => { const c = new Chess(g.start_fen || undefined), all = g.moves.slice(0, n), f = []; if (keep > all.length) f.push({ fen: c.fen(), lit: [] }); all.forEach((san, i) => { const l = c.move(san); if (i >= all.length - keep) f.push({ fen: c.fen(), lit: [l.from, l.to] }); }); return f; };
      want.filter(m => m.kind === 'best' && !boards[m.key]).forEach(m => { boards[m.key] = play(played[m.id], m.ply, 1); });
      (data || []).forEach(g => { try { boards['end' + g.id] = play(g, 1e4, LAST + 1); } catch { if (g.fen) boards['end' + g.id] = [{ fen: g.fen, lit: [] }]; } });   // moves that can't be played: the last position as it is saved
    } catch {}   // without it the card still says what happened
    const p = own ? getBoardPrefs() : await look || {};
    want.forEach(m => {
      const a = m.el.querySelector('[data-board]'), f = boards[m.key]; if (!a || a.firstChild) return;
      if (!f || !f.length || cells(f[0].fen).length !== 64) { if (m.kind === 'win1') a.outerHTML = ART.joined; return; }
      a.innerHTML = '<span></span>'.repeat(64); a.film = { f: f.map(x => ({ c: cells(x.fen), lit: x.lit })), w: m.w, end: m.kind !== 'best' }; paint(a, p); show(a, f.length - 1, true); if (f.length > 1) { seen.observe(a); hover(m.el, a); }
    });
  }
  const spot = (a, i) => a.children[a.film.w ? i : 63 - i];   // square 0 is a8
  function paint(a, p) {   // the squares, and which pieces
    const t = BOARD_THEMES[p.board] || BOARD_THEMES.sand; a.film.set = PIECE_SETS[p.pieces] ? p.pieces : 'cburnett';
    for (let i = 0; i < 64; i++) a.children[i].style.background = squareCSS(t, i % 8, i >> 3);
  }
  function show(a, n, last) {
    const { f, w, set, end } = a.film, now = f[n], was = a.film.was || [], sq = i => 'abcdefgh'[i % 8] + (8 - (i >> 3)), old = a.querySelector('.af-end'); if (old) old.remove();
    now.c.forEach((p, i) => {
      const e = spot(a, i); e.className = now.lit.includes(sq(i)) ? end ? 'lm' : 'br' : ''; if (was[i] === p + set) return; e.innerHTML = p ? pieceImg(p, '', set) : '';
      if (!p || n === 0 || !was.length || calm.matches) return;   // it glides from where it stood: the move itself, and the rook when castling
      let from = was.findIndex((q, k) => q === p + set && now.c[k] !== p); if (sq(i) === now.lit[1]) from = now.c.findIndex((_, k) => sq(k) === now.lit[0]); if (from < 0) return;
      const d = w ? 1 : -1; e.style.zIndex = 2; e.firstChild.animate([{ transform: `translate(${((from % 8) - (i % 8)) * d * 100}%,${((from >> 3) - (i >> 3)) * d * 100}%)` }, { transform: 'none' }], { duration: 260, easing: 'ease-in-out' }).onfinish = () => { e.style.zIndex = ''; };
    });
    a.film.was = now.c.map(p => p + set); a.film.n = n;
    if (!last || !end) return;
    const box = document.createElement('i'); box.className = 'af-end' + (calm.matches || !(a.film.on || a.film.hover) ? ' still' : '');
    box.innerHTML = ['K', 'k'].map(k => { const win = (k === 'K') === w, i = now.c.indexOf(k === 'K' ? 'wK' : 'bK'), j = w ? i : 63 - i; return `<svg class="${win ? 'won' : 'lost'}" viewBox="0 0 20 20" style="left:${Math.min(j % 8 + 1, 7.35) * 12.5}%;top:${Math.max(j >> 3, .65) * 12.5}%">${win ? END_ICONS.crown : END_ICONS.fallen}</svg>`; }).join('');
    a.append(box);
  }
  // Like a GIF: it runs while it is in sight, three times, and then rests at the end. Not for members who asked their device for less motion
  function run(a) {
    const m = a.film; clearTimeout(m.timer); if (!(m.on || m.hover) || calm.matches || !a.isConnected) return; const z = m.f.length - 1;
    if (m.n === z) { if (!m.hover && m.times++ >= TIMES) return; m.was = null; show(a, 0); } else show(a, m.n + 1, m.n + 1 === z);
    m.timer = setTimeout(() => run(a), m.n === z ? END_MS : STEP_MS);
  }
  const seen = new IntersectionObserver(l => l.forEach(({ target: a, isIntersecting: y }) => {
    const m = a.film; clearTimeout(m.timer); m.on = y; if (y) { m.times = 0; m.timer = setTimeout(() => run(a), 900); } else if (m.n !== m.f.length - 1) { m.was = null; show(a, m.f.length - 1, true); }
  }), { threshold: .6 });
  // With the mouse over the card it starts at once, and goes on until the mouse leaves; the moves being played are then finished
  function hover(card, a) {
    card.addEventListener('pointerenter', e => {
      const m = a.film; if (e.pointerType !== 'mouse' || calm.matches) return; m.hover = true;
      if (m.n === m.f.length - 1) { clearTimeout(m.timer); m.was = null; show(a, 0); m.timer = setTimeout(() => run(a), STEP_MS); }
    });
    card.addEventListener('pointerleave', () => { const m = a.film; if (!m.hover) return; m.hover = false; m.times = TIMES; if (!m.on && m.n !== m.f.length - 1) { clearTimeout(m.timer); m.was = null; show(a, m.f.length - 1, true); } });
  }
  // On your own profile the boards follow a change of board or pieces at once
  let drawn = '';
  new MutationObserver(() => {
    if (!own) return; const p = getBoardPrefs(), k = p.board + ' ' + p.pieces; if (k === drawn) return; drawn = k;
    document.querySelectorAll('#activityBox .af-board').forEach(a => { if (a.film) { const n = a.film.n; paint(a, p); a.film.was = null; show(a, n, n === a.film.f.length - 1); } });
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });

  // Tournaments: first place with at least 3 players, second and third with at least 8. Team battles don't count as one player's win
  async function cupsOf(id) {
    const [a, k] = await Promise.all([sb.rpc('tournament_record', { p_player: id }), sb.from('events').select('id, name, finished_at').eq('champion', id).eq('status', 'finished').limit(200)]);
    return [...(a.data || []).filter(x => x.format !== 'battle' && x.games > 0 && (x.place === 1 ? x.field >= 3 : x.place <= 3 && x.field >= 8)).map(x => ({ t: +new Date(x.ended), name: x.name, place: x.place, field: x.field, tid: x.tournament_id, cup: 't' + x.tournament_id, url: 'tournament?id=' + x.tournament_id })),
      ...(k.data || []).filter(x => x.finished_at).map(x => ({ t: +new Date(x.finished_at), name: x.name, place: 1, field: 0, cup: 'e' + x.id, url: 'event?id=' + x.id }))];
  }
  // The brilliant moves Game Review found. Before update 057, or without a connection: none
  async function bestOf(id) {
    const { data } = await sb.from('games').select('id, moves, start_fen, brilliant_moves').or(`white.eq.${id},black.eq.${id}`).eq('status', 'finished').eq('rated', true).not('brilliant_moves', 'is', null).neq('brilliant_moves', '{}').order('ended_at', { ascending: false }).limit(200);
    return (data || []).flatMap(g => { played[g.id] = g; return g.brilliant_moves.filter(n => g.moves[n - 1]).map(n => ({ id: g.id, ply: n, san: g.moves[n - 1] })); });
  }
  // games: null when they couldn't be loaded. mine: the profile of who is looking, if signed in. post, comment: what to open, from a notification
  // theme: a promise of this player's own board and pieces ({ board, pieces })
  async function start(player, games, ic, mine, post, comment, theme) {
    who = player; icons = ic; own = !!mine && mine.id === player.id; look = Promise.resolve(theme).catch(() => ({})); const box = document.getElementById('activityBox'), write = document.getElementById('activityWrite');
    const [posts, cups, best] = await Promise.all([Feed.start(player, mine, post), games ? cupsOf(player.id).catch(() => []) : [], games ? bestOf(player.id).catch(() => []) : []]);
    if (!games && !posts) { box.innerHTML = '<p class="af-none">Activity couldn\'t be loaded right now.</p>'; return; }
    list = [...(posts || []).map(postItem), ...(games ? milestones(games, cups, player.created_at, best) : [])]; sort(); shown = FIRST; draw();
    const ed = posts && Feed.composer(x => { list.push(postItem(x)); sort(); shown++; draw(); }); write.replaceChildren(...(ed ? [ed] : []));
    if (post && posts) openAt(post, comment).catch(() => {});
  }
  return { start, milestones };
})();
