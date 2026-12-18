-- Chess Is A Vibe: game lists
-- 1. Accuracy for member games (filled in the first time anyone signed in opens the game review)
-- 2. Saved games against Stockfish, visible only to the player who played them

-- ---------- Accuracy on member games ----------
alter table public.games
  add column if not exists white_accuracy numeric(4,1),
  add column if not exists black_accuracy numeric(4,1);

create or replace function public.save_game_accuracy(p_game bigint, p_white numeric, p_black numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Please log in.'; end if;
  if p_white is null or p_black is null or p_white not between 0 and 100 or p_black not between 0 and 100 then
    raise exception 'Accuracy must be between 0 and 100.';
  end if;
  -- Only finished games, and only the first time (it is the same Stockfish result for everyone)
  update public.games
     set white_accuracy = round(p_white, 1), black_accuracy = round(p_black, 1)
   where id = p_game and status = 'finished' and white_accuracy is null;
end $$;
revoke all on function public.save_game_accuracy(bigint, numeric, numeric) from public, anon;
grant execute on function public.save_game_accuracy(bigint, numeric, numeric) to authenticated;

-- ---------- Games against Stockfish ----------
create table if not exists public.bot_games (
  id bigint generated always as identity primary key,
  player uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  level integer not null check (level between 1 and 8),
  my_color text not null check (my_color in ('w', 'b')),
  result text not null check (result in ('1-0', '0-1', '1/2-1/2')),
  reason text check (char_length(reason) <= 40),
  moves text[] not null check (cardinality(moves) between 2 and 1200),
  my_accuracy numeric(4,1) check (my_accuracy between 0 and 100),
  bot_accuracy numeric(4,1) check (bot_accuracy between 0 and 100),
  created_at timestamptz not null default now()
);
create index if not exists bot_games_player_idx on public.bot_games (player, created_at desc);

alter table public.bot_games enable row level security;
create policy "Players see their own Stockfish games"
  on public.bot_games for select to authenticated using (player = (select auth.uid()));
create policy "Players save their own Stockfish games"
  on public.bot_games for insert to authenticated with check (player = (select auth.uid()));
create policy "Players add accuracy to their own Stockfish games"
  on public.bot_games for update to authenticated using (player = (select auth.uid())) with check (player = (select auth.uid()));
create policy "Players delete their own Stockfish games"
  on public.bot_games for delete to authenticated using (player = (select auth.uid()));

revoke all on public.bot_games from anon, authenticated;
grant select, insert, delete on public.bot_games to authenticated;
grant update (my_accuracy, bot_accuracy) on public.bot_games to authenticated;
