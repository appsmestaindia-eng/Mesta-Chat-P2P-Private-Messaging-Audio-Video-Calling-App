-- The owner's own view is recorded so their "Your Movement" ring clears from
-- backend state, but the owner must never appear in their own private audience
-- list or inflate the "Viewed by N" count.
CREATE OR REPLACE FUNCTION public.story_viewers(p_story_id uuid)
RETURNS TABLE(viewer_id uuid, viewed_at timestamp with time zone, username text, display_name text, avatar_url text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not exists (select 1 from stories where id = p_story_id and user_id = auth.uid()) then
    raise exception 'Only the owner can see who viewed this movement';
  end if;
  return query
    select v.viewer_id, v.viewed_at, p.username, p.display_name, p.avatar_url
    from story_views v
    join profiles p on p.id = v.viewer_id
    where v.story_id = p_story_id
      and v.viewer_id <> auth.uid()
    order by v.viewed_at desc;
end;
$function$;
