-- Chess Is A Vibe: Elo club ratings
--   expected score E = 1 / (1 + 10^((opponent - you) / 400))
--   change = K x (score - E), rounded; K = 40 for a player's first 20 rated games
--   in that time control, then K = 20. Each player uses their own K. Ratings never go below 100.
-- games.rating_change stays White's change; black_rating_change is Black's (they can differ now).

alter table public.games add column if not exists black_rating_change integer;
update public.games set black_rating_change = -rating_change where rating_change is not null and black_rating_change is null;

create or replace function public.finish_game(p_game bigint, p_result text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  g public.games; expected float; score float;
  wg integer; bg integer; kw integer; kb integer; dw integer; db integer;
begin
  select * into g from public.games where id = p_game;
  wg := public.player_games(g.white, g.time_class);
  bg := public.player_games(g.black, g.time_class);
  if g.rated then
    expected := 1 / (1 + power(10, (g.black_rating - g.white_rating) / 400.0));
    score := case p_result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
    kw := case when wg < 20 then 40 else 20 end;
    kb := case when bg < 20 then 40 else 20 end;
    -- Changes are worked out from the ratings at the start of the game, never going below 100
    dw := greatest(100, g.white_rating + round(kw * (score - expected))::integer) - g.white_rating;
    db := greatest(100, g.black_rating + round(kb * (expected - score))::integer) - g.black_rating;
    update public.profiles set
      rating_bullet = case when g.time_class = 'bullet' then greatest(100, rating_bullet + case when id = g.white then dw else db end) else rating_bullet end,
      rating_blitz  = case when g.time_class = 'blitz'  then greatest(100, rating_blitz  + case when id = g.white then dw else db end) else rating_blitz end,
      rating_rapid  = case when g.time_class = 'rapid'  then greatest(100, rating_rapid  + case when id = g.white then dw else db end) else rating_rapid end,
      games_bullet  = games_bullet + case when g.time_class = 'bullet' then 1 else 0 end,
      games_blitz   = games_blitz  + case when g.time_class = 'blitz'  then 1 else 0 end,
      games_rapid   = games_rapid  + case when g.time_class = 'rapid'  then 1 else 0 end
    where id in (g.white, g.black);
  end if;
  update public.games set status = 'finished', result = p_result, termination = p_reason,
    ended_at = now(), draw_offer = null,
    rating_change = case when g.rated then dw end,
    black_rating_change = case when g.rated then db end,
    white_games = wg, black_games = bg
  where id = p_game;
end;
$$;
revoke execute on function public.finish_game(bigint, text, text) from public, anon, authenticated;
