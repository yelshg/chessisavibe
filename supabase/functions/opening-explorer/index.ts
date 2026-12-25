// Chess Is A Vibe: "opening-explorer" Edge Function.
// Asks the Lichess Opening Explorer for opening statistics on behalf of the website, so the Lichess token
// stays on the server. Docs: https://lichess.org/api#tag/Opening-Explorer
//
// Set up (once):
//   1. Run supabase/025_explorer_cache.sql and, for the fair-play check, supabase/029_live_game.sql
//   2. Deploy this function with "Verify JWT" switched OFF (signed-out visitors can use the explorer too)
//   3. Add a secret called LICHESS_TOKEN: a personal token from https://lichess.org/account/oauth/token
//      with no permissions ticked. Never put it in the website's files.
// Without the token, master games still work; online and player games answer "not_configured".
//
// GET ?db=masters|lichess|player & fen=… & filters       → statistics
// GET ?pgn=masters:<id> or ?pgn=lichess:<id>             → { pgn }
//
// Statistics are kept for 24 hours at most (a player's for 10 minutes), then asked for again from Lichess by the
// next visitor. Nothing has to be updated by hand. X-Fresh-For tells the page how many seconds it may reuse them.
//
// Lichess asks for: one request at a time, and at least a minute's pause after a 429. Both are done here.

const ALLOWED_ORIGINS = ['https://chessisavibe.com', 'https://www.chessisavibe.com', 'http://127.0.0.1:8791', 'http://localhost:8791'];
const EXPLORER = 'https://explorer.lichess.org';
const USER_AGENT = 'ChessIsAVibe-OpeningExplorer/1.0 (+https://chessisavibe.com)';
const SPEEDS = ['ultraBullet', 'bullet', 'blitz', 'rapid', 'classical', 'correspondence'];
const RATINGS = ['0', '1000', '1200', '1400', '1600', '1800', '2000', '2200', '2500'];
const MODES = ['casual', 'rated'];
const DAY = 86400;
const STATS_KEEP = DAY;       // statistics are never served older than this; the next visitor after that gets new ones from Lichess
const PLAYER_KEEP = 600;      // a single player's games change faster
const BROWSER_KEEP = 3600;    // a browser may reuse an answer this long, but never past the times above
const PAUSE = 60;             // seconds to leave Lichess alone after a 429, at the very least
const PLAYER_BUDGET = 7000;   // ms to wait for a player's games to be indexed before answering with what's there
const PER_MINUTE = 90;        // requests one visitor may make per minute

class Problem extends Error {
  constructor(status, code, message, retryAfter = 0) { super(message); this.status = status; this.code = code; this.retryAfter = retryAfter; }
}

// ---------- Checking what was asked ----------
function cleanFen(fen) {
  const p = String(fen || '').trim().split(/\s+/);
  const rows = (p[0] || '').split('/');
  const full = r => /^[1-8pnbrqkPNBRQK]{1,8}$/.test(r) && [...r].reduce((n, c) => n + (+c || 1), 0) === 8;
  if (rows.length !== 8 || !rows.every(full) || !/^[wb]$/.test(p[1] || '') || !/^(-|K?Q?k?q?)$/.test(p[2] || '') || !/^(-|[a-h][36])$/.test(p[3] || '')) {
    throw new Problem(400, 'bad_request', 'That position is not valid.');
  }
  return p.slice(0, 4).join(' ') + ' 0 1';   // the move counters don't change the statistics
}
// A comma-separated list, limited to the known values and always in the same order. All or none chosen: no filter
function pick(value, known) {
  if (!value) return '';
  const asked = String(value).split(',');
  if (asked.some(v => !known.includes(v))) throw new Problem(400, 'bad_request', 'Unknown filter value.');
  const on = known.filter(v => asked.includes(v));
  return on.length === known.length ? '' : on.join(',');
}
function date(value, pattern) {
  if (!value) return '';
  if (!pattern.test(value)) throw new Problem(400, 'bad_request', 'Dates look like 2024-05, or 2024 for master games.');
  return value;
}
const MONTH = /^(19|20)\d\d-(0[1-9]|1[0-2])$/, YEAR = /^(19|20)\d\d$/;

