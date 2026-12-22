-- Opening Explorer: a shared cache for the "opening-explorer" Edge Function.
-- Run once in the Supabase SQL editor. The function also works without it, but then every copy of the
-- function keeps its own short-lived cache, so Lichess is asked more often than needed.
-- Only the server can read or write this table: no policies, and no rights for visitors or members.

create table if not exists public.explorer_cache (
  key     text primary key check (length(key) <= 600),
  body    jsonb not null,
  expires timestamptz not null
);
create index if not exists explorer_cache_expires on public.explorer_cache (expires);

alter table public.explorer_cache enable row level security;
revoke all on public.explorer_cache from anon, authenticated;
grant select, insert, update, delete on public.explorer_cache to service_role;

-- Check: should say 0 rows and no error
select count(*) as cached from public.explorer_cache;
