// Chess Is A Vibe: the Opening Explorer, one component used by explorer.html, analysis.html and course.html.
// Shows what was played in a position in real games, from the Lichess Opening Explorer. Needs auth.js and board.js.
//
//   const xp = new OpeningExplorer(element, { Chess, onMove, ... });
//   xp.update({ start: FEN, path: [{ san, uci, fen }, …] });   // on every position change
//   xp.setActive(true | false);                                // a hidden panel asks for nothing
//
// Requests go to our own server (supabase/functions/opening-explorer), which holds the Lichess token and a shared
// cache. Master games need no token, so if that server is missing or down they're read from Lichess directly.
(() => {
  const SERVER = SUPABASE_URL + '/functions/v1/opening-explorer';
  const LICHESS = 'https://explorer.lichess.org';
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const keyOf = fen => fen.split(' ').slice(0, 4).join(' ');   // the same position by any move order has the same key
  const num = n => Number(n || 0).toLocaleString('en-US');
  const short = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e5 ? Math.round(n / 1e3) + 'k' : num(n);   // the exact number is in the tooltip and read aloud
  const pct = (a, b) => b ? a / b * 100 : 0;
  const pctText = v => v > 0 && v < 0.1 ? '<0.1%' : (v < 10 ? v.toFixed(1) : Math.round(v)) + '%';
  const esc = s => escapeHTML(s);
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v && typeof v === 'object' ? v : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } }
  };

  // ================= Data: requests, cache, limits =================
  class XpError extends Error { constructor(code, retryAfter) { super(code); this.code = code; this.retryAfter = retryAfter || 0; } }
  const aborted = () => new DOMException('No longer needed', 'AbortError');

  // Answers are kept for an hour at most, by position and filters, and survive moving to another page of the site.
  // Our server says how long each one may be reused, so nothing here is ever older than its 24 hours
  const cache = (() => {
    const KEEP = 60, HOUR = 3600, NAME = 'xpCache';
    let m; try { m = new Map(JSON.parse(sessionStorage.getItem(NAME)) || []); } catch { m = new Map(); }
    let timer;
    return {
      get(k) { const e = m.get(k); if (!e) return null; if (!(e.until > Date.now())) { m.delete(k); return null; } return e.v; },
      left(k) { const e = m.get(k); return e ? Math.max(0, e.until - Date.now()) : 0; },
      set(k, v, seconds = HOUR) {
        m.delete(k); m.set(k, { until: Date.now() + Math.min(HOUR, seconds) * 1000, v });
        while (m.size > 300) m.delete(m.keys().next().value);
        clearTimeout(timer); timer = setTimeout(() => { try { sessionStorage.setItem(NAME, JSON.stringify([...m].slice(-KEEP))); } catch {} }, 500);
      }
    };
  })();

  // After "too many requests" nothing is asked until the pause is over, on any page
  const pause = {
    left() { let t = 0; try { t = +sessionStorage.getItem('xpPause') || 0; } catch {} return Math.max(0, Math.ceil((t - Date.now()) / 1000)); },
    start(seconds) { try { sessionStorage.setItem('xpPause', Date.now() + seconds * 1000); } catch {} }
  };
  // Remember for ten minutes that our server isn't there, so master games don't ask it every time
  let missingAt = 0; try { missingAt = +sessionStorage.getItem('xpNoServer') || 0; } catch {}
  const serverMissing = () => Date.now() - missingAt < 600e3;
  const markMissing = () => { missingAt = Date.now(); try { sessionStorage.setItem('xpNoServer', missingAt); } catch {} };

  async function get(url, signal) {
    await FairPlay.clear();   // no statistics during a live game (guard.js); our server refuses them as well
    // Members say who they are, so that the server can check that
    const { data: { session } } = url.startsWith(SERVER) ? await sb.auth.getSession() : { data: {} };
    const ctl = new AbortController(), stop = () => ctl.abort(), timer = setTimeout(stop, 25000);
    if (signal.aborted) throw aborted();
    signal.addEventListener('abort', stop, { once: true });
    try {
      const r = await fetch(url, { headers: session ? { Authorization: 'Bearer ' + session.access_token } : {}, signal: ctl.signal, cache: 'no-store', referrerPolicy: 'strict-origin-when-cross-origin' });
      return { status: r.status, ok: r.ok, wait: +(r.headers.get('Retry-After') || 0) || 0, fresh: +(r.headers.get('X-Fresh-For') || 0) || undefined, text: await r.text() };
    } catch { if (signal.aborted) throw aborted(); throw new XpError('network'); }
    finally { clearTimeout(timer); signal.removeEventListener('abort', stop); }
  }
  // Directly from Lichess: one request at a time, as they ask
  let line = Promise.resolve();
  function direct(url, signal) {
    const mine = line.then(async () => {
      if (signal.aborted) throw aborted();
      if (pause.left()) throw new XpError('rate_limited', pause.left());
      const r = await get(url, signal);
      if (r.status === 429) { pause.start(Math.max(60, r.wait)); throw new XpError('rate_limited', pause.left()); }
      if (!r.ok) throw new XpError(r.status === 404 ? 'not_found' : r.status === 400 ? 'bad_request' : r.status === 401 ? 'not_configured' : 'upstream');
      return r.text;
    });
    line = mine.catch(() => {});
    return mine;
  }
  // Our server first; `fallback` is the public Lichess address, for what needs no token
  async function ask(query, fallback, signal) {
    if (pause.left()) throw new XpError('rate_limited', pause.left());
    let problem = new XpError('not_configured');
    if (!fallback || !serverMissing()) {
      try {
        const r = await get(SERVER + '?' + query, signal);
        let body = null; try { body = JSON.parse(r.text); } catch {}
        if (r.ok && body) return { body, fresh: r.fresh };
        if (!body || typeof body.error !== 'string') { if (r.status === 404 || r.status === 401) markMissing(); else problem = new XpError('upstream'); }
        else {
          problem = new XpError(body.error, body.retryAfter);
          if (body.error === 'rate_limited') { pause.start(Math.max(5, body.retryAfter || 60)); throw problem; }
          if (body.error === 'live_game') { FairPlay.check(); throw problem; }
          if (body.error === 'bad_request' || body.error === 'not_found') throw problem;
        }
      } catch (e) {
        if (e.name === 'AbortError' || ['rate_limited', 'bad_request', 'not_found', 'live_game'].includes(e.code)) throw e;
        problem = e.code ? e : new XpError('upstream');
      }
    }
    if (!fallback) throw problem;
    return { body: fallback.read(await direct(fallback.url, signal)) };
  }
  // The same question asked twice at once goes out once. It is cancelled when nobody waits for it any more
  const flying = new Map();
  function shared(key, run, signal) {
    let f = flying.get(key);
    if (!f) {
      const ctl = new AbortController();
      f = { ctl, n: 0, p: run(ctl.signal) };
      flying.set(key, f);
      const done = () => { if (flying.get(key) === f) flying.delete(key); };
      f.p.then(done, done);
    }
    f.n++;
    return new Promise((ok, no) => {
      const off = () => { if (--f.n === 0) { f.ctl.abort(); if (flying.get(key) === f) flying.delete(key); } no(aborted()); };
      if (signal.aborted) return off();
      signal.addEventListener('abort', off, { once: true });
      f.p.then(v => { signal.removeEventListener('abort', off); ok(v); }, e => { signal.removeEventListener('abort', off); no(e); });
    });
  }
  const json = t => { try { return JSON.parse(t); } catch { throw new XpError('upstream'); } };
  async function fetchStats(query, signal) {
    const hit = cache.get(query); if (hit) return hit;
    const p = new URLSearchParams(query);
    let fallback = null;
    if (p.get('db') === 'masters') { p.delete('db'); p.set('moves', '30'); p.set('topGames', '8'); fallback = { url: `${LICHESS}/masters?${p}`, read: json }; }
    return shared(query, async s => { const { body, fresh } = await ask(query, fallback, s); if (!body.partial) cache.set(query, body, fresh); return body; }, signal);
  }
  // A game's PGN. ref: "masters:<id>" or "lichess:<id>"
  async function loadGame(ref, signal = new AbortController().signal) {
    const m = /^(masters|lichess):([A-Za-z0-9]{8})$/.exec(ref); if (!m) throw new XpError('bad_request');
    const key = 'pgn=' + ref, hit = cache.get(key); if (hit) return hit;
    const url = m[1] === 'masters' ? `${LICHESS}/masters/pgn/${m[2]}` : `https://lichess.org/game/export/${m[2]}?evals=false&clocks=false`;
    return shared(key, async s => {
      const { body: { pgn } } = await ask('pgn=' + encodeURIComponent(ref), { url, read: t => ({ pgn: t }) }, s);
      if (!/^\s*\[/.test(pgn || '')) throw new XpError('upstream');
      cache.set(key, pgn); return pgn;
    }, signal);
  }

  // Opening names by position, from the free CC0 list, so every move order to a position gives the same name.
  // The list has moves, not positions: they're played out once per visit, in small steps that don't hold up the page.
  // calm: take only a small share of the computer (on the analysis board the engine, the board and the sounds come first);
  // until the list is ready, OpeningExplorer.nameOf(moves) already knows the names of lines in their usual move order.
  let names = null, hurry = false, byMove = null;
  const nameOf = sans => { let at = byMove, open = null; for (const s of sans) { at = at && at.kids.get(s); if (!at) break; open = at.open || open; } return open; };
  function openingNames(Chess, calm, first) {
    if (!calm) hurry = true;
    return names || (names = (async () => {
      try { const kept = JSON.parse(sessionStorage.getItem('xpNames')); if (Array.isArray(kept) && kept.length) return new Map(kept); } catch {}
      await FairPlay.clear();
        const texts = await Promise.all([...'abcde'].map(l => fetch(`https://cdn.jsdelivr.net/gh/lichess-org/chess-openings@master/${l}.tsv`).then(r => { if (!r.ok) throw new Error(); return r.text(); })));
      const tree = { kids: new Map() };   // shared first moves are played only once
      for (const t of texts) for (const ln of t.split('\n').slice(1)) {
        const [eco, name, pgn] = ln.split('\t'); if (!name || !pgn) continue;
        let at = tree; for (const s of pgn.trim().split(/\s+/)) if (!/^\d/.test(s)) { if (!at.kids.has(s)) at.kids.set(s, { kids: new Map() }); at = at.kids.get(s); }
        at.open = { eco, name: name.trim() };
      }
      byMove = tree; if (first) first();
      const out = new Map(), c = new Chess(); let slice = performance.now();
      const walk = async node => {
        if (node.open) out.set(keyOf(c.fen()), node.open);
        for (const [s, k] of node.kids) {
          if (performance.now() - slice > (hurry ? 10 : 6)) { await new Promise(r => setTimeout(r, hurry ? 4 : 30)); slice = performance.now(); }
          c.move(s); await walk(k); c.undo();
        }
      };
      await walk(tree);
      try { sessionStorage.setItem('xpNames', JSON.stringify([...out])); } catch {}
      return out;
    })().catch(() => { names = null; return new Map(); }));
  }

  // ================= Repertoire: positions, moves and lines a member keeps, for White and for Black =================
  // localStorage "repertoire" (follows a member to every device, see SYNC_KEYS in auth.js):
  //   { "<side>|<kind>|<what>": { s: 'w'|'b', k: 'position'|'move'|'line', f: start FEN (only if not the normal one), m: 'e4 c5 …', n: name, t: saved at } }
  //   A removed entry stays as { x: 1, t } for a while, so other devices learn about it.
  const Repertoire = {
    KEY: 'repertoire', MAX: 500,
    read() { return store.get(this.KEY, {}); },
    list(side) { return Object.entries(this.read()).filter(([, e]) => !e.x && e.s === side).map(([id, e]) => ({ id, ...e })).sort((a, b) => b.t - a.t); },
    id(side, kind, start, path) {
      const last = path[path.length - 1], before = path.length > 1 ? path[path.length - 2].fen : start;
      const what = kind === 'position' ? keyOf(last ? last.fen : start) : kind === 'move' ? keyOf(before) + ' ' + last.uci : keyOf(start) + ' ' + path.map(n => n.uci).join(' ');
      return side + '|' + kind + '|' + what;
    },
    has(id) { const e = this.read()[id]; return !!e && !e.x; },
    add(side, kind, start, path, name) {
      const all = this.read();
      if (Object.values(all).filter(e => !e.x).length >= this.MAX) return 'full';
      all[this.id(side, kind, start, path)] = { s: side, k: kind, ...(start !== START ? { f: start } : {}), m: path.map(n => n.san).join(' '), n: String(name || '').slice(0, 80), t: Date.now() };
      return store.set(this.KEY, all) ? 'ok' : 'full';
    },
    remove(id) {
      const all = this.read(); all[id] = { x: 1, t: Date.now() };
      const old = Object.entries(all).filter(([, e]) => e.x).sort((a, b) => b[1].t - a[1].t).slice(300); old.forEach(([k]) => delete all[k]);
      store.set(this.KEY, all);
    },
    // Which moves are saved, by position: "position move" → 'move' (saved itself) or 'line' (part of a saved line)
    marks(side, Chess) {
      const raw = localStorage.getItem(this.KEY) || '';
      if (!this._c || this._c.raw !== raw) this._c = { raw, w: null, b: null };
      if (this._c[side]) return this._c[side];
      const out = new Map();
      for (const e of this.list(side)) {
        if (e.k === 'position') continue;
        try {
          const c = new Chess(e.f || START), sans = e.m.split(' ').filter(Boolean);
          sans.forEach((s, i) => {
            const k = keyOf(c.fen()), mv = c.move(s), id = k + ' ' + mv.from + mv.to + (mv.promotion || '');
            if (e.k === 'line') { if (!out.has(id)) out.set(id, 'line'); } else if (i === sans.length - 1) out.set(id, 'move');
          });
        } catch { /* a damaged entry marks nothing */ }
      }
      return this._c[side] = out;
    }
  };

  // ================= Filters =================
  const SPEEDS = [['bullet', 'Bullet'], ['blitz', 'Blitz'], ['rapid', 'Rapid'], ['classical', 'Classical']];
  const RATINGS = [['0', 'Under 1000'], ['1000', '1000'], ['1200', '1200'], ['1400', '1400'], ['1600', '1600'], ['1800', '1800'], ['2000', '2000'], ['2200', '2200'], ['2500', '2500+']];
  const MODES = [['rated', 'Rated'], ['casual', 'Casual']];
  const ids = l => l.map(x => x[0]);
  const defaults = () => ({
    src: 'masters', sort: 'games', dir: -1, side: 'w', eng: false,
    lichess: { speeds: ids(SPEEDS), ratings: ids(RATINGS), since: '', until: '' },
    masters: { since: '', until: '' },
    player: { player: '', color: 'white', speeds: ids(SPEEDS), modes: ids(MODES), since: '', until: '' }
  });
  const SOURCES = [['lichess', 'Online'], ['masters', 'Masters'], ['player', 'Player']];
  const SOURCE_TEXT = { lichess: 'Rated games played online at lichess.org', masters: 'Over-the-board games by players rated 2200 and up, since 1952', player: 'One player\'s games at lichess.org' };
  const SORTS = ['san', 'games', 'white', 'draws', 'black', 'rating'];
  function readPrefs() {
    const d = defaults(), s = store.get('explorerPrefs', {});
    const only = (v, known) => { const l = Array.isArray(v) ? known.filter(x => v.includes(x)) : []; return l.length ? l : known; };
    const date = (v, re) => typeof v === 'string' && re.test(v) ? v : '';
    const L = s.lichess || {}, M = s.masters || {}, P = s.player || {}, MONTH = /^\d{4}-\d\d$/, YEAR = /^\d{4}$/;
    return {
      src: SOURCES.some(x => x[0] === s.src) ? s.src : d.src, sort: SORTS.includes(s.sort) ? s.sort : d.sort, dir: s.dir === 1 ? 1 : -1, side: s.side === 'b' ? 'b' : 'w', eng: s.eng === true,
      lichess: { speeds: only(L.speeds, d.lichess.speeds), ratings: only(L.ratings, d.lichess.ratings), since: date(L.since, MONTH), until: date(L.until, MONTH) },
      masters: { since: date(M.since, YEAR), until: date(M.until, YEAR) },
      player: { player: typeof P.player === 'string' ? P.player.slice(0, 30) : '', color: P.color === 'black' ? 'black' : 'white', speeds: only(P.speeds, d.player.speeds), modes: only(P.modes, d.player.modes), since: date(P.since, MONTH), until: date(P.until, MONTH) }
    };
  }
  // The question for the server, always written the same way so it can also be the cache key
  function queryFor(prefs, fen) {
    const f = prefs[prefs.src], q = new URLSearchParams({ db: prefs.src, fen: keyOf(fen) + ' 0 1' });
    if (prefs.src === 'player') { q.set('player', f.player.toLowerCase()); q.set('color', f.color); if (f.modes.length === 1) q.set('modes', f.modes[0]); }
    if (f.speeds) q.set('speeds', f.speeds.join(','));
    if (f.ratings && f.ratings.length < RATINGS.length) q.set('ratings', f.ratings.join(','));
    if (f.since) q.set('since', f.since); if (f.until) q.set('until', f.until);
    return q.toString();
  }

  const IC = {
    filter: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>',
    chip: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/></svg>',
    book: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5h11a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h11"/></svg>'
  };
  const spanChips = (name, list, on) => `<div class="xp-chips" role="group" aria-label="${name}">${list.map(([v, t]) => `<button type="button" data-chip="${v}" aria-pressed="${on.includes(v)}">${t}</button>`).join('')}</div>`;

  // ================= The component =================
  class OpeningExplorer {
    // opts: Chess (chess.js class), onMove({from,to,promotion}), onHover(uci|null), onGame(pgn, ply) plays an example game on this
    // board, onOpen({start, moves}) opens a saved line, engine: true to offer its own Stockfish pick, newTab: links leave this page open
    constructor(el, opts) {
      this.el = el; this.o = opts; this.p = readPrefs();
      this.pos = { start: START, path: [] };
      this.active = opts.active !== false; this.data = null; this.dataKey = ''; this.named = new Map(); this.eng = null; this.openGame = null;
      el.classList.add('xp');
      el.innerHTML = `
        <div class="xp-top">
          <div class="xp-seg" role="group" aria-label="Games to search">${SOURCES.map(([v, t]) => `<button type="button" data-src="${v}">${t}</button>`).join('')}</div>
          <button type="button" class="xp-fbtn" data-a="filters" aria-expanded="false">${IC.filter}<span>Filters</span><i class="xp-fcount" hidden></i></button>
        </div>
        <p class="xp-srctext"></p>
        <div class="xp-filters" hidden></div>
        <div class="xp-head"><div class="xp-name"></div><div class="xp-line"></div><div class="xp-total" aria-live="polite"></div></div>
        <div class="xp-eng" hidden></div>
        <div class="xp-body"></div>
        <div class="xp-games"></div>
        <details class="xp-rep"><summary>${IC.book}<b>My repertoire</b><span class="xp-repn"></span></summary><div class="xp-repb"></div></details>
        <p class="xp-foot">Statistics and games: <a href="https://lichess.org" target="_blank" rel="noopener">lichess.org</a> <a href="https://lichess.org/api#tag/Opening-Explorer" target="_blank" rel="noopener">Opening Explorer</a>. Lichess publishes its online games as <a href="https://database.lichess.org" target="_blank" rel="noopener">open data</a> (CC0). Opening names: <a href="https://github.com/lichess-org/chess-openings" target="_blank" rel="noopener">lichess-org/chess-openings</a> (CC0). Not affiliated with Lichess.</p>
        <div class="xp-toast" role="status"></div>`;
      const q = s => el.querySelector(s);
      this.ui = { filters: q('.xp-filters'), fbtn: q('.xp-fbtn'), fcount: q('.xp-fcount'), text: q('.xp-srctext'), name: q('.xp-name'), line: q('.xp-line'), total: q('.xp-total'), eng: q('.xp-eng'), body: q('.xp-body'), games: q('.xp-games'), rep: q('.xp-rep'), repb: q('.xp-repb'), repn: q('.xp-repn'), toast: q('.xp-toast') };
      el.addEventListener('click', e => this.click(e));
      el.addEventListener('change', e => this.change(e));
      el.addEventListener('input', e => { if (e.target.dataset.f === 'player') { clearTimeout(this.typing); this.typing = setTimeout(() => this.change(e), 700); } });
      if (opts.onHover) {
        const over = e => { const r = e.target.closest('tr[data-uci]'), u = r ? r.dataset.uci : null; if (u !== this.hover) { this.hover = u; opts.onHover(u); } };
        this.ui.body.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') over(e); });
        this.ui.body.addEventListener('pointerleave', () => { if (this.hover) { this.hover = null; opts.onHover(null); } });
      }
      addEventListener('accountsync', e => {   // changed on another device
        const d = e.detail || [];
        if (d.includes('explorerPrefs')) { this.p = readPrefs(); this.drawFilters(); this.refresh(); }
        if (d.includes('repertoire')) { this.drawTable(); this.drawRep(); }
      });
      addEventListener('storage', e => { if (e.key === 'repertoire') { this.drawTable(); this.drawRep(); } });
      addEventListener('online', () => { if (this.error === 'network') this.refresh(); });
      document.addEventListener('visibilitychange', () => this.renew());
      this.drawFilters(); this.drawHead(); this.drawRep(); this.drawEngine();
    }
    get fen() { const p = this.pos.path; return p.length ? p[p.length - 1].fen : this.pos.start; }
    save() { store.set('explorerPrefs', this.p); }
    toast(t) { const el = this.ui.toast; el.textContent = t; el.classList.add('show'); clearTimeout(this.tt); this.tt = setTimeout(() => el.classList.remove('show'), 2200); }
    fig(san) {
      if (this.o.fig) return this.o.fig(san);
      return localStorage.getItem('notation') !== 'letter' && 'NBRQK'.includes(san[0]) ? pieceImg('w' + san[0], 'rv-fig') + esc(san.slice(1)) : esc(san);
    }

    // ---------- What the page calls ----------
    update({ start, path }) {
      const old = this.fen;
      this.pos = { start: start || START, path: path || [] };
      this.hover = null;
      if (keyOf(old) !== keyOf(this.fen)) this.openGame = null;
      if (!this.active) return;
      this.drawHead(); this.drawRep(); this.refresh(); this.runEngine();
    }
    setActive(on) {
      if (this.active === on) return;
      this.active = on;
      if (on) { this.drawHead(); this.drawRep(); this.refresh(); this.runEngine(); }
      else { this.cancel(); this.stopEngine(); }
    }
    // The page's own engine found a best move (analysis board)
    setEngine(e) { this.eng = e; if (this.active) { this.drawEngine(); this.markEngine(); } }

    // ---------- Asking for statistics ----------
    cancel() { clearTimeout(this.wait); clearTimeout(this.again); clearTimeout(this.old); clearInterval(this.count); if (this.ctl) this.ctl.abort(); this.ctl = null; }
    problemBefore() {
      const f = this.p[this.p.src];
      if (this.p.src === 'player' && !f.player) return 'need_player';
      if (this.p.src === 'player' && !/^[A-Za-z0-9][A-Za-z0-9_-]{1,29}$/.test(f.player)) return 'bad_player';
      if (f.since && f.until && f.since > f.until) return 'dates';
      return null;
    }
    refresh(polls = 0) {
      this.cancel();
      if (!this.active) return;
      const bad = this.problemBefore();
      if (bad) return this.fail(bad);
      const key = queryFor(this.p, this.fen), hit = cache.get(key);
      if (hit) return this.show(key, hit);
      if (!polls) this.loading();
      const ctl = this.ctl = new AbortController();
      // Wait a moment: stepping quickly through a game asks only for the position you stop at
      this.wait = setTimeout(async () => {
        try {
          const d = await fetchStats(key, ctl.signal);
          if (ctl.signal.aborted) return;
          this.show(key, d);
          if (d.partial && polls < 20) this.again = setTimeout(() => this.refresh(polls + 1), 5000);
        } catch (e) { if (!ctl.signal.aborted && e.name !== 'AbortError') this.fail(e.code || 'upstream', e.retryAfter); }
      }, polls ? 0 : 240);
    }
    // A page left open gets new numbers by itself when the ones on screen run out (a hidden page: when you come back)
    renew() { if (!document.hidden && this.active && this.data && !this.data.partial && !this.error && !cache.left(this.dataKey)) this.refresh(1); }
    loading() {
      this.error = null; this.el.setAttribute('aria-busy', 'true');
      this.ui.total.textContent = 'Loading…';
      this.ui.games.innerHTML = '';
      if (this.data) this.ui.body.classList.add('stale');   // the old numbers stay, dimmed and not clickable, so the panel doesn't jump
      else this.ui.body.innerHTML = `<div class="xp-skel" aria-hidden="true">${'<i></i>'.repeat(6)}</div>`;
    }
    show(key, d) {
      this.error = null; this.el.removeAttribute('aria-busy'); this.ui.body.classList.remove('stale');
      this.data = d; this.dataKey = key;
      clearTimeout(this.old); if (!d.partial) this.old = setTimeout(() => this.renew(), cache.left(key) + 1000);
      const k = keyOf(this.fen);
      if (d.opening) this.named.set(k, d.opening);
      for (const m of d.moves || []) if (m.opening) this.named.set(k + ' ' + m.uci, m.opening);
      this.drawHead(); this.drawTable(); this.drawGames();
    }
    fail(code, wait) {
      this.error = code; this.data = null; this.el.removeAttribute('aria-busy'); this.ui.body.classList.remove('stale');
      this.ui.total.textContent = ''; this.ui.games.innerHTML = '';
      const src = this.p.src, masters = src !== 'masters' ? '<button type="button" class="btn small" data-a="masters">Show master games</button>' : '';
      const retry = '<button type="button" class="btn small ghost" data-a="retry">Try again</button>';
      const what = src === 'player' ? 'Player games' : 'Online games';
      const T = {
        need_player: ['Whose games?', 'Type a lichess.org username above to see what they play in this position.', ''],
        bad_player: ['Check the username', 'A Lichess username has 2 to 30 letters, numbers, _ or -.', ''],
        dates: ['Check the dates', 'The start date is after the end date.', '<button type="button" class="btn small ghost" data-a="reset">Reset filters</button>'],
        not_configured: [`${what} aren't connected yet`, 'Lichess only gives these statistics to sites with an access key, and this site\'s key hasn\'t been added yet. Master games work now.', masters],
        auth: [`${what} are off for now`, 'Lichess didn\'t accept this site\'s access key. Master games still work.', masters + retry],
        not_found: ['Nothing found', src === 'player' ? 'Lichess has no player with that username.' : 'Lichess has nothing for this search.', ''],
        rate_limited: ['Taking a short break', '<span class="xp-wait"></span>', ''],
        busy: ['Lichess is busy', src === 'player' ? 'It\'s still collecting this player\'s games. Try again in a moment.' : 'Try again in a moment.', retry],
        network: [navigator.onLine === false ? 'You\'re offline' : 'No connection to the statistics', 'Check your internet connection. The board keeps working.', retry],
        bad_request: ['This search didn\'t work', 'Lichess didn\'t accept this position or these filters.', '<button type="button" class="btn small ghost" data-a="reset">Reset filters</button>']
      }[code] || ['Statistics aren\'t available right now', 'Something went wrong on the way to Lichess. The board keeps working.', retry];
      this.ui.body.innerHTML = `<div class="xp-note" role="status"><b>${T[0]}</b><p>${T[1]}</p>${T[2] ? `<div class="xp-acts">${T[2]}</div>` : ''}</div>`;
      if (code === 'rate_limited') {
        const end = Date.now() + Math.max(1, wait || 60) * 1000, el = this.ui.body.querySelector('.xp-wait');
        const tick = () => { const s = Math.ceil((end - Date.now()) / 1000); if (s <= 0) return this.refresh(); el.textContent = `Lichess limits how often its statistics can be asked for. This continues by itself in ${s} second${s === 1 ? '' : 's'}.`; };
        tick(); this.count = setInterval(tick, 1000);
      }
    }

    // ---------- Drawing ----------
    lineText() {
      const p0 = this.pos.start.split(' '), base = (Math.max(1, +p0[5] || 1) - 1) * 2 + (p0[1] === 'b' ? 1 : 0);
      return this.pos.path.map((n, i) => { const p = base + i; return (p % 2 === 0 ? p / 2 + 1 + '. ' : i === 0 ? (p + 1) / 2 + '... ' : '') + n.san; }).join(' ');
    }
    // The name of this position, or the last named position on the way here
    opening() {
      const { start, path } = this.pos;
      for (let i = path.length; i >= 0; i--) {
        const fen = i ? path[i - 1].fen : start, before = i > 1 ? path[i - 2].fen : start;
        const hit = this.named.get(keyOf(fen)) || (i && this.named.get(keyOf(before) + ' ' + path[i - 1].uci)) || (this.names && this.names.get(keyOf(fen)));
        if (hit) return { ...hit, exact: i === path.length };
      }
      return null;
    }
    drawHead() {
      if (!this.names && !this.asked) { this.asked = true; openingNames(this.o.Chess).then(m => { this.names = m; this.drawHead(); }); }
      const o = this.opening(), n = this.pos.path.length;
      this.ui.name.innerHTML = o ? `<span class="xp-eco">${esc(o.eco)}</span><b>${esc(o.name)}</b>${o.exact ? '' : '<small title="This exact position has no name of its own">last named</small>'}`
        : `<b>${n ? 'Unnamed position' : keyOf(this.pos.start) === keyOf(START) ? 'Starting position' : 'Custom position'}</b>`;
      const t = this.lineText(); this.ui.line.textContent = t; this.ui.line.title = t; this.ui.line.hidden = !t;
    }
    rows() {
      const d = this.data, total = d.white + d.draws + d.black;
      const rows = (d.moves || []).map(m => { const games = m.white + m.draws + m.black; return { ...m, games, share: pct(games, total), w: pct(m.white, games), d: pct(m.draws, games), b: pct(m.black, games), rating: m.averageRating || m.averageOpponentRating || 0 }; }).filter(m => m.games);
      const by = { san: m => m.san, games: m => m.games, white: m => m.w, draws: m => m.d, black: m => m.b, rating: m => m.rating }[this.p.sort];
      return rows.sort((a, b) => { const x = by(a), y = by(b), c = typeof x === 'string' ? x.localeCompare(y) : x - y; return c * this.p.dir || b.games - a.games; });
    }
    bar(w, d, b, games) {
      const seg = (c, v) => v > 0 ? `<i class="${c}" style="flex-grow:${v.toFixed(3)}"></i>` : '';
      return `<span class="xp-bar" title="White wins ${w.toFixed(1)}%, draws ${d.toFixed(1)}%, Black wins ${b.toFixed(1)}% of ${num(games)} games" aria-hidden="true">${seg('w', w)}${seg('d', d)}${seg('b', b)}</span>
        <span class="xp-wdb"><span>${pctText(w)}</span><span>${pctText(d)}</span><span>${pctText(b)}</span></span>`;
    }
    drawTable() {
      const d = this.data; if (!d || this.error) return;
      const total = d.white + d.draws + d.black, side = this.p.side, marks = Repertoire.marks(side, this.o.Chess), key = keyOf(this.fen);
      const partial = d.partial ? `<div class="xp-partial" role="status"><i></i>Lichess is still collecting this player's games${d.queuePosition ? ` (place ${num(d.queuePosition)} in the queue)` : ''}. The numbers update by themselves.</div>` : '';
      this.ui.total.innerHTML = `<b>${num(total)}</b> game${total === 1 ? '' : 's'} reached this position`;
      if (!total) {
        let over = false; try { over = new this.o.Chess(this.fen).isGameOver(); } catch {}
        this.ui.body.innerHTML = partial || `<div class="xp-note"><b>${over ? 'The game is over here' : 'No games here'}</b><p>${over ? 'There are no moves left to look up.' : 'No game in this selection reached this position. Try other filters or another source, or go back a move.'}</p>${over ? '' : '<div class="xp-acts"><button type="button" class="btn small ghost" data-a="reset">Reset filters</button></div>'}</div>`;
        return;
      }
      const th = (k, t, title, cls = '') => `<button type="button" class="${cls}${this.p.sort === k ? ' by' : ''}" data-sort="${k}" title="Sort by ${title}">${t}<i aria-hidden="true">${this.p.sort === k ? (this.p.dir < 0 ? '▾' : '▴') : ''}</i></button>`;
      const aria = (...ks) => ks.includes(this.p.sort) ? ` aria-sort="${this.p.dir < 0 ? 'descending' : 'ascending'}"` : '';
      const ratingName = this.p.src === 'player' ? 'average rating of the opponents' : 'average rating of the players';
      const rows = this.rows(), sideName = side === 'w' ? 'White' : 'Black';
      this.ui.body.innerHTML = partial + (rows.length ? `<table class="xp-table"><caption><b>What people play here</b>, counted in real games. This is what they choose, not what an engine recommends.</caption>
        <thead><tr><th${aria('san')}>${th('san', 'Move', 'move')}</th><th${aria('games')} class="n">${th('games', 'Games', 'number of games')}</th>
          <th${aria('white', 'draws', 'black')} class="xp-res"><span>${th('white', 'W<em>hite</em>', 'White wins', 'w')}${th('draws', 'D<em>raw</em>', 'draws', 'd')}${th('black', 'B<em>lack</em>', 'Black wins', 'b')}</span></th>
          <th${aria('rating')} class="n">${th('rating', this.p.src === 'player' ? 'Opp.' : 'Avg.', ratingName)}</th><th><span class="xp-sr">Repertoire</span></th></tr></thead>
        <tbody>${rows.map(m => {
          const mark = marks.get(key + ' ' + m.uci);
          const tip = m.performance ? ` title="Performance rating ${m.performance}"` : '';
          return `<tr data-uci="${esc(m.uci)}"><td><button type="button" class="xp-mv" data-play="${esc(m.uci)}" aria-label="Play ${esc(m.san)}: ${num(m.games)} games, White ${pctText(m.w)}, draw ${pctText(m.d)}, Black ${pctText(m.b)}">${this.fig(m.san)}</button><span class="xp-sf" title="Stockfish's pick" hidden>${IC.chip}</span></td>
            <td class="n"><span class="xp-games-n"><small>${pctText(m.share)}</small>${short(m.games)}</span><span class="xp-pop" title="${num(m.games)} games: ${pctText(m.share)} of all games here"><i style="width:${m.share.toFixed(1)}%"></i></span></td><td>${this.bar(m.w, m.d, m.b, m.games)}</td><td class="n"${tip}>${m.rating || '–'}</td>
            <td><button type="button" class="xp-save${mark ? ' on' : ''}" data-rep="${esc(m.uci)}" title="${mark === 'line' ? `Part of a line in your ${sideName} repertoire` : mark ? `Remove from your ${sideName} repertoire` : `Save to your ${sideName} repertoire`}" aria-label="${mark ? 'In' : 'Save to'} your ${sideName} repertoire: ${esc(m.san)}" aria-pressed="${!!mark}">${mark ? IC.check : IC.plus}</button></td></tr>`;
        }).join('')}</tbody>
        <tfoot><tr><td>All</td><td class="n" title="${num(total)} games">${short(total)}</td><td>${this.bar(pct(d.white, total), pct(d.draws, total), pct(d.black, total), total)}</td><td></td><td></td></tr></tfoot></table>${rows.length >= 30 ? '<p class="xp-small">The 30 most played moves are listed.</p>' : ''}`
        : '<div class="xp-note"><b>No moves after this</b><p>The games that reached this position ended here.</p></div>');
      this.markEngine();
    }

    // ---------- The engine's pick, kept apart from the statistics ----------
    drawEngine() {
      const el = this.ui.eng, own = !!this.o.engine; el.hidden = !own && !this.eng;
      if (el.hidden) return;
      const e = this.eng && keyOf(this.eng.fen) === keyOf(this.fen) ? this.eng : null, on = !own || this.p.eng;
      el.innerHTML = `<div class="xp-engt">${IC.chip}<span><b>Engine's pick</b><small>Calculated by Stockfish on your device, not from games</small></span></div>` +
        (!on ? '' : e && e.uci ? `<button type="button" class="xp-engm" data-play="${esc(e.uci)}" title="Play ${esc(e.san)}">${this.fig(e.san)}<span>${esc(e.text)}</span></button>` : `<span class="xp-think">${e ? esc(e.text) : own ? 'Thinking…' : ''}</span>`) +
        (own ? `<label class="cv-switch" title="Engine on or off"><input type="checkbox" data-f="eng" role="switch" aria-label="Show the engine's pick"${this.p.eng ? ' checked' : ''}></label>` : '');
    }
    markEngine() {
      const e = this.eng && keyOf(this.eng.fen) === keyOf(this.fen) && (!this.o.engine || this.p.eng) ? this.eng.uci : null;
      this.ui.body.querySelectorAll('tr[data-uci]').forEach(r => { r.querySelector('.xp-sf').hidden = r.dataset.uci !== e; });
    }
    runEngine() {
      this.drawEngine();
      if (!this.o.engine || !this.p.eng || !this.active) return;
      const c = new this.o.Chess(this.fen);
      if (c.isGameOver()) { this.next = null; if (this.busy) this.sf.postMessage('stop'); this.eng = { fen: this.fen, uci: null, text: c.isCheckmate() ? 'Checkmate' : 'Draw' }; return this.drawEngine(); }
      if (this.eng && this.eng.fen === this.fen && this.eng.done || this.busy && !this.next && this.sfen === this.fen) return;
      if (!this.sf) {
        try { this.sf = makeStockfish(); } catch { return; }
        this.sf.onmessage = e => this.onEngine(String(e.data || '')); this.sf.postMessage('uci');
      }
      this.next = this.fen;
      if (this.busy) this.sf.postMessage('stop'); else this.startEngine();
    }
    startEngine() { if (!this.next) return; this.sfen = this.next; this.next = null; this.busy = true; this.sf.postMessage('position fen ' + this.sfen); this.sf.postMessage('go movetime 4000'); }
    stopEngine() { this.next = null; if (this.sf && this.busy) this.sf.postMessage('stop'); }
    onEngine(l) {
      if (l.startsWith('bestmove')) { this.busy = false; if (this.next) return this.startEngine(); if (this.eng && this.eng.fen === this.sfen) this.eng.done = true; return; }
      if (this.next || !l.startsWith('info') || !/ pv /.test(l) || / (lower|upper)bound/.test(l)) return;
      const depth = +(l.match(/ depth (\d+)/) || [0, 0])[1]; if (depth < 8) return;
      const s = this.sfen.split(' ')[1] === 'w' ? 1 : -1, cp = l.match(/ score cp (-?\d+)/), mt = l.match(/ score mate (-?\d+)/), uci = l.split(' pv ')[1].split(' ')[0].trim();
      const v = mt ? +mt[1] * s : +(cp ? cp[1] : 0) * s / 100;
      let san; try { san = new this.o.Chess(this.sfen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san; } catch { return; }
      this.setEngine({ fen: this.sfen, uci, san, text: (v > 0 ? '+' : v < 0 ? '−' : '') + (mt ? 'M' + Math.abs(v) : Math.abs(v).toFixed(2)) + ' · depth ' + depth });
    }

    // ---------- Example games ----------
    gameList() {
      const d = this.data || {}, seen = new Set(), out = [];
      for (const [list, tag] of [[d.topGames, this.p.src === 'masters' ? '' : 'Top rated'], [d.recentGames, 'Recent']]) for (const g of list || []) if (!seen.has(g.id)) { seen.add(g.id); out.push({ ...g, tag }); }
      return out;
    }
    drawGames() {
      const list = this.gameList(), d = this.data, total = d ? d.white + d.draws + d.black : 0;
      if (!list.length) { this.ui.games.innerHTML = ''; return; }
      const db = this.p.src === 'masters' ? 'masters' : 'lichess';
      this.ui.games.innerHTML = `<h3>Example games</h3><p class="xp-small">${list.length === total ? `All ${num(total)} matching games.` : `${list.length} samples picked by Lichess, not a full list. The statistics above count all ${num(total)} games.`}</p>
        <ul>${list.map(g => {
          const r = g.winner === 'white' ? '1–0' : g.winner === 'black' ? '0–1' : '½–½', ref = db + ':' + g.id, open = this.openGame === ref;
          const who = (p, c) => `<span class="xp-pl"><i class="${c}"></i>${esc(p && p.name || '?')}<small>${p && p.rating ? p.rating : ''}</small></span>`;
          const meta = [g.month || g.year, g.speed && g.speed[0].toUpperCase() + g.speed.slice(1), g.mode === 'casual' ? 'Casual' : '', g.tag].filter(Boolean).map(esc).join(' · ');
          return `<li${open ? ' class="open"' : ''}><button type="button" class="xp-game" data-game="${ref}" aria-expanded="${open}"><span class="xp-pls">${who(g.white, 'w')}${who(g.black, 'b')}</span><span class="xp-gm"><b>${r}</b><small>${meta}</small></span></button>${open ? '<div class="xp-gd" aria-live="polite">Loading the game…</div>' : ''}</li>`;
        }).join('')}</ul>`;
      if (this.openGame) this.drawGame(this.openGame);
    }
    async drawGame(ref) {
      const box = () => this.openGame === ref && this.ui.games.querySelector('.xp-gd');
      let g;
      try { g = this.readGame(await loadGame(ref), ref); }
      catch (e) {
        const el = box(); if (!el) return;
        el.innerHTML = `${e.code === 'rate_limited' ? `Lichess asked for a short break. Try again in ${e.retryAfter || 60} seconds.` : e.code === 'network' ? 'No connection. The game couldn\'t be loaded.' : 'This game couldn\'t be loaded.'} <button type="button" class="btn small ghost" data-a="regame">Try again</button>`;
        return;
      }
      const el = box(); if (!el) return;
      this.game = g;
      const h = g.h, val = k => h[k] && !/^[?.\-]+$/.test(h[k]) ? h[k] : '';
      const tc = /^(\d+)\+(\d+)$/.exec(val('TimeControl')), site = val('Site');
      const facts = [['Event', val('Event').replace(/https?:\S+/, '').trim()], ['Site', /^https?:/.test(site) ? 'lichess.org' : site], ['Date', (val('Date') || val('UTCDate')).replace(/\.\?\?/g, '').replace(/\./g, '-')], ['Round', val('Round')],
        ['Time control', tc ? `${tc[1] % 60 ? (tc[1] / 60).toFixed(1) : tc[1] / 60}+${tc[2]}` : val('TimeControl')], ['Result', val('Result').replace('1/2-1/2', '½–½').replace('-', '–')], ['Moves', Math.ceil(g.sans.length / 2)]].filter(f => f[1]);
      const nt = this.o.newTab ? ' target="_blank" rel="noopener"' : '', id = ref.split(':')[1];
      el.innerHTML = `<dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><div class="xp-acts">
        ${this.o.onGame ? '<button type="button" class="btn small" data-a="here">Play through it here</button>' : ''}
        <a class="btn small${this.o.onGame ? ' ghost' : ''}" href="analysis?game=${encodeURIComponent(ref)}&ply=${g.ply}"${nt}>Analyze with Stockfish</a>
        <button type="button" class="btn small ghost" data-a="collect">Add to collection</button><button type="button" class="btn small ghost" data-a="pgn">Download PGN</button>
        ${ref.startsWith('lichess:') ? `<a class="btn small ghost" href="https://lichess.org/${id}" target="_blank" rel="noopener">See it on Lichess</a>` : ''}</div><div class="xp-coll" hidden></div>`;
    }
    readGame(pgn, ref) {
      const c = new this.o.Chess(); c.loadPgn(pgn);
      const hist = c.history({ verbose: true }), k = keyOf(this.fen);
      const at = hist.findIndex(m => keyOf(m.after) === k);
      return { ref, pgn, h: c.getHeaders ? c.getHeaders() : c.header(), sans: hist.map(m => m.san), ply: at + 1 };
    }
    async collect() {
      const el = this.ui.games.querySelector('.xp-coll'), g = this.game; if (!el || !g) return;
      if (!el.hidden) { el.hidden = true; return; }
      el.hidden = false; el.textContent = 'Loading your collections…';
      const { data: { session } } = await sb.auth.getSession();
      if (!session) { el.innerHTML = '<a href="account">Log in</a> to add games to your collections. You can download the PGN without an account.'; return; }
      const { data, error } = await sb.from('collections').select('id, name').order('created_at');
      if (error) { el.textContent = 'Couldn\'t load your collections. Please try again.'; return; }
      el.innerHTML = `<select aria-label="Collection">${data.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}<option value="new">New collection…</option></select><input maxlength="40" value="Model games" aria-label="Name of the new collection"${data.length ? ' hidden' : ''}><button type="button" class="btn small" data-a="add">Add</button>`;
    }
    async addToCollection(btn) {
      const el = this.ui.games.querySelector('.xp-coll'), g = this.game, sel = el.querySelector('select'), name = el.querySelector('input').value.trim();
      if (sel.value === 'new' && !name) return this.toast('Give the collection a name');
      btn.disabled = true;
      let id = +sel.value;
      if (sel.value === 'new') {
        const { data, error } = await sb.from('collections').insert({ name, icon: '♞', color: '#ff8c1a' }).select('id').single();
        if (error) { btn.disabled = false; return this.toast('Couldn\'t make the collection: ' + error.message); }
        id = data.id;
        sel.insertAdjacentHTML('afterbegin', `<option value="${id}">${esc(name)}</option>`); sel.value = id; el.querySelector('input').hidden = true;
      }
      // The same format the analysis board saves: { fen, names, result, tree: nested moves, path }
      const white = String(g.h.White || 'White').slice(0, 60), black = String(g.h.Black || 'Black').slice(0, 60);
      const tree = g.sans.reduceRight((kid, san) => kid ? [san, kid] : [san], null);
      const analysis = { fen: START, names: { white, black }, result: ['1-0', '0-1', '1/2-1/2'].includes(g.h.Result) ? g.h.Result : '', tree: tree ? [tree] : [], path: Array(g.ply).fill(0) };
      const { error } = await sb.from('collection_games').insert({ collection_id: id, analysis, title: `${white} – ${black}`.slice(0, 80) });
      btn.disabled = false;
      if (error) return this.toast('Couldn\'t add it: ' + error.message);
      el.innerHTML = 'Added. <a href="saved">See your saved games</a>';
    }
    download() {
      const g = this.game, a = document.createElement('a'), clean = s => String(s || '').normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
      a.href = URL.createObjectURL(new Blob([g.pgn.trim() + '\n'], { type: 'application/x-chess-pgn' }));
      a.download = `${clean(g.h.White) || 'white'}-vs-${clean(g.h.Black) || 'black'}.pgn`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }

    // ---------- Repertoire ----------
    drawRep() {
      const side = this.p.side, list = Repertoire.list(side), { start, path } = this.pos;
      const here = Repertoire.has(Repertoire.id(side, 'position', start, path)), lineIn = path.length > 0 && Repertoire.has(Repertoire.id(side, 'line', start, path));
      this.ui.repn.textContent = Repertoire.list('w').length + Repertoire.list('b').length || '';
      const KIND = { position: 'Position', move: 'Move', line: 'Line' };
      this.ui.repb.innerHTML = `<div class="xp-row"><div class="xp-seg small" role="group" aria-label="Repertoire side">${[['w', 'White'], ['b', 'Black']].map(([v, t]) => `<button type="button" data-side="${v}" aria-pressed="${v === side}">${t}</button>`).join('')}</div>
          <button type="button" class="btn small ghost" data-a="saveline"${path.length ? '' : ' disabled'}>${lineIn ? 'Line saved' : 'Save this line'}</button><button type="button" class="btn small ghost" data-a="savepos">${here ? 'Position saved' : 'Save position'}</button></div>
        <p class="xp-small">Use + next to a move to save just that move for ${side === 'w' ? 'White' : 'Black'}. Members can open their repertoire on any device.</p>
        ${list.length ? `<ul class="xp-list">${list.map(e => `<li><button type="button" data-open="${esc(e.id)}"><b>${esc(e.n || 'Custom position')}</b><small>${KIND[e.k] || ''}${e.m ? ' · ' + esc(e.m) : ''}</small></button><button type="button" class="xp-del" data-del="${esc(e.id)}" title="Remove" aria-label="Remove ${esc(e.n || 'this entry')}">${IC.x}</button></li>`).join('')}</ul>` : `<p class="xp-small">Nothing saved for ${side === 'w' ? 'White' : 'Black'} yet.</p>`}`;
    }
    keep(kind, path) {
      const side = this.p.side, { start } = this.pos, id = Repertoire.id(side, kind, start, path), sideName = side === 'w' ? 'White' : 'Black';
      if (Repertoire.has(id)) { Repertoire.remove(id); this.toast(`Removed from your ${sideName} repertoire`); }
      else {
        const o = this.opening(), r = Repertoire.add(side, kind, start, path, o ? o.name : '');
        this.toast(r === 'ok' ? `Saved to your ${sideName} repertoire` : 'Your repertoire is full. Remove something first.');
      }
      this.drawTable(); this.drawRep();
    }
    keepMove(uci) {
      const m = (this.data.moves || []).find(x => x.uci === uci), { start, path } = this.pos; if (!m) return;
      let mv; try { const c = new this.o.Chess(this.fen); mv = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }); mv = { san: mv.san, uci, fen: c.fen() }; } catch { return; }
      const next = [...path, mv], own = Repertoire.has(Repertoire.id(this.p.side, 'move', start, next));
      if (!own && Repertoire.marks(this.p.side, this.o.Chess).get(keyOf(this.fen) + ' ' + uci) === 'line') return this.toast('This move is part of a line you saved');
      // Saved by another move order: the same position, so the same entry
      this.keep('move', next);
    }

    // ---------- Filters ----------
    drawFilters() {
      const s = this.p.src, f = this.p[s], d = defaults()[s];
      this.el.querySelectorAll('[data-src]').forEach(b => b.setAttribute('aria-pressed', b.dataset.src === s));
      this.ui.text.innerHTML = `${esc(SOURCE_TEXT[s])}. ${this.filterText()}`;
      const changed = Object.keys(d).filter(k => k !== 'player' && k !== 'color' && String(f[k]) !== String(d[k])).length;
      this.ui.fcount.hidden = !changed; this.ui.fcount.textContent = changed;
      const month = (k, t) => `<label>${t}<input type="month" data-f="${k}" min="2013-01" max="${new Date().toISOString().slice(0, 7)}" placeholder="YYYY-MM" value="${f[k]}"></label>`;
      const year = (k, t) => `<label>${t}<input type="number" data-f="${k}" min="1952" max="${new Date().getFullYear()}" step="1" placeholder="${k === 'since' ? 1952 : new Date().getFullYear()}" value="${f[k]}"></label>`;
      let h = '';
      if (s === 'player') h += `<div class="xp-dates"><label>Lichess username<input type="text" data-f="player" maxlength="30" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="for example DrNykterstein" value="${esc(f.player)}"></label>
        <div class="xp-lab">Playing as<div class="xp-seg small" role="group" aria-label="Player's color">${[['white', 'White'], ['black', 'Black']].map(([v, t]) => `<button type="button" data-color="${v}" aria-pressed="${v === f.color}">${t}</button>`).join('')}</div></div></div>`;
      if (f.speeds) h += `<div class="xp-lab" data-g="speeds">Time control${spanChips('Time control', SPEEDS, f.speeds)}</div>`;
      if (f.ratings) h += `<div class="xp-lab" data-g="ratings">Average rating of the game${spanChips('Average rating', RATINGS, f.ratings)}</div>`;
      if (f.modes) h += `<div class="xp-lab" data-g="modes">Games${spanChips('Games', MODES, f.modes)}</div>`;
      h += `<div class="xp-dates">${s === 'masters' ? year('since', 'From year') + year('until', 'To year') : month('since', 'From') + month('until', 'To')}</div><button type="button" class="btn small ghost" data-a="reset">Reset filters</button>`;
      this.ui.filters.innerHTML = h;
      if (s === 'player' && !f.player) this.openFilters(true);
    }
    // The filters in use, in words, so nobody has to open the filters to know what is counted
    filterText() {
      const s = this.p.src, f = this.p[s], out = [], few = (list, on) => on.length < list.length ? list.filter(x => on.includes(x[0])).map(x => x[1]).join(', ') : '';
      if (f.speeds && few(SPEEDS, f.speeds)) out.push(few(SPEEDS, f.speeds));
      if (f.ratings && few(RATINGS, f.ratings)) {   // neighbours read as a range: "1600 to 1999"
        const i = f.ratings.map(r => RATINGS.findIndex(x => x[0] === r)).sort((a, b) => a - b), a = i[0], b = i[i.length - 1], top = b < RATINGS.length - 1 ? +RATINGS[b + 1][0] - 1 : 0;
        out.push('rated ' + (b - a + 1 > i.length ? few(RATINGS, f.ratings) : a === 0 ? `under ${top + 1}` : top ? `${RATINGS[a][0]} to ${top}` : `${RATINGS[a][0]} and up`));
      }
      if (f.modes && few(MODES, f.modes)) out.push(few(MODES, f.modes).toLowerCase() + ' only');
      if (f.since || f.until) out.push(f.since && f.until ? `${f.since} to ${f.until}` : f.since ? `since ${f.since}` : `until ${f.until}`);
      return out.length ? `<b>Only: ${esc(out.join('; '))}.</b>` : '';
    }
    openFilters(on) { this.ui.filters.hidden = !on; this.ui.fbtn.setAttribute('aria-expanded', on); }
    filtersChanged(redraw = true) { this.save(); if (redraw) this.drawFilters(); this.openGame = null; this.refresh(); }
    change(e) {
      const k = e.target.dataset.f;
      if (!k) { if (e.target.closest('.xp-coll') && e.target.tagName === 'SELECT') e.target.nextElementSibling.hidden = e.target.value !== 'new'; return; }
      if (k === 'eng') { this.p.eng = e.target.checked; this.save(); if (this.p.eng) this.runEngine(); else { this.stopEngine(); this.drawEngine(); } this.markEngine(); const s = this.ui.eng.querySelector('input'); if (s) s.focus(); return; }
      clearTimeout(this.typing);
      const f = this.p[this.p.src]; let v = e.target.value.trim();
      if (!(k in f)) return;
      if (k === 'since' || k === 'until') {
        const ok = this.p.src === 'masters' ? /^\d{4}$/.test(v) && +v >= 1952 && +v <= new Date().getFullYear() : /^(19|20)\d\d-(0[1-9]|1[0-2])$/.test(v);
        if (v && !ok) { e.target.setAttribute('aria-invalid', 'true'); return this.toast(this.p.src === 'masters' ? 'Use a year from 1952 on' : 'Use a month like 2024-05'); }
        e.target.removeAttribute('aria-invalid');
      }
      if (f[k] === v) return;
      f[k] = v; this.filtersChanged(false); this.ui.text.innerHTML = `${esc(SOURCE_TEXT[this.p.src])}. ${this.filterText()}`;
      const d = defaults()[this.p.src], n = Object.keys(d).filter(x => x !== 'player' && x !== 'color' && String(f[x]) !== String(d[x])).length;
      this.ui.fcount.hidden = !n; this.ui.fcount.textContent = n;
    }
    setSource(s) { if (this.p.src === s) return; this.p.src = s; this.data = null; this.filtersChanged(); }
    click(e) {
      const hit = a => e.target.closest('[data-' + a + ']');
      let b;
      if ((b = hit('src'))) return this.setSource(b.dataset.src);
      if ((b = hit('chip'))) {
        const g = b.closest('[data-g]').dataset.g, f = this.p[this.p.src], v = b.dataset.chip, all = ids({ speeds: SPEEDS, ratings: RATINGS, modes: MODES }[g]);
        const next = f[g].includes(v) ? f[g].filter(x => x !== v) : all.filter(x => f[g].includes(x) || x === v);
        if (!next.length) return this.toast('Keep at least one selected');
        f[g] = next; this.filtersChanged(); const same = this.ui.filters.querySelector(`[data-g="${g}"] [data-chip="${v}"]`); if (same) same.focus(); return;
      }
      if ((b = hit('color'))) { const f = this.p.player; if (f.color !== b.dataset.color) { f.color = b.dataset.color; this.filtersChanged(); } return; }
      if ((b = hit('sort'))) { const k = b.dataset.sort; if (this.p.sort === k) this.p.dir *= -1; else { this.p.sort = k; this.p.dir = k === 'san' ? 1 : -1; } this.save(); this.drawTable(); const s = this.ui.body.querySelector(`[data-sort="${k}"]`); if (s) s.focus(); return; }
      if ((b = hit('rep'))) return this.ui.body.classList.contains('stale') ? null : this.keepMove(b.dataset.rep);
      if ((b = hit('side'))) { this.p.side = b.dataset.side; this.save(); this.drawTable(); return this.drawRep(); }
      if ((b = hit('del'))) { Repertoire.remove(b.dataset.del); this.drawTable(); return this.drawRep(); }
      if ((b = hit('open'))) {
        const x = Repertoire.read()[b.dataset.open]; if (!x) return;
        const moves = (x.m || '').split(' ').filter(Boolean);
        if (this.o.onOpen) return this.o.onOpen({ start: x.f || START, moves });
        const u = new URLSearchParams(); if (x.f) u.set('from', x.f); if (moves.length) u.set('moves', moves.join('.'));
        return void window.open('explorer?' + u, '_blank', 'noopener');
      }
      if ((b = hit('game'))) { this.openGame = this.openGame === b.dataset.game ? null : b.dataset.game; const ref = b.dataset.game; this.drawGames(); const n = this.ui.games.querySelector(`[data-game="${ref}"]`); if (n) n.focus(); return; }
      if ((b = hit('a'))) {
        const a = b.dataset.a;
        if (a === 'filters') return this.openFilters(this.ui.filters.hidden);
        if (a === 'reset') { const keep = this.p.player; this.p[this.p.src] = defaults()[this.p.src]; if (this.p.src === 'player') { this.p.player.player = keep.player; this.p.player.color = keep.color; } return this.filtersChanged(); }
        if (a === 'retry') { missingAt = 0; try { sessionStorage.removeItem('xpNoServer'); } catch {} return this.refresh(); }
        if (a === 'masters') return this.setSource('masters');
        if (a === 'regame') { b.closest('.xp-gd').textContent = 'Loading the game…'; return this.drawGame(this.openGame); }
        if (a === 'here') return this.o.onGame(this.game.pgn, this.game.ply);
        if (a === 'collect') return this.collect();
        if (a === 'add') return this.addToCollection(b);
        if (a === 'pgn') return this.download();
        if (a === 'saveline') return this.keep('line', this.pos.path);
        if (a === 'savepos') return this.keep('position', this.pos.path);
        return;
      }
      b = hit('play') || hit('uci');
      if (b && !this.ui.body.contains(b) || b && !this.ui.body.classList.contains('stale')) {
        const u = b.dataset.play || b.dataset.uci;
        this.o.onMove({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      }
    }
  }
  OpeningExplorer.loadGame = loadGame;
  OpeningExplorer.names = openingNames; OpeningExplorer.nameOf = nameOf;
  OpeningExplorer.Repertoire = Repertoire;
  window.OpeningExplorer = OpeningExplorer;
})();
