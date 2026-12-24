-- Run BEFORE 027_clock.sql. Keeps a copy of everything that hotfix could affect, inside the database.
-- The copy is in its own schema, which the website cannot reach. Running it again keeps the first copy.
begin;
create schema if not exists backup_027;
revoke all on schema backup_027 from public, anon, authenticated;
create table if not exists backup_027.games as select * from public.games;
create table if not exists backup_027.profiles as select * from public.profiles;
create table if not exists backup_027.tournament_players as select * from public.tournament_players;
create table if not exists backup_027.functions as
  select proname::text as name, pg_get_functiondef(oid) as definition, proacl::text as rights from pg_proc
   where pronamespace = 'public'::regnamespace and proname in ('apply_move', 'finish_game', 'claim_timeout', 'resign_game', 'offer_draw');
create table if not exists backup_027.jobs as select * from cron.job;
revoke all on all tables in schema backup_027 from public, anon, authenticated;
commit;
select (select count(*) from backup_027.games) as games, (select count(*) from backup_027.profiles) as profiles,
       (select count(*) from backup_027.functions) as functions, (select count(*) from backup_027.jobs) as jobs;
