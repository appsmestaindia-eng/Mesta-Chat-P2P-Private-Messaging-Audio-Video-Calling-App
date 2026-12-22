-- Daily feedback & suggestions.
--
-- "Once per user per day" is enforced by a unique constraint on
-- (user_id, feedback_date), so the rule holds across linked devices with no
-- client-side state. Dismissals are tracked separately so "Not now" also
-- suppresses the prompt for the rest of the UTC day.

create type public.feedback_category as enum
  ('performance', 'messaging', 'calls', 'movements', 'privacy', 'other');

create type public.feedback_status as enum
  ('new', 'reviewed', 'in_progress', 'resolved');

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  category public.feedback_category not null,
  comment text check (comment is null or char_length(comment) <= 2000),
  status public.feedback_status not null default 'new',
  feedback_date date not null default ((now() at time zone 'utc')::date),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint feedback_one_per_day unique (user_id, feedback_date)
);

create index feedback_created_at_idx on public.feedback (created_at desc);
create index feedback_rating_idx on public.feedback (rating);
create index feedback_category_idx on public.feedback (category);
create index feedback_status_idx on public.feedback (status);

create table public.feedback_dismissals (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  dismissed_on date not null default ((now() at time zone 'utc')::date),
  created_at timestamptz not null default now(),
  primary key (user_id, dismissed_on)
);

create or replace function public.feedback_touch_updated_at()
returns trigger
language plpgsql
as $fn$
begin
  new.updated_at := now();
  return new;
end;
$fn$;

create trigger feedback_touch_updated_at
  before update on public.feedback
  for each row execute function public.feedback_touch_updated_at();

alter table public.feedback enable row level security;
alter table public.feedback_dismissals enable row level security;

-- Owners read only their own feedback; the Super Admin reads everything.
create policy feedback_select_own on public.feedback
  for select to authenticated
  using (user_id = auth.uid());

create policy feedback_select_admin on public.feedback
  for select to authenticated
  using (public.is_super_admin());

create policy feedback_insert_own on public.feedback
  for insert to authenticated
  with check (user_id = auth.uid());

create policy feedback_update_admin on public.feedback
  for update to authenticated
  using (public.is_super_admin())
  with check (public.is_super_admin());

create policy feedback_delete_admin on public.feedback
  for delete to authenticated
  using (public.is_super_admin());

create policy feedback_dismissals_select_own on public.feedback_dismissals
  for select to authenticated
  using (user_id = auth.uid());

create policy feedback_dismissals_insert_own on public.feedback_dismissals
  for insert to authenticated
  with check (user_id = auth.uid());

create policy feedback_dismissals_select_admin on public.feedback_dismissals
  for select to authenticated
  using (public.is_super_admin());

-- Admin listing joins profiles, which the admin cannot read row-by-row under
-- RLS. SECURITY DEFINER keeps the join working while the is_super_admin()
-- guard keeps it closed to everyone else.
create or replace function public.feedback_admin_list()
returns table (
  id uuid,
  user_id uuid,
  display_name text,
  username text,
  avatar_url text,
  rating smallint,
  category public.feedback_category,
  comment text,
  status public.feedback_status,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $fn$
  select f.id, f.user_id, p.display_name, p.username, p.avatar_url,
         f.rating, f.category, f.comment, f.status, f.created_at
  from public.feedback f
  left join public.profiles p on p.id = f.user_id
  where public.is_super_admin()
  order by f.created_at desc;
$fn$;

-- Whether today's prompt is still owed to the caller.
create or replace function public.feedback_prompt_due()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select auth.uid() is not null
    and not exists (
      select 1 from public.feedback f
      where f.user_id = auth.uid()
        and f.feedback_date = (now() at time zone 'utc')::date
    )
    and not exists (
      select 1 from public.feedback_dismissals d
      where d.user_id = auth.uid()
        and d.dismissed_on = (now() at time zone 'utc')::date
    );
$fn$;
