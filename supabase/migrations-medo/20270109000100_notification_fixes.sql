-- Quiet hours and Do Not Disturb are clock times on the user's own phone.
alter table public.notification_preferences
  add column if not exists timezone text not null default 'Asia/Kolkata';

-- A caller who hangs up before anyone answers leaves a missed call, not an
-- ended one; only 'missed' produces the missed-call notification.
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
    set status = case when status = 'ringing' and initiator_id = v_uid then 'missed'::public.call_status else 'ended'::public.call_status end,
        ended_at = coalesce(ended_at, now())
    where id = p_call_id
    returning * into v_row;
  return v_row;
end;
$$;

-- Stop ringing phones when a group call finishes.
create or replace function public.dispatch_group_call_end_push()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'active' and new.status <> 'active' then
    perform public.push_dispatch(jsonb_build_object(
      'category', 'group_call_end',
      'call_id', new.id
    ));
  end if;
  return new;
end;
$$;

drop trigger if exists on_group_call_end_push on public.group_calls;
create trigger on_group_call_end_push
after update on public.group_calls
for each row execute function public.dispatch_group_call_end_push();

-- preview_text is a transient push preview. It was never being cleared.
update public.messages set preview_text = null where preview_text is not null;

notify pgrst, 'reload schema';