function buildQuery(q) {
  const db = q.get('db') || 'masters';
  const out = new URLSearchParams({ fen: cleanFen(q.get('fen')) });
  const add = (k, v) => { if (v) out.set(k, v); };
  if (db === 'masters') {
    add('since', date(q.get('since'), YEAR)); add('until', date(q.get('until'), YEAR));
    out.set('moves', '30'); out.set('topGames', '8');
  } else if (db === 'lichess') {
    out.set('variant', 'standard');
    add('speeds', pick(q.get('speeds'), SPEEDS)); add('ratings', pick(q.get('ratings'), RATINGS));
    add('since', date(q.get('since'), MONTH)); add('until', date(q.get('until'), MONTH));
    out.set('moves', '30'); out.set('topGames', '4'); out.set('recentGames', '4');
  } else if (db === 'player') {
    const player = q.get('player') || '', color = q.get('color') || '';
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{1,29}$/.test(player)) throw new Problem(400, 'bad_request', 'That is not a valid Lichess username.');
    if (!['white', 'black'].includes(color)) throw new Problem(400, 'bad_request', 'Choose White or Black.');
    out.set('player', player.toLowerCase()); out.set('color', color); out.set('variant', 'standard');
    add('speeds', pick(q.get('speeds'), SPEEDS)); add('modes', pick(q.get('modes'), MODES));
    add('since', date(q.get('since'), MONTH)); add('until', date(q.get('until'), MONTH));
    out.set('moves', '30'); out.set('recentGames', '8');
  } else throw new Problem(400, 'bad_request', 'Unknown database.');
  return { db, url: `${EXPLORER}/${db}?${out}` };
}

