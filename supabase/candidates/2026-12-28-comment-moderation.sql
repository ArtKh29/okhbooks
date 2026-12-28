-- Candidate; depends on chapter-community and existing audited get_my_admin_status().
begin;
alter table public.chapter_comments add column hidden_at timestamptz;
drop policy comment_visible on public.chapter_comments;
create policy comment_visible_guest on public.chapter_comments for select to anon using(
 hidden_at is null and exists(select 1 from public.chapters c join public.books b on b.id=c.book_id where c.id=chapter_id and b.status='published'));
create policy comment_visible_auth on public.chapter_comments for select to authenticated using(
 user_id=(select auth.uid()) or (hidden_at is null and exists(select 1 from public.chapters c join public.books b on b.id=c.book_id where c.id=chapter_id and b.status='published')));
create policy comment_admin_read on public.chapter_comments for select to authenticated using((select public.get_my_admin_status()));
grant update(hidden_at) on public.chapter_comments to authenticated;
create policy comment_admin_moderate on public.chapter_comments for update to authenticated using((select public.get_my_admin_status())) with check((select public.get_my_admin_status()));
create table public.chapter_comment_reports(
 id uuid primary key default gen_random_uuid(),
 reporter_id uuid not null references auth.users(id) on delete cascade,
 comment_id uuid not null references public.chapter_comments(id) on delete cascade,
 reason text not null check(reason in ('spam','abuse','other')),
 status text not null default 'open' check(status in ('open','resolved')),
 created_at timestamptz not null default now(), unique(reporter_id,comment_id)
);
create index comment_reports_queue on public.chapter_comment_reports(status,created_at desc);
alter table public.chapter_comment_reports enable row level security;
revoke all on public.chapter_comment_reports from public,anon,authenticated;
grant select on public.chapter_comment_reports to authenticated;
grant insert(reporter_id,comment_id,reason),update(status) on public.chapter_comment_reports to authenticated;
create policy report_own_read on public.chapter_comment_reports for select to authenticated using(reporter_id=(select auth.uid()));
create policy report_admin_read on public.chapter_comment_reports for select to authenticated using((select public.get_my_admin_status()));
create policy report_add on public.chapter_comment_reports for insert to authenticated with check(
 reporter_id=(select auth.uid()) and exists(select 1 from public.chapter_comments cc join public.chapters c on c.id=cc.chapter_id join public.books b on b.id=c.book_id where cc.id=comment_id and cc.user_id<>(select auth.uid()) and cc.hidden_at is null and b.status='published'));
create policy report_admin_update on public.chapter_comment_reports for update to authenticated using((select public.get_my_admin_status())) with check((select public.get_my_admin_status()));
commit;
