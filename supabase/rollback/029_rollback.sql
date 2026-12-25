-- Undoes 029_live_game.sql: removes its three functions. No table, game, rating or member data is touched.
-- The website keeps working without them: guard.js then works out the same answer from the member's own active games,
-- and the opening-explorer function answers as it did before. Safe to run again.
begin;
set local lock_timeout = '5s';
drop function if exists public.my_live_game();
drop function if exists public.live_game_of(uuid);
drop function if exists public.live_until(public.games);
commit;
select count(*) as left_over from pg_proc where pronamespace = 'public'::regnamespace and proname in ('my_live_game', 'live_game_of', 'live_until');   -- 0
