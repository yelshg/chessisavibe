-- 014: Members can delete their own account from Settings.
-- Deleting the auth user removes the profile, and through "on delete cascade" everything that belongs to it:
-- games, ratings, friends, messages, notifications, club memberships, posts and chat.
-- Before that, it refuses when the deletion would break things for other members:
--   * a club they own that still has other members (transfer it or delete it first),
--   * a game in progress,
--   * a knockout event that is running and that they created or play in,
--   * an arena they created that other players joined and that hasn't finished.
-- To confirm, members re-enter their password, checked here against the stored hash (so a stolen session alone
-- can't delete the account). Accounts with no password (signed up with Google and never added one) type their
-- username instead. The page first calls it with p_check_only = true (runs every check, deletes nothing), then
-- removes their picture files (storage API), then calls it for real.

-- Does the logged-in member's account have a password? (The page asks for the password, or the username if not.)
create or replace function public.account_has_password()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(encrypted_password, '') <> '' from auth.users where id = auth.uid();
$$;
revoke all on function public.account_has_password() from public, anon;
grant execute on function public.account_has_password() to authenticated;

drop function if exists public.delete_my_account(text);
create or replace function public.delete_my_account(p_confirm text, p_check_only boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  uname text;
  pw_hash text;
  blockers text;
begin
  if uid is null then
    raise exception 'Log in first.';
  end if;

  select username into uname from public.profiles where id = uid;
  select coalesce(encrypted_password, '') into pw_hash from auth.users where id = uid;
  if uname is null then
    raise exception 'We couldn''t find your account.';
  end if;
  if pw_hash <> '' then
    if coalesce(p_confirm, '') = '' or extensions.crypt(p_confirm, pw_hash) <> pw_hash then
      raise exception 'That password isn''t right.';
    end if;
  elsif lower(trim(coalesce(p_confirm, ''))) <> lower(uname) then
    raise exception 'Type your username exactly to confirm.';
  end if;

  select string_agg(name, ', ' order by name) into blockers
  from public.clubs where owner = uid and member_count > 1;
  if blockers is not null then
    raise exception 'You own %, which still has other members. Give the club to another member (club Settings → Transfer ownership) or delete it first.', blockers;
  end if;

  if exists (select 1 from public.games where status = 'active' and (white = uid or black = uid)) then
    raise exception 'You have a game in progress. Finish it first.';
  end if;

  select string_agg(distinct e.name, ', ') into blockers
  from public.events e
  where e.status = 'running'
    and (e.created_by = uid or exists (select 1 from public.event_players p where p.event_id = e.id and p.player = uid));
  if blockers is not null then
    raise exception 'You are part of a running knockout event (%). Wait until it finishes.', blockers;
  end if;

  select string_agg(t.name, ', ') into blockers
  from public.tournaments t
  where t.created_by = uid and t.ends_at > now()
    and exists (select 1 from public.tournament_players p where p.tournament_id = t.id and p.player <> uid);
  if blockers is not null then
    raise exception 'Other players have joined your arena (%). Wait until it ends.', blockers;
  end if;

  if p_check_only then
    return;
  end if;
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account(text, boolean) from public, anon;
grant execute on function public.delete_my_account(text, boolean) to authenticated;
