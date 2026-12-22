-- 024: Friends lists are private. Only the player and their friends can see who their friends are.
-- (Until now every accepted friendship could be read by anyone.)

-- A friendship can be read directly only by the two players in it
drop policy if exists "Accepted friendships are public; requests are visible to the two players" on public.friendships;
drop policy if exists "Players see their own friendships and requests" on public.friendships;
create policy "Players see their own friendships and requests"
  on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee));
revoke select on public.friendships from anon;

-- A player's friends, for that player and their friends. Null for everyone else.
create or replace function public.friends_of(p_player uuid)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select case when auth.uid() = p_player or exists (
      select 1 from public.friendships f
       where f.status = 'accepted' and auth.uid() in (f.requester, f.addressee) and p_player in (f.requester, f.addressee))
    then coalesce((select array_agg(case when f.requester = p_player then f.addressee else f.requester end)
                     from public.friendships f
                    where f.status = 'accepted' and p_player in (f.requester, f.addressee)), '{}'::uuid[])
  end;
$$;
revoke all on function public.friends_of(uuid) from public;
grant execute on function public.friends_of(uuid) to anon, authenticated;
notify pgrst, 'reload schema';

-- Check: one select policy, only for authenticated; anon can't read the table
select policyname, roles::text, cmd, qual,
       has_table_privilege('anon', 'public.friendships', 'select') as anon_can_read
  from pg_policies where schemaname = 'public' and tablename = 'friendships' order by cmd;
