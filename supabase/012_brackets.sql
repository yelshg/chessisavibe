-- Chess Is A Vibe: knockout events (single and double elimination brackets)
-- An organizer creates an event, members register, and the organizer starts it: players are seeded
-- (by rating or at random), byes go to the top seeds, and the bracket is built. Each match is decided
-- by a short arena between the two players (the higher arena score goes through) or by the organizer
-- recording the winner. Winners move on automatically; in double elimination, a first loss drops a
-- player to the losers' bracket and a second loss knocks them out.

-- ---------- Tables ----------
create table if not exists public.events (
  id bigint generated always as identity primary key,
  created_by uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 40),
  description text check (char_length(description) <= 600),
  format text not null check (format in ('single', 'double')),
  third_place boolean not null default false,     -- single elimination: play-off for 3rd
  bracket_reset boolean not null default true,    -- double elimination: a 2nd grand final if the losers' bracket winner wins the 1st
  seeding text not null default 'rating' check (seeding in ('rating', 'random')),
  time_class text not null check (time_class in ('bullet', 'blitz', 'rapid')),
  rated boolean not null default true,
  max_players integer not null default 16 check (max_players between 2 and 64),
  entry_code text check (char_length(entry_code) between 1 and 30),
  base_seconds integer not null default 180 check (base_seconds between 15 and 3600),   -- default clock for match arenas
  increment_seconds integer not null default 2 check (increment_seconds between 0 and 60),
  match_minutes integer not null default 10 check (match_minutes between 5 and 120),  -- default match arena length
  starts_at timestamptz,                          -- planned start (shown to players)
  status text not null default 'registration' check (status in ('registration', 'running', 'finished')),
  champion uuid references public.profiles(id) on delete set null,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists events_status_idx on public.events (status, created_at desc);

create table if not exists public.event_players (
  event_id bigint not null references public.events(id) on delete cascade,
  player uuid not null references public.profiles(id) on delete cascade,
  seed integer,
  joined_at timestamptz not null default now(),
  primary key (event_id, player)
);

