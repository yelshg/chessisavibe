-- 019: Members choose whether others can see when they're online.
-- When "Show when I'm online" is off, last_seen_at is cleared and stays empty, so nobody
-- (not even through the database API) can tell when that member was last on the site.

alter table public.profiles add column if not exists show_online boolean not null default true;

create or replace function public.touch_last_seen()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles set last_seen_at = now()
   where id = auth.uid() and show_online
     and (last_seen_at is null or last_seen_at < now() - interval '5 minutes');
$$;

create or replace function public.set_show_online(p_show boolean)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles
     set show_online = coalesce(p_show, true),
         last_seen_at = case when coalesce(p_show, true) then now() else null end
   where id = auth.uid();
$$;
revoke all on function public.set_show_online(boolean) from public, anon;
grant execute on function public.set_show_online(boolean) to authenticated;
