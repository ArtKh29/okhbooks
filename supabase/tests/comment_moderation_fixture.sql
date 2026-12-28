-- Simulate the audited project's existing role lookup, not a production replacement.
create function public.get_my_admin_status() returns boolean language sql stable as $$ select auth.uid()='cccccccc-cccc-cccc-cccc-cccccccccccc'::uuid $$;
revoke all on function public.get_my_admin_status() from public,anon;
grant execute on function public.get_my_admin_status() to authenticated;
insert into auth.users values ('cccccccc-cccc-cccc-cccc-cccccccccccc');
update public.books set status='published' where id='33333333-3333-3333-3333-333333333333';