create table if not exists public.event_matches (
  id bigint generated always as identity primary key,
  event_id bigint not null references public.events(id) on delete cascade,
  bracket text not null check (bracket in ('W', 'L', 'GF', 'P3')),  -- winners, losers, grand final, 3rd place
  rnd integer not null,
  slot integer not null,
  num integer,                                     -- match number shown to players
  p1 uuid references public.profiles(id) on delete set null,
  p2 uuid references public.profiles(id) on delete set null,
  p1_ready boolean not null default false,         -- this side is settled (a player, or nobody = bye)
  p2_ready boolean not null default false,
  status text not null default 'pending' check (status in ('pending', 'ready', 'done', 'bye', 'void')),
  winner uuid references public.profiles(id) on delete set null,
  decided_by text check (decided_by in ('arena', 'organizer', 'bye')),
  p1_score integer,
  p2_score integer,
  note text,
  win_to bigint references public.event_matches(id) on delete set null,
  win_side smallint,
  lose_to bigint references public.event_matches(id) on delete set null,
  lose_side smallint,
  arena_id bigint references public.tournaments(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (event_id, bracket, rnd, slot)
);
create index if not exists event_matches_event_idx on public.event_matches (event_id);

-- Arenas made for a knockout match belong to the event (and are hidden from the public arena list)
alter table public.tournaments add column if not exists event_id bigint references public.events(id) on delete cascade;
alter table public.tournaments drop constraint if exists tournaments_minutes_check;
alter table public.tournaments drop constraint if exists tournaments_minutes_event_check;
alter table public.tournaments add constraint tournaments_minutes_event_check
  check (minutes between 5 and 720 and (minutes >= 20 or event_id is not null));
grant select (event_id) on public.tournaments to anon, authenticated;

alter table public.notifications add column if not exists event_id bigint references public.events(id) on delete cascade;

-- ---------- Who can see what ----------
alter table public.events enable row level security;
alter table public.event_players enable row level security;
alter table public.event_matches enable row level security;
drop policy if exists "Events are public" on public.events;
drop policy if exists "Event players are public" on public.event_players;
drop policy if exists "Event matches are public" on public.event_matches;
create policy "Events are public" on public.events for select using (true);
create policy "Event players are public" on public.event_players for select using (true);
create policy "Event matches are public" on public.event_matches for select using (true);
revoke all on public.events, public.event_players, public.event_matches from anon, authenticated;
grant select (id, created_by, name, description, format, third_place, bracket_reset, seeding, time_class, rated,
              max_players, base_seconds, increment_seconds, match_minutes, starts_at, status, champion,
              started_at, finished_at, created_at) on public.events to anon, authenticated;
grant select on public.event_players, public.event_matches to anon, authenticated;

alter publication supabase_realtime add table public.event_matches;
alter publication supabase_realtime add table public.event_players;

create or replace function public.event_has_code(p_e bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select entry_code is not null from public.events where id = p_e;
$$;

-- Public arenas: the 3-arena limit doesn't count arenas made for knockout matches
create or replace function public.create_arena(
  p_name text, p_description text, p_base_seconds integer, p_increment_seconds integer, p_minutes integer,
  p_starts_at timestamptz, p_rated boolean, p_berserkable boolean, p_streaks boolean, p_chat text,
  p_entry_code text, p_min_rated_games integer, p_min_rating integer, p_max_rating integer,
  p_min_account_days integer, p_allowed text[]
) returns bigint language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); tid bigint; est integer; tc text; st timestamptz;
begin
  if me is null then raise exception 'Please log in first'; end if;
  if not exists (select 1 from public.profiles where id = me and username is not null) then
    raise exception 'Choose a username in Settings first';
  end if;
  if (select count(*) from public.tournaments where created_by = me and ends_at > now() and event_id is null) >= 3 then
    raise exception 'You already have 3 upcoming or running arenas';
  end if;
  if p_minutes is null or p_minutes < 20 or p_minutes > 720 then raise exception 'An arena lasts 20 minutes to 12 hours'; end if;
  if p_base_seconds not in (15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 420, 600, 900, 1200, 1500, 1800, 2400, 3000, 3600)
     or p_increment_seconds not in (0, 1, 2, 3, 4, 5, 6, 7, 10, 15, 20, 25, 30, 40, 50, 60) then
    raise exception 'Invalid time control';
  end if;
  if p_min_rating is not null and p_max_rating is not null and p_min_rating > p_max_rating then
    raise exception 'The minimum rating is above the maximum rating';
  end if;
  st := greatest(coalesce(p_starts_at, now() + interval '5 minutes'), now());
  if st > now() + interval '30 days' then raise exception 'An arena can start at most 30 days from now'; end if;
  est := p_base_seconds + 40 * p_increment_seconds;
  tc := case when est < 180 then 'bullet' when est < 600 then 'blitz' else 'rapid' end;
  insert into public.tournaments (created_by, name, description, base_seconds, increment_seconds, time_class, rated,
    starts_at, ends_at, minutes, berserkable, streaks, chat, entry_code, min_rated_games, min_rating, max_rating,
    min_account_days, allowed_usernames)
  values (me, trim(p_name), nullif(trim(coalesce(p_description, '')), ''), p_base_seconds, p_increment_seconds, tc,
    coalesce(p_rated, true), st, st + make_interval(mins => p_minutes), p_minutes, coalesce(p_berserkable, true),
    coalesce(p_streaks, true), coalesce(p_chat, 'everyone'), nullif(trim(coalesce(p_entry_code, '')), ''),
    coalesce(p_min_rated_games, 0), p_min_rating, p_max_rating, coalesce(p_min_account_days, 0),
    case when p_allowed is null or cardinality(p_allowed) = 0 then null
         else (select array_agg(distinct lower(trim(u))) from unnest(p_allowed) u where trim(u) <> '') end)
  returning id into tid;
  return tid;
end;
$$;

-- ---------- Creating and joining ----------
create or replace function public.create_event(
  p_name text, p_description text, p_format text, p_third_place boolean, p_bracket_reset boolean,
  p_seeding text, p_rated boolean, p_max_players integer, p_entry_code text, p_starts_at timestamptz,
  p_base_seconds integer, p_increment_seconds integer, p_match_minutes integer
) returns bigint language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); eid bigint; est integer;
begin
  if me is null then raise exception 'Please log in first'; end if;
  if not exists (select 1 from public.profiles where id = me and username is not null) then
    raise exception 'Choose a username in Settings first';
  end if;
  if (select count(*) from public.events where created_by = me and status <> 'finished') >= 5 then
    raise exception 'You already have 5 events that haven''t finished';
  end if;
  if p_format not in ('single', 'double') then raise exception 'Choose single or double elimination'; end if;
  if p_max_players is null or p_max_players not between 2 and 64 then raise exception 'An event has 2 to 64 players'; end if;
  if p_base_seconds not in (15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 420, 600, 900, 1200, 1500, 1800, 2400, 3000, 3600)
     or p_increment_seconds not in (0, 1, 2, 3, 4, 5, 6, 7, 10, 15, 20, 25, 30, 40, 50, 60) then
    raise exception 'Invalid time control';
  end if;
  if p_match_minutes is null or p_match_minutes not between 5 and 120 then raise exception 'Match arenas last 5 to 120 minutes'; end if;
  if p_starts_at is not null and p_starts_at > now() + interval '90 days' then raise exception 'An event can start at most 90 days from now'; end if;
  est := p_base_seconds + 40 * p_increment_seconds;
  insert into public.events (created_by, name, description, format, third_place, bracket_reset, seeding, time_class,
    rated, max_players, entry_code, base_seconds, increment_seconds, match_minutes, starts_at)
  values (me, trim(p_name), nullif(trim(coalesce(p_description, '')), ''), p_format,
    coalesce(p_third_place, false) and p_format = 'single', coalesce(p_bracket_reset, true) and p_format = 'double',
    coalesce(p_seeding, 'rating'), case when est < 180 then 'bullet' when est < 600 then 'blitz' else 'rapid' end,
    coalesce(p_rated, true), p_max_players, nullif(trim(coalesce(p_entry_code, '')), ''),
    p_base_seconds, p_increment_seconds, p_match_minutes, p_starts_at)
  returning id into eid;
  return eid;
