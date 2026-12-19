-- Chess Is A Vibe: clubs (ideas from Lichess teams and Chess.com clubs)
-- A club has an owner, admins and members. Joining can be open, by request (admins approve) or by
-- invite only, with an optional entry code and rating / games / account-age requirements.
-- Clubs have announcements, a members-only chat, and their own tournaments: knockout events now
-- belong to a club (only club admins create them, only members play), and admins can also create
-- members-only arenas.

-- ---------- Tables ----------
create table if not exists public.clubs (
  id bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'),
  name text not null check (char_length(name) between 3 and 40),
  description text check (char_length(description) <= 2000),
  icon text not null default '♞' check (char_length(icon) between 1 and 8),
  color text not null default '#fb8b1e' check (color ~ '^#[0-9a-fA-F]{6}$'),
  location text check (char_length(location) <= 60),
  owner uuid not null references public.profiles(id) on delete cascade,
  join_policy text not null default 'open' check (join_policy in ('open', 'request', 'invite')),
  entry_code text check (char_length(entry_code) between 1 and 30),
  time_class text not null default 'blitz' check (time_class in ('bullet', 'blitz', 'rapid')),  -- for rating requirements and the leaderboard
  min_rating integer check (min_rating between 100 and 3000),
  max_rating integer check (max_rating between 100 and 3000),
  min_rated_games integer not null default 0 check (min_rated_games between 0 and 500),
  min_account_days integer not null default 0 check (min_account_days between 0 and 365),
  chat boolean not null default true,
  member_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists clubs_members_idx on public.clubs (member_count desc);

create table if not exists public.club_members (
  club_id bigint not null references public.clubs(id) on delete cascade,
  player uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (club_id, player)
);
create index if not exists club_members_player_idx on public.club_members (player);

create table if not exists public.club_requests (
  club_id bigint not null references public.clubs(id) on delete cascade,
  player uuid not null references public.profiles(id) on delete cascade,
  message text check (char_length(message) <= 300),
  created_at timestamptz not null default now(),
  primary key (club_id, player)
);

create table if not exists public.club_bans (
  club_id bigint not null references public.clubs(id) on delete cascade,
  player uuid not null references public.profiles(id) on delete cascade,
  banned_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (club_id, player)
);

create table if not exists public.club_posts (
  id bigint generated always as identity primary key,
  club_id bigint not null references public.clubs(id) on delete cascade,
  author uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 100),
  body text not null check (char_length(body) between 1 and 4000),
  pinned boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists club_posts_idx on public.club_posts (club_id, created_at desc);

create table if not exists public.club_messages (
  id bigint generated always as identity primary key,
  club_id bigint not null references public.clubs(id) on delete cascade,
  author uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);
create index if not exists club_messages_idx on public.club_messages (club_id, created_at desc);

-- Keep the member count up to date
create or replace function public.club_count_members() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.clubs set member_count = (select count(*) from public.club_members where club_id = coalesce(new.club_id, old.club_id))
   where id = coalesce(new.club_id, old.club_id);
  return null;
end;
$$;
drop trigger if exists club_members_count on public.club_members;
create trigger club_members_count after insert or delete on public.club_members
  for each row execute function public.club_count_members();

-- Events and arenas can belong to a club; notifications can point to a club
alter table public.events add column if not exists club_id bigint references public.clubs(id) on delete cascade;
alter table public.tournaments add column if not exists club_id bigint references public.clubs(id) on delete cascade;
alter table public.notifications add column if not exists club_id bigint references public.clubs(id) on delete cascade;
create index if not exists events_club_idx on public.events (club_id);
create index if not exists tournaments_club_idx on public.tournaments (club_id) where club_id is not null;
grant select (club_id) on public.events to anon, authenticated;
grant select (club_id) on public.tournaments to anon, authenticated;

-- ---------- Who can see what ----------
create or replace function public.is_club_member(p_club bigint, p_player uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.club_members where club_id = p_club and player = p_player);
$$;
create or replace function public.is_club_admin(p_club bigint, p_player uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.club_members where club_id = p_club and player = p_player and role in ('owner', 'admin'));
$$;

alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.club_requests enable row level security;
alter table public.club_bans enable row level security;
alter table public.club_posts enable row level security;
alter table public.club_messages enable row level security;
drop policy if exists "Clubs are public" on public.clubs;
drop policy if exists "Club members are public" on public.club_members;
drop policy if exists "Requests: admins and the player" on public.club_requests;
drop policy if exists "Bans: admins" on public.club_bans;
drop policy if exists "Club posts are public" on public.club_posts;
drop policy if exists "Club chat: members" on public.club_messages;
create policy "Clubs are public" on public.clubs for select using (true);
create policy "Club members are public" on public.club_members for select using (true);
create policy "Requests: admins and the player" on public.club_requests for select to authenticated
  using (player = (select auth.uid()) or public.is_club_admin(club_id, (select auth.uid())));
create policy "Bans: admins" on public.club_bans for select to authenticated
  using (public.is_club_admin(club_id, (select auth.uid())));
create policy "Club posts are public" on public.club_posts for select using (true);
create policy "Club chat: members" on public.club_messages for select to authenticated
  using (public.is_club_member(club_id, (select auth.uid())));
revoke all on public.clubs, public.club_members, public.club_requests, public.club_bans, public.club_posts, public.club_messages from anon, authenticated;
grant select (id, slug, name, description, icon, color, location, owner, join_policy, time_class, min_rating, max_rating,
              min_rated_games, min_account_days, chat, member_count, created_at) on public.clubs to anon, authenticated;
grant select on public.club_members, public.club_posts to anon, authenticated;
grant select on public.club_requests, public.club_bans, public.club_messages to authenticated;

alter publication supabase_realtime add table public.club_messages;
alter publication supabase_realtime add table public.club_members;

create or replace function public.club_has_code(p_club bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select entry_code is not null from public.clubs where id = p_club;
$$;

-- ---------- Creating and editing ----------
create or replace function public.club_check_fields(p_name text, p_slug text, p_icon text, p_color text, p_policy text, p_tc text,
  p_min integer, p_max integer) returns void language plpgsql immutable set search_path = '' as $$
begin
  if char_length(trim(coalesce(p_name, ''))) < 3 then raise exception 'The club name needs at least 3 characters'; end if;
  if p_slug !~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$' then
    raise exception 'The club address can use 3 to 30 lowercase letters, numbers and dashes';
  end if;
  if p_policy not in ('open', 'request', 'invite') then raise exception 'Choose how players join'; end if;
  if p_tc not in ('bullet', 'blitz', 'rapid') then raise exception 'Choose a time control'; end if;
  if p_color !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Invalid colour'; end if;
  if char_length(coalesce(p_icon, '')) not between 1 and 8 then raise exception 'Choose an icon'; end if;
  if p_min is not null and p_max is not null and p_min > p_max then raise exception 'The minimum rating is above the maximum rating'; end if;
end;
$$;

create or replace function public.create_club(
  p_name text, p_slug text, p_description text, p_icon text, p_color text, p_location text, p_join_policy text,
  p_entry_code text, p_time_class text, p_min_rating integer, p_max_rating integer, p_min_rated_games integer,
  p_min_account_days integer, p_chat boolean
) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); cid bigint; s text := lower(trim(coalesce(p_slug, '')));
begin
  if me is null then raise exception 'Please log in first'; end if;
  if not exists (select 1 from public.profiles where id = me and username is not null) then raise exception 'Choose a username in Settings first'; end if;
  if (select count(*) from public.clubs where owner = me) >= 3 then raise exception 'You can own at most 3 clubs'; end if;
  perform public.club_check_fields(p_name, s, p_icon, p_color, p_join_policy, p_time_class, p_min_rating, p_max_rating);
  if exists (select 1 from public.clubs where slug = s) then raise exception 'That club address is taken. Try another one.'; end if;
  insert into public.clubs (slug, name, description, icon, color, location, owner, join_policy, entry_code, time_class,
    min_rating, max_rating, min_rated_games, min_account_days, chat)
  values (s, trim(p_name), nullif(trim(coalesce(p_description, '')), ''), p_icon, lower(p_color), nullif(trim(coalesce(p_location, '')), ''),
    me, p_join_policy, nullif(trim(coalesce(p_entry_code, '')), ''), p_time_class, p_min_rating, p_max_rating,
    coalesce(p_min_rated_games, 0), coalesce(p_min_account_days, 0), coalesce(p_chat, true))
  returning id into cid;
  insert into public.club_members (club_id, player, role) values (cid, me, 'owner');
  return s;
end;
$$;

-- Admins edit the club (the address stays the same, so links keep working)
create or replace function public.update_club(
  p_club bigint, p_name text, p_description text, p_icon text, p_color text, p_location text, p_join_policy text,
  p_entry_code text, p_keep_code boolean, p_time_class text, p_min_rating integer, p_max_rating integer,
  p_min_rated_games integer, p_min_account_days integer, p_chat boolean
) returns void language plpgsql security definer set search_path = '' as $$
declare c public.clubs;
begin
  select * into c from public.clubs where id = p_club;
  if c.id is null or not public.is_club_admin(p_club, auth.uid()) then raise exception 'Only club admins can change settings'; end if;
  perform public.club_check_fields(p_name, c.slug, p_icon, p_color, p_join_policy, p_time_class, p_min_rating, p_max_rating);
  update public.clubs set name = trim(p_name), description = nullif(trim(coalesce(p_description, '')), ''), icon = p_icon,
    color = lower(p_color), location = nullif(trim(coalesce(p_location, '')), ''), join_policy = p_join_policy,
    entry_code = case when coalesce(p_keep_code, false) then entry_code else nullif(trim(coalesce(p_entry_code, '')), '') end,
    time_class = p_time_class, min_rating = p_min_rating, max_rating = p_max_rating,
    min_rated_games = coalesce(p_min_rated_games, 0), min_account_days = coalesce(p_min_account_days, 0), chat = coalesce(p_chat, true)
  where id = p_club;
  -- Opening the club up lets everyone who asked in
  if p_join_policy = 'open' then
    insert into public.club_members (club_id, player) select club_id, player from public.club_requests where club_id = p_club on conflict do nothing;
    delete from public.club_requests where club_id = p_club;
  end if;
end;
$$;

create or replace function public.club_delete(p_club bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.clubs where id = p_club and owner = auth.uid()) then raise exception 'Only the club owner can delete the club'; end if;
  delete from public.clubs where id = p_club;
end;
$$;

-- ---------- Joining ----------
create or replace function public.club_block_reason(p_club bigint, p_player uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare c public.clubs; p public.profiles; n integer; r integer;
begin
  select * into c from public.clubs where id = p_club;
  select * into p from public.profiles where id = p_player;
  if c.id is null then return 'This club doesn''t exist'; end if;
  if p.id is null then return 'Please log in first'; end if;
  if exists (select 1 from public.club_bans where club_id = p_club and player = p_player) then return 'You can''t join this club'; end if;
  n := case c.time_class when 'bullet' then p.games_bullet when 'blitz' then p.games_blitz else p.games_rapid end;
  r := case c.time_class when 'bullet' then p.rating_bullet when 'blitz' then p.rating_blitz else p.rating_rapid end;
  if n < c.min_rated_games then return format('You need %s rated %s games (you have %s)', c.min_rated_games, c.time_class, n); end if;
  if c.min_rating is not null and (n < 5 or r < c.min_rating) then return format('You need a %s rating of at least %s', c.time_class, c.min_rating); end if;
  if c.max_rating is not null and n >= 5 and r > c.max_rating then return format('Your %s rating is above %s', c.time_class, c.max_rating); end if;
  if p.created_at > now() - make_interval(days => c.min_account_days) then return format('Your account must be at least %s days old', c.min_account_days); end if;
  return null;
end;
$$;

-- Returns 'joined' or 'requested'
create or replace function public.club_join(p_club bigint, p_code text default null, p_message text default null) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c public.clubs; why text; invited boolean;
begin
  if me is null then raise exception 'Please log in first'; end if;
  if not exists (select 1 from public.profiles where id = me and username is not null) then raise exception 'Choose a username in Settings first'; end if;
  select * into c from public.clubs where id = p_club;
  if c.id is null then raise exception 'This club doesn''t exist'; end if;
  if public.is_club_member(p_club, me) then return 'joined'; end if;
  why := public.club_block_reason(p_club, me);
  if why is not null then raise exception '%', why; end if;
  invited := exists (select 1 from public.notifications where user_id = me and type = 'club_invite' and club_id = p_club);
  if c.join_policy = 'invite' and not invited then raise exception 'This club is invite only'; end if;
  if c.entry_code is not null and not invited and coalesce(trim(p_code), '') <> c.entry_code then raise exception 'Wrong entry code'; end if;
  if c.join_policy = 'request' and not invited then
    if char_length(coalesce(p_message, '')) > 300 then raise exception 'Keep your message under 300 characters'; end if;
    insert into public.club_requests (club_id, player, message) values (p_club, me, nullif(trim(coalesce(p_message, '')), ''))
      on conflict (club_id, player) do update set message = excluded.message, created_at = now();
    insert into public.notifications (user_id, actor, type, club_id)
    select player, me, 'club_request', p_club from public.club_members where club_id = p_club and role in ('owner', 'admin')
       and not exists (select 1 from public.notifications n where n.user_id = club_members.player and n.actor = me and n.type = 'club_request'
                       and n.club_id = p_club and n.read_at is null);
    return 'requested';
  end if;
  insert into public.club_members (club_id, player) values (p_club, me);
  delete from public.club_requests where club_id = p_club and player = me;
  return 'joined';
end;
$$;

create or replace function public.club_leave(p_club bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.clubs where id = p_club and owner = auth.uid()) then
    raise exception 'The owner can''t leave. Hand the club to another member first, or delete it.';
  end if;
  delete from public.club_members where club_id = p_club and player = auth.uid();
  delete from public.club_requests where club_id = p_club and player = auth.uid();
end;
$$;

-- ---------- Admin tools ----------
create or replace function public.club_respond(p_club bigint, p_player uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_club_admin(p_club, auth.uid()) then raise exception 'Only club admins can do this'; end if;
  if not exists (select 1 from public.club_requests where club_id = p_club and player = p_player) then raise exception 'That request is gone'; end if;
  delete from public.club_requests where club_id = p_club and player = p_player;
  if p_accept then
    insert into public.club_members (club_id, player) values (p_club, p_player) on conflict do nothing;
    insert into public.notifications (user_id, actor, type, club_id) values (p_player, auth.uid(), 'club_accepted', p_club);
  end if;
end;
$$;

-- Remove a member (optionally banning them). Admins can remove members; only the owner can remove admins.
create or replace function public.club_kick(p_club bigint, p_player uuid, p_ban boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); their text; mine text;
begin
  select role into mine from public.club_members where club_id = p_club and player = me;
  select role into their from public.club_members where club_id = p_club and player = p_player;
  if mine not in ('owner', 'admin') then raise exception 'Only club admins can do this'; end if;
  if p_player = me then raise exception 'Use Leave club instead'; end if;
  if their = 'owner' or (their = 'admin' and mine <> 'owner') then raise exception 'Only the owner can remove an admin'; end if;
  delete from public.club_members where club_id = p_club and player = p_player;
  delete from public.club_requests where club_id = p_club and player = p_player;
  if p_ban then
    insert into public.club_bans (club_id, player, banned_by) values (p_club, p_player, me) on conflict do nothing;
  end if;
end;
$$;

create or replace function public.club_unban(p_club bigint, p_player uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_club_admin(p_club, auth.uid()) then raise exception 'Only club admins can do this'; end if;
  delete from public.club_bans where club_id = p_club and player = p_player;
end;
$$;

-- The owner makes a member an admin, or an admin a member again
create or replace function public.club_set_role(p_club bigint, p_player uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.clubs where id = p_club and owner = auth.uid()) then raise exception 'Only the club owner can change roles'; end if;
  if p_role not in ('admin', 'member') then raise exception 'Invalid role'; end if;
  if p_player = auth.uid() then raise exception 'You''re the owner'; end if;
  update public.club_members set role = p_role where club_id = p_club and player = p_player and role <> 'owner';
  if not found then raise exception 'That player isn''t a member'; end if;
end;
$$;

-- The owner hands the club to another member (and becomes an admin)
create or replace function public.club_transfer(p_club bigint, p_player uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if not exists (select 1 from public.clubs where id = p_club and owner = me) then raise exception 'Only the club owner can do this'; end if;
  if p_player = me or not public.is_club_member(p_club, p_player) then raise exception 'Pick another member of the club'; end if;
  if (select count(*) from public.clubs where owner = p_player) >= 3 then raise exception 'That member already owns 3 clubs'; end if;
  update public.club_members set role = 'admin' where club_id = p_club and player = me;
  update public.club_members set role = 'owner' where club_id = p_club and player = p_player;
  update public.clubs set owner = p_player where id = p_club;
end;
$$;

-- Invite a member to the club. Admins can always invite; members can invite to open clubs.
create or replace function public.club_invite(p_club bigint, p_username text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); c public.clubs; who uuid;
begin
  select * into c from public.clubs where id = p_club;
  if c.id is null or not public.is_club_member(p_club, me) then raise exception 'Only club members can invite'; end if;
  if c.join_policy <> 'open' and not public.is_club_admin(p_club, me) then raise exception 'Only admins can invite to this club'; end if;
  select id into who from public.profiles where lower(username) = lower(trim(p_username));
  if who is null then raise exception 'No member called %', p_username; end if;
  if who = me then raise exception 'That''s you!'; end if;
  if public.is_club_member(p_club, who) then raise exception '% is already in the club', p_username; end if;
  if exists (select 1 from public.club_bans where club_id = p_club and player = who) then raise exception '% is banned from this club', p_username; end if;
  if exists (select 1 from public.notifications where user_id = who and type = 'club_invite' and club_id = p_club) then
    raise exception '% has already been invited', p_username;
  end if;
  if (select count(*) from public.notifications where actor = me and type = 'club_invite' and created_at > now() - interval '1 day') >= 100 then
    raise exception 'You''ve sent a lot of invites today. Try again tomorrow.';
  end if;
  insert into public.notifications (user_id, actor, type, club_id) values (who, me, 'club_invite', p_club);
end;
$$;

-- ---------- Announcements and chat ----------
create or replace function public.club_post(p_club bigint, p_title text, p_body text, p_pinned boolean default false, p_notify boolean default true)
returns bigint language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); pid bigint;
begin
  if not public.is_club_admin(p_club, me) then raise exception 'Only club admins can post announcements'; end if;
  if char_length(trim(coalesce(p_title, ''))) = 0 or char_length(trim(coalesce(p_body, ''))) = 0 then raise exception 'Write a title and a message'; end if;
  if (select count(*) from public.club_posts where club_id = p_club and created_at > now() - interval '1 day') >= 10 then
    raise exception 'At most 10 announcements a day';
  end if;
  insert into public.club_posts (club_id, author, title, body, pinned) values (p_club, me, trim(p_title), trim(p_body), coalesce(p_pinned, false))
  returning id into pid;
  if coalesce(p_notify, true) then
    insert into public.notifications (user_id, actor, type, club_id)
    select player, me, 'club_post', p_club from public.club_members where club_id = p_club and player <> me;
  end if;
  return pid;
end;
$$;

create or replace function public.club_delete_post(p_post bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare c bigint;
begin
  select club_id into c from public.club_posts where id = p_post;
  if c is null or not public.is_club_admin(c, auth.uid()) then raise exception 'Only club admins can delete announcements'; end if;
  delete from public.club_posts where id = p_post;
end;
$$;

create or replace function public.club_pin_post(p_post bigint, p_pinned boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare c bigint;
begin
  select club_id into c from public.club_posts where id = p_post;
  if c is null or not public.is_club_admin(c, auth.uid()) then raise exception 'Only club admins can pin announcements'; end if;
  update public.club_posts set pinned = p_pinned where id = p_post;
end;
$$;

create or replace function public.club_say(p_club bigint, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); b text := trim(coalesce(p_body, ''));
begin
  if not public.is_club_member(p_club, me) then raise exception 'Only club members can chat'; end if;
  if not (select chat from public.clubs where id = p_club) then raise exception 'Chat is off in this club'; end if;
  if char_length(b) = 0 then return; end if;
  if char_length(b) > 300 then raise exception 'Messages are at most 300 characters'; end if;
  if exists (select 1 from public.club_messages where club_id = p_club and author = me and created_at > now() - interval '2 seconds') then
    raise exception 'Slow down a little';
  end if;
  insert into public.club_messages (club_id, author, body) values (p_club, me, b);
end;
$$;

-- Admins can remove a chat message
create or replace function public.club_delete_message(p_msg bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare c bigint; a uuid;
begin
  select club_id, author into c, a from public.club_messages where id = p_msg;
  if c is null or (a <> auth.uid() and not public.is_club_admin(c, auth.uid())) then raise exception 'You can''t delete this message'; end if;
  delete from public.club_messages where id = p_msg;
end;
$$;

-- ---------- Knockout events now belong to a club ----------
drop function if exists public.create_event(text, text, text, boolean, boolean, text, boolean, integer, text, timestamptz, integer, integer, integer);
create or replace function public.create_event(
  p_club bigint, p_name text, p_description text, p_format text, p_third_place boolean, p_bracket_reset boolean,
  p_seeding text, p_rated boolean, p_max_players integer, p_entry_code text, p_starts_at timestamptz,
  p_base_seconds integer, p_increment_seconds integer, p_match_minutes integer
) returns bigint language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); eid bigint; est integer;
begin
  if me is null then raise exception 'Please log in first'; end if;
  if p_club is null or not public.is_club_admin(p_club, me) then raise exception 'Only club admins can create events'; end if;
  if (select count(*) from public.events where club_id = p_club and status <> 'finished') >= 10 then
    raise exception 'This club already has 10 events that haven''t finished';
  end if;
  if p_format not in ('single', 'double') then raise exception 'Choose single or double elimination'; end if;
  if p_max_players is null or p_max_players not between 2 and 64 then raise exception 'An event has 2 to 64 players'; end if;
  if p_base_seconds not in (15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 420, 600, 900, 1200, 1500, 1800, 2400, 3000, 3600)
     or p_increment_seconds not in (0, 1, 2, 3, 4, 5, 6, 7, 10, 15, 20, 25, 30, 40, 50, 60) then
    raise exception 'Invalid time control';
  end if;
  if p_match_minutes is null or p_match_minutes not between 5 and 120 then raise exception 'Match arenas last 5 to 120 minutes'; end if;
  if p_starts_at is not null and p_starts_at > now() + interval '90 days' then raise exception 'An event can start at most 90 days from now'; end if;
  est := p_base_seconds + 40 * p_increment_seconds;
  insert into public.events (club_id, created_by, name, description, format, third_place, bracket_reset, seeding, time_class,
    rated, max_players, entry_code, base_seconds, increment_seconds, match_minutes, starts_at)
  values (p_club, me, trim(p_name), nullif(trim(coalesce(p_description, '')), ''), p_format,
    coalesce(p_third_place, false) and p_format = 'single', coalesce(p_bracket_reset, true) and p_format = 'double',
    coalesce(p_seeding, 'rating'), case when est < 180 then 'bullet' when est < 600 then 'blitz' else 'rapid' end,
    coalesce(p_rated, true), p_max_players, nullif(trim(coalesce(p_entry_code, '')), ''),
    p_base_seconds, p_increment_seconds, p_match_minutes, p_starts_at)
  returning id into eid;
  -- Let the club know
  insert into public.notifications (user_id, actor, type, event_id)
  select player, me, 'event_invite', eid from public.club_members where club_id = p_club and player <> me;
  return eid;
end;
$$;

create or replace function public.event_join(p_e bigint, p_code text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); e public.events;
begin
  if me is null then raise exception 'Please log in first'; end if;
  select * into e from public.events where id = p_e for update;
  if e.id is null then raise exception 'This event doesn''t exist'; end if;
  if e.status <> 'registration' then raise exception 'Registration for this event is closed'; end if;
  if exists (select 1 from public.event_players where event_id = p_e and player = me) then return; end if;
  if e.club_id is not null and not public.is_club_member(e.club_id, me) then raise exception 'Join the club first: this event is for club members'; end if;
  if e.entry_code is not null and coalesce(trim(p_code), '') <> e.entry_code and me <> e.created_by then
    raise exception 'Wrong entry code';
  end if;
  if (select count(*) from public.event_players where event_id = p_e) >= e.max_players then
    raise exception 'This event is full';
  end if;
  insert into public.event_players (event_id, player) values (p_e, me);
end;
$$;

create or replace function public.event_invite(p_e bigint, p_username text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); e public.events; who uuid;
begin
  if me is null then raise exception 'Please log in first'; end if;
  select * into e from public.events where id = p_e;
  if e.id is null or e.status <> 'registration' then raise exception 'Registration for this event is closed'; end if;
  select id into who from public.profiles where lower(username) = lower(trim(p_username));
  if who is null then raise exception 'No member called %', p_username; end if;
  if who = me then raise exception 'That''s you!'; end if;
  if e.club_id is not null and not public.is_club_member(e.club_id, who) then
    raise exception '% isn''t in the club yet. Invite them to the club first.', p_username;
  end if;
  if exists (select 1 from public.event_players where event_id = p_e and player = who) then raise exception '% has already joined', p_username; end if;
  if exists (select 1 from public.notifications where user_id = who and type = 'event_invite' and event_id = p_e and actor = me) then
    raise exception '% has already been invited', p_username;
  end if;
  insert into public.notifications (user_id, actor, type, event_id) values (who, me, 'event_invite', p_e);
end;
$$;

-- ---------- Club arenas (members only) ----------
drop function if exists public.create_arena(text, text, integer, integer, integer, timestamptz, boolean, boolean, boolean, text, text, integer, integer, integer, integer, text[]);
create or replace function public.create_arena(
  p_name text, p_description text, p_base_seconds integer, p_increment_seconds integer, p_minutes integer,
  p_starts_at timestamptz, p_rated boolean, p_berserkable boolean, p_streaks boolean, p_chat text,
  p_entry_code text, p_min_rated_games integer, p_min_rating integer, p_max_rating integer,
  p_min_account_days integer, p_allowed text[], p_club bigint default null
) returns bigint language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); tid bigint; est integer; tc text; st timestamptz;
begin
  if me is null then raise exception 'Please log in first'; end if;
  if not exists (select 1 from public.profiles where id = me and username is not null) then
    raise exception 'Choose a username in Settings first';
  end if;
  if p_club is not null and not public.is_club_admin(p_club, me) then raise exception 'Only club admins can create club arenas'; end if;
  if (select count(*) from public.tournaments where created_by = me and ends_at > now() and event_id is null) >= 3 then
    raise exception 'You already have 3 upcoming or running arenas';
  end if;
  if p_minutes is null or p_minutes < 20 or p_minutes > 720 then raise exception 'An arena lasts 20 minutes to 12 hours'; end if;
  if p_base_seconds not in (15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 420, 600, 900, 1200, 1500, 1800, 2400, 3000, 3600)
     or p_increment_seconds not in (0, 1, 2, 3, 4, 5, 6, 7, 10, 15, 20, 25, 30, 40, 50, 60) then
    raise exception 'Invalid time control';
  end if;
  if p_min_rating is not null and p_max_rating is not null and p_min_rating > p_max_rating then
    raise exception 'The minimum rating is above the maximum rating';
  end if;
  st := greatest(coalesce(p_starts_at, now() + interval '5 minutes'), now());
  if st > now() + interval '30 days' then raise exception 'An arena can start at most 30 days from now'; end if;
  est := p_base_seconds + 40 * p_increment_seconds;
  tc := case when est < 180 then 'bullet' when est < 600 then 'blitz' else 'rapid' end;
  insert into public.tournaments (created_by, name, description, base_seconds, increment_seconds, time_class, rated,
    starts_at, ends_at, minutes, berserkable, streaks, chat, entry_code, min_rated_games, min_rating, max_rating,
    min_account_days, allowed_usernames, club_id)
  values (me, trim(p_name), nullif(trim(coalesce(p_description, '')), ''), p_base_seconds, p_increment_seconds, tc,
    coalesce(p_rated, true), st, st + make_interval(mins => p_minutes), p_minutes, coalesce(p_berserkable, true),
    coalesce(p_streaks, true), coalesce(p_chat, 'everyone'), nullif(trim(coalesce(p_entry_code, '')), ''),
    coalesce(p_min_rated_games, 0), p_min_rating, p_max_rating, coalesce(p_min_account_days, 0),
    case when p_allowed is null or cardinality(p_allowed) = 0 then null
         else (select array_agg(distinct lower(trim(u))) from unnest(p_allowed) u where trim(u) <> '') end, p_club)
  returning id into tid;
  if p_club is not null then
    insert into public.notifications (user_id, actor, type, tournament_id)
    select player, me, 'arena_invite', tid from public.club_members where club_id = p_club and player <> me;
  end if;
  return tid;
end;
$$;

create or replace function public.arena_block_reason(p_t bigint, p_player uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare t public.tournaments; p public.profiles; n integer; r integer;
begin
  select * into t from public.tournaments where id = p_t;
  select * into p from public.profiles where id = p_player;
  if t.id is null then return 'This arena doesn''t exist'; end if;
  if p.id is null then return 'Please log in first'; end if;
  if now() >= t.ends_at then return 'This arena is over'; end if;
  if t.club_id is not null and not public.is_club_member(t.club_id, p_player) then return 'This arena is for club members only'; end if;
  n := case t.time_class when 'bullet' then p.games_bullet when 'blitz' then p.games_blitz else p.games_rapid end;
  r := case t.time_class when 'bullet' then p.rating_bullet when 'blitz' then p.rating_blitz else p.rating_rapid end;
  if t.allowed_usernames is not null and not (lower(p.username) = any (t.allowed_usernames)) and p.id <> t.created_by then
    return 'This arena is only for invited players';
  end if;
  if n < t.min_rated_games then return format('You need %s rated %s games (you have %s)', t.min_rated_games, t.time_class, n); end if;
  if t.min_rating is not null and (n < 5 or r < t.min_rating) then
    return format('You need a %s rating of at least %s', t.time_class, t.min_rating);
  end if;
  if t.max_rating is not null and n >= 5 and r > t.max_rating then
    return format('Your %s rating is above %s', t.time_class, t.max_rating);
  end if;
  if p.created_at > now() - make_interval(days => t.min_account_days) then
    return format('Your account must be at least %s days old', t.min_account_days);
  end if;
  return null;
end;
$$;

-- ---------- Permissions ----------
revoke execute on function public.club_count_members() from public, anon, authenticated;
revoke execute on function public.club_check_fields(text, text, text, text, text, text, integer, integer) from public, anon, authenticated;
revoke execute on function public.create_club(text, text, text, text, text, text, text, text, text, integer, integer, integer, integer, boolean) from public, anon;
revoke execute on function public.update_club(bigint, text, text, text, text, text, text, text, boolean, text, integer, integer, integer, integer, boolean) from public, anon;
revoke execute on function public.club_delete(bigint) from public, anon;
revoke execute on function public.club_join(bigint, text, text) from public, anon;
revoke execute on function public.club_leave(bigint) from public, anon;
revoke execute on function public.club_respond(bigint, uuid, boolean) from public, anon;
revoke execute on function public.club_kick(bigint, uuid, boolean) from public, anon;
revoke execute on function public.club_unban(bigint, uuid) from public, anon;
revoke execute on function public.club_set_role(bigint, uuid, text) from public, anon;
revoke execute on function public.club_transfer(bigint, uuid) from public, anon;
revoke execute on function public.club_invite(bigint, text) from public, anon;
revoke execute on function public.club_post(bigint, text, text, boolean, boolean) from public, anon;
revoke execute on function public.club_delete_post(bigint) from public, anon;
revoke execute on function public.club_pin_post(bigint, boolean) from public, anon;
revoke execute on function public.club_say(bigint, text) from public, anon;
revoke execute on function public.club_delete_message(bigint) from public, anon;
revoke execute on function public.create_event(bigint, text, text, text, boolean, boolean, text, boolean, integer, text, timestamptz, integer, integer, integer) from public, anon;
revoke execute on function public.create_arena(text, text, integer, integer, integer, timestamptz, boolean, boolean, boolean, text, text, integer, integer, integer, integer, text[], bigint) from public, anon;
grant execute on function public.create_club(text, text, text, text, text, text, text, text, text, integer, integer, integer, integer, boolean) to authenticated;
grant execute on function public.update_club(bigint, text, text, text, text, text, text, text, boolean, text, integer, integer, integer, integer, boolean) to authenticated;
grant execute on function public.club_delete(bigint) to authenticated;
grant execute on function public.club_join(bigint, text, text) to authenticated;
grant execute on function public.club_leave(bigint) to authenticated;
grant execute on function public.club_respond(bigint, uuid, boolean) to authenticated;
grant execute on function public.club_kick(bigint, uuid, boolean) to authenticated;
grant execute on function public.club_unban(bigint, uuid) to authenticated;
grant execute on function public.club_set_role(bigint, uuid, text) to authenticated;
grant execute on function public.club_transfer(bigint, uuid) to authenticated;
grant execute on function public.club_invite(bigint, text) to authenticated;
grant execute on function public.club_post(bigint, text, text, boolean, boolean) to authenticated;
grant execute on function public.club_delete_post(bigint) to authenticated;
grant execute on function public.club_pin_post(bigint, boolean) to authenticated;
grant execute on function public.club_say(bigint, text) to authenticated;
grant execute on function public.club_delete_message(bigint) to authenticated;
grant execute on function public.create_event(bigint, text, text, text, boolean, boolean, text, boolean, integer, text, timestamptz, integer, integer, integer) to authenticated;
grant execute on function public.create_arena(text, text, integer, integer, integer, timestamptz, boolean, boolean, boolean, text, text, integer, integer, integer, integer, text[], bigint) to authenticated;
grant execute on function public.club_has_code(bigint) to anon, authenticated;
grant execute on function public.club_block_reason(bigint, uuid) to authenticated;
grant execute on function public.is_club_member(bigint, uuid) to anon, authenticated;
grant execute on function public.is_club_admin(bigint, uuid) to anon, authenticated;
