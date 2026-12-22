-- 023: Everything a member saves on the site follows them to every device: preferences, bot options,
-- puzzle setup and history, saved analyses, an unfinished game against a bot.
-- One row per member per saved item. The list of items is in auth.js (SYNC_KEYS).
-- Private: members can only see, save and delete their own rows. Deleting the account deletes them (cascade).

create table if not exists public.member_data (
  owner uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  key text not null check (key ~ '^[A-Za-z]{1,40}$'),
  value text check (octet_length(value) <= 1000000),   -- null: the member removed this item
  rev bigint not null default 1,                       -- goes up by one with every save
  updated_at timestamptz not null default now(),
  primary key (owner, key)
);

alter table public.member_data enable row level security;

drop policy if exists "Members see their own data" on public.member_data;
create policy "Members see their own data" on public.member_data for select to authenticated
  using (owner = (select auth.uid()));
drop policy if exists "Members delete their own data" on public.member_data;
create policy "Members delete their own data" on public.member_data for delete to authenticated
  using (owner = (select auth.uid()));

-- Save one item. p_rev is the version this device last saw (0: none). Returns the new version, or null if
-- another device saved in the meantime; the site then fetches that version, combines the two and tries again.
create or replace function public.save_member_data(p_key text, p_value text, p_rev bigint)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  cur bigint;
begin
  if uid is null then
    raise exception 'Log in first.';
  end if;
  select d.rev into cur from public.member_data d where d.owner = uid and d.key = p_key for update;
  if found then
    if cur is distinct from p_rev then
      return null;
    end if;
    update public.member_data set value = p_value, rev = cur + 1, updated_at = now()
      where owner = uid and key = p_key;
    return cur + 1;
  end if;
  -- At most 60 items per member
  if (select count(*) from public.member_data d where d.owner = uid) >= 60 then
    raise exception 'Too many saved items.';
  end if;
  insert into public.member_data (owner, key, value) values (uid, p_key, p_value)
    on conflict (owner, key) do nothing
    returning rev into cur;
  return cur;   -- null if another device added it at the same moment
end;
$$;

revoke all on public.member_data from anon, authenticated;
grant select, delete on public.member_data to authenticated;
revoke all on function public.save_member_data(text, text, bigint) from public, anon;
grant execute on function public.save_member_data(text, text, bigint) to authenticated;

-- Check: should list the five columns
select column_name from information_schema.columns
 where table_schema = 'public' and table_name = 'member_data' order by ordinal_position;
