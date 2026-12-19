-- Chess Is A Vibe: arena tournaments (like Lichess arenas)
-- Members create an arena with a time control, length and start time. Players join, get paired
-- automatically with someone near their place in the standings, and play as many games as they can
-- until the arena ends.
-- Scoring: win 2, draw 1, loss 0. Arena streaks: after two wins in a row, wins count 4 and draws 2
-- until a game isn't won. Berserk: halve your clock and lose the increment for +1 on a win (needs at
-- least 7 moves of your own). Only the first of two draws in a row scores, unless it lasted 30+ moves.
-- Games still going when the arena ends don't count.

-- ---------- Tables ----------
create table if not exists public.tournaments (
  id bigint generated always as identity primary key,
  created_by uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 40),
  description text check (char_length(description) <= 600),
  base_seconds integer not null check (base_seconds between 15 and 3600),
  increment_seconds integer not null check (increment_seconds between 0 and 60),
  time_class text not null check (time_class in ('bullet', 'blitz', 'rapid')),
  rated boolean not null default true,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  minutes integer not null check (minutes between 20 and 720),
  berserkable boolean not null default true,
  streaks boolean not null default true,
  chat text not null default 'everyone' check (chat in ('everyone', 'players', 'none')),
  entry_code text check (char_length(entry_code) between 1 and 30),
  min_rated_games integer not null default 0 check (min_rated_games between 0 and 200),
  min_rating integer check (min_rating between 100 and 3000),
  max_rating integer check (max_rating between 100 and 3000),
  min_account_days integer not null default 0 check (min_account_days between 0 and 365),
  allowed_usernames text[],
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists tournaments_time_idx on public.tournaments (starts_at desc);

create table if not exists public.tournament_players (
  tournament_id bigint not null references public.tournaments(id) on delete cascade,
  player uuid not null references public.profiles(id) on delete cascade,
  score integer not null default 0,
  games integer not null default 0,
  wins integer not null default 0,
  draws integer not null default 0,
  losses integer not null default 0,
  win_streak integer not null default 0,        -- wins in a row right now (2+ = "on fire")
  berserks integer not null default 0,
  opp_rating_sum integer not null default 0,    -- for the performance rating (tie-break)
  sheet jsonb not null default '[]',            -- one entry per game: {g: game id, p: points, r: w/d/l, f: on fire, b: berserk}
  color_balance integer not null default 0,     -- whites minus blacks, to share out colours
  last_opponent uuid,
  active boolean not null default true,         -- false = paused (not paired)
  last_seen timestamptz not null default now(), -- on the arena page recently?
  joined_at timestamptz not null default now(),
  primary key (tournament_id, player)
);
create index if not exists tournament_players_rank_idx on public.tournament_players (tournament_id, score desc);

create table if not exists public.tournament_messages (
  id bigint generated always as identity primary key,
  tournament_id bigint not null references public.tournaments(id) on delete cascade,
  author uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);
create index if not exists tournament_messages_idx on public.tournament_messages (tournament_id, created_at desc);

alter table public.games add column if not exists tournament_id bigint references public.tournaments(id) on delete set null;
alter table public.games add column if not exists white_berserk boolean not null default false;
alter table public.games add column if not exists black_berserk boolean not null default false;
create index if not exists games_tournament_idx on public.games (tournament_id) where tournament_id is not null;
-- Arenas allow 15-second games (¼ minute)
alter table public.games drop constraint if exists games_base_seconds_check;
alter table public.games add constraint games_base_seconds_check check (base_seconds between 15 and 10800);

alter table public.notifications add column if not exists tournament_id bigint references public.tournaments(id) on delete cascade;

-- ---------- Who can see what ----------
alter table public.tournaments enable row level security;
alter table public.tournament_players enable row level security;
alter table public.tournament_messages enable row level security;
create policy "Arenas are public" on public.tournaments for select using (true);
create policy "Arena standings are public" on public.tournament_players for select using (true);
create policy "Arena chat is public" on public.tournament_messages for select using (true);
revoke all on public.tournaments, public.tournament_players, public.tournament_messages from anon, authenticated;
-- Everything except the entry code is readable
grant select (id, created_by, name, description, base_seconds, increment_seconds, time_class, rated, starts_at, ends_at,
              minutes, berserkable, streaks, chat, min_rated_games, min_rating, max_rating, min_account_days,
              allowed_usernames, created_at) on public.tournaments to anon, authenticated;
