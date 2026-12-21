-- 022: Opening-course progress follows each member to every device.
-- One row per member per course: which lines they've learned and practised, and their Drill review schedule.
-- Private: members can only see, save and delete their own rows. Deleting the account deletes the rows (cascade).
-- The site merges this with the progress kept in the browser, keeping the newer record for each line.

create table if not exists public.course_progress (
  owner uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  course text not null check (course ~ '^[a-z0-9-]{1,40}$'),
  progress jsonb not null default '{}'::jsonb
    check (jsonb_typeof(progress) = 'object' and pg_column_size(progress) < 60000),
  updated_at timestamptz not null default now(),
  primary key (owner, course)
);

alter table public.course_progress enable row level security;

drop policy if exists "Members see their own course progress" on public.course_progress;
create policy "Members see their own course progress" on public.course_progress for select to authenticated
  using (owner = (select auth.uid()));
drop policy if exists "Members delete their own course progress" on public.course_progress;
create policy "Members delete their own course progress" on public.course_progress for delete to authenticated
  using (owner = (select auth.uid()));

-- Saving goes through this function (insert or replace the member's own row), so no direct insert/update is granted.
create or replace function public.save_course_progress(p_course text, p_progress jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Log in first.';
  end if;
  -- At most 50 courses per member
  if not exists (select 1 from public.course_progress where owner = uid and course = p_course)
     and (select count(*) from public.course_progress where owner = uid) >= 50 then
    raise exception 'Too many courses.';
  end if;
  insert into public.course_progress (owner, course, progress, updated_at)
  values (uid, p_course, p_progress, now())
  on conflict (owner, course) do update set progress = excluded.progress, updated_at = now();
end;
$$;

revoke all on public.course_progress from anon, authenticated;
grant select, delete on public.course_progress to authenticated;
revoke all on function public.save_course_progress(text, jsonb) from public, anon;
grant execute on function public.save_course_progress(text, jsonb) to authenticated;
