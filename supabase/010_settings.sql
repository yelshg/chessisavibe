-- Chess Is A Vibe: each member's Settings (board colours, pieces, sounds, gameplay options),
-- saved with their account so they follow them to any device.
alter table public.profiles
  add column if not exists settings jsonb not null default '{}'::jsonb;
alter table public.profiles drop constraint if exists profiles_settings_size;
alter table public.profiles add constraint profiles_settings_size
  check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) < 4000);
grant update (settings) on public.profiles to authenticated;
