-- Chess Is A Vibe: the organizer can change a knockout event after creating it.
--   * Until it starts: everything, with the same limits as when it was created, and never fewer places than players who joined.
--   * After the start: only the name and the description. The bracket and its matches are never touched.
--   * Players are told when something changes that matters for them: start, time control, match length, rated, format.
-- Adds one function. Changes no table, no existing function and no data. Safe to run again.

begin;
set local lock_timeout = '5s';

create or replace function public.event_update(
  p_e bigint, p_name text, p_description text, p_format text, p_third_place boolean, p_bracket_reset boolean,
  p_seeding text, p_rated boolean, p_max_players integer, p_change_code boolean, p_entry_code text,
  p_starts_at timestamptz, p_base_seconds integer, p_increment_seconds integer, p_match_minutes integer
) returns integer language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); e public.events; n integer; est integer; told integer := 0;
begin
  if me is null then raise exception 'Please log in first'; end if;
  select * into e from public.events where id = p_e for update;
  if e.id is null or e.created_by <> me then raise exception 'Only the organizer can change this event'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 40 then raise exception 'The name needs 2 to 40 characters'; end if;
  if char_length(trim(coalesce(p_description, ''))) > 600 then raise exception 'The description can have at most 600 characters'; end if;

  if e.status <> 'registration' then
    update public.events set name = trim(p_name), description = nullif(trim(coalesce(p_description, '')), '') where id = p_e;
    return 0;
  end if;

  if p_format is null or p_format not in ('single', 'double') then raise exception 'Choose single or double elimination'; end if;
  if p_seeding is null or p_seeding not in ('rating', 'random') then raise exception 'Choose how the players are seeded'; end if;
  if p_rated is null then raise exception 'Choose rated or casual'; end if;
  if p_max_players is null or p_max_players not between 2 and 64 then raise exception 'An event has 2 to 64 players'; end if;
  select count(*) into n from public.event_players where event_id = p_e;
  if p_max_players < n then raise exception '% players have already joined', n; end if;
  if p_base_seconds is null or p_base_seconds not in (15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 420, 600, 900, 1200, 1500, 1800, 2400, 3000, 3600)
     or p_increment_seconds is null or p_increment_seconds not in (0, 1, 2, 3, 4, 5, 6, 7, 10, 15, 20, 25, 30, 40, 50, 60) then
    raise exception 'Invalid time control';
  end if;
  if p_match_minutes is null or p_match_minutes not between 5 and 120 then raise exception 'Match arenas last 5 to 120 minutes'; end if;
  if p_starts_at is distinct from e.starts_at then
    if p_starts_at < now() then raise exception 'The planned start is in the past'; end if;
    if p_starts_at > now() + interval '90 days' then raise exception 'An event can start at most 90 days from now'; end if;
  end if;
  if p_change_code and char_length(trim(coalesce(p_entry_code, ''))) > 30 then raise exception 'The entry code can have at most 30 characters'; end if;

  est := p_base_seconds + 40 * p_increment_seconds;
  update public.events set name = trim(p_name), description = nullif(trim(coalesce(p_description, '')), ''), format = p_format,
    third_place = coalesce(p_third_place, false) and p_format = 'single', bracket_reset = coalesce(p_bracket_reset, true) and p_format = 'double',
    seeding = p_seeding, rated = p_rated, max_players = p_max_players,
    entry_code = case when p_change_code then nullif(trim(coalesce(p_entry_code, '')), '') else entry_code end,
    starts_at = p_starts_at, base_seconds = p_base_seconds, increment_seconds = p_increment_seconds, match_minutes = p_match_minutes,
    time_class = case when est < 180 then 'bullet' when est < 600 then 'blitz' else 'rapid' end
  where id = p_e;

  if (e.starts_at, e.base_seconds, e.increment_seconds, e.match_minutes, e.rated, e.format)
     is distinct from (p_starts_at, p_base_seconds, p_increment_seconds, p_match_minutes, p_rated, p_format) then
    -- Several changes in a row: one unread note per player, not many
    delete from public.notifications where event_id = p_e and type = 'event_changed' and read_at is null;
    insert into public.notifications (user_id, actor, type, event_id)
    select player, me, 'event_changed', p_e from public.event_players where event_id = p_e and player <> me;
    get diagnostics told = row_count;
  end if;
  return told;
end;
$$;
revoke all on function public.event_update(bigint, text, text, text, boolean, boolean, text, boolean, integer, boolean, text, timestamptz, integer, integer, integer) from public, anon;
grant execute on function public.event_update(bigint, text, text, text, boolean, boolean, text, boolean, integer, boolean, text, timestamptz, integer, integer, integer) to authenticated;

commit;

-- Check: must answer false, true
select has_function_privilege('anon', p.oid, 'execute') as visitors_may, has_function_privilege('authenticated', p.oid, 'execute') as members_may
from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'event_update';
