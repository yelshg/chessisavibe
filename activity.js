// Chess Is A Vibe: the Activity feed on a player's profile (player.html). It celebrates milestones: rating gains, new
// highs, many wins in a day, winning streaks, strong opponents beaten, games played and tournaments won.
// Nothing is stored: everything is worked out from the rated games and tournament results that anyone can see already.
const activityFeed = (() => {
  const LABEL = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid' };
  const STEP = 50, GAIN = 20, MANY = 5, UPSET = 100, FIRST = 5, MORE = 10;
  const COUNTS = new Set([10, 25, 50, 100, 250, 500]), num = n => n.toLocaleString();
  const dayOf = t => new Date(t).toDateString(), esc = escapeHTML;

  // ---------- What is worth celebrating ----------
  // games: the rated games, oldest first (see ratings.js). cups: [{ t, name, place, field, url }]. Newest first in the answer
  function milestones(games, cups, joined) {
    const out = [], days = new Map(), best = {}, highs = new Map();
    let run = 0, wins = 0, top = 0;
    const streaks = [];
    games.forEach((g, i) => {
      const n = i + 1, key = dayOf(g.t) + g.c, won = g.res === 'win';
      if (!days.has(key)) days.set(key, []);
      days.get(key).push(g);
      // Rating: the first one, then each new 50 (only the highest of a day)
      if (g.r != null) {
        if (best[g.c] == null) { best[g.c] = g.r; out.push({ kind: 'first', t: g.t, c: g.c, r: g.r }); }
        else if (g.r > best[g.c]) { const s = Math.floor(g.r / STEP) * STEP; if (s > best[g.c]) highs.set(key, { kind: 'high', t: g.t, c: g.c, r: s }); best[g.c] = g.r; }
      }
      // Wins in a row, in all time controls
      run = won ? run + 1 : 0;
      if (run && run % 5 === 0) streaks.push({ kind: 'streak', t: g.t, n: run, key });
      if (won && ++wins === 1) out.push({ kind: 'win1', t: g.t });
      // The strongest opponent beaten so far, clearly stronger than this player
      if (won && g.or != null) { if (g.b != null && g.or - g.b >= UPSET && g.or > top) out.push({ kind: 'upset', t: g.t, c: g.c, r: g.or, id: g.id, url: g.url, w: g.w }); top = Math.max(top, g.or); }
      if (COUNTS.has(n) || n % 1000 === 0) out.push({ kind: 'count', t: g.t, n });
    });
    out.push(...highs.values());
    // A good day in one time control: many wins, or a good gain
    const many = new Set();
    for (const [key, l] of days) {
      const a = l[0], z = l[l.length - 1], up = a.b != null && z.r != null ? z.r - a.b : null, w = l.filter(g => g.res === 'win').length;
      if (w >= MANY && (up == null || up > 0)) { many.add(key); out.push({ kind: 'many', t: z.t, c: z.c, n: w, r: z.r, up, all: l.map(g => g.res) }); }
      else if (up >= GAIN) out.push({ kind: 'gain', t: z.t, c: z.c, r: z.r, up, n: w });
    }
    out.push(...streaks.filter(s => s.n >= 10 || !many.has(s.key)));   // five in a row on a day with its own card: said once
    cups.forEach(c => out.push({ kind: 'cup', ...c }));
    if (joined) out.push({ kind: 'joined', t: +new Date(joined) });
    const rank = ['gain', 'many', 'high', 'upset', 'streak', 'cup', 'count', 'first', 'win1', 'joined'];   // at the same moment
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

  let icons = {}, who = null, own = false, list = [], shown = FIRST, boards = {};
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
    win1: () => ['<h3>First Win!</h3><p class="af-sub">In a rated game</p>', ART.joined],
    upset: m => [`<h3>Beat a <em>${m.r}</em> Player!</h3><p class="af-sub">The strongest opponent beaten so far, in ${LABEL[m.c]}</p><p><a class="af-link" href="${esc(m.url)}">See the game</a></p>`, `<a class="af-board" href="${esc(m.url)}" data-board="${m.id}" tabindex="-1" aria-hidden="true"></a>`],
    count: m => [`<h3>Played ${num(m.n)} Rated Games!</h3>`, ART.joined],
    cup: m => [`<h3 class="hi">${m.place === 1 ? 'Won a Tournament!' : TH[m.place] + ' Place!'}</h3><p class="af-name"><a class="af-link" href="${esc(m.url)}">${esc(m.name)}</a></p>${m.field ? `<p class="af-sub">${num(m.field)} players</p>` : ''}`, ART.cup],
    joined: () => ['<h3>Joined Chess Is A Vibe!</h3><p class="af-sub">Welcome to the club</p>', ART.joined]
  };

  function draw() {
    const box = document.getElementById('activityBox'), pic = avatarHTML({ ...who, last_seen_at: null }, 40), part = list.slice(0, shown);
    box.innerHTML = part.map(m => { const [text, art] = VIEW[m.kind](m); return `<article class="af af-${m.kind}"><header>${pic}<div><b>${esc(who.username)}</b> ${flagHTML(who.country, 13)}<time datetime="${new Date(m.t).toISOString()}" title="${esc(new Date(m.t).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }))}">${timeAgo(m.t)}</time></div></header><div class="af-body"><div class="af-text">${text}</div><div class="af-art">${art}</div></div></article>`; }).join('')
      + (own && list.every(m => m.kind === 'joined') ? '<p class="af-none">Play rated games and your milestones will show up here. <a href="play">Play a game</a></p>' : '')
      + (list.length > shown ? '<button type="button" class="af-more">Show more</button>' : '');
    const more = box.querySelector('.af-more');
    if (more) more.onclick = () => { const at = shown; shown += MORE; draw(); const a = box.querySelectorAll('.af')[at]; if (a) { a.tabIndex = -1; a.focus({ preventScroll: true }); } };
    fillBoards(part.filter(m => m.kind === 'upset'));
  }
  // The last position of a won game, seen from the winner's side, with the visitor's own board and pieces
  async function fillBoards(want) {
    const ask = want.filter(m => !(m.id in boards)).map(m => m.id);
    if (ask.length) { const { data } = await sb.from('games').select('id, fen').in('id', ask); (data || []).forEach(g => { boards[g.id] = g.fen; }); }
    want.forEach(m => {
      const a = document.querySelector(`#activityBox [data-board="${m.id}"]`), fen = boards[m.id]; if (!a || a.firstChild || !fen) return;
      const sq = fen.split(' ')[0].split('/').flatMap(r => [...r].flatMap(x => /\d/.test(x) ? Array(+x).fill('') : [(x === x.toLowerCase() ? 'b' : 'w') + x.toUpperCase()])); if (sq.length !== 64) return;
      const cells = sq.map((p, i) => `<span class="${(i + (i >> 3)) % 2 ? 'd' : 'l'}">${p ? pieceImg(p) : ''}</span>`); a.innerHTML = (m.w ? cells : cells.reverse()).join('');
    });
  }

  // Tournaments: first place with at least 3 players, second and third with at least 8. Team battles don't count as one player's win
  async function cupsOf(id) {
    const [a, k] = await Promise.all([sb.rpc('tournament_record', { p_player: id }), sb.from('events').select('id, name, finished_at').eq('champion', id).eq('status', 'finished').limit(200)]);
    return [...(a.data || []).filter(x => x.format !== 'battle' && x.games > 0 && (x.place === 1 ? x.field >= 3 : x.place <= 3 && x.field >= 8)).map(x => ({ t: +new Date(x.ended), name: x.name, place: x.place, field: x.field, url: 'tournament?id=' + x.tournament_id })),
      ...(k.data || []).filter(x => x.finished_at).map(x => ({ t: +new Date(x.finished_at), name: x.name, place: 1, field: 0, url: 'event?id=' + x.id }))];
  }
  // games: null when they couldn't be loaded
  async function start(player, games, ic, isOwn) {
    who = player; icons = ic; own = isOwn; const box = document.getElementById('activityBox');
    if (!games) { box.innerHTML = '<p class="af-none">Activity couldn\'t be loaded right now.</p>'; return; }
    const cups = await cupsOf(player.id).catch(() => []);
    list = milestones(games, cups, player.created_at); shown = FIRST; draw();
  }
  return { start, milestones };
})();
