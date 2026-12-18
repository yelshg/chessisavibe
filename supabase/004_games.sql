-- Chess Is A Vibe: profile pictures, club ratings and live games between members
-- (applied to the chessisavibe-us Supabase project on Dec 17, 2026)

-- ---------- Profile pictures ----------
grant update (avatar_url) on public.profiles to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Players see their own picture files" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Players upload their own picture" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Players delete their own picture files" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- Club ratings ----------
alter table public.profiles
  add column if not exists rating_bullet integer not null default 1200,
  add column if not exists rating_blitz integer not null default 1200,
  add column if not exists rating_rapid integer not null default 1200;

-- ---------- Games ----------
create table if not exists public.games (
  id bigint generated always as identity primary key,
  white uuid not null references public.profiles(id) on delete cascade,
  black uuid not null references public.profiles(id) on delete cascade,
  challenger uuid not null references public.profiles(id) on delete cascade,
  base_seconds integer not null check (base_seconds between 30 and 10800),
  increment_seconds integer not null check (increment_seconds between 0 and 180),
  time_class text not null check (time_class in ('bullet', 'blitz', 'rapid')),
  rated boolean not null default true,
  status text not null default 'pending'
    check (status in ('pending', 'declined', 'cancelled', 'active', 'finished', 'aborted')),
  moves text[] not null default '{}',
  fen text not null default 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  white_ms integer,
  black_ms integer,
  last_move_at timestamptz,
  draw_offer uuid,
  result text check (result in ('1-0', '0-1', '1/2-1/2')),
  termination text,
  white_rating integer,
  black_rating integer,
  rating_change integer,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz,
  check (white <> black)
);
create index if not exists games_white_idx on public.games (white, created_at desc);
create index if not exists games_black_idx on public.games (black, created_at desc);

alter table public.games enable row level security;
create policy "Games are public once started; challenges are visible to the two players"
  on public.games for select
  using (status in ('active', 'finished', 'aborted') or (select auth.uid()) in (white, black));
-- All changes go through the functions below
revoke all on public.games from anon, authenticated;
grant select on public.games to anon, authenticated;

-- Live updates for the game page and challenge pop-ups
alter publication supabase_realtime add table public.games;
alter publication supabase_realtime add table public.notifications;

alter table public.notifications add column if not exists game_id bigint references public.games(id) on delete cascade;

-- ---------- Game functions ----------
create or replace function public.server_now() returns timestamptz language sql stable as $$ select now() $$;
grant execute on function public.server_now() to anon, authenticated;

create or replace function public.player_rating(p_player uuid, p_class text) returns integer
language sql stable security definer set search_path = '' as $$
  select case p_class when 'bullet' then rating_bullet when 'blitz' then rating_blitz else rating_rapid end
    from public.profiles where id = p_player;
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

