-- 016: Linking a Chess.com account needs proof that it's yours.
-- Chess.com doesn't offer sign-in to other sites, so a player proves ownership with a one-time code:
--   1. start_chesscom_link('name') gives a code like VIBE-3F9A1C (valid for 1 hour).
--   2. The player pastes the code into the Location field of their Chess.com profile.
--   3. verify_chesscom_link() reads their public Chess.com profile (api.chess.com) here on the server
--      and, if the code is there, links the account.
-- Players can no longer type a Chess.com username straight into their profile.
-- Usernames saved before this stay stored but are hidden until the player verifies them.

create extension if not exists http with schema extensions;

alter table public.profiles add column if not exists chesscom_verified_at timestamptz;

revoke update (chesscom_username) on public.profiles from authenticated;

-- One site account per Chess.com account (among verified links)
create unique index if not exists profiles_chesscom_verified_key
  on public.profiles (lower(chesscom_username)) where chesscom_verified_at is not null;

-- Codes waiting to be checked. No policies: only the functions below can read or write them.
create table if not exists public.chesscom_claims (
  player uuid primary key references public.profiles(id) on delete cascade,
  username text not null,
  code text not null,
  created_at timestamptz not null default now()
);
alter table public.chesscom_claims enable row level security;
revoke all on public.chesscom_claims from anon, authenticated;

create or replace function public.start_chesscom_link(p_username text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  uname text := trim(coalesce(p_username, ''));
  new_code text;
begin
  if uid is null then
    raise exception 'Log in first.';
  end if;
  if uname !~ '^[A-Za-z0-9_-]{2,50}$' then
    raise exception 'That doesn''t look like a Chess.com username.';
  end if;
  new_code := 'VIBE-' || upper(substr(md5(pg_catalog.gen_random_uuid()::text), 1, 6));
  insert into public.chesscom_claims (player, username, code, created_at)
  values (uid, uname, new_code, now())
  on conflict (player) do update set username = excluded.username, code = excluded.code, created_at = excluded.created_at;
  return new_code;
end;
$$;
revoke all on function public.start_chesscom_link(text) from public, anon;
grant execute on function public.start_chesscom_link(text) to authenticated;

create or replace function public.verify_chesscom_link()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  claim public.chesscom_claims;
  res record;
  info jsonb;
  shown text;
  real_name text;
begin
  if uid is null then
    raise exception 'Log in first.';
  end if;
  select * into claim from public.chesscom_claims where player = uid;
  if claim is null then
    raise exception 'Start again: enter your Chess.com username and get a new code.';
  end if;
  if claim.created_at < now() - interval '1 hour' then
    delete from public.chesscom_claims where player = uid;
    raise exception 'That code has expired. Start again to get a new one.';
  end if;

  perform extensions.http_set_curlopt('CURLOPT_TIMEOUT', '10');
  perform extensions.http_set_curlopt('CURLOPT_USERAGENT', 'chessisavibe.com account check');
  begin
    select * into res from extensions.http_get('https://api.chess.com/pub/player/' || lower(claim.username));
  exception when others then
    raise exception 'Chess.com didn''t answer. Please try again in a minute.';
  end;
  if res.status = 404 then
    raise exception 'There''s no Chess.com account called %.', claim.username;
  elsif res.status <> 200 then
    raise exception 'Chess.com didn''t answer (error %). Please try again in a minute.', res.status;
  end if;

  info := res.content::jsonb;
  shown := upper(coalesce(info->>'location', '') || ' ' || coalesce(info->>'name', ''));
  if position(claim.code in shown) = 0 then
    raise exception 'We couldn''t find % in the Location on your Chess.com profile yet. Check that you saved it; Chess.com can take a minute to update, so try again shortly.', claim.code;
  end if;

  -- The username as Chess.com writes it (the API gives it in lower case; the profile URL keeps its capitals)
  real_name := coalesce(substring(info->>'url' from '/member/([^/?#]+)'), info->>'username', claim.username);

  -- Whoever proves ownership gets the link, even if another site account claimed this name before
  update public.profiles set chesscom_username = null, chesscom_verified_at = null
  where lower(chesscom_username) = lower(real_name) and id <> uid;
  update public.profiles set chesscom_username = real_name, chesscom_verified_at = now() where id = uid;
  delete from public.chesscom_claims where player = uid;
  return real_name;
end;
$$;
revoke all on function public.verify_chesscom_link() from public, anon;
grant execute on function public.verify_chesscom_link() to authenticated;

create or replace function public.unlink_chesscom()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set chesscom_username = null, chesscom_verified_at = null where id = auth.uid();
  delete from public.chesscom_claims where player = auth.uid();
$$;
revoke all on function public.unlink_chesscom() from public, anon;
grant execute on function public.unlink_chesscom() to authenticated;
