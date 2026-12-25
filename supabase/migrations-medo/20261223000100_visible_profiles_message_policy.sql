-- Expose the target's message policy so search results can offer "Add friend"
-- instead of "Message". This is not private data: it is the rule the viewer
-- must follow, and the database enforces it regardless of what the UI shows.

create or replace view public.visible_profiles as
  select
    p.id,
    p.username,
    p.display_name,
    case
      when public.can_view_field(p.id, auth.uid(), 'profile_photo') then p.avatar_url
      else null
    end as avatar_url,
    case
      when public.can_view_field(p.id, auth.uid(), 'bio') then p.bio
      else null
    end as bio,
    p.status,
    case
      when public.can_view_field(p.id, auth.uid(), 'last_seen') then p.last_seen_at
      else null
    end as last_seen_at,
    p.created_at,
    coalesce(ps.message_policy, 'everyone'::public.message_policy) as message_policy
  from public.profiles p
  left join public.privacy_settings ps on ps.user_id = p.id;

grant select on public.visible_profiles to authenticated;