// ---------- Cache: this copy of the function's memory first, then the shared table ----------
const memory = new Map();   // key → { body, expires }
function remember(key, body, expires) {
  memory.delete(key); memory.set(key, { body, expires });
  if (memory.size > 400) memory.delete(memory.keys().next().value);
}
function table() {
  const url = Deno.env.get('SUPABASE_URL');
  let key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!key) { try { const s = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}'); key = s.default ?? Object.values(s)[0]; } catch { /* no key */ } }
  if (!url || !key) return null;
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('ey')) headers.Authorization = 'Bearer ' + key;   // the older kind of key is sent both ways
  return { url: url + '/rest/v1/explorer_cache', headers };
}
async function readCache(key) {
  const hit = memory.get(key);
  if (hit && hit.expires > Date.now()) return hit;
  const t = table(); if (!t) return null;
  try {
    const r = await fetch(`${t.url}?select=body,expires&key=eq.${encodeURIComponent(key)}&expires=gt.${encodeURIComponent(new Date().toISOString())}`,
      { headers: t.headers, signal: AbortSignal.timeout(2500) });
    if (!r.ok) return null;
    const row = (await r.json())[0];
    if (!row) return null;
    const found = { body: row.body, expires: Date.parse(row.expires) };
    remember(key, found.body, found.expires);
    return found;
  } catch { return null; }
}
let cleaned = 0;   // expired rows are deleted, at most once an hour
async function writeCache(key, body, seconds) {
  const expires = Date.now() + seconds * 1000;
  remember(key, body, expires);
  const t = table(); if (!t) return;
  try {
    await fetch(t.url, { method: 'POST', signal: AbortSignal.timeout(2500), headers: { ...t.headers, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({ key, body, expires: new Date(expires).toISOString() }) });
    if (Date.now() - cleaned > 3600e3) { cleaned = Date.now(); await fetch(`${t.url}?expires=lt.${encodeURIComponent(new Date().toISOString())}`, { method: 'DELETE', headers: t.headers, signal: AbortSignal.timeout(2500) }); }
  } catch { /* the answer is still good without the shared cache */ }
}

// ---------- Talking to Lichess: one request at a time, and quiet after a 429 ----------
let line = Promise.resolve();
const oneAtATime = job => { const mine = line.then(job); line = mine.catch(() => {}); return mine; };
const waitLeft = until => Math.ceil((until - Date.now()) / 1000);

async function lichess(url, token, accept, budget) {
  const paused = (await readCache('pause'))?.body;   // shared, so one 429 quiets every copy of the function
  if (paused && waitLeft(paused.until) > 0) throw new Problem(429, 'rate_limited', 'Lichess asked us to slow down.', waitLeft(paused.until));
  const headers = { Accept: accept, 'User-Agent': USER_AGENT };
  if (token) headers.Authorization = 'Bearer ' + token;
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
  try {
    let r;
    try { r = await fetch(url, { headers, signal: ctl.signal }); }
    catch { throw new Problem(ctl.signal.aborted ? 504 : 502, 'upstream', 'Lichess did not answer.'); }
    if (r.status === 429) {
      const wait = Math.max(PAUSE, +(r.headers.get('Retry-After') || 0) || 0);
      await writeCache('pause', { until: Date.now() + wait * 1000 }, wait);
      throw new Problem(429, 'rate_limited', 'Lichess asked us to slow down.', wait);
    }
    if (r.status === 401 || r.status === 403) throw new Problem(503, token ? 'auth' : 'not_configured', token ? 'Lichess refused the site\'s token.' : 'This database needs a Lichess token.');
    if (r.status === 404) throw new Problem(404, 'not_found', 'Lichess has nothing under that name.');
    if (r.status === 400) throw new Problem(400, 'bad_request', 'Lichess did not accept this search.');
    if (r.status === 503) throw new Problem(503, 'busy', 'Lichess is busy. Please try again in a moment.', 15);
    if (!r.ok) throw new Problem(502, 'upstream', 'Lichess had a problem (' + r.status + ').');
    if (!budget) { try { return await r.text(); } catch { throw new Problem(502, 'upstream', 'The answer from Lichess was cut short.'); } }
    return await lastLine(r, budget);
  } finally { clearTimeout(timer); }
}
// A player's statistics arrive line by line while Lichess indexes the games; the newest full line counts
async function lastLine(r, budget) {
  const reader = r.body.getReader(), dec = new TextDecoder(), end = Date.now() + budget;
  let buf = '', last = '', finished = false;
  while (true) {
    let timer;
    const late = new Promise(res => { timer = setTimeout(() => res('late'), Math.max(0, end - Date.now())); });
    let got;
    try { got = await Promise.race([reader.read(), late]); } catch { got = 'late'; }
    clearTimeout(timer);
    if (got === 'late') break;
    if (got.done) { finished = true; break; }
    buf += dec.decode(got.value, { stream: true });
    const lines = buf.split('\n'); buf = lines.pop();
    for (const l of lines) if (l.trim()) last = l;
  }
  if (finished && buf.trim()) last = buf;
  if (!finished) reader.cancel().catch(() => {});
  if (!last) throw new Problem(503, 'busy', 'Lichess is still collecting this player\'s games. Please try again in a moment.', 10);
  return { text: last, finished };
}

const working = new Map();   // the same question asked twice at once is sent to Lichess only once
function shared(key, job) {
  if (!working.has(key)) working.set(key, job().finally(() => working.delete(key)));
  return working.get(key);
}
const parse = text => { try { return JSON.parse(text); } catch { throw new Problem(502, 'upstream', 'Lichess sent an answer we could not read.'); } };

async function stats(q) {
  const { db, url } = buildQuery(q), token = Deno.env.get('LICHESS_TOKEN') || '';
  if (db !== 'masters' && !token) throw new Problem(503, 'not_configured', 'This database needs a Lichess token.');
  const key = 'day:' + url.slice(EXPLORER.length);
  const hit = await readCache(key);
  if (hit) return { body: hit.body, fresh: Math.max(1, Math.min(BROWSER_KEEP, waitLeft(hit.expires))), cache: 'hit' };
  return shared(key, () => oneAtATime(async () => {
    if (db === 'player') {
      const { text, finished } = await lichess(url, token, 'application/x-ndjson', PLAYER_BUDGET);
      const body = parse(text);
      if (!finished) return { body: { ...body, partial: true }, cache: 'partial' };
      delete body.queuePosition;
      await writeCache(key, body, PLAYER_KEEP);
      return { body, fresh: PLAYER_KEEP, cache: 'miss' };
    }
    const body = parse(await lichess(url, db === 'masters' ? '' : token, 'application/json'));   // master games are open to all
    await writeCache(key, body, STATS_KEEP);
    return { body, fresh: BROWSER_KEEP, cache: 'miss' };
  }));
}
async function game(ref) {
  const m = /^(masters|lichess):([A-Za-z0-9]{8})$/.exec(ref);
  if (!m) throw new Problem(400, 'bad_request', 'Unknown game.');
  const key = 'pgn:' + ref, hit = await readCache(key);
  if (hit) return { body: hit.body, age: DAY, cache: 'hit' };
  const url = m[1] === 'masters' ? `${EXPLORER}/masters/pgn/${m[2]}` : `https://lichess.org/game/export/${m[2]}?evals=false&clocks=false`;
  return shared(key, () => oneAtATime(async () => {
    const pgn = await lichess(url, '', 'application/x-chess-pgn');
    if (!/^\s*\[/.test(pgn)) throw new Problem(502, 'upstream', 'That game could not be read.');
    const body = { pgn };
    await writeCache(key, body, 30 * DAY);   // a finished game's moves never change, unlike the statistics
    return { body, age: DAY, cache: 'miss' };
  }));
}

// ---------- Fair play: no statistics during a live game against another member ----------
// Signed-in members send their pass along. The database reads it and answers for that member only (029_live_game.sql).
// Visitors without an account can't be recognised. If the check can't be made, the statistics are given: a fault must
// not close the explorer for everybody. Nothing about it is stored
async function inLiveGame(req) {
  const pass = req.headers.get('Authorization') ?? '', t = table();
  if (!/^Bearer ey/.test(pass) || !t) return false;
  try {
    const r = await fetch(t.url.replace(/explorer_cache$/, 'rpc/my_live_game'), { method: 'POST', body: '{}', signal: AbortSignal.timeout(2500),
      headers: { apikey: t.headers.apikey, Authorization: pass, 'Content-Type': 'application/json' } });
    return r.ok && !!(await r.json())?.game;
  } catch { return false; }
}

// ---------- One visitor can't use up everyone's share ----------
const visits = new Map();
function tooMany(ip) {
  const now = Date.now();
  let v = visits.get(ip);
  if (!v || now - v.start > 60000) { v = { start: now, n: 0 }; visits.set(ip, v); }
  if (visits.size > 5000) visits.delete(visits.keys().next().value);
  return ++v.n > PER_MINUTE ? Math.ceil((v.start + 60000 - now) / 1000) : 0;
}

Deno.serve(async (req) => {
  const origin = req.headers.get('Origin') ?? '';
  const headers = {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Expose-Headers': 'Retry-After, X-Cache, X-Fresh-For',
    'Vary': 'Origin', 'Content-Type': 'application/json', 'X-Content-Type-Options': 'nosniff',
  };
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  try {
    if (req.method !== 'GET') throw new Problem(405, 'bad_request', 'Use GET.');
    if (origin && !ALLOWED_ORIGINS.includes(origin)) throw new Problem(403, 'forbidden', 'This service is only for chessisavibe.com.');
    const wait = tooMany((req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown');
    if (wait) throw new Problem(429, 'rate_limited', 'Too many searches in a short time.', wait);
    const q = new URL(req.url).searchParams;
    if (await inLiveGame(req)) throw new Problem(423, 'live_game', 'Unavailable during an active game.');
    const { body, age, fresh, cache } = q.has('pgn') ? await game(q.get('pgn')) : await stats(q);
    return new Response(JSON.stringify(body), { headers: { ...headers, 'X-Cache': cache, ...(fresh ? { 'X-Fresh-For': String(fresh) } : {}), 'Cache-Control': age ? `public, max-age=${age}` : 'no-store' } });
  } catch (e) {
    const p = e instanceof Problem ? e : new Problem(500, 'server', 'Something went wrong on the server.');
    return new Response(JSON.stringify({ error: p.code, message: p.message, retryAfter: p.retryAfter }),
      { status: p.status, headers: { ...headers, 'Cache-Control': 'no-store', ...(p.retryAfter ? { 'Retry-After': String(p.retryAfter) } : {}) } });
  }
});
