-- Chess Is A Vibe: quick match. Players pick a time control and are paired with someone
-- else looking for the same time control right now.

create table if not exists public.seeks (
  player uuid primary key references public.profiles(id) on delete cascade,
  base_seconds integer not null check (base_seconds between 30 and 10800),
  increment_seconds integer not null check (increment_seconds between 0 and 180),
  rated boolean not null default true,
  rating integer not null default 1200,
  game_id bigint references public.games(id) on delete set null,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create index if not exists seeks_pool_idx on public.seeks (base_seconds, increment_seconds, rated, created_at);
-- Nobody reads or writes this table directly; only the functions below do
alter table public.seeks enable row level security;
revoke all on public.seeks from anon, authenticated;

-- Look for an opponent. Returns the new game's id, or null if you're now waiting in the queue.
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

-- Called every couple of seconds while waiting. Returns the game id once matched,
-- null while still waiting, or 0 if you're no longer in the queue.
create or replace function public.seek_ping() returns bigint
language plpgsql security definer set search_path = '' as $$
declare s public.seeks;
begin
  update public.seeks set last_seen = now() where player = auth.uid() returning * into s;
  if s.player is null then return 0; end if;
  if s.game_id is not null then
    delete from public.seeks where player = auth.uid();
    return s.game_id;
  end if;
  return null;
end;
$$;

create or replace function public.cancel_seek() returns void
language sql security definer set search_path = '' as $$
  delete from public.seeks where player = auth.uid() and game_id is null;
$$;

-- How many players are waiting for each time control (no names)
create or replace function public.seek_counts()
returns table (base_seconds integer, increment_seconds integer, waiting integer)
language sql stable security definer set search_path = '' as $$
  select base_seconds, increment_seconds, count(*)::integer
    from public.seeks
   where game_id is null and last_seen > now() - interval '20 seconds'
   group by base_seconds, increment_seconds;
$$;

revoke execute on function public.find_match(integer, integer, boolean) from public, anon;
revoke execute on function public.seek_ping() from public, anon;
revoke execute on function public.cancel_seek() from public, anon;
revoke execute on function public.seek_counts() from public;
grant execute on function public.find_match(integer, integer, boolean) to authenticated;
grant execute on function public.seek_ping() to authenticated;
grant execute on function public.cancel_seek() to authenticated;
grant execute on function public.seek_counts() to anon, authenticated;
