-- Notifications show who wrote and what, unless the user hides it.
--
-- This setting used to default to on, so every account got only "Mesta Chat /
-- New message", calls included. Existing rows carry that default rather than a
-- choice, so they are switched once. It stays available in Settings.
alter table public.notification_preferences
  alter column hide_content_on_lock_screen set default false;
update public.notification_preferences
  set hide_content_on_lock_screen = false
  where hide_content_on_lock_screen is distinct from false;

-- Quiet hours and Do Not Disturb are clock times on the user's own phone.
alter table public.notification_preferences
  add column if not exists timezone text not null default 'Asia/Kolkata';

notify pgrst, 'reload schema';

-- A caller who hangs up before anyone answers leaves a missed call; only
-- 'missed' produces the missed-call notification. The explicit casts matter:
-- without them the CASE is text, and hanging up any call fails.
create or replace function public.end_call(p_call_id uuid)
returns public.calls
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_row public.calls;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select * into v_row from public.calls where id = p_call_id;
  if v_row.id is null then raise exception 'Call not found'; end if;
  if v_row.initiator_id <> v_uid
     and v_row.callee_id is distinct from v_uid
     and not (v_row.callee_id is null and public.is_conversation_member(v_row.conversation_id, v_uid)) then
    raise exception 'You are not a participant in this call';
  end if;
  update public.calls
    set status = case when status = 'ringing' and initiator_id = v_uid and callee_id is not null
                      then 'missed'::public.call_status else 'ended'::public.call_status end,
        ended_at = coalesce(ended_at, now())
    where id = p_call_id
    returning * into v_row;
  return v_row;
end;
$$;
