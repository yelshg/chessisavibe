-- Chess Is A Vibe: profile extras, friends, messages and notifications
-- (applied to the chessisavibe-us Supabase project on Dec 17, 2026)

-- ---------- Profile extras ----------
alter table public.profiles
  add column if not exists status text check (char_length(status) <= 100),
  add column if not exists country text check (country ~ '^[A-Z]{2}$'),
  add column if not exists avatar_url text check (avatar_url ~ '^https://'),
  add column if not exists views integer not null default 0;
grant update (status, country) on public.profiles to authenticated;

-- Use the Google profile picture for players who signed in with Google
update public.profiles p
   set avatar_url = coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture')
  from auth.users u
 where u.id = p.id and p.avatar_url is null
   and coalesce(u.raw_user_meta_data->>'avatar_url', u.raw_user_meta_data->>'picture') like 'https://%';

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  wanted text := new.raw_user_meta_data->>'username';
  pic text := coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture');
  candidate text;
begin
  if wanted is not null and wanted ~ '^[A-Za-z0-9_]{3,20}$'
     and not exists (select 1 from public.profiles where lower(username) = lower(wanted)) then
    candidate := wanted;
  else
    loop
      candidate := 'player' || (floor(random() * 900000) + 100000)::int;
      exit when not exists (select 1 from public.profiles where lower(username) = lower(candidate));
    end loop;
  end if;
  insert into public.profiles (id, username, display_name, avatar_url)
  values (new.id, candidate,
          coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), candidate),
          case when pic like 'https://%' then pic end);
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Count profile views (a player's own visits don't count)
create or replace function public.record_profile_view(profile_id uuid) returns void
language sql security definer set search_path = '' as $$
  update public.profiles set views = views + 1
   where id = profile_id and id is distinct from auth.uid();
$$;
revoke execute on function public.record_profile_view(uuid) from public;
grant execute on function public.record_profile_view(uuid) to anon, authenticated;

-- ---------- Friends ----------
create table if not exists public.friendships (
  id bigint generated always as identity primary key,
  requester uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  addressee uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  check (requester <> addressee)
);
create unique index if not exists friendships_pair_idx
  on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index if not exists friendships_addressee_idx on public.friendships (addressee);

alter table public.friendships enable row level security;
create policy "Accepted friendships are public; requests are visible to the two players"
  on public.friendships for select
  using (status = 'accepted' or (select auth.uid()) in (requester, addressee));
create policy "Players send their own friend requests"
  on public.friendships for insert to authenticated
  with check (requester = (select auth.uid()) and status = 'pending');
create policy "Players accept requests sent to them"
  on public.friendships for update to authenticated
  using (addressee = (select auth.uid()) and status = 'pending')
  with check (status = 'accepted');
create policy "Either player can remove a friendship or request"
  on public.friendships for delete to authenticated
  using ((select auth.uid()) in (requester, addressee));

revoke all on public.friendships from anon, authenticated;
grant select on public.friendships to anon, authenticated;
grant insert (addressee) on public.friendships to authenticated;
grant update (status) on public.friendships to authenticated;
grant delete on public.friendships to authenticated;

-- ---------- Notifications ----------
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor uuid references public.profiles(id) on delete cascade,
  type text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;
create policy "Players see their own notifications"
  on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "Players mark their own notifications read"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Players clear their own notifications"
  on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.notifications from anon, authenticated;
grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Friend requests and acceptances create notifications
create or replace function public.friendship_events() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.notifications (user_id, actor, type) values (new.addressee, new.requester, 'friend_request');
    return new;
  elsif tg_op = 'UPDATE' then
    if new.status = 'accepted' and old.status = 'pending' then
      new.accepted_at := now();
      insert into public.notifications (user_id, actor, type) values (new.requester, new.addressee, 'friend_accepted');
      delete from public.notifications where user_id = new.addressee and actor = new.requester and type = 'friend_request';
    end if;
    return new;
  else
    -- A declined or cancelled request: remove its notification
    delete from public.notifications where user_id = old.addressee and actor = old.requester and type = 'friend_request';
    return old;
  end if;
end;
$$;
revoke execute on function public.friendship_events() from public, anon, authenticated;
drop trigger if exists friendships_events on public.friendships;
create trigger friendships_events before insert or update or delete on public.friendships
  for each row execute function public.friendship_events();

-- ---------- Messages ----------
create table if not exists public.messages (
  id bigint generated always as identity primary key,
  sender uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipient uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  check (sender <> recipient)
);
create index if not exists messages_recipient_idx on public.messages (recipient, created_at desc);
create index if not exists messages_sender_idx on public.messages (sender, created_at desc);

alter table public.messages enable row level security;
create policy "Players see messages they sent or received"
  on public.messages for select to authenticated
  using ((select auth.uid()) in (sender, recipient));
create policy "Players send messages as themselves"
  on public.messages for insert to authenticated
  with check (sender = (select auth.uid()));
create policy "Recipients mark messages read"
  on public.messages for update to authenticated
  using (recipient = (select auth.uid())) with check (recipient = (select auth.uid()));

revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;
grant insert (recipient, body) on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;
