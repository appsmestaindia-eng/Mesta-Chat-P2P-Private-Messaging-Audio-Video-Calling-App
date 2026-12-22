// Schema applier for the Movements privacy model.
// Viewer and liker identities are owner-only, enforced in the database.
import { Client } from 'https://deno.land/x/postgres@v0.19.3/mod.ts';

const SQL = `
alter table public.story_likes enable row level security;
alter table public.story_views enable row level security;

drop policy if exists story_likes_read on public.story_likes;
create policy story_likes_read on public.story_likes for select to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.stories s where s.id = story_likes.story_id and s.user_id = auth.uid())
  );

drop policy if exists story_likes_write on public.story_likes;
create policy story_likes_write on public.story_likes for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists story_views_read on public.story_views;
create policy story_views_read on public.story_views for select to authenticated
  using (
    viewer_id = auth.uid()
    or exists (select 1 from public.stories s where s.id = story_views.story_id and s.user_id = auth.uid())
  );

drop policy if exists story_views_insert on public.story_views;
create policy story_views_insert on public.story_views for insert to authenticated
  with check (viewer_id = auth.uid());

create or replace function public.story_viewers(p_story_id uuid)
returns table (viewer_id uuid, viewed_at timestamptz, username text, display_name text, avatar_url text)
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not exists (select 1 from stories where id = p_story_id and user_id = auth.uid()) then
    raise exception 'Only the owner can see who viewed this movement';
  end if;
  return query
    select v.viewer_id, v.viewed_at, p.username, p.display_name, p.avatar_url
    from story_views v join profiles p on p.id = v.viewer_id
    where v.story_id = p_story_id
    order by v.viewed_at desc;
end;
$$;

create or replace function public.story_likes_list(p_story_id uuid)
returns table (user_id uuid, emoji text, created_at timestamptz, username text, display_name text, avatar_url text)
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not exists (select 1 from stories where id = p_story_id and user_id = auth.uid()) then
    raise exception 'Only the owner can see who liked this movement';
  end if;
  return query
    select l.user_id, l.emoji, l.created_at, p.username, p.display_name, p.avatar_url
    from story_likes l join profiles p on p.id = l.user_id
    where l.story_id = p_story_id
    order by l.created_at desc;
end;
$$;

create or replace function public.my_story_likes()
returns setof uuid language sql security definer set search_path = public as $$
  select story_id from story_likes where user_id = auth.uid();
$$;

create or replace function public.story_view_count(p_story_id uuid)
returns int language plpgsql security definer set search_path = public as $$
declare v_count int;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  if not exists (select 1 from stories where id = p_story_id and user_id = auth.uid()) then
    raise exception 'Only the owner can see the view count';
  end if;
  select count(*)::int into v_count from story_views where story_id = p_story_id;
  return v_count;
end;
$$;

grant execute on function public.story_viewers(uuid) to authenticated;
grant execute on function public.story_likes_list(uuid) to authenticated;
grant execute on function public.my_story_likes() to authenticated;
grant execute on function public.story_view_count(uuid) to authenticated;

notify pgrst, 'reload schema';
`;

Deno.serve(async () => {
  const url = Deno.env.get('SUPABASE_DB_URL');
  if (!url) {
    return new Response(JSON.stringify({ ok: false, error: 'SUPABASE_DB_URL missing' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  const client = new Client(url);
  try {
    await client.connect();
    await client.queryArray(SQL);
    const check = await client.queryArray(
      "select count(*)::int from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('story_viewers','story_likes_list','my_story_likes','story_view_count')",
    );
    return new Response(JSON.stringify({ ok: true, functions: check.rows[0][0] }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  } finally {
    await client.end();
  }
});
