// One-shot applier for the Movements sticker DDL.
import { Client } from "https://deno.land/x/postgres@v0.19.3/mod.ts";

const SQL = `
-- Interactive stickers for Movements: polls and question prompts.
-- Votes and answers are readable by their author and by the story owner only,
-- so a viewer can never see who else voted or what anyone answered.

create table if not exists public.story_polls (
  story_id uuid primary key references public.stories(id) on delete cascade,
  question text not null,
  options jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.story_poll_votes (
  story_id uuid not null references public.stories(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  option_index int not null,
  created_at timestamptz not null default now(),
  primary key (story_id, user_id)
);

create table if not exists public.story_questions (
  story_id uuid primary key references public.stories(id) on delete cascade,
  prompt text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.story_answers (
  story_id uuid not null references public.stories(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  answer text not null,
  created_at timestamptz not null default now(),
  primary key (story_id, user_id)
);

alter table public.story_polls enable row level security;
alter table public.story_poll_votes enable row level security;
alter table public.story_questions enable row level security;
alter table public.story_answers enable row level security;

drop policy if exists story_polls_read on public.story_polls;
create policy story_polls_read on public.story_polls for select
  using (exists (
    select 1 from public.stories s where s.id = story_id and s.expires_at > now()
  ));

drop policy if exists story_polls_owner_write on public.story_polls;
create policy story_polls_owner_write on public.story_polls for insert
  with check (exists (
    select 1 from public.stories s where s.id = story_id and s.user_id = auth.uid()
  ));

drop policy if exists story_polls_owner_delete on public.story_polls;
create policy story_polls_owner_delete on public.story_polls for delete
  using (exists (
    select 1 from public.stories s where s.id = story_id and s.user_id = auth.uid()
  ));

drop policy if exists story_poll_votes_read on public.story_poll_votes;
create policy story_poll_votes_read on public.story_poll_votes for select
  using (
    user_id = auth.uid()
    or exists (select 1 from public.stories s where s.id = story_id and s.user_id = auth.uid())
  );

drop policy if exists story_poll_votes_insert on public.story_poll_votes;
create policy story_poll_votes_insert on public.story_poll_votes for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.stories s
      where s.id = story_id and s.user_id <> auth.uid() and s.expires_at > now()
    )
  );

drop policy if exists story_poll_votes_update on public.story_poll_votes;
create policy story_poll_votes_update on public.story_poll_votes for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists story_questions_read on public.story_questions;
create policy story_questions_read on public.story_questions for select
  using (exists (
    select 1 from public.stories s where s.id = story_id and s.expires_at > now()
  ));

drop policy if exists story_questions_owner_write on public.story_questions;
create policy story_questions_owner_write on public.story_questions for insert
  with check (exists (
    select 1 from public.stories s where s.id = story_id and s.user_id = auth.uid()
  ));

drop policy if exists story_questions_owner_delete on public.story_questions;
create policy story_questions_owner_delete on public.story_questions for delete
  using (exists (
    select 1 from public.stories s where s.id = story_id and s.user_id = auth.uid()
  ));

drop policy if exists story_answers_read on public.story_answers;
create policy story_answers_read on public.story_answers for select
  using (
    user_id = auth.uid()
    or exists (select 1 from public.stories s where s.id = story_id and s.user_id = auth.uid())
  );

drop policy if exists story_answers_insert on public.story_answers;
create policy story_answers_insert on public.story_answers for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.stories s
      where s.id = story_id and s.user_id <> auth.uid() and s.expires_at > now()
    )
  );

drop policy if exists story_answers_update on public.story_answers;
create policy story_answers_update on public.story_answers for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create index if not exists story_poll_votes_story_idx on public.story_poll_votes (story_id);
create index if not exists story_answers_story_idx on public.story_answers (story_id);

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'story_poll_votes'
  ) then
    alter publication supabase_realtime add table public.story_poll_votes;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'story_answers'
  ) then
    alter publication supabase_realtime add table public.story_answers;
  end if;
end $$;

notify pgrst, 'reload schema';

`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async () => {
  const url = Deno.env.get("SUPABASE_DB_URL");
  if (!url) return json({ ok: false, error: "SUPABASE_DB_URL is not available to this function" }, 500);
  const client = new Client(url);
  try {
    await client.connect();
    await client.queryArray(SQL);
    const tables = await client.queryArray(
      "select count(*)::int from information_schema.tables where table_schema = 'public' and table_name in ('story_polls','story_poll_votes','story_questions','story_answers')",
    );
    return json({ ok: true, tables: tables.rows[0][0] });
  } catch (err) {
    return json({ ok: false, error: err instanceof Error ? err.message : String(err) }, 500);
  } finally {
    await client.end();
  }
});
