// @ts-nocheck  (the Chess960 part uses the inside of chess.js)
// Chess Is A Vibe: "make-move" Edge Function (deployed to the chessisavibe-us Supabase project).
// Checks that a move is legal with chess rules before saving it, so nobody can send an illegal move.
// It also decides checkmate and draws itself instead of trusting the player's browser.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { Chess as Base } from 'npm:chess.js@1.4.0';

// Chess960: a copy of the rules in chess960.js. Only used for Chess960 games; normal games use plain chess.js
// ---------- the same in chess960.js and in the server's make-move ----------
const K = 32, Q = 64, CASTLE = K | Q;                      // chess.js's marks for castling short and long
const FILES = 'abcdefgh', HOME = { w: 112, b: 0 };         // a1 and a8 as chess.js counts squares
const name = sq => FILES[sq & 15] + (8 - (sq >> 4));
const SIDE = new Base('4k3/8/8/8/8/8/8/4K3 w - - 0 1')._hash ^ new Base('4k3/8/8/8/8/8/8/4K3 b - - 0 1')._hash;
const is960 = fen => /[A-Ha-h]/.test(String(fen).split(/\s+/)[2] || '');

class Chess960 extends Base {
  // _rooks: where the castling rooks started, { w: { 32: square, 64: square }, b: … }; null in a normal game.
  // It is set in load(), which chess.js calls while the object is made, so it must not be declared as a field here
  load(fen, opts = {}) {
    this._rooks = null;
    const t = String(fen).trim().split(/\s+/);
    const old960 = opts.preserveHeaders && /960|fischer/i.test(this._header.Variant || '') && /[KQkq]/.test(t[2] || '');   // a PGN from elsewhere: KQkq
    if (!is960(fen) && !old960) return super.load(fen, opts);
    const letters = t[2]; t[2] = '-';
    super.load(t.join(' '), opts);
    const rooks = { w: {}, b: {} }, can = { w: 0, b: 0 };
    for (const ch of letters) {
      const c = ch === ch.toUpperCase() ? 'w' : 'b', home = HOME[c], king = this._kings[c]; let sq = -1;
      if (king < home || king > home + 7) continue;
      const rook = s => this._board[s] && this._board[s].type === 'r' && this._board[s].color === c;
      if (/k/i.test(ch)) { for (let s = home + 7; s > king; s--) if (rook(s)) { sq = s; break; } }
      else if (/q/i.test(ch)) { for (let s = home; s < king; s++) if (rook(s)) { sq = s; break; } }
      else sq = home + FILES.indexOf(ch.toLowerCase());
      if (sq < 0 || !rook(sq)) continue;
      const side = sq > king ? K : Q; rooks[c][side] = sq; can[c] |= side;
    }
    this._rooks = rooks; this._castling = can;
    this._hash = this._computeHash(); this._positionCount = new Map(); this._incPositionCount();
    this._updateSetup(this.fen());
  }
  fen(opts) {
    const f = super.fen(opts); if (!this._rooks) return f;
    const t = f.split(' '); let s = '';
    for (const c of ['w', 'b']) for (const side of [K, Q]) if (this._castling[c] & side) { const l = FILES[this._rooks[c][side] & 15]; s += c === 'w' ? l.toUpperCase() : l; }
    t[2] = s || '-'; return t.join(' ');
  }
  // Where everything goes when this side castles
  _castle(c, side) {
    const h = HOME[c];
    return { king: this._kings[c], rook: this._rooks[c][side], kingTo: h + (side === K ? 6 : 2), rookTo: h + (side === K ? 5 : 3) };
  }
  _moves(o = {}) {
    if (!this._rooks) return super._moves(o);
    const real = this._castling; this._castling = { w: 0, b: 0 };
    const list = super._moves(o); this._castling = real;
    const us = this._turn, them = us === 'w' ? 'b' : 'w', king = this._kings[us];
    if ((o.piece && o.piece.toLowerCase() !== 'k') || (o.square && o.square.toLowerCase() !== name(king))) return list;
    for (const side of [K, Q]) if (real[us] & side && this._mayCastle(us, them, side)) list.push({ color: us, from: king, to: this._rooks[us][side], piece: 'k', captured: undefined, flags: side });
    return list;
  }
  _mayCastle(us, them, side) {
    const p = this._castle(us, side), all = [p.king, p.rook, p.kingTo, p.rookTo];
    // Free: every square the king or the rook passes or lands on, apart from the two themselves
    const span = (a, b) => { const out = []; for (let s = Math.min(a, b); s <= Math.max(a, b); s++) out.push(s); return out; };
    if ([...span(p.king, p.kingTo), ...span(p.rook, p.rookTo)].some(s => s !== p.king && s !== p.rook && this._board[s])) return false;
    if (span(p.king, p.kingTo).some(s => this._attacked(them, s))) return false;
    // The rook may have been the shield: look again with both in their new places
    const [kp, rp] = [this._board[p.king], this._board[p.rook]], b = this._board;
    delete b[p.king]; delete b[p.rook]; b[p.kingTo] = kp; b[p.rookTo] = rp;
    const hit = this._attacked(them, p.kingTo);
    delete b[p.kingTo]; delete b[p.rookTo]; b[p.king] = kp; b[p.rook] = rp;
    return !hit && all.every(s => s >= 0);
  }
  _swap(from1, from2, to1, to2) {   // king and rook together: one may land where the other stood
    const a = this._board[from1], b = this._board[from2];
    this._clear(from1); this._clear(from2); this._set(to1, a); this._set(to2, b);
  }
  _makeMove(m) {
    if (!this._rooks) return super._makeMove(m);
    const us = this._turn, them = us === 'w' ? 'b' : 'w', can = { ...this._castling };
    if (m.flags & CASTLE) {
      const p = this._castle(us, m.flags & CASTLE);
      this._push(m);
      this._hash ^= this._epKey() ^ this._castlingKey();
      this._swap(p.king, p.rook, p.kingTo, p.rookTo);
      this._kings[us] = p.kingTo; can[us] = 0; this._castling = can; this._epSquare = -1;
      this._hash ^= this._castlingKey() ^ SIDE;
      this._halfMoves++; if (us === 'b') this._moveNumber++;
      this._turn = them; return;
    }
    super._makeMove(m);
    if (m.flags & 128) return;   // passing the turn (chess.js)
    // chess.js thinks the rooks stand on a and h: set the rights again
    if (m.piece === 'k') can[us] = 0;
    for (const side of [K, Q]) {
      if (can[us] & side && m.from === this._rooks[us][side]) can[us] ^= side;
      if (can[them] & side && m.to === this._rooks[them][side]) can[them] ^= side;
    }
    this._hash ^= this._castlingKey(); this._castling = can; this._hash ^= this._castlingKey();
  }
  _undoMove() {
    const last = this._history[this._history.length - 1];
    if (!this._rooks || !last || !(last.move.flags & CASTLE)) return super._undoMove();
    this._history.pop();
    this._hash ^= this._epKey() ^ this._castlingKey();
    this._kings = last.kings; this._turn = last.turn; this._castling = last.castling;
    this._epSquare = last.epSquare; this._halfMoves = last.halfMoves; this._moveNumber = last.moveNumber;
    const p = this._castle(this._turn, last.move.flags & CASTLE);
    this._swap(p.kingTo, p.rookTo, p.king, p.rook);
    this._hash ^= this._epKey() ^ this._castlingKey() ^ SIDE;
    return last.move;
  }
  // Moves given to the pages say where the king and the rook really go
  _tell(m) {
    if (!m || !this._rooks || !/[kq]/.test(m.flags) || m.piece !== 'k') return m;
    const side = m.flags.includes('k') ? K : Q, h = HOME[m.color];
    m.castle = { king: [m.from, name(h + (side === K ? 6 : 2))], rook: [m.to, name(h + (side === K ? 5 : 3))] };
    return m;
  }
  moves(o = {}) { const l = super.moves(o); if (this._rooks && o.verbose) l.forEach(m => this._tell(m)); return l; }
  history(o = {}) { const l = super.history(o); if (this._rooks && o.verbose) l.forEach(m => this._tell(m)); return l; }
  undo() { return this._tell(super.undo()); }
  // Castling can also be given as the king going two squares or more to where it will stand
  move(m, o) {
    if (this._rooks && m && typeof m === 'object' && m.from === name(this._kings[this._turn])) {
      for (const side of [K, Q]) {
        if (!(this._castling[this._turn] & side)) continue;
        const p = this._castle(this._turn, side);
        if (m.to === name(p.kingTo) && Math.abs(p.king - p.kingTo) > 1 && p.kingTo !== p.rook) { m = { from: m.from, to: name(p.rook) }; break; }
      }
    }
    return this._tell(super.move(m, o));
  }
  _updateCastlingRights() {
    if (!this._rooks) return super._updateCastlingRights();
    this._hash ^= this._castlingKey();
    for (const c of ['w', 'b']) for (const side of [K, Q]) {
      const r = this._board[this._rooks[c][side]], k = this._kings[c];
      if (this._castling[c] & side && !(r && r.type === 'r' && r.color === c && k >= HOME[c] && k <= HOME[c] + 7)) this._castling[c] ^= side;
    }
    this._hash ^= this._castlingKey();
  }
}
// ---------- up to here ----------

