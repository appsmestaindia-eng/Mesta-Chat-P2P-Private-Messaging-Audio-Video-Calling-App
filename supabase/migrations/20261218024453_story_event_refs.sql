-- Give each story reply and like its own event reference.
--
-- Without a per-row reference, two replies to the same Movement would share a
-- dedupe key and the second one would be silently dropped. These tables have no
-- id column, so the insert timestamp is the row's identity.

create or replace function public.dispatch_story_answer_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  perform public.push_dispatch(jsonb_build_object(
    'category', 'story_reply',
    'story_id', new.story_id,
    'answer_id', extract(epoch from new.created_at)::bigint::text,
    'actor_id', new.user_id
  ));
  return new;
end;
$fn$;

create or replace function public.dispatch_story_like_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  perform public.push_dispatch(jsonb_build_object(
    'category', 'story_like',
    'story_id', new.story_id,
    'like_id', extract(epoch from new.created_at)::bigint::text,
    'actor_id', new.user_id
  ));
  return new;
end;
$fn$;
