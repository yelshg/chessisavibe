// Help and support: finds the right articles for a question, for the search on /help and for the help chat (the ? in the menu).
// Both read help/articles.js, which design/help/build.py makes from the articles themselves.
// Everything happens in this browser. Nothing a visitor types here is sent anywhere, as long as AI is false.
(() => {
  // Answers written by an AI, from the same articles (supabase/functions/help-chat). Needs that function, a paid key and
  // a line in the privacy policy first. When it can't answer, the written answers below take over
  const AI = false;
  const V = '6', NAME = 'Caissa', MAIL = 'support@chessisavibe.com';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NEXT = '<svg class="cv-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5.500 6.500 6.500L9 18.500"/></svg>';
  const SEND = '<svg class="cv-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19.500V5M5.500 11.500 12 5l6.500 6.500"/></svg>';

  // ---------- Finding articles ----------
  const SKIP = new Set('a an the i im ive id my me mine we our you your it its is are am was were be been do does did dont doesnt didnt can cant cannot could would should will wont how what whats when where why who which to of in on at for from with and or but if so as by this that these those there here have has had get got please help want need trying try about into just some any not no'.split(' '));
  // The same thing in other words
  const SAME = { analyse: 'analyze', analysing: 'analyze', analyzing: 'analyze', colour: 'color', colours: 'color', organise: 'organize', customise: 'customize', favourite: 'favorite', signin: 'login', signup: 'register', logon: 'login', logout: 'logout', pw: 'password', passwort: 'password', pic: 'picture', pfp: 'picture', photo: 'picture', avatar: 'picture', image: 'picture', dm: 'message', dms: 'message', pm: 'message', msg: 'message', bot: 'computer', bots: 'computer', ai: 'computer', tourney: 'tournament', tournement: 'tournament', comp: 'tournament', mute: 'sound', audio: 'sound', noise: 'sound', elo: 'rating', points: 'point', unregister: 'delete', erase: 'delete', hacker: 'cheat', cheater: 'cheat', cheaters: 'cheat', nickname: 'username', cellphone: 'phone', mobile: 'phone', smartphone: 'phone', buddy: 'friend', mate: 'mate', takeback: 'undo', stockfish: 'engine', broken: 'bug', glitch: 'bug' };
  const stem = w => { w = SAME[w] || w; if (w.length > 4) w = w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|s)$/, '').replace(/(.)\1$/, '$1').replace(/e$/, ''); else if (w.length > 3) w = w.replace(/s$/, ''); return w; };
  const words = t => String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/log ?in\b/g, 'login').replace(/sign ?in\b/g, 'login').replace(/log ?out\b|sign ?out\b/g, 'logout').replace(/sign ?up\b/g, 'register').match(/[a-z0-9]+(?:\+[0-9]+)?/g) || [];
  // One letter wrong, missing or too many
  function near(a, b) {
    if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 4) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    const x = a.slice(i), y = b.slice(i);
    return x.slice(1) === y || x === y.slice(1) || x.slice(1) === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
  }
  let INDEX = null;
  function index() {
    if (INDEX) return INDEX;
    const df = new Map(), docs = HELP.list.map(a => {
      const w = new Map(), put = (t, n) => words(t).forEach(x => { if (!SKIP.has(x)) { const s = stem(x); w.set(s, Math.max(w.get(s) || 0, n)); } });
      put(a.x, 1); put(a.a, 2); put(a.k, 4); put(a.t, 5);
      w.forEach((_, s) => df.set(s, (df.get(s) || 0) + 1)); return { a, w };
    });
    return INDEX = { docs, df, n: docs.length };
  }
  // The best articles for a question, best first. sure: how much of the question the title and search words cover, 0 to 1
  function search(q) {
    const I = index(), all = [...new Set(words(q).filter(w => !SKIP.has(w)).map(stem))].filter(Boolean).slice(0, 24); if (!all.length) return [];
    const known = [...I.df.keys()], idf = s => Math.log(1 + I.n / (I.df.get(s) || 1));
    // A word nobody uses here: take the ones it was probably meant to be, or that start with it
    const terms = all.map(s => I.df.has(s) ? { as: [s], v: idf(s) } : (as => ({ as, v: as.length ? .8 * Math.max(...as.map(idf)) : idf('') * .7 }))(known.filter(k => near(s, k) || (s.length > 3 && k.startsWith(s)))));
    const sum = terms.reduce((a, t) => a + t.v, 0), said = ' ' + words(q).join(' ') + ' ';
    return I.docs.map(({ a, w }) => {
      let score = 0, sure = 0;
      for (const t of terms) { const m = Math.max(0, ...t.as.map(s => w.get(s) || 0)); score += m * t.v; if (m >= 4) sure += t.v; else if (m === 2) sure += t.v * .5; }
      if (score && said.trim().includes(' ') && (' ' + words(a.t).join(' ') + ' ' + words(a.k).join(' ') + ' ').includes(said)) score *= 1.3;
      return { a, score: score / sum * (a.f ? 1.04 : 1), sure: sure / sum };
    }).filter(r => r.score > .6).sort((x, y) => y.score - x.score);
  }

  // ---------- The answer to one message ----------
  const has = (q, re) => re.test(' ' + words(q).join(' ') + ' ');
  // { say: text, first: article, more: articles, q }
  function answer(q) {
    if (has(q, /^ (hi|hello|hey|hallo|hola|good (morning|evening|afternoon|day)|yo)( there| caissa)? $/)) return { say: 'Hello! What would you like to know about the club?' };
    if (has(q, /^ (ok |okay )?(thanks|thank you|thx|ty|great|perfect|cool|nice|ok|okay)( so much| a lot| very much| caissa)? $/)) return { say: 'You\'re welcome. Have a good game!' };
    if (has(q, /^ (who|what) (are|r) you $| are you (a |an )?(bot|human|real|robot|ai|person|computer) | (your name) /)) return { say: `I'm ${NAME}, a program that finds answers in our help articles. I'm not a person. To reach one, write to ${MAIL}.` };
    // Never anything about a position: it could be a game that is being played right now
    if (/([rnbqkp1-8]{1,8}\/){7}[rnbqkp1-8]{1,8}/i.test(q) || has(q, / (best|next|good|right|winning) move (here|now|in|for|after)? ?|what (should|do|can|would) (i|you|white|black) (play|move) (?!with )|which move| (is|was) .{0,20} winning | evaluate (this|my) | should i (take|castle|sacrifice|trade|push|resign) /) && !has(q, / (explorer|premove|review|analysis board|explained|mean|means) /)) {
      return { say: 'I can\'t help with moves or positions, so that games stay fair. When your game is over, you can look at it in Game Review or on the Analysis board.', more: by('game-review', 'analysis-board', 'fair-play-rules') };
    }
    const r = search(q), top = r[0];
    if (!top) return { say: `I didn't find anything about that. Try other words, or write to a person: ${MAIL}`, none: true, q };
    const more = r.slice(1).filter(x => x.score > top.score * .4).slice(0, 3).map(x => x.a);
    for (const a of by(...top.a.r)) if (more.length < 3 && !more.includes(a)) more.push(a);   // few others: the related ones
    if (top.sure >= .5 && (top.score >= 2 || top.sure >= .8)) return { say: top.a.a, first: top.a, more, q };
    return { say: 'I\'m not sure, but these come closest:', more: [top.a, ...more].slice(0, 4), unsure: true, q };
  }
  const by = (...s) => s.map(x => HELP.list.find(a => a.s === x)).filter(Boolean);

  // ---------- Loading ----------
  let loading = null;
  const load = () => loading = loading || Promise.all([
    window.HELP ? 0 : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'help/articles.js?v=' + V; s.onload = ok; s.onerror = no; document.head.append(s); }),
    document.querySelector('link[href^="help.css"]') ? 0 : new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'help.css?v=' + V; l.onload = ok; l.onerror = no; document.head.append(l); })
  ]).catch(e => { loading = null; throw e; });

  // ---------- The chat ----------
  // What was said stays while this tab is open, so that it is still there after reading an article
  const KEY = 'helpChat', MAX = 300;
  let talk = []; try { talk = JSON.parse(sessionStorage.getItem(KEY)) || []; } catch {}
  const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(talk = talk.slice(-30))); } catch {} };
  // Questions that fit the page it was opened on
  const FITS = { play: ['quick-match', 'challenge-a-member', 'time-controls'], game: ['first-move-and-time', 'draw-resign-abort', 'tools-paused'], computer: ['play-the-computer', 'chess960', 'game-review'], tournaments: ['kinds-of-tournaments', 'how-to-join-a-tournament', 'create-a-tournament'], tournament: ['how-to-join-a-tournament', 'arena-points', 'swiss'], event: ['knockouts', 'how-to-join-a-tournament', 'first-move-and-time'],
    clubs: ['join-a-club', 'create-a-club', 'verified-clubs'], club: ['join-a-club', 'club-ratings', 'verified-clubs'], puzzles: ['puzzles', 'practice-positions', 'opening-courses'], openings: ['opening-courses', 'opening-explorer', 'puzzles'], course: ['opening-courses', 'opening-explorer', 'practice-positions'], review: ['accuracy-and-move-names', 'game-review', 'saved-games'], saved: ['game-review', 'saved-games', 'find-and-share-games'],
    analysis: ['analysis-board', 'game-review', 'opening-explorer'], explorer: ['opening-explorer', 'opening-courses', 'analysis-board'], editor: ['board-editor', 'analysis-board', 'practice-positions'], profile: ['change-username', 'board-and-pieces', 'delete-account'], player: ['profile-card', 'how-ratings-work', 'change-profile'], messages: ['messages', 'block-or-report-messages', 'friends-and-following'], friends: ['friends-and-following', 'challenge-a-member', 'privacy-settings'],
    account: ['create-account', 'log-in-problems', 'confirmation-email'], fairplay: ['fair-play-rules', 'report-cheating', 'tools-paused'], sounds: ['sounds', 'no-sound', 'install-the-app'], endgame: ['endgame-lessons', 'practice-positions', 'puzzles'], endgames: ['endgame-lessons', 'practice-positions', 'puzzles'], training: ['practice-positions', 'endgame-lessons', 'puzzles'] };
  const linked = t => esc(t).replace(MAIL, `<a href="mailto:${MAIL}">${MAIL}</a>`);
  const say = t => t.split(/\n+/).map(p => `<p>${linked(p)}</p>`).join('');
  const more = q => `<a class="hp-more" href="help/${q ? '?q=' + encodeURIComponent(q) : ''}">See more results${NEXT}</a>`;
  function bubble(m) {
    if (m.me) return `<div class="hp-b me">${esc(m.me)}</div>`;
    const first = m.first && by(m.first)[0], list = by(...(m.more || []));
    return `<div class="hp-b"><span class="cv-hide">${NAME} says: </span>${say(m.say)}${first ? `<a class="hp-read" href="help/${first.s}">Read the article${NEXT}<span class="cv-hide">: ${esc(first.t)}</span></a>` : ''}</div>` +
      (list.length || m.q ? `<div class="hp-list">${list.length ? `<h3>${m.unsure || !first ? 'Articles' : 'More help'}</h3>` : ''}${list.map(a => `<a href="help/${a.s}"><b>${esc(a.t)}</b><span>${esc(a.a)}</span></a>`).join('')}${m.q ? (m.none ? `<a class="hp-more" href="help/">All help articles${NEXT}</a>` : more(m.q)) : ''}</div>` : '');
  }
  let box = null;
  async function open() {
    if (box && box.isConnected) return;
    try { await load(); } catch { location.href = 'help/'; return; }
    if (box && box.isConnected) return;
    const d = box = siteNav.sheet('Help and support', `<div class="hp-log" tabindex="0" role="log" aria-label="Help chat"></div>
      <form class="hp-form"><label class="cv-hide" for="hpq">Your question</label><textarea id="hpq" rows="1" maxlength="${MAX}" placeholder="Ask about the site" enterkeyhint="send"></textarea><button class="cv-btn main" aria-label="Send">${SEND}</button></form>
      <div class="hp-foot"><a href="help/">All help articles</a><button type="button" data-new>New chat</button></div>`, 'hp');
    const log = d.querySelector('.hp-log'), form = d.querySelector('form'), field = d.querySelector('textarea'), phone = matchMedia('(pointer:coarse)').matches;
    const intro = `<div class="hp-who"><img src="pieces/boxwood/wN.webp" alt="" width="44" height="44"><span><b>${NAME}</b>Help assistant, a program and not a person</span></div>
      <div class="hp-b"><p>Hi! Ask me how something works at Chess Is A Vibe, and I'll look for the answer in our help articles.</p></div>`;
    function draw(jump) {
      const fits = by(...(FITS[siteNav.page] || ['first-game', 'play-the-computer', 'install-the-app']));
      log.innerHTML = intro + (talk.length ? '' : `<div class="hp-ask">${fits.map(a => `<button type="button" data-ask="${a.s}">${esc(a.t)}</button>`).join('')}</div>`) + talk.map(bubble).join('');
      if (!jump) return;
      const mine = [...log.querySelectorAll('.hp-b.me')].pop(); log.scrollTop = mine ? mine.offsetTop - log.offsetTop - 12 : log.scrollHeight;   // the question on top, its answer below it
    }
    async function ask(q, slug) {
      q = q.trim().slice(0, MAX); if (!q) return;
      talk.push({ me: q }); field.value = ''; fit();
      const a = slug ? { say: by(slug)[0].a, first: by(slug)[0], more: by(...by(slug)[0].r).slice(0, 3), q } : answer(q);
      const pack = x => ({ say: x.say, first: x.first && x.first.s, more: (x.more || []).map(y => y.s), q: x.q, none: x.none, unsure: x.unsure });
      if (AI && !slug && a.q) {
        draw(true); log.insertAdjacentHTML('beforeend', '<div class="hp-b wait">Looking for the answer…</div>');
        const ai = await fromAI(q); if (!d.isConnected) return;
        if (ai) { const l = by(...ai.articles); talk.push(pack({ say: ai.text, first: l[0], more: l.slice(1, 4), q })); keep(); draw(true); return; }
      }
      talk.push(pack(a)); keep(); draw(true);
    }
    const fit = () => { field.style.height = '46px'; field.style.height = Math.min(120, Math.max(46, field.scrollHeight + 2)) + 'px'; };
    form.addEventListener('submit', e => { e.preventDefault(); ask(field.value); });
    field.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(field.value); } });
    field.addEventListener('input', fit);
    d.addEventListener('click', e => {
      const b = e.target.closest('[data-ask]'); if (b) { const a = by(b.dataset.ask)[0]; ask(a.t, a.s); field.focus({ preventScroll: true }); if (phone) field.blur(); return; }
      if (e.target.closest('[data-new]')) { talk = []; keep(); draw(); log.scrollTop = 0; if (!phone) field.focus(); }
      const a = e.target.closest('a[href^="help/"]'); if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) setTimeout(() => d.close());   // also when the link leads to a place on this very page
    });
    draw(true); if (phone) { d.tabIndex = -1; d.focus(); } else field.focus();
    // Phones: the keyboard covers the lower half, so the chat moves above it
    const vv = window.visualViewport, up = () => { const kb = Math.max(0, innerHeight - vv.height - vv.offsetTop); d.style.setProperty('--hpb', kb + 'px'); if (kb > 80) d.style.setProperty('--hph', vv.height - 8 + 'px'); else d.style.removeProperty('--hph'); };
    if (vv && !d.classList.contains('aside')) { vv.addEventListener('resize', up); vv.addEventListener('scroll', up); d.addEventListener('close', () => { vv.removeEventListener('resize', up); vv.removeEventListener('scroll', up); }); }
  }
  // The answer of the AI, or nothing. It gets the question and what was said before, never who is asking
  async function fromAI(q) {
    try {
      const said = talk.slice(-7, -1).filter(m => m.me || m.say).map(m => ({ from: m.me ? 'visitor' : 'assistant', text: (m.me || m.say).slice(0, 600) }));
      const late = new Promise(r => setTimeout(r, 20000)), { data } = await Promise.race([sb.functions.invoke('help-chat', { body: { question: q, said } }), late.then(() => ({}))]);
      return data && typeof data.text === 'string' && data.text ? { text: data.text, articles: Array.isArray(data.articles) ? data.articles : [] } : null;
    } catch { return null; }
  }
  window.siteHelp = { open, search, answer, load };

  // ---------- The pages in /help ----------
  const main = document.querySelector('main.hc'); if (!main) return;
  document.addEventListener('click', e => { if (e.target.closest('[data-help-ask]')) open(); });
  const found = document.getElementById('found'), all = document.getElementById('all'), field = document.getElementById('hq'); if (!found || !field) return;
  const names = Object.fromEntries(HELP.groups.map(g => [g.k, g.n]));
  function show(q) {
    q = q.trim(); found.hidden = !q; all.hidden = !!q; if (!q) return;
    const r = search(q), best = r.length ? r.filter(x => x.score > r[0].score * .22).slice(0, 15) : [];
    found.innerHTML = best.length ? `<h2 class="cv-h3">${best.length === 1 ? 'One article' : best.length + ' articles'} for “${esc(q)}”</h2><ul class="hc-res">${best.map(x => `<li><a href="help/${x.a.s}"><b>${esc(x.a.t)}</b><span>${esc(x.a.a)}</span><small>${esc(names[x.a.g])}</small></a></li>`).join('')}</ul><a class="cv-link" href="help/" data-all>Show all articles</a>`
      : `<div class="hc-none"><h2 class="cv-h3">Nothing found for “${esc(q)}”</h2><p>Try fewer or other words, or write to ${linked(MAIL)}.</p><a class="cv-link" href="help/" data-all>Show all articles</a></div>`;
  }
  const PATH = location.pathname, put = q => history.replaceState(history.state, '', PATH + (q.trim() ? '?q=' + encodeURIComponent(q.trim()) : ''));
  let wait = 0;
  field.addEventListener('input', () => { show(field.value); clearTimeout(wait); wait = setTimeout(() => put(field.value), 400); });
  field.form.addEventListener('submit', e => { e.preventDefault(); clearTimeout(wait); show(field.value); put(field.value); if (matchMedia('(pointer:coarse)').matches) field.blur(); if (!found.hidden) found.scrollIntoView({ block: 'nearest' }); });
  found.addEventListener('click', e => { if (!e.target.closest('[data-all]') || e.ctrlKey || e.metaKey) return; e.preventDefault(); field.value = ''; show(''); put(''); field.focus(); });
  // A topic card while results are shown, and the Back button
  const start = () => { const q = new URLSearchParams(location.search).get('q') || ''; field.value = q.slice(0, 200); show(field.value); };
  addEventListener('pageshow', e => { if (e.persisted) start(); }); start();
})();