create or replace function public.cancel_challenge(p_game bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.games set status = 'cancelled', ended_at = now()
   where id = p_game and challenger = auth.uid() and status = 'pending';
  delete from public.notifications where game_id = p_game and type = 'challenge';
end;
$$;

-- Ends a game and updates club ratings (only called by the functions below)
create or replace function public.finish_game(p_game bigint, p_result text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games; expected float; score float; d integer := 0;
begin
  select * into g from public.games where id = p_game;
  if g.rated then
    expected := 1 / (1 + power(10, (g.black_rating - g.white_rating) / 400.0));
    score := case p_result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
    d := round(32 * (score - expected));
    update public.profiles set
      rating_bullet = rating_bullet + case when g.time_class = 'bullet' then (case when id = g.white then d else -d end) else 0 end,
      rating_blitz  = rating_blitz  + case when g.time_class = 'blitz'  then (case when id = g.white then d else -d end) else 0 end,
      rating_rapid  = rating_rapid  + case when g.time_class = 'rapid'  then (case when id = g.white then d else -d end) else 0 end
    where id in (g.white, g.black);
  end if;
  update public.games set status = 'finished', result = p_result, termination = p_reason,
    ended_at = now(), draw_offer = null, rating_change = case when g.rated then d end
  where id = p_game;
end;
$$;
revoke execute on function public.finish_game(bigint, text, text) from public, anon, authenticated;
revoke execute on function public.player_rating(uuid, text) from public, anon, authenticated;

-- Saves a move. Only the "make-move" Edge Function can call this: it checks the move is legal
-- with chess rules first, and works out checkmate and draws itself.
create or replace function public.apply_move(p_game bigint, p_player uuid, p_ply integer, p_san text, p_fen text, p_reason text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare g public.games; ply integer; white_turn boolean; left_ms integer;
begin
  if char_length(p_san) > 10 or char_length(p_fen) > 100 then raise exception 'Invalid move'; end if;
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' then raise exception 'This game is over'; end if;
  ply := coalesce(array_length(g.moves, 1), 0);
  if ply <> p_ply then raise exception 'The position changed. Please try again.'; end if;
  white_turn := ply % 2 = 0;
  if p_player is distinct from (case when white_turn then g.white else g.black end) then raise exception 'It''s not your turn'; end if;
  left_ms := case when white_turn then g.white_ms else g.black_ms end;
  -- Clocks start after each player's first move
  if ply >= 2 then
    left_ms := left_ms - (extract(epoch from (now() - g.last_move_at)) * 1000)::integer;
    if left_ms <= 0 then
      perform public.finish_game(p_game, case when white_turn then '0-1' else '1-0' end, 'timeout');
      return 'timeout';
    end if;
    left_ms := left_ms + g.increment_seconds * 1000;
  end if;
  update public.games set moves = moves || p_san, fen = p_fen, last_move_at = now(), draw_offer = null,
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
$$;

create or replace function public.resign_game(p_game bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' or auth.uid() not in (g.white, g.black) then raise exception 'You can''t resign this game'; end if;
  perform public.finish_game(p_game, case when auth.uid() = g.white then '0-1' else '1-0' end, 'resignation');
end;
$$;

create or replace function public.offer_draw(p_game bigint) returns text
language plpgsql security definer set search_path = '' as $$
declare g public.games;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.status <> 'active' or auth.uid() not in (g.white, g.black) then raise exception 'You can''t offer a draw here'; end if;
  if g.draw_offer is not null and g.draw_offer <> auth.uid() then
    perform public.finish_game(p_game, '1/2-1/2', 'agreement');
    return 'draw';
  end if;
  update public.games set draw_offer = auth.uid() where id = p_game;
  return 'offered';
end;
$$;

create or replace function public.decline_draw(p_game bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.games set draw_offer = null
   where id = p_game and status = 'active' and draw_offer is not null and draw_offer <> auth.uid()
     and auth.uid() in (white, black);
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

revoke execute on function public.create_challenge(uuid, integer, integer, text, boolean) from public, anon;
revoke execute on function public.respond_challenge(bigint, boolean) from public, anon;
revoke execute on function public.cancel_challenge(bigint) from public, anon;
revoke execute on function public.apply_move(bigint, uuid, integer, text, text, text) from public, anon, authenticated;
revoke execute on function public.claim_timeout(bigint) from public, anon;
revoke execute on function public.resign_game(bigint) from public, anon;
revoke execute on function public.offer_draw(bigint) from public, anon;
revoke execute on function public.decline_draw(bigint) from public, anon;
revoke execute on function public.abort_game(bigint) from public, anon;
grant execute on function public.create_challenge(uuid, integer, integer, text, boolean) to authenticated;
grant execute on function public.respond_challenge(bigint, boolean) to authenticated;
grant execute on function public.cancel_challenge(bigint) to authenticated;
grant execute on function public.apply_move(bigint, uuid, integer, text, text, text) to service_role;
grant execute on function public.claim_timeout(bigint) to authenticated;
grant execute on function public.resign_game(bigint) to authenticated;
grant execute on function public.offer_draw(bigint) to authenticated;
grant execute on function public.decline_draw(bigint) to authenticated;
grant execute on function public.abort_game(bigint) to authenticated;
