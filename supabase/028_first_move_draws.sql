-- 028: First-move deadline, and draw offers that stay open until they are answered.
--   * Normal games: each side has 120 seconds for its first move (setting first_move_seconds). After that the server
--     aborts the game, also when nobody's browser is open. Aborted games change no rating and no game count.
--   * Arena games keep their own rule (30 seconds, arena_tick) and are not touched by this.
--   * Leaving games again and again before they start: a short wait before the next one (settings abort_*).
--   * A draw offer stays open until the other player accepts, declines or moves, or the game ends.
-- Needs 027_clock.sql. Safe to run again: settings you changed are kept.
-- Don't run 027 again after this one (it would bring back its older versions); if you did, run this again.
-- Change a setting:  update public.game_settings set value = 90 where name = 'first_move_seconds';   (0 turns it off)

begin;
set local lock_timeout = '5s';   -- give up, changing nothing, rather than make players wait

-- Stop if the database isn't the version this was written for (nothing is changed then)
do $$
begin
  if (select count(*) from pg_proc where pronamespace = 'public'::regnamespace
        and ((proname in ('apply_move', 'claim_timeout', 'resign_game', 'offer_draw', 'end_flagged_games') and prosrc like '%end_if_flagged%')
          or (proname = 'create_challenge' and prosrc like '%10 open challenges%')
          or (proname = 'respond_challenge' and prosrc like '%challenge_accepted%')
          or (proname = 'find_match' and prosrc like '%pg_advisory_xact_lock%')
          or proname in ('abort_game', 'decline_draw', 'flag_time'))) <> 11 then
    raise exception 'The game functions are not the expected version. Nothing was changed.';
  end if;
end $$;

-- Who ended a game before it started, and when each side last offered a draw (number of moves then played)
alter table public.games
  add column if not exists aborted_by uuid,
  add column if not exists white_draw_ply integer,
  add column if not exists black_draw_ply integer;
create index if not exists games_aborted_by_idx on public.games (aborted_by, ended_at) where aborted_by is not null;

-- ---------- Settings ----------
create table if not exists public.game_settings (
  name text primary key,
  value integer not null check (value between 0 and 86400),
  note text not null default ''
);
alter table public.game_settings enable row level security;
revoke all on public.game_settings from public, anon, authenticated;
insert into public.game_settings (name, value, note) values
  ('first_move_seconds', 120, 'Normal games: seconds each side has for its first move. 0 = no deadline.'),
  ('abort_limit', 3, 'This many games left before they started, within abort_window_minutes, means a wait. 0 = never.'),
  ('abort_window_minutes', 60, 'How far back games are counted.'),
  ('abort_wait_minutes', 5, 'The wait after reaching the limit; one step longer for each further game.'),
  ('abort_wait_max_minutes', 30, 'The longest wait.')
on conflict (name) do nothing;

create or replace function public.game_setting(p_name text) returns integer
language sql stable security definer set search_path = '' as $$
  select value from public.game_settings where name = p_name;
$$;
-- The page shows the countdown with this
create or replace function public.first_move_seconds() returns integer
language sql stable security definer set search_path = '' as $$
  select nullif(public.game_setting('first_move_seconds'), 0);
$$;

-- ---------- First-move deadline ----------
-- When the player to move must have made their first move. Null when there is no such deadline.
-- last_move_at is the start of the game for White's first move, and White's first move for Black's.
create or replace function public.first_move_due(g public.games) returns timestamptz
language sql stable set search_path = '' as $$
  select case when g.status = 'active' and g.tournament_id is null and coalesce(array_length(g.moves, 1), 0) < 2
    then g.last_move_at + public.first_move_seconds() * interval '1 second' end;
$$;

