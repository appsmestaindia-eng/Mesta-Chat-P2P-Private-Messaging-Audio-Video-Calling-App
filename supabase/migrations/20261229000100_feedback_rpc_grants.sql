-- Both feedback helpers read auth.uid(). An anon JWT carries the literal
-- subject "anon", which fails the uuid cast with 22P02, so anon must not be
-- able to execute them at all.
revoke execute on function public.feedback_prompt_due() from anon, public;
revoke execute on function public.feedback_admin_list() from anon, public;
grant execute on function public.feedback_prompt_due() to authenticated;
grant execute on function public.feedback_admin_list() to authenticated;
