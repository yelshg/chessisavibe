// The player card on a profile (Card tab). Every number is counted from the member's own finished games against members:
//   Opening, Middlegame, Endgame: from Game Review (games.review_parts, update 048). A game with more moves in a part counts more
//   Accuracy: plain average of the last 20 reviewed games. Form: points of the last 10 games. Clock: games not lost on time
// The card changes once a day, at midnight US Eastern (CardCheck.cut), and says so: "As of ...". Later games wait for the next day.
// On the member's own card the games that weren't reviewed yet are checked in the background (cardcheck.js)
(() => {
  const $ = id => document.getElementById(id);
  const mixc = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
  const lum = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const con = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const FIELDS = 'white, black, result, termination, time_class, rated, white_rating, black_rating, white_games, black_games, white_accuracy, black_accuracy, ended_at';
  let player, prefs, own;
  async function draw() {
    const ask = f => sb.from('games').select(f).or(`white.eq.${player.id},black.eq.${player.id}`).eq('status', 'finished').order('ended_at', { ascending: false }).limit(200);
    let { data, error } = await ask(FIELDS + ', review_parts'); if (error) ({ data, error } = await ask(FIELDS));   // before update 048
    if (error) { $('cardBox').innerHTML = '<div class="panel empty">Couldn\'t load the card right now.</div>'; return; }
    const at = CardCheck.cut(), after = (data || []).filter(g => Date.parse(g.ended_at) >= at);
    // The ratings at that moment: what the member had going into the first rated game that ended later
    const then = k => { const g = after.filter(x => x.rated && x.time_class === k).pop(), w = g && g.white === player.id, r = g && (w ? g.white_rating : g.black_rating), n = g && (w ? g.white_games : g.black_games); return r != null && n != null ? [r, n] : [player['rating_' + k], player['games_' + k] || 0]; };
    const R = { bullet: then('bullet'), blitz: then('blitz'), rapid: then('rapid') };
    const G = (data || []).filter(g => !after.includes(g)).slice(0, 100).map(g => { const w = g.white === player.id; return { w, p: g.result === '1/2-1/2' ? .5 : (g.result === '1-0') === w ? 1 : 0, end: g.termination, acc: w ? g.white_accuracy : g.black_accuracy, parts: (g.review_parts && g.review_parts[w ? 'w' : 'b']) || [] }; });
    const last = G.slice(0, 10), won = last.filter(g => g.p === 1).length, dr = last.filter(g => g.p === .5).length, A = G.filter(g => g.acc != null).slice(0, 20), flag = G.filter(g => g.p === 0 && ['timeout', 'time'].includes(g.end)).length;
    // One part of the game: the accuracy of each reviewed game, where a game with more moves in that part counts more
    const part = (i, name) => { const P = A.map(g => g.parts[i]).filter(Boolean), m = P.reduce((s, x) => s + x[1], 0); return P.length < 5 ? [name, null, `Shows after 5 reviewed games with ${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name.toLowerCase()}. So far: ${P.length}.`] : [name, Math.round(P.reduce((s, x) => s + x[0] * x[1], 0) / m), `Accuracy over ${m} ${name.toLowerCase()} moves in ${P.length} reviewed games.`]; };
    const N = [part(0, 'Opening'), part(1, 'Middlegame'), part(2, 'Endgame'),
      ['Accuracy', A.length < 5 ? null : Math.round(A.reduce((s, g) => s + +g.acc, 0) / A.length), A.length < 5 ? `Shows after 5 reviewed games. So far: ${A.length}.` : `Average accuracy of the last ${A.length} reviewed games.`],
      ['Form', last.length < 5 ? null : Math.round((won + dr / 2) / last.length * 100), last.length < 5 ? `Shows after 5 finished games. So far: ${last.length}.` : `Last ${last.length} games: ${won} won, ${dr} drawn, ${last.length - won - dr} lost.`],
      ['Clock', G.length < 5 ? null : Math.round((1 - flag / G.length) * 100), G.length < 5 ? `Shows after 5 finished games. So far: ${G.length}.` : flag ? `Lost on time in ${flag} of ${G.length} games.` : `Never lost on time in ${G.length} games.`]];
    const best = ['rapid', 'blitz', 'bullet'].filter(k => R[k][1] >= RATED_AFTER).sort((a, b) => R[b][0] - R[a][0])[0];
    const t = BOARD_THEMES[prefs.board] || BOARD_THEMES.sand, set = PIECE_SETS[prefs.pieces] ? prefs.pieces : 'cburnett', ink = con(t.d, '#111111') >= con(t.d, '#f4eee3') ? '#111111' : '#fffaf0';
    let tint = t.d; for (let k = 0; con(tint, '#121314') < 5.2 && k < 1; k += .08) tint = mixc(t.d, '#ffffff', k);
    // The picture breaks up into the squares of the member's own board
    const fade = [[0, 0, 0, 0, 0, 0, 0, .10], [.26, 0, 0, 0, 0, .12, 0, .34], [0, .40, .16, 0, .30, .14, .46, .22]], sq = fade.flatMap((r, y) => r.map((o, x) => `<i style="background:${(x + y) % 2 ? t.d : t.l};opacity:${o}"></i>`)).join('');
    const el = document.createElement('section'); el.className = 'pc'; el.setAttribute('aria-label', player.username + ', player card'); el.style.cssText = `--d:${t.d};--ink:${ink};--tint:${tint}`;
    const day = ms => new Date(ms).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
    const base = `As of ${day(at)}`;
    el.innerHTML = `<div class="pc-pic">${player.avatar_url ? `<img class="ph" src="${escapeHTML(player.avatar_url)}" alt="">` : `<div class="pc-none"></div>${pieceImg('wN', 'kn', set)}`}<div class="pc-sq" aria-hidden="true">${sq}</div>
      <div class="pc-rate"><b>${best ? R[best][0] : 'New'}</b><span>${best ? best[0].toUpperCase() + best.slice(1) : 'Unrated'}</span></div>
      <div class="pc-name"><b>${escapeHTML(player.username)}</b>${flagHTML(player.country, 24)}</div></div>
      <div class="pc-nums">${N.map((n, i) => `<div><span>${n[0]}</span><b${n[1] == null ? ' class="no"' : ''}>${n[1] == null ? '–' : n[1]}</b></div>`).join('')}</div><p class="pc-say">${base}</p>`;
    const nm = el.querySelector('.pc-name b'); nm.style.fontSize = player.username.length > 16 ? '1.3rem' : player.username.length > 11 ? '1.55rem' : '';
    $('cardBox').replaceChildren(el);
    $('cardNext').textContent = (G.length ? '' : 'The numbers fill in with games against other members. ') + (after.length ? `Newer games are not on the card yet: ${after.length}. ` : '') + `The card updates once a day. Next update: ${day(CardCheck.cut(at + 30 * 36e5))}.`;
    $('cardNums').innerHTML = N.map(n => `<div><dt>${n[0]}</dt><dd class="v">${n[1] == null ? '–' : n[1]}</dd><dd>${n[2]}</dd></div>`).join('');
  }
  // ---------- Your own card: the background check ----------
  const line = (text, pct, button) => { const b = $('cardWork'); b.hidden = !text; b.querySelector('span').textContent = text || ''; b.querySelector('i').hidden = pct == null; if (pct != null) b.querySelector('i').style.setProperty('--p', pct + '%'); b.querySelector('button').hidden = !button; };
  const games = n => n + (n === 1 ? ' game' : ' games');
  function check() {
    line('Getting ready to check your games…');
    CardCheck.run(player.id, s => {
      if (!s) return line('');
      if (s.saved) return draw();
      line(`Checking your games: ${s.at} of ${s.of}. ${s.pct ? s.pct + '% of this game done.' : 'Starting.'}`, s.pct);
    });
  }
  async function start(p, board, mine) {
    player = p; prefs = board || {}; own = mine; await draw();
    if (!own) return;
    const list = await CardCheck.waiting(player.id); if (!list || !list.length) return;
    if (!CardCheck.handheld) return check();
    line(`The card doesn't count ${games(list.length)} yet. Checking them uses the battery.`, null, true); $('cardWork').querySelector('button').onclick = check;
  }
  window.PlayerCard = { start };
})();