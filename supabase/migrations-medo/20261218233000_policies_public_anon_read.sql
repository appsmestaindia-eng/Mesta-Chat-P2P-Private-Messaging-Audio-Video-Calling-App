-- Published, public policies must be readable by signed-out visitors so they
-- appear on the landing page and in the sign-up flow. The existing policy was
-- scoped to `authenticated` only, so anon requests returned an empty set even
-- though the table grant existed.

alter policy policies_public_read on public.policies
  to anon, authenticated
  using (status = 'published' and is_public = true);
