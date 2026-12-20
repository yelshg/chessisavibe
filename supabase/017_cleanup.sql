-- 017: Weekly cleanup of leftovers nobody needs, so the database lasts longer.
-- Deleted (only these):
--   • challenges that were declined or cancelled, after 30 days
--   • challenges never answered, after 7 days (they also stop counting toward the 10-open-challenges limit)
--   • notifications that were read, after 90 days; any notification, after 1 year
--   • quick-match queue entries not seen for a day, and Chess.com link codes older than a day (valid 1 hour)
-- Never touched: games that started (finished, active or aborted), Stockfish games, ratings,
-- messages, clubs, tournaments, collections, profiles.
-- Runs every Sunday at 04:00 UTC with pg_cron. Run it by hand any time: select public.cleanup_old_data();

create extension if not exists pg_cron with schema pg_catalog;

create or replace function public.cleanup_old_data()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  n_challenges integer; n_unanswered integer; n_notes integer; n_seeks integer; n_claims integer;
begin
  -- Challenges only: never a game that started (those have started_at set)
  delete from public.games
   where status in ('declined', 'cancelled') and started_at is null
     and created_at < now() - interval '30 days';
  get diagnostics n_challenges = row_count;

  delete from public.games
   where status = 'pending' and started_at is null
     and created_at < now() - interval '7 days';
  get diagnostics n_unanswered = row_count;

  delete from public.notifications
   where (read_at is not null and created_at < now() - interval '90 days')
      or created_at < now() - interval '1 year';
  get diagnostics n_notes = row_count;

  delete from public.seeks where last_seen < now() - interval '1 day';
  get diagnostics n_seeks = row_count;

  delete from public.chesscom_claims where created_at < now() - interval '1 day';
  get diagnostics n_claims = row_count;

  return jsonb_build_object(
    'old_challenges', n_challenges, 'unanswered_challenges', n_unanswered,
    'notifications', n_notes, 'queue_entries', n_seeks, 'link_codes', n_claims);
end $$;

-- Only the database itself (the weekly job) and the dashboard's SQL editor may run it
revoke all on function public.cleanup_old_data() from public, anon, authenticated;

-- Schedule it (replacing any earlier schedule with the same name)
select cron.unschedule(jobid) from cron.job where jobname = 'weekly-cleanup';
select cron.schedule('weekly-cleanup', '0 4 * * 0', $$select public.cleanup_old_data()$$);