-- Aborts the game if the first move is overdue. True when it did.
create or replace function public.abort_if_late(p_game bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
declare g public.games; t timestamptz;
begin
  select * into g from public.games where id = p_game for update;
  t := public.first_move_due(g);
  if t is null or t > now() then return false; end if;
  update public.games set status = 'aborted', termination = 'nofirstmove', ended_at = t, draw_offer = null,
    aborted_by = case when coalesce(array_length(g.moves, 1), 0) = 0 then g.white else g.black end
  where id = p_game;
  return true;
end;
$$;

-- Aborting by hand, before both sides have moved. Leaving after the other player kept you waiting
-- for 30 seconds is not held against you ('abortedwaiting').
create or replace function public.abort_game(p_game bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games; me uuid := auth.uid(); to_move uuid;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' or me is null or me not in (g.white, g.black)
     or coalesce(array_length(g.moves, 1), 0) >= 2 then return; end if;
  if public.abort_if_late(p_game) then return; end if;
  to_move := case when coalesce(array_length(g.moves, 1), 0) = 0 then g.white else g.black end;
  update public.games set status = 'aborted', ended_at = now(), draw_offer = null, aborted_by = me,
    termination = case when me <> to_move and g.last_move_at <= now() - interval '30 seconds' then 'abortedwaiting' else 'aborted' end
  where id = p_game;
end;
$$;

-- ---------- Leaving games again and again ----------
-- Until when this player has to wait before starting another game. Null when they don't.
create or replace function public.start_wait_until(p_player uuid) returns timestamptz
language plpgsql stable security definer set search_path = '' as $$
declare n integer; last_one timestamptz; lim integer := public.game_setting('abort_limit'); t timestamptz;
begin
  if coalesce(lim, 0) = 0 then return null; end if;
  select count(*), max(ended_at) into n, last_one from public.games
   where aborted_by = p_player and tournament_id is null and termination in ('aborted', 'nofirstmove')
     and ended_at > now() - public.game_setting('abort_window_minutes') * interval '1 minute';
  if n < lim then return null; end if;
  t := last_one + least(public.game_setting('abort_wait_max_minutes'), (n - lim + 1) * public.game_setting('abort_wait_minutes')) * interval '1 minute';
  return case when t > now() then t end;
end;
$$;
create or replace function public.check_can_start(p_player uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
declare t timestamptz := public.start_wait_until(p_player); m integer;
begin
  if t is null then return; end if;
  m := greatest(1, ceil(extract(epoch from (t - now())) / 60))::integer;
  raise exception 'You left several games before they started. You can start a new game in % %.', m, case when m = 1 then 'minute' else 'minutes' end;
end;
$$;

-- Starting a game: same as before, with that check
create or replace function public.create_challenge(p_opponent uuid, p_base_seconds integer, p_increment_seconds integer,
                                                   p_color text default 'random', p_rated boolean default true)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid(); w uuid; b uuid; gid bigint; est integer; tc text;
begin
  if me is null then raise exception 'Please log in first'; end if;
  perform public.check_can_start(me);
  if p_opponent = me then raise exception 'You can''t challenge yourself'; end if;
  if not exists (select 1 from public.profiles where id = p_opponent) then raise exception 'Player not found'; end if;
  if (select count(*) from public.games where challenger = me and status = 'pending') >= 10 then
    raise exception 'You already have 10 open challenges. Cancel some first.';
  end if;
  if p_color = 'white' or (p_color not in ('white', 'black') and random() < 0.5) then w := me; b := p_opponent;
  else w := p_opponent; b := me; end if;
  est := p_base_seconds + 40 * p_increment_seconds;
  tc := case when est < 180 then 'bullet' when est < 600 then 'blitz' else 'rapid' end;
  insert into public.games (white, black, challenger, base_seconds, increment_seconds, time_class, rated)
  values (w, b, me, p_base_seconds, p_increment_seconds, tc, coalesce(p_rated, true))
  returning id into gid;
  insert into public.notifications (user_id, actor, type, game_id) values (p_opponent, me, 'challenge', gid);
  return gid;
end;
$$;

create or replace function public.respond_challenge(p_game bigint, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games; me uuid := auth.uid(); invited uuid;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'pending' then raise exception 'This challenge is no longer open'; end if;
  invited := case when g.white = g.challenger then g.black else g.white end;
  if me is distinct from invited then raise exception 'This challenge isn''t for you'; end if;
  if p_accept then
    perform public.check_can_start(me);
    update public.games set status = 'active', started_at = now(), last_move_at = now(),
      white_ms = g.base_seconds * 1000, black_ms = g.base_seconds * 1000,
      white_rating = public.player_rating(g.white, g.time_class),
      black_rating = public.player_rating(g.black, g.time_class)
    where id = p_game;
  else
    update public.games set status = 'declined', ended_at = now() where id = p_game;
  end if;
  delete from public.notifications where game_id = p_game and type = 'challenge';
  insert into public.notifications (user_id, actor, type, game_id)
  values (g.challenger, me, case when p_accept then 'challenge_accepted' else 'challenge_declined' end, p_game);
end;
$$;

create or replace function public.find_match(p_base_seconds integer, p_increment_seconds integer, p_rated boolean default true)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid(); opp public.seeks; tc text; est integer; my_rating integer; w uuid; b uuid; gid bigint;
begin
  if me is null then raise exception 'Please log in first'; end if;
  if not exists (select 1 from public.profiles where id = me and username is not null) then
    raise exception 'Choose a username in Settings before playing';
  end if;
  if p_base_seconds not between 30 and 10800 or p_increment_seconds not between 0 and 180 then
    raise exception 'Invalid time control';
  end if;
  perform public.check_can_start(me);
  est := p_base_seconds + 40 * p_increment_seconds;
  tc := case when est < 180 then 'bullet' when est < 600 then 'blitz' else 'rapid' end;
  my_rating := public.player_rating(me, tc);

  -- One search at a time per time control, so two people can't both end up waiting
  perform pg_advisory_xact_lock(hashtext('seek:' || p_base_seconds || '+' || p_increment_seconds));
  delete from public.seeks where (last_seen < now() - interval '20 seconds' and game_id is null)
                              or last_seen < now() - interval '10 minutes';
  delete from public.seeks where player = me;

  -- Closest rating first, then whoever has waited longest
  select * into opp from public.seeks
   where base_seconds = p_base_seconds and increment_seconds = p_increment_seconds and rated = coalesce(p_rated, true)
     and game_id is null and player <> me
   order by abs(rating - my_rating), created_at
   limit 1 for update;

  if opp.player is null then
    insert into public.seeks (player, base_seconds, increment_seconds, rated, rating)
    values (me, p_base_seconds, p_increment_seconds, coalesce(p_rated, true), my_rating);
    return null;
  end if;

  if random() < 0.5 then w := me; b := opp.player; else w := opp.player; b := me; end if;
  insert into public.games (white, black, challenger, base_seconds, increment_seconds, time_class, rated, status,
                            started_at, last_move_at, white_ms, black_ms, white_rating, black_rating)
  values (w, b, opp.player, p_base_seconds, p_increment_seconds, tc, coalesce(p_rated, true), 'active',
          now(), now(), p_base_seconds * 1000, p_base_seconds * 1000,
          public.player_rating(w, tc), public.player_rating(b, tc))
  returning id into gid;
  -- Tell the waiting player their game is ready
  update public.seeks set game_id = gid where player = opp.player;
  return gid;
end;
$$;

-- ---------- Moves and claims: same as before, with the first-move deadline ----------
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
  if public.abort_if_late(p_game) then return 'aborted'; end if;
  think := least(2147483647, greatest(0, extract(epoch from (now() - g.last_move_at)) * 1000))::integer;
  left_ms := case when white_turn then g.white_ms else g.black_ms end;
  -- Clocks start after each player's first move
  if ply >= 2 then
    left_ms := greatest(1, left_ms - think);
    if not (case when white_turn then g.white_berserk else g.black_berserk end) then
      left_ms := left_ms + g.increment_seconds * 1000;
    end if;
  end if;
  update public.games set moves = moves || p_san, fen = p_fen, last_move_at = now(),
    draw_offer = case when draw_offer = p_player then draw_offer end,   -- my own offer stays open; moving answers the other side's offer with no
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

create or replace function public.claim_timeout(p_game bigint) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.games where id = p_game and status = 'active' and auth.uid() in (white, black)) then return 'no'; end if;
  if public.end_if_flagged(p_game) then return 'timeout'; end if;
  return case when public.abort_if_late(p_game) then 'aborted' else 'no' end;
end;
$$;

create or replace function public.resign_game(p_game bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' or auth.uid() is null or auth.uid() not in (g.white, g.black) then raise exception 'You can''t resign this game'; end if;
  if public.end_if_flagged(p_game) or public.abort_if_late(p_game) then return; end if;
  perform public.finish_game(p_game, case when auth.uid() = g.white then '0-1' else '1-0' end, 'resignation');
end;
$$;

-- ---------- Draw offers ----------
-- Offering twice changes nothing. After a declined offer you can offer again once you've made a move.
-- If the other player's offer is open, offering a draw accepts it (both want a draw).
create or replace function public.offer_draw(p_game bigint) returns text
language plpgsql security definer set search_path = '' as $$
declare g public.games; me uuid := auth.uid(); ply integer; mine integer;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' or me is null or me not in (g.white, g.black) then raise exception 'You can''t offer a draw here'; end if;
  if public.end_if_flagged(p_game) then return 'timeout'; end if;
  if public.abort_if_late(p_game) then return 'aborted'; end if;
  ply := coalesce(array_length(g.moves, 1), 0);
  if g.tournament_id is not null and ply < 60 then
    raise exception 'In arenas, draws can''t be offered before move 30';
  end if;
  if g.draw_offer = me then return 'offered'; end if;
  if g.draw_offer is not null then
    perform public.finish_game(p_game, '1/2-1/2', 'agreement');
    return 'draw';
  end if;
  mine := case when me = g.white then g.white_draw_ply else g.black_draw_ply end;
  -- Offered on my own turn: that move is enough. Offered on theirs: their move, then mine.
  if ply < mine + (case when (mine % 2 = 0) = (me = g.white) then 1 else 2 end) then
    raise exception 'You can offer a draw again after your next move';
  end if;
  update public.games set draw_offer = me,
    white_draw_ply = case when me = g.white then ply else white_draw_ply end,
    black_draw_ply = case when me = g.black then ply else black_draw_ply end
  where id = p_game;
  return 'offered';
end;
$$;

-- Accepting only ever accepts: if the offer has gone meanwhile it answers 'no' and never makes a new offer
create or replace function public.accept_draw(p_game bigint) returns text
language plpgsql security definer set search_path = '' as $$
declare g public.games; me uuid := auth.uid();
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' or me is null or me not in (g.white, g.black) then return 'no'; end if;
  if public.end_if_flagged(p_game) then return 'timeout'; end if;
  if public.abort_if_late(p_game) then return 'aborted'; end if;
  if g.draw_offer is null or g.draw_offer = me then return 'no'; end if;
  perform public.finish_game(p_game, '1/2-1/2', 'agreement');
  return 'draw';
end;
$$;

-- ---------- The server's own check (every 10 seconds, see 027) ----------
create or replace procedure public.end_flagged_games()
language plpgsql as $$
declare ids bigint[]; gid bigint;
begin
  select array_agg(id) into ids from (
    select g.id from public.games g where g.status = 'active'
       and (public.flag_time(g) <= now() or public.first_move_due(g) <= now()) order by g.last_move_at limit 500) q;
  foreach gid in array coalesce(ids, '{}') loop
    begin
      if not public.end_if_flagged(gid) then perform public.abort_if_late(gid); end if;
    exception when others then raise warning 'end_flagged_games: game %: %', gid, sqlerrm;
    end;
    commit;
  end loop;
end;
$$;

-- ---------- Who may call what ----------
revoke all on function public.game_setting(text) from public, anon, authenticated;
revoke all on function public.first_move_due(public.games) from public, anon, authenticated;
revoke all on function public.abort_if_late(bigint) from public, anon, authenticated;
revoke all on function public.start_wait_until(uuid) from public, anon, authenticated;
revoke all on function public.check_can_start(uuid) from public, anon, authenticated;
revoke all on procedure public.end_flagged_games() from public, anon, authenticated;
revoke all on function public.first_move_seconds() from public;
grant execute on function public.first_move_seconds() to anon, authenticated;
revoke all on function public.accept_draw(bigint) from public, anon;
grant execute on function public.accept_draw(bigint) to authenticated;

commit;