grant select on public.tournament_players, public.tournament_messages to anon, authenticated;

alter publication supabase_realtime add table public.tournament_players;
alter publication supabase_realtime add table public.tournament_messages;

-- Does this arena need an entry code? (the code itself stays secret)
create or replace function public.arena_has_code(p_t bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select entry_code is not null from public.tournaments where id = p_t;
$$;

-- ---------- Creating an arena ----------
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
  if (select count(*) from public.tournaments where created_by = me and ends_at > now()) >= 3 then
    raise exception 'You already have 3 upcoming or running arenas';
  end if;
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

-- The creator can end a running arena early, or cancel one that hasn't started
create or replace function public.end_arena(p_t bigint) returns text
language plpgsql security definer set search_path = '' as $$
declare t public.tournaments;
begin
  select * into t from public.tournaments where id = p_t for update;
  if t.id is null or t.created_by is distinct from auth.uid() then raise exception 'Only the arena''s creator can do this'; end if;
  if now() < t.starts_at then delete from public.tournaments where id = p_t; return 'cancelled'; end if;
  if now() >= t.ends_at then return 'over'; end if;
  update public.tournaments set ends_at = now() where id = p_t;
  return 'ended';
end;
$$;

-- ---------- Joining ----------
-- Returns null if the player may join, or the reason they can't
create or replace function public.arena_block_reason(p_t bigint, p_player uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare t public.tournaments; p public.profiles; n integer; r integer;
begin
  select * into t from public.tournaments where id = p_t;
  select * into p from public.profiles where id = p_player;
  if t.id is null then return 'This arena doesn''t exist'; end if;
  if p.id is null then return 'Please log in first'; end if;
  if now() >= t.ends_at then return 'This arena is over'; end if;
  n := case t.time_class when 'bullet' then p.games_bullet when 'blitz' then p.games_blitz else p.games_rapid end;
  r := case t.time_class when 'bullet' then p.rating_bullet when 'blitz' then p.rating_blitz else p.rating_rapid end;
  if t.allowed_usernames is not null and not (lower(p.username) = any (t.allowed_usernames)) and p.id <> t.created_by then
    return 'This arena is only for invited players';
  end if;
  if n < t.min_rated_games then return format('You need %s rated %s games (you have %s)', t.min_rated_games, t.time_class, n); end if;
  if t.min_rating is not null and (n < 5 or r < t.min_rating) then
    return format('You need a %s rating of at least %s', t.time_class, t.min_rating);
  end if;
  if t.max_rating is not null and n >= 5 and r > t.max_rating then
    return format('Your %s rating is above %s', t.time_class, t.max_rating);
  end if;
  if p.created_at > now() - make_interval(days => t.min_account_days) then
    return format('Your account must be at least %s days old', t.min_account_days);
  end if;
  return null;
end;
$$;

create or replace function public.arena_join(p_t bigint, p_code text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); t public.tournaments; why text;
begin
  if me is null then raise exception 'Please log in first'; end if;
  select * into t from public.tournaments where id = p_t;
  if t.id is null then raise exception 'This arena doesn''t exist'; end if;
  if exists (select 1 from public.tournament_players where tournament_id = p_t and player = me) then
    update public.tournament_players set active = true, last_seen = now() where tournament_id = p_t and player = me;
    return;
  end if;
  if t.entry_code is not null and coalesce(trim(p_code), '') <> t.entry_code and me <> t.created_by then
    raise exception 'Wrong entry code';
  end if;
  why := public.arena_block_reason(p_t, me);
  if why is not null then raise exception '%', why; end if;
  insert into public.tournament_players (tournament_id, player) values (p_t, me);
end;
$$;

-- Pause (keep your score, stop being paired). Before the start, this leaves the arena.
create or replace function public.arena_pause(p_t bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.tournaments;
begin
  select * into t from public.tournaments where id = p_t;
  if now() < t.starts_at then
    delete from public.tournament_players where tournament_id = p_t and player = auth.uid();
  else
    update public.tournament_players set active = false where tournament_id = p_t and player = auth.uid();
  end if;
end;
$$;

-- ---------- Pairing ----------
-- Pairs waiting players: those who joined, aren't paused, were on the arena page in the last
-- 20 seconds and aren't in a game. Players are paired with someone close to them in the standings,
-- not the opponent they just played (unless they're the only two left).
create or replace function public.arena_pair(p_t bigint) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  t public.tournaments; pool uuid[]; used uuid[] := '{}'; a uuid; b uuid; i integer; j integer; n integer;
  total integer; pa public.tournament_players; pb public.tournament_players; w uuid; bl uuid; made integer := 0;
begin
  select * into t from public.tournaments where id = p_t;
  if t.id is null or now() < t.starts_at or now() >= t.ends_at then return 0; end if;
  select array_agg(tp.player order by tp.score desc, tp.joined_at) into pool
    from public.tournament_players tp
   where tp.tournament_id = p_t and tp.active and tp.last_seen > now() - interval '20 seconds'
     and not exists (select 1 from public.games g where g.tournament_id = p_t and g.status = 'active'
                                                   and tp.player in (g.white, g.black));
  n := coalesce(cardinality(pool), 0);
  if n < 2 then return 0; end if;
  select count(*) into total from public.tournament_players
   where tournament_id = p_t and active and last_seen > now() - interval '20 seconds';
  for i in 1 .. n loop
    a := pool[i];
    if a = any (used) then continue; end if;
    select * into pa from public.tournament_players where tournament_id = p_t and player = a;
    b := null;
    for j in i + 1 .. n loop
      if pool[j] = any (used) then continue; end if;
      select * into pb from public.tournament_players where tournament_id = p_t and player = pool[j];
      if (pa.last_opponent is distinct from pool[j] and pb.last_opponent is distinct from a) or total <= 2 then
        b := pool[j]; exit;
      end if;
    end loop;
    if b is null then continue; end if;
    used := used || a || b;
    -- Colours: whoever has had White less often gets White
    if pa.color_balance < pb.color_balance or (pa.color_balance = pb.color_balance and random() < 0.5) then
      w := a; bl := b; else w := b; bl := a; end if;
    insert into public.games (white, black, challenger, base_seconds, increment_seconds, time_class, rated, status,
                              started_at, last_move_at, white_ms, black_ms, white_rating, black_rating, tournament_id)
    values (w, bl, w, t.base_seconds, t.increment_seconds, t.time_class, t.rated, 'active',
            now(), now(), t.base_seconds * 1000, t.base_seconds * 1000,
            public.player_rating(w, t.time_class), public.player_rating(bl, t.time_class), p_t);
    update public.tournament_players set last_opponent = bl, color_balance = color_balance + 1 where tournament_id = p_t and player = w;
    update public.tournament_players set last_opponent = w, color_balance = color_balance - 1 where tournament_id = p_t and player = bl;
    made := made + 1;
  end loop;
  return made;
end;
$$;

-- Called every few seconds by everyone on the arena page: marks you as present, aborts games where
-- someone didn't make their first move within 30 seconds (and pauses that player), pairs waiting
-- players, and returns your current game in this arena (or null).
create or replace function public.arena_tick(p_t bigint) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); g public.games; gid bigint;
begin
  if me is not null then
    update public.tournament_players set last_seen = now() where tournament_id = p_t and player = me;
  end if;
  -- One player's tick does the work; the others skip it rather than wait
  if pg_try_advisory_xact_lock(hashtext('arena:' || p_t)) then
    for g in select * from public.games
              where tournament_id = p_t and status = 'active' and coalesce(array_length(moves, 1), 0) < 2
                and last_move_at < now() - interval '30 seconds'
    loop
      update public.games set status = 'aborted', ended_at = now(), draw_offer = null where id = g.id;
      update public.tournament_players set active = false
       where tournament_id = p_t and player = case when coalesce(array_length(g.moves, 1), 0) = 0 then g.white else g.black end;
    end loop;
    perform public.arena_pair(p_t);
  end if;
  select id into gid from public.games
   where tournament_id = p_t and status = 'active' and me in (white, black) order by id desc limit 1;
  return gid;
end;
$$;

-- ---------- Scoring ----------
create or replace function public.arena_score_game() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  t public.tournaments; side text; pid uuid; opp_rating integer; res text; berserk boolean; fire boolean;
  tp public.tournament_players; pts integer; my_moves integer; prev text; plies integer;
begin
  if new.tournament_id is null or old.status <> 'active' or new.status <> 'finished' then return new; end if;
  select * into t from public.tournaments where id = new.tournament_id;
  if t.id is null or new.ended_at > t.ends_at then return new; end if;   -- finished after the arena ended
  plies := coalesce(array_length(new.moves, 1), 0);
  foreach side in array array['white', 'black'] loop
    pid := case when side = 'white' then new.white else new.black end;
    opp_rating := case when side = 'white' then new.black_rating else new.white_rating end;
    berserk := case when side = 'white' then new.white_berserk else new.black_berserk end;
    res := case when new.result = '1/2-1/2' then 'd'
                when (new.result = '1-0') = (side = 'white') then 'w' else 'l' end;
    select * into tp from public.tournament_players where tournament_id = t.id and player = pid for update;
    if tp.player is null then continue; end if;
    fire := t.streaks and tp.win_streak >= 2;
    my_moves := case when side = 'white' then (plies + 1) / 2 else plies / 2 end;
    prev := case when jsonb_array_length(tp.sheet) > 0 then tp.sheet -> -1 ->> 'r' end;
    pts := case res when 'w' then (case when fire then 4 else 2 end)
                    when 'd' then (case when fire then 2 else 1 end)
                    else 0 end;
    -- Draw streaks: a second draw in a row scores nothing unless it lasted more than 30 moves
    if res = 'd' and prev = 'd' and plies <= 60 then pts := 0; end if;
    -- Berserk bonus for a win, if you played at least 7 moves
    if res = 'w' and berserk and my_moves >= 7 then pts := pts + 1; end if;
    update public.tournament_players set
      score = score + pts, games = games + 1,
      wins = wins + (res = 'w')::int, draws = draws + (res = 'd')::int, losses = losses + (res = 'l')::int,
      win_streak = case when res = 'w' then win_streak + 1 else 0 end,
      berserks = berserks + berserk::int,
      opp_rating_sum = opp_rating_sum + coalesce(opp_rating, 1200),
      sheet = sheet || jsonb_build_array(jsonb_build_object('g', new.id, 'p', pts, 'r', res, 'f', fire, 'b', berserk))
    where tournament_id = t.id and player = pid;
  end loop;
  return new;
end;
$$;
drop trigger if exists arena_score on public.games;
create trigger arena_score after update of status on public.games
  for each row execute function public.arena_score_game();

-- ---------- Berserk ----------
-- Before your first move: halve your clock and give up the increment
create or replace function public.arena_berserk(p_game bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games; t public.tournaments; me uuid := auth.uid(); ply integer; is_white boolean;
begin
  select * into g from public.games where id = p_game for update;
  if g.id is null or g.tournament_id is null or g.status <> 'active' or me not in (g.white, g.black) then
    raise exception 'You can''t berserk this game';
  end if;
  select * into t from public.tournaments where id = g.tournament_id;
  if not t.berserkable then raise exception 'Berserk is off in this arena'; end if;
  is_white := me = g.white;
  ply := coalesce(array_length(g.moves, 1), 0);
  if (is_white and ply > 0) or (not is_white and ply > 1) then raise exception 'Berserk only before your first move'; end if;
  if is_white and not g.white_berserk then
    update public.games set white_berserk = true, white_ms = (g.base_seconds * 1000) / 2 where id = p_game;
  elsif not is_white and not g.black_berserk then
    update public.games set black_berserk = true, black_ms = (g.base_seconds * 1000) / 2 where id = p_game;
  end if;
end;
$$;

-- Moves: same as before, except a player who went berserk gets no increment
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
$$;

-- Draw offers: in arena games, not before move 30 (stops quick agreed draws)
create or replace function public.offer_draw(p_game bigint) returns text
language plpgsql security definer set search_path = '' as $$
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
$$;

-- ---------- Chat and invites ----------
create or replace function public.arena_say(p_t bigint, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); t public.tournaments; b text := trim(coalesce(p_body, ''));
begin
  if me is null then raise exception 'Please log in first'; end if;
  select * into t from public.tournaments where id = p_t;
  if t.id is null or t.chat = 'none' then raise exception 'Chat is off in this arena'; end if;
  if t.chat = 'players' and me <> t.created_by
     and not exists (select 1 from public.tournament_players where tournament_id = p_t and player = me) then
    raise exception 'Only players in this arena can chat';
  end if;
  if char_length(b) = 0 then return; end if;
  if char_length(b) > 300 then raise exception 'Messages are at most 300 characters'; end if;
  if exists (select 1 from public.tournament_messages where tournament_id = p_t and author = me
              and created_at > now() - interval '2 seconds') then
    raise exception 'Slow down a little';
  end if;
  insert into public.tournament_messages (tournament_id, author, body) values (p_t, me, b);
end;
$$;

create or replace function public.arena_invite(p_t bigint, p_username text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); t public.tournaments; who uuid;
begin
  if me is null then raise exception 'Please log in first'; end if;
  select * into t from public.tournaments where id = p_t;
  if t.id is null or now() >= t.ends_at then raise exception 'This arena is over'; end if;
  select id into who from public.profiles where lower(username) = lower(trim(p_username));
  if who is null then raise exception 'No member called %', p_username; end if;
  if who = me then raise exception 'That''s you!'; end if;
  if exists (select 1 from public.notifications where user_id = who and type = 'arena_invite' and tournament_id = p_t) then
    raise exception '% has already been invited', p_username;
  end if;
  if (select count(*) from public.notifications where actor = me and type = 'arena_invite' and tournament_id = p_t) >= 50 then
    raise exception 'You''ve sent the most invites allowed for this arena';
  end if;
  -- Private arenas: an invite by the creator also lets the player in
  if t.allowed_usernames is not null and me = t.created_by then
    update public.tournaments set allowed_usernames = array_append(allowed_usernames, lower(trim(p_username)))
     where id = p_t and not (lower(trim(p_username)) = any (allowed_usernames));
  end if;
  insert into public.notifications (user_id, actor, type, tournament_id) values (who, me, 'arena_invite', p_t);
end;
$$;

-- ---------- Permissions ----------
revoke execute on function public.create_arena(text, text, integer, integer, integer, timestamptz, boolean, boolean, boolean, text, text, integer, integer, integer, integer, text[]) from public, anon;
revoke execute on function public.end_arena(bigint) from public, anon;
revoke execute on function public.arena_join(bigint, text) from public, anon;
revoke execute on function public.arena_pause(bigint) from public, anon;
revoke execute on function public.arena_pair(bigint) from public, anon, authenticated;
revoke execute on function public.arena_tick(bigint) from public;
revoke execute on function public.arena_berserk(bigint) from public, anon;
revoke execute on function public.arena_say(bigint, text) from public, anon;
revoke execute on function public.arena_invite(bigint, text) from public, anon;
revoke execute on function public.arena_block_reason(bigint, uuid) from public;
revoke execute on function public.arena_score_game() from public, anon, authenticated;
grant execute on function public.create_arena(text, text, integer, integer, integer, timestamptz, boolean, boolean, boolean, text, text, integer, integer, integer, integer, text[]) to authenticated;
grant execute on function public.end_arena(bigint) to authenticated;
grant execute on function public.arena_join(bigint, text) to authenticated;
grant execute on function public.arena_pause(bigint) to authenticated;
grant execute on function public.arena_tick(bigint) to anon, authenticated;
grant execute on function public.arena_berserk(bigint) to authenticated;
grant execute on function public.arena_say(bigint, text) to authenticated;
grant execute on function public.arena_invite(bigint, text) to authenticated;
grant execute on function public.arena_block_reason(bigint, uuid) to authenticated;
grant execute on function public.arena_has_code(bigint) to anon, authenticated;
revoke execute on function public.apply_move(bigint, uuid, integer, text, text, text) from public, anon, authenticated;
grant execute on function public.apply_move(bigint, uuid, integer, text, text, text) to service_role;
