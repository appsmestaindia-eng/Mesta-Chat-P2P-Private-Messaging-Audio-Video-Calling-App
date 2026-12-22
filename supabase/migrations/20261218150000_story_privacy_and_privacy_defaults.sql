-- Story audience, privacy defaults, and backend enforcement for both story
-- visibility and group invitations.
--
-- Reuses privacy_exceptions (field = 'story') for the per-person allow/deny
-- lists so no duplicate table is introduced.

-- ---------------------------------------------------------------- story audience
alter table public.privacy_settings
  add column if not exists story_audience text not null default 'contacts'
    check (story_audience in ('everyone', 'contacts', 'selected'));

comment on column public.privacy_settings.story_audience is
  'Who may view this user''s movements. Per-person overrides live in privacy_exceptions with field = ''story''.';

-- ------------------------------------------------------------------- new defaults
alter table public.privacy_settings
  alter column who_can_add_to_groups set default 'contacts';
alter table public.privacy_settings
  alter column ip_protection set default true;

-- Both columns were introduced in the previous release and no client could save
-- a value for them, so every existing row still holds the old default. Moving
-- those rows to the new default does not overwrite a real user choice.
update public.privacy_settings
  set who_can_add_to_groups = 'contacts'
  where who_can_add_to_groups = 'everyone';

update public.privacy_settings
  set ip_protection = true
  where ip_protection = false;

-- ------------------------------------------------------------- story visibility
-- security definer so the policy can read the owner's privacy rows, which the
-- caller cannot see under privacy_exceptions' own RLS.
create or replace function public.can_view_story(owner uuid, viewer uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when owner = viewer then true
    when exists (
      select 1 from public.privacy_exceptions
      where user_id = owner and target_id = viewer and field = 'story' and allowed = false
    ) then false
    else
      case coalesce(
        (select story_audience from public.privacy_settings where user_id = owner),
        'contacts'
      )
        when 'everyone' then true
        when 'contacts' then public.shares_conversation(owner, viewer)
        when 'selected' then exists (
          select 1 from public.privacy_exceptions
          where user_id = owner and target_id = viewer and field = 'story' and allowed = true
        )
        else false
      end
    end
  end;
$$;

drop policy if exists "stories_select_connected" on public.stories;
create policy "stories_select_connected" on public.stories
  for select to authenticated
  using (public.can_view_story(user_id, auth.uid()));

-- --------------------------------------------------------- group invitation gate
create or replace function public.enforce_group_add_privacy()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  pref text;
  conv_type text;
begin
  -- Joining yourself (invite link, own row on group creation) is always allowed.
  if actor is null or new.user_id = actor then
    return new;
  end if;

  select type into conv_type from public.conversations where id = new.conversation_id;
  if conv_type is distinct from 'group' then
    return new;
  end if;

  select coalesce(who_can_add_to_groups, 'contacts') into pref
    from public.privacy_settings where user_id = new.user_id;
  pref := coalesce(pref, 'contacts');

  if pref = 'nobody' then
    raise exception 'This person does not accept group invitations.'
      using errcode = '42501';
  end if;

  if pref = 'contacts' and not public.shares_conversation(new.user_id, actor) then
    raise exception 'This person only accepts group invitations from contacts.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_group_add_privacy on public.conversation_members;
create trigger enforce_group_add_privacy
  before insert on public.conversation_members
  for each row execute function public.enforce_group_add_privacy();
