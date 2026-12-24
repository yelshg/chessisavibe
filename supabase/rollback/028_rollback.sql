-- Undoes 028_first_move_draws.sql: puts the nine game functions back as they were after 027.
-- No game, rating or member data is touched: aborted games stay aborted, and the three new columns on games stay (empty for new games).
-- Put the website back first: the new game page uses accept_draw. Safe to run again.
begin;
set local lock_timeout = '5s';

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

create or replace function public.claim_timeout(p_game bigint) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.games where id = p_game and status = 'active' and auth.uid() in (white, black)) then return 'no'; end if;
  return case when public.end_if_flagged(p_game) then 'timeout' else 'no' end;
end;
$$;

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

create or replace function public.abort_game(p_game bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.games set status = 'aborted', ended_at = now(), draw_offer = null
   where id = p_game and status = 'active' and coalesce(array_length(moves, 1), 0) < 2
     and auth.uid() in (white, black);
end;
$$;

create or replace function public.create_challenge(p_opponent uuid, p_base_seconds integer, p_increment_seconds integer,
                                                   p_color text default 'random', p_rated boolean default true)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid(); w uuid; b uuid; gid bigint; est integer; tc text;
begin
  if me is null then raise exception 'Please log in first'; end if;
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

drop function if exists public.accept_draw(bigint);
drop function if exists public.check_can_start(uuid);
drop function if exists public.start_wait_until(uuid);
drop function if exists public.abort_if_late(bigint);
drop function if exists public.first_move_due(public.games);
drop function if exists public.first_move_seconds();
drop function if exists public.game_setting(text);
drop table if exists public.game_settings;
drop index if exists public.games_aborted_by_idx;
commit;
