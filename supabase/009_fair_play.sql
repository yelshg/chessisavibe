-- Chess Is A Vibe: fair play (cheating detection), part 1
-- Collects signals and lets admins review them. Nothing here punishes anyone automatically.

-- ---------- Admins ----------
create table if not exists public.admins (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

insert into public.admins (user_id)
select id from public.profiles where username = 'myeloisavibe'
on conflict (user_id) do nothing;

-- ---------- Time spent on each move (measured by the server) ----------
alter table public.games add column if not exists move_ms integer[] not null default '{}';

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
    left_ms := left_ms + g.increment_seconds * 1000;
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
revoke execute on function public.apply_move(bigint, uuid, integer, text, text, text) from public, anon, authenticated;
grant execute on function public.apply_move(bigint, uuid, integer, text, text, text) to service_role;

-- ---------- Leaving the game tab during your own turn ----------
create table if not exists public.fair_play_events (
  id bigint generated always as identity primary key,
  game_id bigint not null references public.games(id) on delete cascade,
  player uuid not null references public.profiles(id) on delete cascade,
  ply integer not null,
  away_ms integer not null,
  created_at timestamptz not null default now()
);
create index if not exists fair_play_events_player_idx on public.fair_play_events (player, created_at desc);
create index if not exists fair_play_events_game_idx on public.fair_play_events (game_id);
alter table public.fair_play_events enable row level security;
revoke all on public.fair_play_events from anon, authenticated;
grant select on public.fair_play_events to authenticated;
create policy "Admins see tab switches" on public.fair_play_events for select to authenticated using (public.is_admin());

-- The game page calls this when the player comes back to the tab
create or replace function public.log_focus_loss(p_game bigint, p_ply integer, p_away_ms integer) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games; me uuid := auth.uid(); n integer;
begin
  select * into g from public.games where id = p_game;
  if g.id is null or me is null or me not in (g.white, g.black) then return; end if;
  -- Still playing, or the game ended moments ago (they came back after it finished)
  if not (g.status = 'active' or (g.status = 'finished' and g.ended_at > now() - interval '2 minutes')) then return; end if;
  if p_ply < 0 or p_ply > coalesce(array_length(g.moves, 1), 0) then return; end if;
  -- Only count it if it was their own turn at that point
  if (p_ply % 2 = 0) <> (me = g.white) then return; end if;
  if p_away_ms < 300 or p_away_ms > 3600000 then return; end if;
  select count(*) into n from public.fair_play_events where game_id = p_game and player = me;
  if n >= 200 then return; end if;
  insert into public.fair_play_events (game_id, player, ply, away_ms) values (p_game, me, p_ply, p_away_ms);
end;
$$;
revoke execute on function public.log_focus_loss(bigint, integer, integer) from public, anon;
grant execute on function public.log_focus_loss(bigint, integer, integer) to authenticated;

-- ---------- Reports from opponents ----------
create table if not exists public.fair_play_reports (
  id bigint generated always as identity primary key,
  game_id bigint not null references public.games(id) on delete cascade,
  reporter uuid not null references public.profiles(id) on delete cascade,
  reported uuid not null references public.profiles(id) on delete cascade,
  reason text check (char_length(reason) <= 500),
  created_at timestamptz not null default now(),
  unique (game_id, reporter)
);
create index if not exists fair_play_reports_reported_idx on public.fair_play_reports (reported, created_at desc);
alter table public.fair_play_reports enable row level security;
revoke all on public.fair_play_reports from anon, authenticated;
grant select on public.fair_play_reports to authenticated;
create policy "Admins see reports; players see their own" on public.fair_play_reports for select to authenticated
  using (public.is_admin() or reporter = (select auth.uid()));

create or replace function public.report_player(p_game bigint, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games; me uuid := auth.uid();
begin
  select * into g from public.games where id = p_game;
  if g.id is null or me is null or me not in (g.white, g.black) then raise exception 'You can only report a player from your own game'; end if;
  if g.status <> 'finished' then raise exception 'You can report a player once the game is over'; end if;
  insert into public.fair_play_reports (game_id, reporter, reported, reason)
  values (p_game, me, case when me = g.white then g.black else g.white end, left(coalesce(p_reason, ''), 500))
  on conflict (game_id, reporter) do update set reason = excluded.reason, created_at = now();
end;
$$;
revoke execute on function public.report_player(bigint, text) from public, anon;
grant execute on function public.report_player(bigint, text) to authenticated;

-- ---------- Deep checks run by an admin ----------
create table if not exists public.fair_play_checks (
  game_id bigint not null references public.games(id) on delete cascade,
  player uuid not null references public.profiles(id) on delete cascade,
  checked_by uuid references public.profiles(id) on delete set null,
  moves integer not null,          -- moves checked (after the opening)
  top1 numeric(4,1) not null,      -- % matching Stockfish's first choice
  top3 numeric(4,1) not null,      -- % within Stockfish's top 3
  acpl numeric(6,1) not null,      -- average points (centipawns) lost per move
  hard_moves integer not null,     -- positions with one clearly best move
  hard_top1 numeric(4,1),          -- % of those where they found it
  created_at timestamptz not null default now(),
  primary key (game_id, player)
);
alter table public.fair_play_checks enable row level security;
revoke all on public.fair_play_checks from anon, authenticated;
grant select on public.fair_play_checks to authenticated;
create policy "Admins see deep checks" on public.fair_play_checks for select to authenticated using (public.is_admin());

create or replace function public.save_fair_play_check(p_game bigint, p_player uuid, p_moves integer, p_top1 numeric,
  p_top3 numeric, p_acpl numeric, p_hard_moves integer, p_hard_top1 numeric) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Only admins can save deep checks'; end if;
  if not exists (select 1 from public.games where id = p_game and p_player in (white, black)) then raise exception 'That player isn''t in this game'; end if;
  insert into public.fair_play_checks (game_id, player, checked_by, moves, top1, top3, acpl, hard_moves, hard_top1)
  values (p_game, p_player, auth.uid(), p_moves, least(100, greatest(0, p_top1)), least(100, greatest(0, p_top3)),
          least(9999, greatest(0, p_acpl)), p_hard_moves, case when p_hard_top1 is null then null else least(100, greatest(0, p_hard_top1)) end)
  on conflict (game_id, player) do update set checked_by = excluded.checked_by, moves = excluded.moves, top1 = excluded.top1,
    top3 = excluded.top3, acpl = excluded.acpl, hard_moves = excluded.hard_moves, hard_top1 = excluded.hard_top1, created_at = now();
end;
$$;
revoke execute on function public.save_fair_play_check(bigint, uuid, integer, numeric, numeric, numeric, integer, numeric) from public, anon;
grant execute on function public.save_fair_play_check(bigint, uuid, integer, numeric, numeric, numeric, integer, numeric) to authenticated;
