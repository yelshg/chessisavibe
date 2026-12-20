-- Chess Is A Vibe: tell chosen accounts (the site owner) when someone new signs up
-- Who gets told is kept in signup_watchers. Nobody can read or change that list from the website.

create table if not exists public.signup_watchers (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.signup_watchers enable row level security;
revoke all on public.signup_watchers from anon, authenticated;

-- A new profile (made for every new account): one "new member" notification per watcher
create or replace function public.notify_signup() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (user_id, actor, type)
  select w.user_id, new.id, 'new_member'
    from public.signup_watchers w
   where w.user_id <> new.id;
  return new;
end;
$$;
revoke execute on function public.notify_signup() from public, anon, authenticated;

drop trigger if exists profiles_notify_signup on public.profiles;
create trigger profiles_notify_signup after insert on public.profiles
  for each row execute function public.notify_signup();

-- The site owner's account
insert into public.signup_watchers (user_id)
select id from public.profiles where username = 'myeloisavibe'
on conflict do nothing;

-- Check: should list myeloisavibe
select p.username from public.signup_watchers w join public.profiles p on p.id = w.user_id;
