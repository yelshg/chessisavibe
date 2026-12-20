-- 021: Saved games can also hold analyses from the Analysis board (moves, side lines, names).
-- An analysis is kept in the row itself, so it doesn't need a played game behind it.

alter table public.collection_games
  add column if not exists analysis jsonb,
  add column if not exists title text;

-- Exactly one of: a member game, a Stockfish game, or an analysis
alter table public.collection_games drop constraint if exists collection_games_check;
alter table public.collection_games drop constraint if exists collection_games_one_item;
alter table public.collection_games add constraint collection_games_one_item check (
  (game_id is not null)::int + (bot_game_id is not null)::int + (analysis is not null)::int = 1
);
-- Keep analyses small and well formed
alter table public.collection_games drop constraint if exists collection_games_analysis_ok;
alter table public.collection_games add constraint collection_games_analysis_ok check (
  analysis is null or (jsonb_typeof(analysis) = 'object' and analysis ? 'fen' and pg_column_size(analysis) <= 60000)
);
alter table public.collection_games drop constraint if exists collection_games_title_ok;
alter table public.collection_games add constraint collection_games_title_ok check (title is null or char_length(title) <= 80);

-- Adding is still only to your own collection (the existing policy); members may now send an analysis too
grant insert (analysis, title) on public.collection_games to authenticated;

-- Check: should list analysis and title
select column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'collection_games' and column_name in ('analysis', 'title');
