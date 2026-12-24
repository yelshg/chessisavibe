-- Run BEFORE 028_first_move_draws.sql. Keeps a copy of everything it could affect, inside the database,
-- in its own schema that the website cannot reach. Running it again keeps the first copy. backup_027 is not touched.
begin;
create schema if not exists backup_028;
revoke all on schema backup_028 from public, anon, authenticated;
create table if not exists backup_028.games as select * from public.games;
create table if not exists backup_028.profiles as select * from public.profiles;
create table if not exists backup_028.tournament_players as select * from public.tournament_players;
create table if not exists backup_028.functions as
  select proname::text as name, pg_get_functiondef(oid) as definition, proacl::text as rights from pg_proc
   where pronamespace = 'public'::regnamespace and proname in ('apply_move', 'claim_timeout', 'resign_game', 'offer_draw', 'decline_draw',
     'abort_game', 'create_challenge', 'respond_challenge', 'find_match', 'end_flagged_games');
create table if not exists backup_028.jobs as select * from cron.job;
alter table backup_028.games enable row level security;
alter table backup_028.profiles enable row level security;
alter table backup_028.tournament_players enable row level security;
alter table backup_028.functions enable row level security;
alter table backup_028.jobs enable row level security;
revoke all on all tables in schema backup_028 from public, anon, authenticated;
commit;
select (select count(*) from backup_028.games) as games, (select count(*) from backup_028.profiles) as profiles,
       (select count(*) from backup_028.functions) as functions, (select count(*) from backup_028.jobs) as jobs;
