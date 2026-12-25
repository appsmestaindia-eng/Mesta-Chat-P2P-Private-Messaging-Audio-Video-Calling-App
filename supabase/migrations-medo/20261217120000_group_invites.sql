create table if not exists public.group_invites (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  token text not null unique,
  created_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz,
  revoked_at timestamptz,
  max_uses integer,
  uses integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists group_invites_conversation_idx on public.group_invites (conversation_id);

alter table public.group_invites enable row level security;

drop policy if exists "members read invites" on public.group_invites;
create policy "members read invites" on public.group_invites
  for select using (public.is_conversation_member(conversation_id));

drop policy if exists "members create invites" on public.group_invites;
create policy "members create invites" on public.group_invites
  for insert with check (public.is_conversation_member(conversation_id) and created_by = auth.uid());

drop policy if exists "creators revoke invites" on public.group_invites;
create policy "creators revoke invites" on public.group_invites
  for update using (created_by = auth.uid()) with check (created_by = auth.uid());

create or replace function public.create_group_invite(
  p_conversation_id uuid,
  p_expires_hours integer default 24,
  p_max_uses integer default null
) returns public.group_invites
language plpgsql security definer set search_path = public as $$
declare
  v_token text;
  v_row public.group_invites;
begin
  if not public.is_conversation_member(p_conversation_id) then
    raise exception 'You are not a member of this group';
  end if;

  v_token := encode(gen_random_bytes(18), 'base64');
  v_token := replace(replace(replace(v_token, '+', '-'), '/', '_'), '=', '');

  insert into public.group_invites (conversation_id, token, created_by, expires_at, max_uses)
  values (
    p_conversation_id,
    v_token,
    auth.uid(),
    case
      when p_expires_hours is null or p_expires_hours <= 0 then null
      else now() + make_interval(hours => p_expires_hours)
    end,
    p_max_uses
  )
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.revoke_group_invite(p_invite_id uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.group_invites
    set revoked_at = now()
    where id = p_invite_id and created_by = auth.uid();
end;
$$;

create or replace function public.join_group_by_invite(p_token text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_invite public.group_invites;
  v_count integer;
begin
  select * into v_invite from public.group_invites where token = p_token;
  if v_invite.id is null then
    raise exception 'This invite link is not valid';
  end if;
  if v_invite.revoked_at is not null then
    raise exception 'This invite link was revoked';
  end if;
  if v_invite.expires_at is not null and v_invite.expires_at < now() then
    raise exception 'This invite link has expired';
  end if;
  if v_invite.max_uses is not null and v_invite.uses >= v_invite.max_uses then
    raise exception 'This invite link has reached its limit';
  end if;

  if exists (
    select 1 from public.conversation_members
    where conversation_id = v_invite.conversation_id and user_id = auth.uid()
  ) then
    return v_invite.conversation_id;
  end if;

  select count(*) into v_count
  from public.conversation_members
  where conversation_id = v_invite.conversation_id;

  if v_count >= 100 then
    raise exception 'This group is full';
  end if;

  insert into public.conversation_members (conversation_id, user_id, role)
  values (v_invite.conversation_id, auth.uid(), 'member');

  update public.group_invites set uses = uses + 1 where id = v_invite.id;

  return v_invite.conversation_id;
end;
$$;

create or replace function public.list_group_invites(p_conversation_id uuid)
returns setof public.group_invites
language sql security definer set search_path = public as $$
  select * from public.group_invites
  where conversation_id = p_conversation_id
    and public.is_conversation_member(p_conversation_id)
  order by created_at desc
  limit 50;
$$;
