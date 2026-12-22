alter table public.profiles
  add column about_me text not null default '';

alter table public.profiles
  add column social_links jsonb not null default '{}'::jsonb;

comment on column public.profiles.about_me is 'Free-form About Me text shown on the profile page.';
comment on column public.profiles.social_links is 'Map of youtube/instagram/facebook/website/other to a URL.';
