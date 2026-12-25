// Chess Is A Vibe: fair play. While a member plays another member, the site's help tools are paused.
// This is the one place that decides it. Loaded on every page, right after auth.js.
//
// To restrict a new feature (My Repertoire, Opponent Preparation, Calculation, Game Database, coaching …):
//   * a page of its own: add its name to TOOLS. Nothing else is needed.
//   * a part of a page: put data-tool="<name in TOOLS>" on its element.
//   * the chess engine: nothing. makeStockfish() is paused unless its use is named in ENGINE_MAY.
//   * help asked from a server: `await FairPlay.clear()` before asking, and let the server ask live_game_of() itself
//     (supabase/029_live_game.sql).
//
// The answer always comes from the server (my_live_game). It is asked when a page opens, when a tab is shown again or
// the connection returns, when one of the member's games changes (live updates), and now and then. The browser's tabs
// tell each other. If the server can't be reached, a known live game counts until its clocks must have run out;
// otherwise the tools stay open and the question is asked again.
// Nothing about the use of tools is recorded or sent anywhere. This can't stop help from other sites, programs or devices.
(function () {
  // [pages, name]. `part`: the page itself stays open during a game, and only its help is switched off
  const TOOLS = {
    analysis: { pages: ['analysis'], name: 'The Analysis board' },
    explorer: { pages: ['explorer'], name: 'The Opening Explorer' },
    openings: { pages: ['openings', 'course'], name: 'Opening courses' },
    puzzles: { pages: ['puzzles'], name: 'Puzzles' },
    endgames: { pages: ['endgames', 'endgame'], name: 'Endgame lessons' },
    practice: { pages: ['training', 'practice'], name: 'Practice positions' },
    review: { pages: ['saved', 'review'], name: 'Game Review' },
    editor: { pages: ['editor'], part: 'Analysis, the Opening Explorer and practice games are unavailable during an active game.' },
    computer: { pages: ['computer'], part: 'Evaluations, suggestions and move feedback are unavailable during an active game.' }
  };
  // Engine uses that go on during a live game: the computer opponent's own moves, and the club admins' check of finished games
  const ENGINE_MAY = ['opponent', 'admin'];
  const TEXT = 'Unavailable during an active game. These tools will become available when your game ends.';

  const KEY = 'liveGame', FRESH = 20e3, WAIT = 5000;
  const PAGE = siteNav.page, tool = Object.values(TOOLS).find(t => t.pages.includes(PAGE)), whole = tool && !tool.part;
  const blocked = new Set(Object.values(TOOLS).filter(t => !t.part).flatMap(t => t.pages));
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };

  // Who is signed in here, straight from the saved session, so that visitors never wait
  function member() {
    try { for (const k of Object.keys(localStorage)) if (/^sb-.*-auth-token$/.test(k)) { const s = JSON.parse(localStorage.getItem(k)); if (s && s.user) return s.user.id; } } catch {}
    return null;
  }

  // ---------- The answer ----------
  // game: the live game's number, null when there is none, undefined until known. at: when it was asked. until: see left_ms
  let now = { u: member(), game: null, at: 0, until: 0 };
  if (now.u) {
    const k = read(KEY), t = Date.now(), mine = k && k.u === now.u && k.at <= t;
    now = mine && (k.game ? k.until > t : t - k.at < FRESH) ? k : { u: now.u, game: undefined, at: 0, until: 0 };
  }
  const on = () => !!now.game, may = () => now.game === null;
  let waiting = [], shown = null;
  function take(next, tell) {
    if (next.u !== now.u || next.at < now.at) return;   // another member, or an older answer that came in late
    now = next;
    if (tell) try { localStorage.setItem(KEY, JSON.stringify(now)); } catch {}
    show();
  }
  function show() {
    if (shown === now.game) return; const was = shown; shown = now.game;
    if (may()) { const w = waiting; waiting = []; w.forEach(f => f()); }
    engines.forEach(e => e.sync());
    if (!!was !== on()) { document.documentElement.classList.toggle('fp-live', on()); siteNav.lock(on() ? blocked : null); draw(); document.dispatchEvent(new CustomEvent('fairplay', { detail: { on: on() } })); }
  }

  const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('late')), ms))]);
  async function ask() {
    const { data, error, status } = await sb.rpc('my_live_game');
    if (!error) return data && data.game ? { game: data.game, left: data.left_ms } : { game: null };
    if (status !== 404) throw error;
    // The database doesn't have the function (yet): the same rule, worked out from the member's own active games
    const [g, t] = await Promise.all([
      sb.from('games').select('id, moves, white_ms, black_ms, last_move_at, tournament_id').or(`white.eq.${now.u},black.eq.${now.u}`).eq('status', 'active').order('id', { ascending: false }).limit(20),
      sb.rpc('server_now')]);
    if (g.error || t.error) throw g.error || t.error;
    for (const x of g.data || []) {
      const n = x.moves.length, turn = n % 2 ? x.black_ms : x.white_ms, rest = n % 2 ? x.white_ms : x.black_ms;
      const left = Date.parse(x.last_move_at) - Date.parse(t.data) + (n >= 2 ? turn : x.tournament_id ? 60e3 : 120e3) + 30e3;
      if (left > 0) return { game: x.id, left: left + (n >= 2 ? rest : turn + rest) };
    }
    return { game: null };
  }
  let busy = null, again = false, misses = 0;
  function check() {
    now.u = now.u || member(); if (!now.u) return Promise.resolve();
    if (busy) { again = true; return busy; }   // something may have changed since that question left: ask once more after it
    const u = now.u, at = Date.now();
    return busy = soon(ask(), WAIT).then(r => { misses = 0; take({ u, game: r.game, at, until: r.game ? at + r.left : 0 }, true); }, () => {
      misses++; const t = Date.now();
      if (now.game === undefined || (now.game && now.until < t)) take({ u, game: null, at, until: 0 });   // never locked out by a bad connection
      if (misses < 6) setTimeout(check, Math.min(30e3, 2000 * 2 ** misses));
    }).then(() => { busy = null; if (again) { again = false; return check(); } });
  }

  // ---------- When to ask ----------
  addEventListener('storage', e => { if (e.key === KEY && e.newValue) { const k = read(KEY); if (k) take(k); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  addEventListener('pageshow', e => { if (e.persisted) check(); });
  addEventListener('online', check);
  let beat = Date.now(), last = 0;
  setInterval(() => {
    const t = Date.now(), slept = t - beat > 20e3; beat = t;   // the computer was asleep
    if (now.game && now.until < t && misses) take({ u: now.u, game: null, at: t, until: 0 });
    if (slept || (!document.hidden && t - last > (on() ? 10e3 : tool ? 30e3 : 60e3))) { last = t; check(); }
  }, 5000);
  // Live updates: a game that starts or ends anywhere, also on another device
  function listen() {
    if (!now.u) return;
    const ch = sb.channel('live-' + now.u), seen = p => { const g = p.new; if (g && (g.status !== 'active' ? g.id === now.game : g.id !== now.game)) check(); };
    for (const side of ['white', 'black']) for (const event of ['INSERT', 'UPDATE']) ch.on('postgres_changes', { event, schema: 'public', table: 'games', filter: side + '=eq.' + now.u }, seen);
    ch.subscribe(s => { if (s === 'SUBSCRIBED') check(); });
  }

  // ---------- The engine ----------
  // Looks like the Worker it stands for. While paused, its Worker is gone and what was asked is kept; afterwards a new
  // Worker gets the same settings and the searches that were not finished, so pages simply wait and carry on
  const engines = new Set();
  class Engine {
    constructor(make, free) { this.make = make; this.free = free; this.w = null; this.onmessage = null; this.set = new Map(); this.log = []; engines.add(this); this.sync(); }
    get go() { return this.free || may(); }
    sync() {
      if (!this.go) { if (this.w) { this.w.onmessage = null; this.w.terminate(); this.w = null; } return; }
      if (this.w || (!this.set.size && !this.log.length)) return;
      this.start(); this.set.forEach(m => this.w.postMessage(m)); this.log.forEach(x => { if (!x.done) this.w.postMessage(x.m); });
    }
    start() { this.w = this.make(); this.w.onmessage = e => { if (typeof e.data === 'string' && e.data.startsWith('bestmove')) this.answered(); if (this.onmessage) this.onmessage(e); }; }
    answered() {
      const g = this.log.find(x => x.go && !x.done); if (g) g.done = true;
      if (!this.log.some(x => x.go && !x.done)) this.log = this.log.filter(x => x.m.startsWith('position')).slice(-1);
    }
    postMessage(m) {
      if (/^(uci|isready|ucinewgame)$/.test(m)) this.set.set(m, m);
      else if (m.startsWith('setoption')) this.set.set(m.split(' value ')[0], m);
      else this.log.push({ m, go: m.startsWith('go'), done: false });
      if (this.w) this.w.postMessage(m); else this.sync();
    }
    terminate() { engines.delete(this); if (this.w) this.w.terminate(); this.w = null; this.set.clear(); this.log = []; this.onmessage = null; }
  }

  // ---------- What the member sees ----------
  const link = () => `game?id=${now.game}`, atGame = () => PAGE === 'game' && new URLSearchParams(location.search).get('id') === String(now.game);
  const say = (title, text, extra = '') => `<h1 class="cv-h2">${title}</h1><p>${text}</p><div class="fp-acts"><a class="cv-btn main" data-fp-back href="${link()}">Return to Game</a>${extra}</div>`;
  let cover = null, top = 0, bar = false;   // bar: the phone's menu bar was hidden by the page; a covered page shows it
  const spots = new Map();   // element with data-tool → the notice in its place
  function draw() {
    const main = document.querySelector('main'); if (!main) return addEventListener('DOMContentLoaded', draw, { once: true });
    const inMain = main.contains(document.activeElement);
    if (on() && tool && !cover) {
      cover = document.createElement('section'); cover.className = 'cv fp-cover' + (whole ? '' : ' strip'); cover.setAttribute('role', 'status');
      cover.innerHTML = whole ? say('You have a game in progress', TEXT, '<button type="button" class="cv-btn" data-fp-check>Check again</button>') + '<p class="cv-sub cv-small">This page stays as you left it. Why? See <a href="fairplay#tools">fair play</a>.</p>'
        : `<p>${tool.part}</p><a class="cv-link" data-fp-back href="${link()}">Return to Game</a>`;
      if (whole) { top = scrollY; main.querySelectorAll('dialog[open]').forEach(d => d.close()); main.inert = true; const c = document.documentElement.classList; c.add('fp-off'); bar = c.contains('nav-focus'); c.remove('nav-focus'); }
      main.before(cover); if (whole) scrollTo(0, 0);
      if (whole && inMain) { const a = cover.querySelector('a'); a.focus({ preventScroll: true }); }
    } else if (!on() && cover) {
      const had = cover.contains(document.activeElement); cover.remove(); cover = null;
      if (whole) { main.inert = false; document.documentElement.classList.remove('fp-off'); if (bar) document.documentElement.classList.add('nav-focus'); scrollTo(0, top); if (had) { main.tabIndex = -1; main.focus({ preventScroll: true }); } }
      dispatchEvent(new Event('resize'));
    } else if (cover) cover.querySelectorAll('[data-fp-back]').forEach(a => { a.href = link(); });
    document.querySelectorAll('[data-tool]').forEach(el => {
      const n = spots.get(el);
      if (on() && !n) { const p = document.createElement('div'); p.className = 'cv fp-spot'; p.innerHTML = `${el.dataset.toolName ? `<h2 class="cv-h2">${el.dataset.toolName}</h2>` : ''}<p>${TEXT}</p><a class="cv-btn main" data-fp-back href="${link()}">Return to Game</a>`; el.before(p); el.hidden = el.inert = true; spots.set(el, p); }
      if (!on() && n) { n.remove(); el.hidden = el.inert = false; spots.delete(el); dispatchEvent(new Event('resize')); }
    });
  }
  // A link to a paused tool explains itself instead of leaving the page. The board and the clocks stay in sight (nav.js)
  document.addEventListener('click', e => {
    const c = e.target.closest && e.target.closest('[data-fp-check]');
    if (c) { c.disabled = true; check().then(() => { c.disabled = false; }); return; }
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || !on() || a.origin !== location.origin || !blocked.has(siteNav.pageOf(a.pathname))) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button || a.target === '_blank') return;   // a new tab says it itself
    e.preventDefault(); e.stopPropagation();
    const open = a.closest('dialog'); if (open) open.close();
    const t = Object.values(TOOLS).find(x => x.pages.includes(siteNav.pageOf(a.pathname)));
    const d = siteNav.sheet('A game is in progress', `<p class="fp-say">${TEXT}</p><p class="cv-sub">${t.name} can wait until then.</p><div class="fp-acts"><a class="cv-btn main" data-fp-back href="${link()}">Return to Game</a></div>`);
    d.querySelector('[data-fp-back]').addEventListener('click', x => { if (atGame()) { x.preventDefault(); d.close(); } });
  }, true);
  // Keys pressed on a covered page must not move its pieces
  addEventListener('keydown', e => { if (cover && whole && !(e.target.closest && e.target.closest('.site-nav,dialog'))) e.stopImmediatePropagation(); }, true);

  window.FairPlay = {
    TOOLS, TEXT, check,
    get on() { return on(); }, get game() { return now.game || null; },
    // Resolves when help may be given: at once, or when the game has ended
    clear: () => may() ? Promise.resolve() : new Promise(ok => waiting.push(ok)),
    engine: (use, make) => new Engine(make, ENGINE_MAY.includes(use)),
    // The game page knows first when its own game starts or ends
    tell(row, mine) { if (mine && (row.status === 'active' ? now.game !== row.id : now.game === row.id)) check(); }
  };
  shown = null; show(); check(); listen();
})();
