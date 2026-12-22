-- The stop signal used to fire only for ended/declined/missed, and push-send
-- only built a payload for 'missed' — so a declined or cancelled call left the
-- other device ringing. Cover the ringing -> active transition too: when one
-- device answers, every other device that was ringing must stop.
create or replace function public.dispatch_call_end_push()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if new.status = old.status then
    return new;
  end if;

  if new.status not in ('ended', 'declined', 'missed')
     and not (old.status = 'ringing' and new.status = 'active') then
    return new;
  end if;

  perform public.push_dispatch(jsonb_build_object(
    'category', 'call_end',
    'call_id', new.id,
    -- The device that acted must not be told to stop ringing. auth.uid() is the
    -- caller for a client-driven update; the initiator is the fallback for a
    -- server-side transition.
    'actor_id', coalesce(auth.uid(), new.initiator_id),
    'call_status', new.status
  ));
  return new;
end;
$$;