end;
$$;

create or replace function public.event_join(p_e bigint, p_code text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); e public.events;
begin
  if me is null then raise exception 'Please log in first'; end if;
  select * into e from public.events where id = p_e for update;
  if e.id is null then raise exception 'This event doesn''t exist'; end if;
  if e.status <> 'registration' then raise exception 'Registration for this event is closed'; end if;
  if exists (select 1 from public.event_players where event_id = p_e and player = me) then return; end if;
  if not exists (select 1 from public.profiles where id = me and username is not null) then
    raise exception 'Choose a username in Settings first';
  end if;
  if e.entry_code is not null and coalesce(trim(p_code), '') <> e.entry_code and me <> e.created_by then
    raise exception 'Wrong entry code';
  end if;
  if (select count(*) from public.event_players where event_id = p_e) >= e.max_players then
    raise exception 'This event is full';
  end if;
  insert into public.event_players (event_id, player) values (p_e, me);
end;
$$;

-- Leave (yourself) or remove a player (organizer), while registration is open
create or replace function public.event_leave(p_e bigint, p_player uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); e public.events; who uuid := coalesce(p_player, auth.uid());
begin
  select * into e from public.events where id = p_e;
  if e.id is null then raise exception 'This event doesn''t exist'; end if;
  if e.status <> 'registration' then raise exception 'The event has started'; end if;
  if who <> me and me is distinct from e.created_by then raise exception 'Only the organizer can remove players'; end if;
  delete from public.event_players where event_id = p_e and player = who;
end;
$$;

create or replace function public.event_invite(p_e bigint, p_username text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); e public.events; who uuid;
begin
  if me is null then raise exception 'Please log in first'; end if;
  select * into e from public.events where id = p_e;
  if e.id is null or e.status <> 'registration' then raise exception 'Registration for this event is closed'; end if;
  select id into who from public.profiles where lower(username) = lower(trim(p_username));
  if who is null then raise exception 'No member called %', p_username; end if;
  if who = me then raise exception 'That''s you!'; end if;
  if exists (select 1 from public.event_players where event_id = p_e and player = who) then
    raise exception '% has already joined', p_username;
  end if;
  if exists (select 1 from public.notifications where user_id = who and type = 'event_invite' and event_id = p_e) then
    raise exception '% has already been invited', p_username;
  end if;
  if (select count(*) from public.notifications where actor = me and type = 'event_invite' and event_id = p_e) >= 100 then
    raise exception 'You''ve sent the most invites allowed for this event';
  end if;
  insert into public.notifications (user_id, actor, type, event_id) values (who, me, 'event_invite', p_e);
