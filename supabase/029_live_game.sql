-- 029: Does this member have a live game against another member?
-- The one rule behind the fair-play restrictions: while the answer is yes, the site's help tools (analysis, explorer,
-- courses, puzzles, review and so on) are paused for that member. guard.js asks for it in the browser, and server
-- functions that give help ask for it too (opening-explorer).
--   * Rated and casual games count alike. Games against the computer are not in this table, so they never count.
--     Watching a game never counts: only White and Black are looked at.
--   * A game counts only while its clocks could still be running, so a game that was left behind can't lock anyone out.
--   * Nothing is recorded. Asking changes nothing.
-- Adds three functions. Changes no table, no existing function, no game, rating or member data.
-- Needs 027_clock.sql and 028_first_move_draws.sql. Safe to run again. Undo: rollback/029_rollback.sql

begin;
set local lock_timeout = '5s';

do $$
begin
  if to_regprocedure('public.flag_time(public.games)') is null or to_regprocedure('public.first_move_due(public.games)') is null then
    raise exception 'Run 027_clock.sql and 028_first_move_draws.sql first. Nothing was changed.';
  end if;
end $$;

-- Until when this game can be called live without another move. Null when it isn't being played.
-- The half minute is for the server's own check, which ends such games every 10 seconds.
-- A future training mode in which help is allowed on purpose belongs here: give those games their own mark in
-- public.games, answer null for them, and say so clearly on the game page to both players.
create or replace function public.live_until(g public.games) returns timestamptz
language sql stable set search_path = '' as $$
  select case when g.status = 'active' then
    coalesce(public.flag_time(g),                             -- both have moved: the clock of the player to move
             public.first_move_due(g),                        -- waiting for a first move
             g.last_move_at + case when g.tournament_id is not null then interval '60 seconds'   -- arenas cancel after 30 seconds
                                   else interval '10 minutes' end)                               -- the first-move deadline is switched off
    + interval '30 seconds' end;
$$;

-- For server functions. The live game of any member (the newest, if there are more), or null
create or replace function public.live_game_of(p_player uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select g.id from public.games g
   where g.status = 'active' and p_player in (g.white, g.black) and public.live_until(g) > now()
   order by g.started_at desc nulls last, g.id desc limit 1;
$$;

-- For the website: your own only. { "game": 123, "left_ms": 60000 } or { "game": null }.
-- left_ms: the game can't last longer than this without news (both clocks together). It is used only while the
-- member's connection is down
create or replace function public.my_live_game() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select jsonb_build_object('game', g.id, 'left_ms',
        greatest(0, extract(epoch from (public.live_until(g) - now())) * 1000)::bigint
        + case when coalesce(array_length(g.moves, 1), 0) < 2 then coalesce(g.white_ms, 0) + coalesce(g.black_ms, 0)
               when array_length(g.moves, 1) % 2 = 0 then coalesce(g.black_ms, 0) else coalesce(g.white_ms, 0) end)
       from public.games g where g.id = public.live_game_of(auth.uid())),
    jsonb_build_object('game', null));
$$;

revoke all on function public.live_until(public.games) from public, anon, authenticated;
revoke all on function public.live_game_of(uuid) from public, anon, authenticated;
grant execute on function public.live_game_of(uuid) to service_role;
revoke all on function public.my_live_game() from public, anon;
grant execute on function public.my_live_game() to authenticated;

commit;
