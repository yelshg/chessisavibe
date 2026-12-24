-- 027: The server ends games when a clock runs out, even when nobody's browser is open.
-- Before this, a game only ended on time when a player's page asked for it, or when the late move arrived.
--   * One rule for "the time is over" (flag_time), used by moves, claims, draws, resigning and the server's own check.
--   * The server looks for games with no time left every 10 seconds (pg_cron). An open page still asks at once.
--   * Time out is a draw when the other side could never checkmate with the pieces on the board.
--   * finish_game ends a game once: a second call changes no result and no rating.
-- Safe to run again. Changes no table data by itself.

begin;
set local lock_timeout = '5s';   -- give up, changing nothing, rather than make players wait

-- Stop if the database isn't the version this was written for (nothing is changed then)
do $$
begin
  if (select count(*) from pg_proc where pronamespace = 'public'::regnamespace
        and ((proname = 'apply_move' and prosrc like '%white_berserk%')
          or (proname = 'finish_game' and prosrc like '%black_rating_change%')
          or (proname = 'offer_draw' and prosrc like '%before move 30%')
          or proname in ('claim_timeout', 'resign_game'))) <> 5 then
    raise exception 'The game functions are not the expected version. Nothing was changed.';
  end if;
end $$;

create index if not exists games_active_idx on public.games (last_move_at) where status = 'active';

