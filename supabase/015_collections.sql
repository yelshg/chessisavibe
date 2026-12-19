-- 015: Saved games. Members sort games into their own named collections (private to them).
-- A collection can hold member games (public.games) and their own games against Stockfish (public.bot_games).

create table if not exists public.collections (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  icon text not null default '♞' check (icon in ('♔', '♕', '♖', '♗', '♘', '♙', '♚', '♛', '♜', '♝', '♞', '♟')),
  color text not null default '#ff8c1a' check (color ~ '^#[0-9a-f]{6}$'),
  created_at timestamptz not null default now()
);
create index if not exists collections_owner_idx on public.collections (owner, created_at);

create table if not exists public.collection_games (
  id bigint generated always as identity primary key,
  collection_id bigint not null references public.collections(id) on delete cascade,
  game_id bigint references public.games(id) on delete cascade,
  bot_game_id bigint references public.bot_games(id) on delete cascade,
  added_at timestamptz not null default now(),
  check ((game_id is null) <> (bot_game_id is null))
);
create unique index if not exists collection_games_game_uq on public.collection_games (collection_id, game_id) where game_id is not null;
create unique index if not exists collection_games_bot_uq on public.collection_games (collection_id, bot_game_id) where bot_game_id is not null;
create index if not exists collection_games_game_idx on public.collection_games (game_id) where game_id is not null;
create index if not exists collection_games_bot_idx on public.collection_games (bot_game_id) where bot_game_id is not null;

-- Limits: 100 collections per member, 1000 games per collection
create or replace function public.collections_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'collections' then
    if (select count(*) from public.collections where owner = new.owner) >= 100 then
      raise exception 'You can have up to 100 collections.';
    end if;
  elsif (select count(*) from public.collection_games where collection_id = new.collection_id) >= 1000 then
    raise exception 'A collection can hold up to 1000 games.';
  end if;
  return new;
end $$;
drop trigger if exists collections_limit on public.collections;
create trigger collections_limit before insert on public.collections for each row execute function public.collections_limit();
drop trigger if exists collection_games_limit on public.collection_games;
create trigger collection_games_limit before insert on public.collection_games for each row execute function public.collections_limit();

alter table public.collections enable row level security;
alter table public.collection_games enable row level security;

drop policy if exists "Members see their own collections" on public.collections;
create policy "Members see their own collections" on public.collections for select to authenticated
  using (owner = (select auth.uid()));
drop policy if exists "Members create their own collections" on public.collections;
create policy "Members create their own collections" on public.collections for insert to authenticated
  with check (owner = (select auth.uid()));
drop policy if exists "Members edit their own collections" on public.collections;
create policy "Members edit their own collections" on public.collections for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
drop policy if exists "Members delete their own collections" on public.collections;
create policy "Members delete their own collections" on public.collections for delete to authenticated
  using (owner = (select auth.uid()));

drop policy if exists "Members see games in their collections" on public.collection_games;
create policy "Members see games in their collections" on public.collection_games for select to authenticated
  using (exists (select 1 from public.collections c where c.id = collection_id and c.owner = (select auth.uid())));
-- Add: only to their own collection, and only a game they can see (a finished member game, or their own Stockfish game)
drop policy if exists "Members add games to their collections" on public.collection_games;
create policy "Members add games to their collections" on public.collection_games for insert to authenticated
  with check (
    exists (select 1 from public.collections c where c.id = collection_id and c.owner = (select auth.uid()))
    and (game_id is null or exists (select 1 from public.games g where g.id = game_id and g.status = 'finished'))
    and (bot_game_id is null or exists (select 1 from public.bot_games b where b.id = bot_game_id and b.player = (select auth.uid())))
  );
drop policy if exists "Members remove games from their collections" on public.collection_games;
create policy "Members remove games from their collections" on public.collection_games for delete to authenticated
  using (exists (select 1 from public.collections c where c.id = collection_id and c.owner = (select auth.uid())));

revoke all on public.collections from anon, authenticated;
revoke all on public.collection_games from anon, authenticated;
grant select, delete on public.collections to authenticated;
grant insert (name, icon, color) on public.collections to authenticated;
grant update (name, icon, color) on public.collections to authenticated;
grant select, delete on public.collection_games to authenticated;
grant insert (collection_id, game_id, bot_game_id) on public.collection_games to authenticated;
