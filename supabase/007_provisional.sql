-- Chess Is A Vibe: a player only gets a rating in a time control after 5 rated games in it.
-- Counts rated games per time control; until a player has 5, the site shows "Unrated".

alter table public.profiles
  add column if not exists games_bullet integer not null default 0,
  add column if not exists games_blitz integer not null default 0,
  add column if not exists games_rapid integer not null default 0;

-- How many rated games each player had in that time control BEFORE the game (for game lists)
alter table public.games
  add column if not exists white_games integer,
  add column if not exists black_games integer;

-- Count the rated games already played
update public.profiles p set
  games_bullet = (select count(*) from public.games g where g.status = 'finished' and g.rated and g.time_class = 'bullet' and p.id in (g.white, g.black)),
  games_blitz  = (select count(*) from public.games g where g.status = 'finished' and g.rated and g.time_class = 'blitz'  and p.id in (g.white, g.black)),
  games_rapid  = (select count(*) from public.games g where g.status = 'finished' and g.rated and g.time_class = 'rapid'  and p.id in (g.white, g.black));

update public.games g set
  white_games = (select count(*) from public.games o where o.status = 'finished' and o.rated and o.time_class = g.time_class
                 and g.white in (o.white, o.black) and o.ended_at < g.ended_at),
  black_games = (select count(*) from public.games o where o.status = 'finished' and o.rated and o.time_class = g.time_class
                 and g.black in (o.white, o.black) and o.ended_at < g.ended_at)
 where g.status = 'finished' and g.rated;

create or replace function public.player_games(p_player uuid, p_class text) returns integer
language sql stable security definer set search_path = '' as $$
  select case p_class when 'bullet' then games_bullet when 'blitz' then games_blitz else games_rapid end
    from public.profiles where id = p_player;
$$;
revoke execute on function public.player_games(uuid, text) from public, anon, authenticated;

-- Same as before (rating change of 32 x (score - expected)), plus the game counts
create or replace function public.finish_game(p_game bigint, p_result text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.games; expected float; score float; d integer := 0; wg integer; bg integer;
begin
  select * into g from public.games where id = p_game;
  wg := public.player_games(g.white, g.time_class);
  bg := public.player_games(g.black, g.time_class);
  if g.rated then
    expected := 1 / (1 + power(10, (g.black_rating - g.white_rating) / 400.0));
    score := case p_result when '1-0' then 1 when '0-1' then 0 else 0.5 end;
    d := round(32 * (score - expected));
    update public.profiles set
      rating_bullet = rating_bullet + case when g.time_class = 'bullet' then (case when id = g.white then d else -d end) else 0 end,
      rating_blitz  = rating_blitz  + case when g.time_class = 'blitz'  then (case when id = g.white then d else -d end) else 0 end,
      rating_rapid  = rating_rapid  + case when g.time_class = 'rapid'  then (case when id = g.white then d else -d end) else 0 end,
      games_bullet  = games_bullet  + case when g.time_class = 'bullet' then 1 else 0 end,
      games_blitz   = games_blitz   + case when g.time_class = 'blitz'  then 1 else 0 end,
      games_rapid   = games_rapid   + case when g.time_class = 'rapid'  then 1 else 0 end
    where id in (g.white, g.black);
  end if;
  update public.games set status = 'finished', result = p_result, termination = p_reason,
    ended_at = now(), draw_offer = null, rating_change = case when g.rated then d end,
    white_games = wg, black_games = bg
  where id = p_game;
end;
$$;
revoke execute on function public.finish_game(bigint, text, text) from public, anon, authenticated;
