-- 026: Sent, delivered and seen checks on messages.
-- Sent: the message is saved. Delivered: the recipient's site has picked it up. Seen: they opened the conversation (read_at).
-- Safe to run more than once.

alter table public.messages add column if not exists delivered_at timestamptz;

-- Messages already read were also delivered
update public.messages set delivered_at = read_at where delivered_at is null and read_at is not null;

-- The server sets the times. A message that was seen stays seen, and counts as delivered.
create or replace function public.message_receipts()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.read_at is not null then
    new.read_at := old.read_at;
  elsif new.read_at is not null then
    new.read_at := now();
    new.delivered_at := coalesce(new.delivered_at, now());
  end if;
  return new;
end;
$$;
revoke all on function public.message_receipts() from public, anon, authenticated;
drop trigger if exists messages_receipts on public.messages;
create trigger messages_receipts before update on public.messages
  for each row execute function public.message_receipts();

-- The site calls this when it finds unread messages for the signed-in player
create or replace function public.mark_messages_delivered()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.messages set delivered_at = now()
   where recipient = auth.uid() and delivered_at is null;
$$;
revoke all on function public.mark_messages_delivered() from public, anon;
grant execute on function public.mark_messages_delivered() to authenticated;
notify pgrst, 'reload schema';

-- Check: true, true, false, false, 0
select has_column_privilege('authenticated', 'public.messages', 'delivered_at', 'select') as can_read_status,
       has_function_privilege('authenticated', 'public.mark_messages_delivered()', 'execute') as members_can_mark,
       has_function_privilege('anon', 'public.mark_messages_delivered()', 'execute') as visitors_can_mark,
       has_column_privilege('authenticated', 'public.messages', 'delivered_at', 'update') as can_edit_directly,
       (select count(*) from public.messages where read_at is not null and delivered_at is null) as seen_not_delivered;
