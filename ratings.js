// Chess Is A Vibe: rating trends on a player's profile (player.html).
//   Overview: a small 90-day graph per time control. Click one to open its details.
//   Stats:    one row per time control with a chart, for the period picked above them.
//   Details:  results, highlights, opponents, openings and more for one time control.
// Two sources: 'club' (rated games on this site) and 'cc' (the player's verified Chess.com account).
const ratingStats = (() => {
  const DAY = 864e5;
  const RANGES = [['all', 'All time', 0], ['1y', '1 year', 365], ['90', '90 days', 90], ['30', '30 days', 30], ['7', '7 days', 7]];
  const LABEL = { bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', daily: 'Daily' };
  const el = id => document.getElementById(id);
  const days = r => (RANGES.find(x => x[0] === r) || RANGES[2])[2];
  const since = r => days(r) ? Date.now() - days(r) * DAY : 0;
  const dateText = t => new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  const pct = (n, of) => of ? (n / of * 100).toFixed(1).replace(/\.0$/, '') + '%' : '0%';
  const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;

  // Each game: { t, c (time control), w (played White), res, r (rating after), b (rating before), or, on/oid, op, n, end, acc, url }
  const src = {
    club: { name: 'Club', games: null, now: {}, from: 0 },
    cc: { name: 'Chess.com', games: null, now: {}, from: Infinity, best: {}, total: {}, months: [], next: 0, failed: false }
  };
  let player, icons, own, range = '90', friends = [], detail = null, color = 'all', more = false, onRange = () => {};

  // ---------- Club games ----------
  const END = { checkmate: 'Checkmate', resignation: 'Resignation', resign: 'Resignation', timeout: 'Out of time', time: 'Out of time', abandoned: 'Left the game', abandonment: 'Left the game',
    checkmated: 'Checkmate', resigned: 'Resignation', agreed: 'Agreement', agreement: 'Agreement', repetition: 'Repetition', stalemate: 'Stalemate', insufficient: 'Not enough pieces', timevsinsufficient: 'Not enough pieces', '50move': '50-move rule' };
  const endText = k => END[k] || (k ? String(k)[0].toUpperCase() + String(k).slice(1).replace(/_/g, ' ') : 'Other');
  let book = null;
  function openingOf(moves) {
    if (!book) book = new Map((window.OPENINGS || []).map(([m, name]) => [m, name]));
    for (let n = Math.min(moves.length, 14); n > 0; n--) { const name = book.get(moves.slice(0, n).join(' ').replace(/[+#]/g, '')); if (name) return name; }
    return '';
  }
  async function loadClub() {
    const id = player.id, out = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from('games')
        .select('id, white, black, time_class, result, termination, moves, white_rating, black_rating, rating_change, black_rating_change, white_games, black_games, white_accuracy, black_accuracy, ended_at, created_at')
        .or(`white.eq.${id},black.eq.${id}`).eq('status', 'finished').eq('rated', true)
        .order('ended_at', { ascending: true }).order('id').range(from, from + 999);
      if (error) throw error;
      for (const g of data || []) {
        const w = g.white === id, before = w ? g.white_rating : g.black_rating, played = (w ? g.white_games : g.black_games) || 0;
        const change = g.rating_change == null ? 0 : w ? g.rating_change : (g.black_rating_change ?? -g.rating_change);
        const oppPlayed = (w ? g.black_games : g.white_games) || 0;
        out.push({
          t: +new Date(g.ended_at || g.created_at), c: g.time_class, w,
          res: g.result === '1/2-1/2' ? 'draw' : (g.result === '1-0') === w ? 'win' : 'loss',
          // A rating counts only once the player has enough rated games in that time control
          r: before != null && played + 1 >= RATED_AFTER ? before + change : null, b: before != null && played >= RATED_AFTER ? before : null,
          or: oppPlayed >= RATED_AFTER ? (w ? g.black_rating : g.white_rating) : null, oid: w ? g.black : g.white,
          op: openingOf(g.moves || []), n: Math.ceil((g.moves || []).length / 2), end: endText(g.termination),
          acc: w ? g.white_accuracy : g.black_accuracy, url: 'review?id=' + g.id
        });
      }
      if (!data || data.length < 1000) break;
    }
    src.club.games = out;
  }

  // ---------- Chess.com games: one file per month, newest first, only as far back as the chosen period needs ----------
  const kept = new Map();
  function month(url, keep) {
    if (kept.has(url)) return kept.get(url);
    const p = fetch(url).then(r => r.ok ? r.json() : Promise.reject(new Error('Chess.com ' + r.status))).then(d => d.games || []);
    if (keep) { kept.set(url, p); p.catch(() => kept.delete(url)); }
    return p;
  }
  const DRAWS = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'];
  function fromChesscom(g, user) {
    const w = g.white.username.toLowerCase() === user, me = w ? g.white : g.black, opp = w ? g.black : g.white;
    const res = me.result === 'win' ? 'win' : DRAWS.includes(me.result) ? 'draw' : 'loss';
    let op = '';
    try { op = decodeURIComponent((g.eco || '').split('/openings/')[1] || '').replace(/[-.]*\d+\..*$/, '').replace(/-/g, ' ').trim(); } catch {}
    let n = 0; for (const m of (g.pgn || '').matchAll(/(\d+)\.\s/g)) n = Math.max(n, +m[1]);
    return { t: g.end_time * 1000, c: g.time_class, w, res, r: me.rating, b: null, or: opp.rating, on: opp.username, op, n, end: endText(res === 'win' ? opp.result : me.result),
      acc: g.accuracies ? g.accuracies[w ? 'white' : 'black'] : null, url: g.url };
  }
  let ccChain = Promise.resolve();
  const needCC = r => ccChain = ccChain.then(() => fillCC(r));
  async function fillCC(r) {
    const s = src.cc, from = since(r), user = s.user;
    if (!user) return;
    s.failed = false;
    while (s.next < s.months.length && s.from > from) {
      const m = s.months[s.next], first = s.next < 3;
      if (s.next >= 5) progress(`Loading older Chess.com games: month ${s.next + 1} of ${s.months.length}…`);
      try {
        const games = (await month(m.url, first)).filter(g => g.rated && (g.rules || 'chess') === 'chess').map(g => fromChesscom(g, user));
        s.games = games.concat(s.games || []).sort((a, b) => a.t - b.t);
      } catch { s.failed = true; break; }
      s.from = m.start; s.next++;
    }
    if (s.next >= s.months.length && !s.failed) s.from = 0;
    s.games = s.games || [];
    progress(s.failed ? 'Some older Chess.com games couldn\'t be loaded, so this may start later than the period you picked.' : '');
  }
  function progress(text) { document.querySelectorAll('.rs-note').forEach(n => { n.textContent = text; }); }
  // Chess.com's numbers arrived: { stats, archives }
  async function setChesscom(user, stats, archives) {
    const s = src.cc;
    s.user = user.toLowerCase();
    for (const c in LABEL) {
      const x = stats['chess_' + c]; if (!x || !x.last) continue;
      s.now[c] = x.last.rating; if (x.best) s.best[c] = x.best;
      s.total[c] = x.record ? x.record.win + x.record.loss + x.record.draw : 0;
    }
    s.puzzle = stats.tactics && stats.tactics.highest ? stats.tactics.highest.rating : null;
    s.months = archives.map(url => { const [, y, m] = url.match(/(\d{4})\/(\d{2})$/) || []; return { url, start: y ? new Date(+y, m - 1, 1).getTime() : 0 }; }).reverse();
    await needCC('90');
    if (range !== '90') await needCC(range);
    draw();
  }

  // ---------- One rating line for a period ----------
  function series(source, c, r) {
    const s = src[source], from = since(r), all = (s.games || []).filter(g => g.c === c && g.r != null), inside = all.filter(g => g.t >= from);
    const prev = [...all].reverse().find(g => g.t < from), end = Date.now();
    const pts = inside.map(g => ({ t: g.t, r: g.r }));
    if (prev) pts.unshift({ t: from, r: prev.r });
    else if (inside.length && inside[0].b != null) pts.unshift({ t: inside[0].t - 1, r: inside[0].b });
    const last = pts.length ? pts[pts.length - 1].r : s.now[c];
    if (!pts.length && last != null) pts.push({ t: from || end - 90 * DAY, r: last });   // no games in this period: a flat line
    if (pts.length) pts.push({ t: end, r: last });
    let top = null; for (const p of pts) if (!top || p.r > top.r) top = p;
    return { pts, change: pts.length ? last - pts[0].r : 0, played: inside.length, top };
  }
  function changeHTML(n, played, r) {
    const period = (RANGES.find(x => x[0] === r) || RANGES[2])[1].toLowerCase();
    if (!n) return `<span class="rs-chg" title="${played ? 'No change' : 'No games'} in this period">${played ? '±0' : 'No games'}</span>`;
    return `<span class="rs-chg ${n > 0 ? 'up' : 'down'}" title="${n > 0 ? 'Gained' : 'Lost'} ${Math.abs(n)} ${r === 'all' ? 'over all time' : 'in ' + period}"><i aria-hidden="true">${n > 0 ? '▲' : '▼'}</i><span class="sr-only">${n > 0 ? 'up' : 'down'}</span>${Math.abs(n)}</span>`;
  }

  // ---------- Charts ----------
  let gid = 0;
  const charts = new WeakMap();
  function thin(pts) {                                 // long histories: the last rating of each slice is enough to draw
    if (pts.length < 400) return pts;
    const t0 = pts[0].t, step = (pts[pts.length - 1].t - t0) / 300, out = [];
    for (const p of pts) { const k = Math.floor((p.t - t0) / step); if (out.length > 1 && out[out.length - 1].k === k) out[out.length - 1] = { ...p, k }; else out.push({ ...p, k }); }
    return out;
  }
  function geometry(pts, axis) {
    let lo = Math.min(...pts.map(p => p.r)), hi = Math.max(...pts.map(p => p.r));
    const mid = (lo + hi) / 2, half = Math.max(hi - lo, 40) / 2 * 1.25; lo = mid - half; hi = mid + half;
    const t0 = pts[0].t, span = pts[pts.length - 1].t - t0 || 1;
    const x = t => (t - t0) / span * 100, y = r => (hi - r) / (hi - lo) * 100;
    const ticks = [];
    if (axis) { const step = [10, 20, 25, 50, 100, 200, 250, 500, 1000].find(s => (hi - lo) / s <= 4) || 2000; for (let v = Math.ceil(lo / step) * step; v < hi; v += step) if (y(v) > 8 && y(v) < 95) ticks.push(v); }
    return { x, y, ticks, t0, span };
  }
  function chart(pts, { axis = false, name = '' } = {}) {
    if (pts.length < 2) return '<div class="rc rc-none">No rating yet</div>';
    const p = thin(pts), g = geometry(p, axis), id = 'rcg' + (++gid);
    const line = p.map(q => `${g.x(q.t).toFixed(2)},${g.y(q.r).toFixed(2)}`).join(' ');
    const dates = axis ? [0, .5, 1].map(f => `<span>${new Date(g.t0 + g.span * f).toLocaleDateString(undefined, g.span > 400 * DAY ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' })}</span>`).join('') : '';
    return `<div class="rc${axis ? ' rc-axis' : ''}" data-rc="${id}"${axis ? ` tabindex="0" role="img" aria-label="${escapeHTML(name)} rating from ${dateText(p[0].t)} to today: ${p[0].r} to ${p[p.length - 1].r}. Use the arrow keys to read it."` : ' aria-hidden="true"'}>
      <div class="rc-plot">${g.ticks.map(v => `<i class="rc-grid" style="top:${g.y(v)}%"><b>${v}</b></i>`).join('')}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".38"/><stop offset="1" stop-color="currentColor" stop-opacity=".04"/></linearGradient></defs>
        <polygon points="0,100 ${line} 100,100" fill="url(#${id})"/><polyline points="${line}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
      ${axis ? '<i class="rc-x" hidden></i><i class="rc-dot" hidden></i><div class="rc-tip" hidden></div>' : ''}</div>${axis ? `<div class="rc-dates">${dates}</div>` : ''}</div>`;
  }
  // Hovering, touching or using the arrow keys shows the rating on that day
  function wire(box, pts) {
    if (!box) return;
    const p = thin(pts), g = geometry(p, true), plot = box.querySelector('.rc-plot'); if (!plot) return;
    const [x, dot, tip] = ['.rc-x', '.rc-dot', '.rc-tip'].map(s => plot.querySelector(s));
    let at = p.length - 1;
    const show = i => {
      at = Math.max(0, Math.min(p.length - 1, i));
      const left = g.x(p[at].t), top = g.y(p[at].r);
      x.style.left = dot.style.left = left + '%'; dot.style.top = top + '%';
      tip.innerHTML = `<b>${p[at].r}</b> ${dateText(p[at].t)}`;
      tip.style.left = left + '%'; tip.style.top = top + '%';
      tip.style.transform = `translate(${left < 18 ? '0' : left > 82 ? '-100%' : '-50%'}, ${top > 55 ? 'calc(-100% - 12px)' : '12px'})`;
      x.hidden = dot.hidden = tip.hidden = false;
    };
    const hide = () => { x.hidden = dot.hidden = tip.hidden = true; };
    plot.onpointermove = plot.onpointerdown = e => {
      const b = plot.getBoundingClientRect(), want = g.t0 + (e.clientX - b.left) / b.width * g.span;
      let best = 0; for (let i = 1; i < p.length; i++) if (Math.abs(p[i].t - want) < Math.abs(p[best].t - want)) best = i;
      show(best);
    };
    plot.onpointerleave = hide; box.onblur = hide; box.onfocus = () => { if (box.matches(':focus-visible')) show(at); };
    box.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); show(at + d); } };
  }

  // ---------- Overview cards and Stats rows ----------
  const classes = s => s === 'club' ? ['bullet', 'blitz', 'rapid'] : ['rapid', 'blitz', 'bullet', 'daily'].filter(c => src.cc.now[c] != null);
  const rated = (s, c) => s === 'cc' || (player['games_' + c] || 0) >= RATED_AFTER;
  const icon = c => `<span class="rt-ico">${icons[c]}</span>`;
  const progressBar = c => { const n = player['games_' + c] || 0; return `<div class="rt-bar"><i style="width:${Math.min(100, n / RATED_AFTER * 100)}%"></i></div><div class="rt-sub">${n} of ${RATED_AFTER} games to a rating</div>`; };
  function card(s, c) {
    if (!rated(s, c)) return `<div class="rating rt-${c}"><div class="label">${icon(c)}${LABEL[c]}</div><div class="value unrated">Unrated</div>${progressBar(c)}</div>`;
    const d = src[s].games && series(s, c, '90');
    return `<button type="button" class="rating rs-card rt-${c}" data-open="${c}-${s}" title="See ${LABEL[c].toLowerCase()} stats"><span class="label">${icon(c)}${LABEL[c]}</span>
      <span class="value">${src[s].now[c]}${d ? changeHTML(d.change, d.played, '90') : ''}</span><span class="rt-sub">Last 90 days</span>
      <span class="rs-mini">${d ? chart(d.pts) : ''}</span></button>`;
  }
  function row(s, c) {
    if (!rated(s, c)) return `<div class="rs-row rt-${c}"><div class="rs-id"><span class="label">${icon(c)}${LABEL[c]}</span><span class="value unrated">Unrated</span></div><div class="rs-none">${progressBar(c)}</div></div>`;
    const d = src[s].games && series(s, c, range);
    return `<div class="rs-row rt-${c}"><button type="button" class="rs-id" data-open="${c}-${s}" title="See ${LABEL[c].toLowerCase()} stats"><span class="label">${icon(c)}${LABEL[c]}</span>
      <span class="value">${src[s].now[c]}${d ? changeHTML(d.change, d.played, range) : ''}</span><span class="rs-more">Details ›</span></button>
      <div class="rs-chart" data-chart="${c}-${s}">${d ? chart(d.pts, { axis: true, name: LABEL[c] }) : ''}</div></div>`;
  }
  const rangeBar = () => `<div class="rs-ranges" role="group" aria-label="Period">${RANGES.map(([k, t]) => `<button type="button" data-range="${k}" aria-pressed="${k === range}">${t}</button>`).join('')}</div>`;
  const ccCredit = () => `Ratings via <a href="https://www.chess.com/member/${encodeURIComponent(player.chesscom_username)}" target="_blank" rel="noopener">Chess.com</a>`;

  function draw() {
    const clubNote = `Club ratings come from rated games on Chess Is A Vibe. You get one in a time control after ${RATED_AFTER} rated games.`;
    el('clubRatingsBox').innerHTML = `<h2 class="p-sec">Club ratings</h2><div class="ratings">${classes('club').map(c => card('club', c)).join('')}
      <a class="rating rt-link rt-bot" href="computer"><div class="label">${icon('bot')}Practice</div><div class="rt-sub" style="margin-top:12px">Play Stockfish at any level</div><div class="rt-go">Play Stockfish →</div></a></div>
      <div class="source" style="margin-top:10px">${clubNote}</div>`;
    const cc = src.cc.user ? classes('cc') : [];
    if (src.cc.user) {
      const pz = src.cc.puzzle ? `<div class="rating rt-puzzle"><div class="label">${icon('puzzle')}Puzzles (best)</div><div class="value">${src.cc.puzzle}</div></div>` : '';
      el('ratingsBox').innerHTML = cc.length || pz ? `<h2 class="p-sec">On Chess.com</h2><div class="ratings">${cc.map(c => card('cc', c)).join('')}${pz}</div><div class="source" style="margin-top:8px">${ccCredit()}</div>` : '<div class="panel empty">No Chess.com ratings yet.</div>';
    }
    el('statsRatings').innerHTML = `${rangeBar()}<p class="rs-note source" role="status"></p>
      <h2 class="p-sec">Club ratings</h2><div class="panel rs-list">${classes('club').map(c => row('club', c)).join('')}</div>
      ${cc.length ? `<h2 class="p-sec" style="margin-top:22px">On Chess.com</h2><div class="panel rs-list">${cc.map(c => row('cc', c)).join('')}</div><div class="source" style="margin-top:8px">${ccCredit()}</div>` : ''}`;
    el('statsRatings').querySelectorAll('[data-chart]').forEach(b => { const [c, s] = b.dataset.chart.split('-'); if (src[s].games) wire(b.querySelector('.rc'), series(s, c, range).pts); });
    if (detail) drawDetail();
  }

  async function pickRange(r) {
    range = r; draw();
    if (src.cc.user && src.cc.from > since(r)) { const boxes = document.querySelectorAll('[data-chart$="-cc"], .rd-main'); boxes.forEach(b => b.classList.add('rs-wait')); await needCC(r); if (range === r) { const note = src.cc.failed; draw(); if (note) progress('Some older Chess.com games couldn\'t be loaded, so this may start later than the period you picked.'); } }
  }

  // ---------- Details for one time control ----------
  const line = (label, value, sub, url) => `<div class="rd-line"><span>${label}${sub ? ` <small>${url ? `<a href="${escapeHTML(url)}"${/^http/.test(url) ? ' target="_blank" rel="noopener"' : ''}>${sub}</a>` : sub}</small>` : ''}</span><b>${value}</b></div>`;
  const record = games => ({ n: games.length, w: games.filter(g => g.res === 'win').length, d: games.filter(g => g.res === 'draw').length, l: games.filter(g => g.res === 'loss').length });
  const bar = k => `<span class="rd-bar" title="${k.w} won, ${k.d} drawn, ${k.l} lost"><i class="w" style="flex:${k.w}"></i><i class="d" style="flex:${k.d}"></i><i class="l" style="flex:${k.l}"></i></span>`;
  const table = (rows, first) => `<div class="table-wrap"><table class="games rd-table"><thead><tr><th>${first}</th><th>Games</th><th>Won</th><th>W / D / L</th></tr></thead><tbody>${rows.map(([name, games]) => { const k = record(games); return `<tr><td>${escapeHTML(name)}</td><td>${k.n}</td><td>${pct(k.w, k.n)}</td><td>${bar(k)}<small>${k.w} / ${k.d} / ${k.l}</small></td></tr>`; }).join('')}</tbody></table></div>`;
  const groupBy = (games, f) => { const m = new Map(); for (const g of games) { const k = f(g); if (k) m.set(k, [...(m.get(k) || []), g]); } return [...m].sort((a, b) => b[1].length - a[1].length); };
  const names = {};

  function drawDetail() {
    const box = el('detailBox'), { c, s } = detail, S = src[s];
    const options = [['club', 'Club'], ['cc', 'Chess.com']].map(([k, t]) => { const list = classes(k).filter(x => (k === 'club' || src.cc.user) && rated(k, x)); return list.length ? `<optgroup label="${t}">${list.map(x => `<option value="${x}-${k}"${x === c && k === s ? ' selected' : ''}>${LABEL[x]}</option>`).join('')}</optgroup>` : ''; }).join('');
    const head = `<div class="rd-top"><button type="button" class="btn ghost small" data-back>‹ Back</button>
      <select id="rdWhat" aria-label="Time control">${options}</select>
      <select id="rdRange" aria-label="Period">${RANGES.map(([k, t]) => `<option value="${k}"${k === range ? ' selected' : ''}>${t}</option>`).join('')}</select></div><p class="rs-note source" role="status"></p>`;
    if (!S.games || S.now[c] == null || !rated(s, c)) { box.innerHTML = head + `<div class="panel empty">${S.games && (s === 'club' || src.cc.user) ? 'No rating in this time control yet.' : 'Loading…'}</div>`; return bind(box); }

    const d = series(s, c, range), from = since(range);
    const period = S.games.filter(g => g.c === c && g.t >= from), games = period.filter(g => color === 'all' || g.w === (color === 'white')), k = record(games);
    const facts = [['Highest rating', d.top ? d.top.r : '—']];
    if (s === 'club') {
      const pool = friends.filter(f => (f['games_' + c] || 0) >= RATED_AFTER), mine = S.now[c];
      if (pool.length) facts.push(['Friends rank', `#${pool.filter(f => f['rating_' + c] > mine).length + 1} / ${pool.length + 1}`]);
      const rk = detail.rank;
      if (rk) { facts.push(['Club rank', `#${rk.above + 1} / ${rk.total}`]); if (rk.total >= 10) facts.push(['Percentile', pct(rk.below, rk.total - 1)]); }
    } else {
      if (S.best[c]) facts.push(['Best ever', S.best[c].rating]);
      facts.push(['Games ever', S.total[c]]);
    }
    const wins = games.filter(g => g.res === 'win'), rate = list => { const a = avg(list.map(g => g.or).filter(x => x != null)); return a == null ? '—' : Math.round(a); };
    const best = wins.filter(g => g.or != null).sort((a, b) => b.or - a.or)[0];
    let streak = 0, run = 0; for (const g of games) { run = g.res === 'win' ? run + 1 : 0; streak = Math.max(streak, run); }
    const oppName = g => g.on || names[g.oid] || 'Opponent';
    const by = r => games.filter(g => g.res === r), WHO = own ? 'you' : 'they', acc = l => { const a = avg(l.map(g => g.acc).filter(x => x != null).map(Number)); return a == null ? '—' : a.toFixed(1); };
    const openings = groupBy(games, g => g.op), lengths = [['Short (up to 20 moves)', games.filter(g => g.n <= 20)], ['Medium (21–40 moves)', games.filter(g => g.n > 20 && g.n <= 40)], ['Long (over 40 moves)', games.filter(g => g.n > 40)]].filter(x => x[1].length);
    const ends = r => groupBy(by(r), g => g.end).map(([t, l]) => line(t, l.length)).join('') || line('None', 0);
    const fold = (id, title, value, body) => `<details class="rd-fold" data-fold="${id}"${detail.open.has(id) ? ' open' : ''}><summary><span>${title}</span><b>${value}</b></summary><div>${body}</div></details>`;
    box.innerHTML = head + `<section class="panel rd-main rt-${c}">
      <div class="rd-head">${icon(c)}<h2>${LABEL[c]} <small>${S.name}</small></h2><span class="value">${S.now[c]}${changeHTML(d.change, d.played, range)}</span></div>
      <div class="rd-chart">${chart(d.pts, { axis: true, name: LABEL[c] })}</div>
      <div class="rd-facts">${facts.map(([t, v]) => `<div><span>${t}</span><b>${v}</b></div>`).join('')}</div>
      <div class="rs-ranges rd-color" role="group" aria-label="Colour played">${[['all', 'All games'], ['white', 'White'], ['black', 'Black']].map(([v, t]) => `<button type="button" data-color="${v}" aria-pressed="${v === color}">${t}</button>`).join('')}</div>
      <div class="rd-tiles"><div><span>Games</span><b>${k.n}</b></div><div class="w"><span><i>+</i>Wins <small>${pct(k.w, k.n)}</small></span><b>${k.w}</b></div><div class="d"><span><i>=</i>Draws <small>${pct(k.d, k.n)}</small></span><b>${k.d}</b></div><div class="l"><span><i>−</i>Losses <small>${pct(k.l, k.n)}</small></span><b>${k.l}</b></div></div>
      ${k.n ? `<button type="button" class="rd-toggle" aria-expanded="${more}" data-more>${more ? 'Hide' : 'Show'} detailed stats <span aria-hidden="true">${more ? '▴' : '▾'}</span></button>
      <div class="rd-more"${more ? '' : ' hidden'}>
        <div class="rd-box"><h3>Highlights</h3>${line('Highest rating', d.top ? d.top.r : '—', d.top ? dateText(d.top.t) : '')}${line('Best win', best ? best.or : '—', best ? escapeHTML(oppName(best)) : '', best && best.url)}${line('Best win streak', streak)}</div>
        <div class="rd-box"><h3>Average opponent rating</h3>${line('All games', rate(games))}${line(`When ${WHO} win`, rate(wins))}${line(`When ${WHO} draw`, rate(by('draw')))}${line(`When ${WHO} lose`, rate(by('loss')))}</div>
      </div>` : '<p class="empty" style="margin:0">No rated games in this period.</p>'}
    </section>
    ${k.n ? `<section class="panel rd-adv"><div class="panel-head"><h2>Advanced stats</h2></div>
      ${fold('op', 'Openings', openings.length ? escapeHTML(openings[0][0]) : '—', openings.length ? table(openings.slice(0, 8), 'Opening') : '<p class="meta">No known openings in these games.</p>')}
      ${fold('acc', 'Accuracy', acc(games), games.some(g => g.acc != null) ? line('In wins', acc(wins)) + line('In draws', acc(by('draw'))) + line('In losses', acc(by('loss'))) + `<p class="meta">From ${games.filter(g => g.acc != null).length} of ${k.n} games: only reviewed games have an accuracy score.</p>` : '<p class="meta">None of these games has been reviewed yet.</p>')}
      ${fold('len', 'Game length', Math.round(avg(games.map(g => g.n))) + ' moves', table(lengths, 'Length'))}
      ${fold('end', 'How games end', (groupBy(games, g => g.end)[0] || ['—'])[0], `<div class="rd-ends"><div><h3>Wins by</h3>${ends('win')}</div><div><h3>Losses by</h3>${ends('loss')}</div></div>`)}</section>` : ''}`;
    wire(box.querySelector('.rd-chart .rc'), d.pts);
    bind(box);
    if (best && best.oid && !names[best.oid]) sb.from('profiles').select('username').eq('id', best.oid).maybeSingle().then(({ data }) => { names[best.oid] = data ? data.username : 'Opponent'; if (detail && detail.c === c) drawDetail(); });
  }
  function bind(box) {
    box.querySelector('#rdWhat').onchange = e => { location.hash = e.target.value; };
    box.querySelector('#rdRange').onchange = e => pickRange(e.target.value);
    box.querySelectorAll('[data-color]').forEach(b => b.onclick = () => { color = b.dataset.color; drawDetail(); });
    box.querySelectorAll('[data-fold]').forEach(f => f.ontoggle = () => detail && detail.open[f.open ? 'add' : 'delete'](f.dataset.fold));
    const m = box.querySelector('[data-more]'); if (m) m.onclick = () => { more = !more; drawDetail(); box.querySelector('[data-more]').focus(); };
  }
  async function rank(d) {
    const col = 'games_' + d.c, q = () => sb.from('profiles').select('id', { count: 'exact', head: true }).gte(col, RATED_AFTER), mine = player['rating_' + d.c];
    const [all, above, below] = await Promise.all([q(), q().gt('rating_' + d.c, mine), q().lt('rating_' + d.c, mine)]);
    if (all.error || above.error || below.error || !all.count) return;
    d.rank = { total: all.count, above: above.count || 0, below: below.count || 0 };
    if (detail === d) drawDetail();
  }
  // Opens the details for "rapid-club", "blitz-cc"…; false if that isn't one
  function open(key) {
    const m = /^(bullet|blitz|rapid|daily)-(club|cc)$/.exec(key || '');
    if (!m) { detail = null; return false; }
    if (m[2] === 'cc' && !player.chesscom_username) return false;
    detail = { c: m[1], s: m[2], open: detail ? detail.open : new Set() };
    drawDetail();
    if (m[2] === 'club' && rated('club', m[1])) rank(detail);
    return true;
  }

  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]'), r = e.target.closest('[data-range]');
    if (o) location.hash = o.dataset.open;
    else if (r) pickRange(r.dataset.range).then(() => {}, () => {});
  });

  return {
    async start(p, ic, isOwn) {
      player = p; icons = ic; own = isOwn;
      for (const c of ['bullet', 'blitz', 'rapid']) if ((p['games_' + c] || 0) >= RATED_AFTER) src.club.now[c] = p['rating_' + c];
      draw();
      try { await loadClub(); } catch { src.club.games = []; }
      draw();
    },
    month, setChesscom, open, setFriends(list) { friends = list; if (detail) drawDetail(); }
  };
})();
