-- Undoes 027_clock.sql: stops the 10-second check and puts the five game functions back as they were.
-- No game, rating or member data is touched. Games already ended keep their result.
-- The website works with or without this. Safe to run again.
begin;
set local lock_timeout = '5s';
select cron.unschedule(jobid) from cron.job where jobname in ('end-flagged-games', 'end-flagged-games-log');

CREATE OR REPLACE FUNCTION public.finish_game(p_game bigint, p_result text, p_reason text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  g public.games; expected float; score float;
  wg integer; bg integer; kw integer; kb integer; dw integer; db integer;
begin
  select * into g from public.games where id = p_game;
  wg := public.player_games(g.white, g.time_class);
  bg := public.player_games(g.black, g.time_class);
  if g.rated then
    expected := 1 / (1 + power(10, (g.black_rating - g.white_rating) / 400.0));
    score := case p_result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
    kw := case when wg < 20 then 40 else 20 end;
    kb := case when bg < 20 then 40 else 20 end;
    -- Changes are worked out from the ratings at the start of the game, never going below 100
    dw := greatest(100, g.white_rating + round(kw * (score - expected))::integer) - g.white_rating;
    db := greatest(100, g.black_rating + round(kb * (expected - score))::integer) - g.black_rating;
    update public.profiles set
      rating_bullet = case when g.time_class = 'bullet' then greatest(100, rating_bullet + case when id = g.white then dw else db end) else rating_bullet end,
      rating_blitz  = case when g.time_class = 'blitz'  then greatest(100, rating_blitz  + case when id = g.white then dw else db end) else rating_blitz end,
      rating_rapid  = case when g.time_class = 'rapid'  then greatest(100, rating_rapid  + case when id = g.white then dw else db end) else rating_rapid end,
      games_bullet  = games_bullet + case when g.time_class = 'bullet' then 1 else 0 end,
      games_blitz   = games_blitz  + case when g.time_class = 'blitz'  then 1 else 0 end,
      games_rapid   = games_rapid  + case when g.time_class = 'rapid'  then 1 else 0 end
    where id in (g.white, g.black);
  end if;
  update public.games set status = 'finished', result = p_result, termination = p_reason,
    ended_at = now(), draw_offer = null,
    rating_change = case when g.rated then dw end,
    black_rating_change = case when g.rated then db end,
    white_games = wg, black_games = bg
  where id = p_game;
end;
$function$;

CREATE OR REPLACE FUNCTION public.apply_move(p_game bigint, p_player uuid, p_ply integer, p_san text, p_fen text, p_reason text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare g public.games; ply integer; white_turn boolean; left_ms integer; think integer;
begin
  if char_length(p_san) > 10 or char_length(p_fen) > 100 then raise exception 'Invalid move'; end if;
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' then raise exception 'This game is over'; end if;
  ply := coalesce(array_length(g.moves, 1), 0);
  if ply <> p_ply then raise exception 'The position changed. Please try again.'; end if;
  white_turn := ply % 2 = 0;
  if p_player is distinct from (case when white_turn then g.white else g.black end) then raise exception 'It''s not your turn'; end if;
  think := greatest(0, (extract(epoch from (now() - g.last_move_at)) * 1000)::integer);
  left_ms := case when white_turn then g.white_ms else g.black_ms end;
  -- Clocks start after each player's first move
  if ply >= 2 then
    left_ms := left_ms - think;
    if left_ms <= 0 then
      perform public.finish_game(p_game, case when white_turn then '0-1' else '1-0' end, 'timeout');
      return 'timeout';
    end if;
    if not (case when white_turn then g.white_berserk else g.black_berserk end) then
      left_ms := left_ms + g.increment_seconds * 1000;
    end if;
  end if;
  update public.games set moves = moves || p_san, fen = p_fen, last_move_at = now(), draw_offer = null,
    move_ms = move_ms || think,
    white_ms = case when white_turn then left_ms else white_ms end,
    black_ms = case when white_turn then black_ms else left_ms end
  where id = p_game;
  if p_reason = 'checkmate' then
    perform public.finish_game(p_game, case when white_turn then '1-0' else '0-1' end, 'checkmate');
  elsif p_reason in ('stalemate', 'insufficient', 'threefold', 'fifty') then
    perform public.finish_game(p_game, '1/2-1/2', p_reason);
  end if;
  return 'ok';
end;
$function$;

CREATE OR REPLACE FUNCTION public.claim_timeout(p_game bigint)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare g public.games; ply integer; white_turn boolean; left_ms integer;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' or auth.uid() not in (g.white, g.black) then return 'no'; end if;
  ply := coalesce(array_length(g.moves, 1), 0);
  if ply < 2 then return 'no'; end if;
  white_turn := ply % 2 = 0;
  left_ms := (case when white_turn then g.white_ms else g.black_ms end)
             - (extract(epoch from (now() - g.last_move_at)) * 1000)::integer;
  if left_ms > 0 then return 'no'; end if;
  perform public.finish_game(p_game, case when white_turn then '0-1' else '1-0' end, 'timeout');
  return 'timeout';
end;
$function$;

CREATE OR REPLACE FUNCTION public.resign_game(p_game bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare g public.games;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' or auth.uid() not in (g.white, g.black) then raise exception 'You can''t resign this game'; end if;
  perform public.finish_game(p_game, case when auth.uid() = g.white then '0-1' else '1-0' end, 'resignation');
end;
$function$;

CREATE OR REPLACE FUNCTION public.offer_draw(p_game bigint)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare g public.games;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' or auth.uid() not in (g.white, g.black) then raise exception 'You can''t offer a draw here'; end if;
  if g.tournament_id is not null and coalesce(array_length(g.moves, 1), 0) < 60 then
    raise exception 'In arenas, draws can''t be offered before move 30';
  end if;
  if g.draw_offer is not null and g.draw_offer <> auth.uid() then
    perform public.finish_game(p_game, '1/2-1/2', 'agreement');
    return 'draw';
  end if;
  update public.games set draw_offer = auth.uid() where id = p_game;
  return 'offered';
end;
$function$;

drop procedure if exists public.end_flagged_games();
drop function if exists public.end_if_flagged(bigint);
drop function if exists public.flag_time(public.games);
drop function if exists public.can_checkmate(text, boolean);
drop index if exists public.games_active_idx;
commit;
