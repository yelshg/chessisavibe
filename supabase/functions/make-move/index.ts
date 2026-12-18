// Chess Is A Vibe: "make-move" Edge Function (deployed to the chessisavibe-us Supabase project).
// Checks that a move is legal with chess rules before saving it, so nobody can send an illegal move.
// It also decides checkmate and draws itself instead of trusting the player's browser.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { Chess } from 'npm:chess.js@1.4.0';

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

    const { data: g } = await admin.from('games').select('id, white, black, status, moves').eq('id', game).maybeSingle();
    if (!g) return reply(404, { error: 'Game not found.' });
    if (g.status !== 'active') return reply(409, { error: 'This game is over.' });
    if (Number.isInteger(ply) && ply !== g.moves.length) return reply(409, { error: 'The position changed. Please try again.' });

    // Rebuild the game from its moves, then try the new one
    const chess = new Chess();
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