-- When the player to move runs out of time. Null when no clock is running (clocks start after each side's first move).
create or replace function public.flag_time(g public.games) returns timestamptz
language sql immutable set search_path = '' as $$
  select case when g.status = 'active' and coalesce(array_length(g.moves, 1), 0) >= 2
    then g.last_move_at + (case when array_length(g.moves, 1) % 2 = 0 then g.white_ms else g.black_ms end) * interval '1 millisecond' end;
$$;

-- Could this side checkmate by any series of legal moves, judged by the pieces on the board?
--   King alone: never. King and knight: only when the other side has more than queens beside its king.
--   King and bishops of one square colour: only with a pawn, a knight or a bishop of the other colour on the board.
create or replace function public.can_checkmate(p_fen text, p_white boolean) returns boolean
language plpgsql immutable set search_path = '' as $$
declare b text := split_part(p_fen, ' ', 1); mine text; theirs text; i integer; light boolean := false; dark boolean := false;
begin
  for i in 1 .. 8 loop b := replace(b, i::text, repeat('.', i)); end loop;
  b := replace(b, '/', '');
  if length(b) <> 64 then return true; end if;
  mine := upper(regexp_replace(b, case when p_white then '[^A-Z]' else '[^a-z]' end, '', 'g'));
  theirs := upper(regexp_replace(b, case when p_white then '[^a-z]' else '[^A-Z]' end, '', 'g'));
  if mine ~ '[PRQ]' then return true; end if;
  if mine ~ 'N' then return length(mine) > 2 or theirs ~ '[PRBN]'; end if;
  if mine ~ 'B' then
    if b ~ '[PpNn]' then return true; end if;
    for i in 0 .. 63 loop
      if substr(b, i + 1, 1) in ('B', 'b') then
        if (i / 8 + i % 8) % 2 = 0 then light := true; else dark := true; end if;
      end if;
    end loop;
    return light and dark;
  end if;
  return false;
end;
$$;

-- Ends a game once and updates club ratings (only called by the functions below)
create or replace function public.finish_game(p_game bigint, p_result text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  g public.games; expected float; score float;
  wg integer; bg integer; kw integer; kb integer; dw integer; db integer;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' then return; end if;   -- already over
  -- Both players' rows, always in the same order, so two games ending together can't block each other
  perform 1 from public.profiles where id in (g.white, g.black) order by id for no key update;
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
    -- On time: the game ended when the clock reached zero, not when the server noticed
    ended_at = case when p_reason in ('timeout', 'timevsinsufficient') then least(now(), coalesce(public.flag_time(g), now())) else now() end,
    draw_offer = null,
    -- The clock that ran out shows zero
    white_ms = case when p_reason in ('timeout', 'timevsinsufficient') and coalesce(array_length(g.moves, 1), 0) % 2 = 0 then 0 else white_ms end,
    black_ms = case when p_reason in ('timeout', 'timevsinsufficient') and coalesce(array_length(g.moves, 1), 0) % 2 = 1 then 0 else black_ms end,
    rating_change = case when g.rated then dw end,
    black_rating_change = case when g.rated then db end,
    white_games = wg, black_games = bg
  where id = p_game;
end;
$$;

-- Ends the game if the player to move has no time left. True when it did.
create or replace function public.end_if_flagged(p_game bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
declare g public.games; t timestamptz; white_turn boolean;
begin
  select * into g from public.games where id = p_game for update;
  t := public.flag_time(g);
  if t is null or t > now() then return false; end if;
  white_turn := array_length(g.moves, 1) % 2 = 0;
  if public.can_checkmate(g.fen, not white_turn) then
    perform public.finish_game(p_game, case when white_turn then '0-1' else '1-0' end, 'timeout');
  else
    perform public.finish_game(p_game, '1/2-1/2', 'timevsinsufficient');
  end if;
  return true;
end;
$$;

-- Moves: same as before, with the shared time rule
create or replace function public.apply_move(p_game bigint, p_player uuid, p_ply integer, p_san text, p_fen text, p_reason text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare g public.games; ply integer; white_turn boolean; left_ms integer; think integer;
begin
  if char_length(p_san) > 10 or char_length(p_fen) > 100 then raise exception 'Invalid move'; end if;
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' then raise exception 'This game is over'; end if;
  ply := coalesce(array_length(g.moves, 1), 0);
  if ply <> p_ply then raise exception 'The position changed. Please try again.'; end if;
  white_turn := ply % 2 = 0;
  if p_player is distinct from (case when white_turn then g.white else g.black end) then raise exception 'It''s not your turn'; end if;
  if public.end_if_flagged(p_game) then return 'timeout'; end if;
  think := least(2147483647, greatest(0, extract(epoch from (now() - g.last_move_at)) * 1000))::integer;
  left_ms := case when white_turn then g.white_ms else g.black_ms end;
  -- Clocks start after each player's first move
  if ply >= 2 then
    left_ms := greatest(1, left_ms - think);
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
$$;

-- An open game page asks for this when a clock shows zero. The server decides with its own time.
create or replace function public.claim_timeout(p_game bigint) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.games where id = p_game and status = 'active' and auth.uid() in (white, black)) then return 'no'; end if;
  return case when public.end_if_flagged(p_game) then 'timeout' else 'no' end;
end;
$$;

-- Resigning and draws: when the time is already over, that decides the game
create or replace function public.resign_game(p_game bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' or auth.uid() is null or auth.uid() not in (g.white, g.black) then raise exception 'You can''t resign this game'; end if;
  if public.end_if_flagged(p_game) then return; end if;
  perform public.finish_game(p_game, case when auth.uid() = g.white then '0-1' else '1-0' end, 'resignation');
end;
$$;

create or replace function public.offer_draw(p_game bigint) returns text
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' or auth.uid() is null or auth.uid() not in (g.white, g.black) then raise exception 'You can''t offer a draw here'; end if;
  if public.end_if_flagged(p_game) then return 'timeout'; end if;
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
$$;

-- The server's own check. Each game is saved separately: one problem game can't stop the others.
create or replace procedure public.end_flagged_games()
language plpgsql as $$
declare ids bigint[]; gid bigint;
begin
  select array_agg(id) into ids from (
    select g.id from public.games g where g.status = 'active' and public.flag_time(g) <= now() order by g.last_move_at limit 500) q;
  foreach gid in array coalesce(ids, '{}') loop
    begin
      perform public.end_if_flagged(gid);
    exception when others then raise warning 'end_flagged_games: game %: %', gid, sqlerrm;
    end;
    commit;
  end loop;
end;
$$;

-- Nobody can call these from the website
revoke all on function public.flag_time(public.games) from public, anon, authenticated;
revoke all on function public.can_checkmate(text, boolean) from public, anon, authenticated;
revoke all on function public.finish_game(bigint, text, text) from public, anon, authenticated;
revoke all on function public.end_if_flagged(bigint) from public, anon, authenticated;
revoke all on procedure public.end_flagged_games() from public, anon, authenticated;

-- Every 10 seconds. pg_cron keeps a log line for each run, so this job's old lines are cleared daily.
select cron.unschedule(jobid) from cron.job where jobname in ('end-flagged-games', 'end-flagged-games-log');
select cron.schedule('end-flagged-games', '10 seconds', 'call public.end_flagged_games()');
select cron.schedule('end-flagged-games-log', '30 4 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '1 day' and jobid in (select jobid from cron.job where jobname = 'end-flagged-games')$$);

commit;