end;
$$;

-- ---------- Moving players through the bracket (internal) ----------
create or replace function public.event_place(p_m bigint, p_side integer, p_player uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_m is null then return; end if;
  update public.event_matches set
    p1 = case when p_side = 1 then p_player else p1 end,
    p2 = case when p_side = 2 then p_player else p2 end,
    p1_ready = p1_ready or p_side = 1,
    p2_ready = p2_ready or p_side = 2,
    updated_at = now()
  where id = p_m;
  perform public.event_check(p_m);
end;
$$;

-- When both sides of a match are settled: two players = ready to play, one = a bye, none = nothing to play
create or replace function public.event_check(p_m bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.event_matches;
begin
  select * into m from public.event_matches where id = p_m for update;
  if m.id is null or m.status <> 'pending' or not (m.p1_ready and m.p2_ready) then return; end if;
  if m.p1 is null and m.p2 is null then
    update public.event_matches set status = 'void', updated_at = now() where id = p_m;
    perform public.event_place(m.win_to, m.win_side, null);
    perform public.event_place(m.lose_to, m.lose_side, null);
    perform public.event_maybe_finish(m.event_id);
  elsif m.p1 is null or m.p2 is null then
    perform public.event_finish_match(p_m, coalesce(m.p1, m.p2), 'bye', null, null, null);
  else
    update public.event_matches set status = 'ready', updated_at = now() where id = p_m;
  end if;
end;
$$;

create or replace function public.event_maybe_finish(p_e bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.event_matches where event_id = p_e and status in ('pending', 'ready')) then
    update public.events set status = 'finished', finished_at = coalesce(finished_at, now())
     where id = p_e and status = 'running';
  end if;
end;
$$;

create or replace function public.event_finish_match(p_m bigint, p_w uuid, p_how text, p_note text, p_s1 integer, p_s2 integer) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.event_matches; loser uuid;
begin
  select * into m from public.event_matches where id = p_m for update;
  if m.id is null or m.status not in ('pending', 'ready') then return; end if;
  loser := case when p_w = m.p1 then m.p2 else m.p1 end;
  update public.event_matches set status = case when p_how = 'bye' then 'bye' else 'done' end, winner = p_w,
    decided_by = p_how, note = p_note, p1_score = p_s1, p2_score = p_s2, updated_at = now()
  where id = p_m;
  if m.bracket = 'GF' and m.rnd = 1 and m.win_to is not null and p_w = m.p1 then
    -- The winners' bracket champion won the grand final: no reset needed
    update public.event_matches set status = 'void', updated_at = now() where id = m.win_to;
    update public.events set champion = p_w where id = m.event_id;
  elsif m.win_to is null then
    if m.bracket <> 'P3' then update public.events set champion = p_w where id = m.event_id; end if;
  else
    perform public.event_place(m.win_to, m.win_side, p_w);
  end if;
  if not (m.bracket = 'GF' and m.rnd = 1 and p_w = m.p1) then
    perform public.event_place(m.lose_to, m.lose_side, loser);
  end if;
  perform public.event_maybe_finish(m.event_id);
end;
$$;

-- ---------- Starting: seeding and building the bracket ----------
create or replace function public.event_start(p_e bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  e public.events; n integer; k integer; s integer; ord integer[] := array[1]; nxt integer[]; x integer;
  r integer; i integer; cnt integer; j integer; seeds uuid[]; ml integer;
begin
  select * into e from public.events where id = p_e for update;
  if e.id is null or e.created_by is distinct from auth.uid() then raise exception 'Only the organizer can start the event'; end if;
  if e.status <> 'registration' then raise exception 'This event has already started'; end if;
  select count(*) into n from public.event_players where event_id = p_e;
  if n < 2 then raise exception 'You need at least 2 players'; end if;
  if e.format = 'double' and n < 3 then raise exception 'Double elimination needs at least 3 players'; end if;

  -- Seeds: by rating (ties broken at random) or completely at random
  with ranked as (
    select player, row_number() over (order by
      case when e.seeding = 'rating' then public.player_rating(player, e.time_class) end desc nulls last, random()) as rn
    from public.event_players where event_id = p_e)
  update public.event_players ep set seed = ranked.rn from ranked where ep.event_id = p_e and ep.player = ranked.player;
  select array_agg(player order by seed) into seeds from public.event_players where event_id = p_e;

  k := 1;
  while (1 << k) < n loop k := k + 1; end loop;
  s := 1 << k;
  -- Standard seeding order (1 v 16, 8 v 9, ...): top seeds meet as late as possible, and byes go to the top seeds
  while cardinality(ord) < s loop
    nxt := '{}';
    foreach x in array ord loop nxt := nxt || x || (2 * cardinality(ord) + 1 - x); end loop;
    ord := nxt;
  end loop;

  -- Matches
  for r in 1 .. k loop
    for i in 0 .. (s >> r) - 1 loop
      insert into public.event_matches (event_id, bracket, rnd, slot) values (p_e, 'W', r, i);
    end loop;
  end loop;
  if e.format = 'double' then
    ml := 2 * (k - 1);
    for r in 1 .. ml loop
      cnt := s >> (((r + 1) / 2) + 1);
      for i in 0 .. cnt - 1 loop
        insert into public.event_matches (event_id, bracket, rnd, slot) values (p_e, 'L', r, i);
      end loop;
    end loop;
    insert into public.event_matches (event_id, bracket, rnd, slot) values (p_e, 'GF', 1, 0);
    if e.bracket_reset then insert into public.event_matches (event_id, bracket, rnd, slot) values (p_e, 'GF', 2, 0); end if;
  elsif e.third_place and k >= 2 then
    insert into public.event_matches (event_id, bracket, rnd, slot) values (p_e, 'P3', 1, 0);
  end if;
  update public.event_matches em set num = o.rn from (
    select id, row_number() over (order by case bracket when 'W' then 0 when 'L' then 1 when 'P3' then 2 else 3 end, rnd, slot) rn
      from public.event_matches where event_id = p_e) o
  where em.id = o.id;

  -- Where winners go
  update public.event_matches m set win_to = t.id, win_side = (m.slot % 2) + 1
    from public.event_matches t
   where m.event_id = p_e and m.bracket = 'W' and m.rnd < k
     and t.event_id = p_e and t.bracket = 'W' and t.rnd = m.rnd + 1 and t.slot = m.slot / 2;
  if e.format = 'double' then
    -- Winners' bracket final -> grand final
    update public.event_matches m set win_to = t.id, win_side = 1 from public.event_matches t
     where m.event_id = p_e and m.bracket = 'W' and m.rnd = k and t.event_id = p_e and t.bracket = 'GF' and t.rnd = 1;
    -- Losers' bracket: odd rounds feed the next round straight across, even rounds pair up
    update public.event_matches m set win_to = t.id, win_side = 1 from public.event_matches t
     where m.event_id = p_e and m.bracket = 'L' and m.rnd % 2 = 1
       and t.event_id = p_e and t.bracket = 'L' and t.rnd = m.rnd + 1 and t.slot = m.slot;
    update public.event_matches m set win_to = t.id, win_side = (m.slot % 2) + 1 from public.event_matches t
     where m.event_id = p_e and m.bracket = 'L' and m.rnd % 2 = 0 and m.rnd < ml
       and t.event_id = p_e and t.bracket = 'L' and t.rnd = m.rnd + 1 and t.slot = m.slot / 2;
    update public.event_matches m set win_to = t.id, win_side = 2 from public.event_matches t
     where m.event_id = p_e and m.bracket = 'L' and m.rnd = ml and t.event_id = p_e and t.bracket = 'GF' and t.rnd = 1;
    -- Where losers go: round 1 losers meet in pairs; later losers drop in (order flipped every other round to avoid rematches)
    if k = 1 then
      update public.event_matches m set lose_to = t.id, lose_side = 2 from public.event_matches t
       where m.event_id = p_e and m.bracket = 'W' and t.event_id = p_e and t.bracket = 'GF' and t.rnd = 1;
    else
      update public.event_matches m set lose_to = t.id, lose_side = (m.slot % 2) + 1 from public.event_matches t
       where m.event_id = p_e and m.bracket = 'W' and m.rnd = 1
         and t.event_id = p_e and t.bracket = 'L' and t.rnd = 1 and t.slot = m.slot / 2;
      for r in 2 .. k loop
        j := r - 1; cnt := s >> r;
        update public.event_matches m set lose_to = t.id, lose_side = 2 from public.event_matches t
         where m.event_id = p_e and m.bracket = 'W' and m.rnd = r
           and t.event_id = p_e and t.bracket = 'L' and t.rnd = 2 * j
           and t.slot = case when j % 2 = 1 then cnt - 1 - m.slot else m.slot end;
      end loop;
    end if;
    -- Grand final reset: if the losers' bracket winner wins, both play again
    if e.bracket_reset then
      update public.event_matches m set win_to = t.id, win_side = 2, lose_to = t.id, lose_side = 1 from public.event_matches t
       where m.event_id = p_e and m.bracket = 'GF' and m.rnd = 1 and t.event_id = p_e and t.bracket = 'GF' and t.rnd = 2;
    end if;
  elsif e.third_place and k >= 2 then
    update public.event_matches m set lose_to = t.id, lose_side = (m.slot % 2) + 1 from public.event_matches t
     where m.event_id = p_e and m.bracket = 'W' and m.rnd = k - 1 and t.event_id = p_e and t.bracket = 'P3';
  end if;

  update public.events set status = 'running', started_at = now() where id = p_e;

  -- Round 1 (empty spots are byes)
  for i in 0 .. (s >> 1) - 1 loop
    perform public.event_place((select id from public.event_matches where event_id = p_e and bracket = 'W' and rnd = 1 and slot = i),
                               1, case when ord[2 * i + 1] <= n then seeds[ord[2 * i + 1]] end);
    perform public.event_place((select id from public.event_matches where event_id = p_e and bracket = 'W' and rnd = 1 and slot = i),
                               2, case when ord[2 * i + 2] <= n then seeds[ord[2 * i + 2]] end);
  end loop;

  insert into public.notifications (user_id, actor, type, event_id)
  select player, e.created_by, 'event_started', p_e from public.event_players where event_id = p_e and player <> e.created_by;
end;
$$;

-- ---------- Deciding matches ----------
-- An arena just for the two players of a match; both are entered automatically and get a notification
create or replace function public.event_make_arena(p_m bigint, p_minutes integer, p_base integer, p_inc integer, p_start_in integer)
returns bigint language plpgsql security definer set search_path = '' as $$
declare m public.event_matches; e public.events; old public.tournaments; tid bigint; u1 text; u2 text; est integer; st timestamptz;
begin
  select * into m from public.event_matches where id = p_m for update;
  select * into e from public.events where id = m.event_id;
  if m.id is null or e.created_by is distinct from auth.uid() then raise exception 'Only the organizer can add arenas'; end if;
  if m.status <> 'ready' or m.p1 is null or m.p2 is null then raise exception 'Both players of this match must be known first'; end if;
  if m.arena_id is not null then
    select * into old from public.tournaments where id = m.arena_id;
    if old.id is not null and old.ends_at > now() then raise exception 'This match already has an arena'; end if;
  end if;
  if p_minutes is null or p_minutes not between 5 and 120 then raise exception 'Match arenas last 5 to 120 minutes'; end if;
  if p_start_in is null or p_start_in not between 0 and 1440 then raise exception 'Start the arena within 24 hours'; end if;
  if p_base not in (15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 420, 600, 900, 1200, 1500, 1800, 2400, 3000, 3600)
     or p_inc not in (0, 1, 2, 3, 4, 5, 6, 7, 10, 15, 20, 25, 30, 40, 50, 60) then
    raise exception 'Invalid time control';
  end if;
  select username into u1 from public.profiles where id = m.p1;
  select username into u2 from public.profiles where id = m.p2;
  est := p_base + 40 * p_inc;
  st := now() + make_interval(mins => p_start_in);
  insert into public.tournaments (created_by, name, description, base_seconds, increment_seconds, time_class, rated,
    starts_at, ends_at, minutes, berserkable, streaks, chat, allowed_usernames, event_id)
  values (e.created_by, left(e.name, 30) || ' · M' || m.num,
    format('Knockout match %s vs %s. Whoever has the higher arena score when it ends goes through.', u1, u2),
    p_base, p_inc, case when est < 180 then 'bullet' when est < 600 then 'blitz' else 'rapid' end, e.rated,
    st, st + make_interval(mins => p_minutes), p_minutes, true, true, 'players', array[lower(u1), lower(u2)], e.id)
  returning id into tid;
  insert into public.tournament_players (tournament_id, player) values (tid, m.p1), (tid, m.p2);
  update public.event_matches set arena_id = tid, note = null, updated_at = now() where id = p_m;
  insert into public.notifications (user_id, actor, type, tournament_id)
  select pl, e.created_by, 'arena_invite', tid from unnest(array[m.p1, m.p2]) pl where pl <> e.created_by;
  return tid;
end;
$$;

-- Arenas for every match that's ready and has none yet
create or replace function public.event_make_arenas(p_e bigint, p_minutes integer, p_base integer, p_inc integer, p_start_in integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare m record; made integer := 0;
begin
  if not exists (select 1 from public.events where id = p_e and created_by = auth.uid()) then
    raise exception 'Only the organizer can add arenas';
  end if;
  for m in select id from public.event_matches where event_id = p_e and status = 'ready' and arena_id is null order by num loop
    perform public.event_make_arena(m.id, p_minutes, p_base, p_inc, p_start_in);
    made := made + 1;
  end loop;
  return made;
end;
$$;

-- The organizer records the winner (a game played elsewhere, a no-show, a tie-break)
create or replace function public.event_report(p_m bigint, p_winner uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.event_matches;
begin
  select * into m from public.event_matches where id = p_m;
  if m.id is null or not exists (select 1 from public.events where id = m.event_id and created_by = auth.uid()) then
    raise exception 'Only the organizer can record results';
  end if;
  if m.status <> 'ready' then raise exception 'This match isn''t waiting for a result'; end if;
  if p_winner is null or p_winner not in (m.p1, m.p2) then raise exception 'Pick one of the two players'; end if;
  perform public.event_finish_match(p_m, p_winner, 'organizer', 'Result set by the organizer', null, null);
end;
$$;

-- Undo a result, as long as the matches it fed haven't been decided or given an arena yet
create or replace function public.event_undo(p_m bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.event_matches; t public.event_matches; tgt bigint; sd integer;
begin
  select * into m from public.event_matches where id = p_m for update;
  if m.id is null or not exists (select 1 from public.events where id = m.event_id and created_by = auth.uid()) then
    raise exception 'Only the organizer can change results';
  end if;
  if m.status <> 'done' then raise exception 'Only played matches can be undone'; end if;
  foreach tgt in array array[m.win_to, m.lose_to] loop
    if tgt is null then continue; end if;
    select * into t from public.event_matches where id = tgt;
    if not (t.status in ('pending', 'ready') and t.arena_id is null) and not (m.bracket = 'GF' and t.status = 'void') then
      raise exception 'A later match has already been played or given an arena. Undo that one first.';
    end if;
  end loop;
  for tgt, sd in select x.id, x.side from (values (m.win_to, m.win_side), (m.lose_to, m.lose_side)) as x(id, side) loop
    if tgt is null then continue; end if;
    update public.event_matches set status = 'pending',
      p1 = case when sd = 1 then null else p1 end, p1_ready = case when sd = 1 then false else p1_ready end,
      p2 = case when sd = 2 then null else p2 end, p2_ready = case when sd = 2 then false else p2_ready end,
      updated_at = now()
    where id = tgt;
  end loop;
  update public.event_matches set status = 'ready', winner = null, decided_by = null, note = null,
    p1_score = null, p2_score = null, arena_id = case when m.decided_by = 'arena' then null else arena_id end, updated_at = now()
  where id = p_m;
  update public.events set status = 'running', champion = null, finished_at = null where id = m.event_id;
end;
$$;

-- Anyone viewing the event calls this: matches whose arena has ended are decided by the arena scores.
-- Tie-breaks: more points, then more wins, then whoever won the last decisive game between them.
-- Still level (or nobody played): the organizer picks the winner or adds another arena.
create or replace function public.event_sync(p_e bigint) returns integer
language plpgsql security definer set search_path = '' as $$
declare m public.event_matches; t public.tournaments; a public.tournament_players; b public.tournament_players;
        w uuid; lastw text; done integer := 0;
begin
  if not pg_try_advisory_xact_lock(hashtext('event:' || p_e)) then return 0; end if;
  for m in select * from public.event_matches where event_id = p_e and status = 'ready' and arena_id is not null order by num loop
    select * into t from public.tournaments where id = m.arena_id;
    if t.id is null or now() < t.ends_at then continue; end if;
    select * into a from public.tournament_players where tournament_id = t.id and player = m.p1;
    select * into b from public.tournament_players where tournament_id = t.id and player = m.p2;
    w := null; lastw := null;
    if coalesce(a.score, 0) <> coalesce(b.score, 0) then
      w := case when coalesce(a.score, 0) > coalesce(b.score, 0) then m.p1 else m.p2 end;
    elsif coalesce(a.wins, 0) <> coalesce(b.wins, 0) then
      w := case when coalesce(a.wins, 0) > coalesce(b.wins, 0) then m.p1 else m.p2 end;
    else
      select e ->> 'r' into lastw from jsonb_array_elements(coalesce(a.sheet, '[]')) with ordinality as x(e, o)
       where e ->> 'r' in ('w', 'l') order by o desc limit 1;
      if lastw = 'w' then w := m.p1; elsif lastw = 'l' then w := m.p2; end if;
    end if;
    if w is null then
      update public.event_matches set note = case when coalesce(a.games, 0) = 0 then 'No games were played in the arena'
                                                  else format('Tied %s–%s in the arena', coalesce(a.score, 0), coalesce(b.score, 0)) end,
                                      p1_score = coalesce(a.score, 0), p2_score = coalesce(b.score, 0), updated_at = now()
       where id = m.id and note is null;
      continue;
    end if;
    perform public.event_finish_match(m.id, w, 'arena',
      format('Won %s–%s in the arena', greatest(coalesce(a.score, 0), coalesce(b.score, 0)), least(coalesce(a.score, 0), coalesce(b.score, 0))),
      coalesce(a.score, 0), coalesce(b.score, 0));
    done := done + 1;
  end loop;
  return done;
end;
$$;

-- The organizer can delete an event (and its match arenas)
create or replace function public.event_delete(p_e bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.events where id = p_e and created_by = auth.uid()) then
    raise exception 'Only the organizer can delete this event';
  end if;
  delete from public.events where id = p_e;
end;
$$;

-- ---------- Permissions ----------
revoke execute on function public.event_place(bigint, integer, uuid) from public, anon, authenticated;
revoke execute on function public.event_check(bigint) from public, anon, authenticated;
revoke execute on function public.event_maybe_finish(bigint) from public, anon, authenticated;
revoke execute on function public.event_finish_match(bigint, uuid, text, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.create_event(text, text, text, boolean, boolean, text, boolean, integer, text, timestamptz, integer, integer, integer) from public, anon;
revoke execute on function public.event_join(bigint, text) from public, anon;
revoke execute on function public.event_leave(bigint, uuid) from public, anon;
revoke execute on function public.event_invite(bigint, text) from public, anon;
revoke execute on function public.event_start(bigint) from public, anon;
revoke execute on function public.event_make_arena(bigint, integer, integer, integer, integer) from public, anon;
revoke execute on function public.event_make_arenas(bigint, integer, integer, integer, integer) from public, anon;
revoke execute on function public.event_report(bigint, uuid) from public, anon;
revoke execute on function public.event_undo(bigint) from public, anon;
revoke execute on function public.event_delete(bigint) from public, anon;
revoke execute on function public.event_sync(bigint) from public;
grant execute on function public.create_event(text, text, text, boolean, boolean, text, boolean, integer, text, timestamptz, integer, integer, integer) to authenticated;
grant execute on function public.event_join(bigint, text) to authenticated;
grant execute on function public.event_leave(bigint, uuid) to authenticated;
grant execute on function public.event_invite(bigint, text) to authenticated;
grant execute on function public.event_start(bigint) to authenticated;
grant execute on function public.event_make_arena(bigint, integer, integer, integer, integer) to authenticated;
grant execute on function public.event_make_arenas(bigint, integer, integer, integer, integer) to authenticated;
grant execute on function public.event_report(bigint, uuid) to authenticated;
grant execute on function public.event_undo(bigint) to authenticated;
grant execute on function public.event_delete(bigint) to authenticated;
grant execute on function public.event_sync(bigint) to anon, authenticated;
grant execute on function public.event_has_code(bigint) to anon, authenticated;