const ALLOWED_ORIGINS = ['https://chessisavibe.com', 'https://www.chessisavibe.com', 'http://127.0.0.1:8791', 'http://localhost:8791'];

function corsHeaders(req: Request) {
  const origin = req.headers.get('Origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

Deno.serve(async (req) => {
  const headers = { ...corsHeaders(req), 'Content-Type': 'application/json' };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return reply(405, { error: 'Use POST' });

  try {
    // The server key is provided to Edge Functions by Supabase; it never leaves the server
    const url = Deno.env.get('SUPABASE_URL')!;
    let key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!key) {
      const secrets = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
      key = secrets.default ?? Object.values(secrets)[0];
    }
    const admin = createClient(url, key!, { auth: { persistSession: false, autoRefreshToken: false } });

    // Who is moving?
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: { user }, error: authError } = await admin.auth.getUser(jwt);
    if (authError || !user) return reply(401, { error: 'Please log in again.' });

    const { game, from, to, promotion, ply } = await req.json();
    const square = /^[a-h][1-8]$/;
    if (!Number.isInteger(game) || !square.test(from) || !square.test(to) || (promotion && !/^[qrbn]$/.test(promotion))) {
      return reply(400, { error: 'Invalid move.' });
    }

    const { data: g } = await admin.from('games').select('*').eq('id', game).maybeSingle();
    if (!g) return reply(404, { error: 'Game not found.' });
    if (g.status !== 'active') return reply(409, { error: 'This game is over.' });
    if (Number.isInteger(ply) && ply !== g.moves.length) return reply(409, { error: 'The position changed. Please try again.' });

    // Rebuild the game from its moves, then try the new one
    const chess = g.variant === 'chess960' ? new Chess960(g.start_fen) : new Base();
    for (const san of g.moves) chess.move(san);
    const mover = chess.turn() === 'w' ? g.white : g.black;
    if (mover !== user.id) return reply(403, { error: "It's not your turn." });

    let move;
    try { move = chess.move({ from, to, promotion: promotion || undefined }); } catch { move = null; }
    if (!move) return reply(400, { error: "That move isn't legal." });

    const reason = chess.isCheckmate() ? 'checkmate'
      : chess.isStalemate() ? 'stalemate'
      : chess.isInsufficientMaterial() ? 'insufficient'
      : chess.isThreefoldRepetition() ? 'threefold'
      : chess.isDraw() ? 'fifty'
      : null;

    const { data, error } = await admin.rpc('apply_move', {
      p_game: game, p_player: user.id, p_ply: g.moves.length, p_san: move.san, p_fen: chess.fen(), p_reason: reason,
    });
    if (error) return reply(400, { error: error.message });
    return reply(200, { result: data, san: move.san });
  } catch (_e) {
    return reply(500, { error: 'Something went wrong on the server. Please try again.' });
  }
});
