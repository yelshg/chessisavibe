-- Sign-up trigger v2: supports email-link sign-ups with no username.
-- Players without a chosen username get a temporary "player123456" name they can change on their profile.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  wanted text := new.raw_user_meta_data->>'username';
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

  insert into public.profiles (id, username, display_name)
  values (new.id, candidate, coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), candidate));
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
