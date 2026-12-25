create table public.app_links (
  id text primary key,
  content text not null,
  file_name text,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  updated_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint app_links_singleton check (id = 'assetlinks'),
  constraint app_links_content_len check (char_length(content) between 2 and 65536)
);

create index app_links_created_by_idx on public.app_links (created_by);
create index app_links_updated_by_idx on public.app_links (updated_by);

alter table public.app_links enable row level security;

create policy app_links_select_super_admin on public.app_links
  for select to authenticated using (public.is_super_admin());
create policy app_links_insert_super_admin on public.app_links
  for insert to authenticated with check (public.is_super_admin());
create policy app_links_update_super_admin on public.app_links
  for update to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create policy app_links_delete_super_admin on public.app_links
  for delete to authenticated using (public.is_super_admin());

revoke all on public.app_links from anon;
grant select, insert, update, delete on public.app_links to authenticated;
grant all on public.app_links to service_role;

notify pgrst, 'reload schema';
