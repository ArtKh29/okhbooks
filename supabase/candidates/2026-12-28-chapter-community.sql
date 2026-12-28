-- Candidate only; do not apply without reviewing disposable tests.
begin;
create table public.chapter_reads (
 user_id uuid not null references auth.users(id) on delete cascade,
 chapter_id uuid not null references public.chapters(id) on delete cascade,
 completed_at timestamptz not null default now(), primary key(user_id,chapter_id)
);
create table public.chapter_likes (
 user_id uuid not null references auth.users(id) on delete cascade,
 chapter_id uuid not null references public.chapters(id) on delete cascade,
 created_at timestamptz not null default now(), primary key(user_id,chapter_id)
);
create table public.chapter_comments (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 chapter_id uuid not null references public.chapters(id) on delete cascade,
 body text not null check(length(btrim(body)) between 1 and 2000 and length(body)<=2000),
 created_at timestamptz not null default now()
);
create index chapter_comments_recent on public.chapter_comments(chapter_id,created_at desc,id);
create index chapter_likes_chapter on public.chapter_likes(chapter_id);
create index chapter_reads_chapter on public.chapter_reads(chapter_id);
alter table public.chapter_reads enable row level security;
alter table public.chapter_likes enable row level security;
alter table public.chapter_comments enable row level security;
revoke all on public.chapter_reads,public.chapter_likes,public.chapter_comments from public,anon,authenticated;
grant select,delete on public.chapter_reads,public.chapter_likes to authenticated;
grant insert(user_id,chapter_id) on public.chapter_reads,public.chapter_likes to authenticated;
grant select on public.chapter_comments to anon,authenticated;
grant insert(user_id,chapter_id,body) on public.chapter_comments to authenticated;
grant delete on public.chapter_comments to authenticated;
create policy read_own on public.chapter_reads for select to authenticated using(user_id=(select auth.uid()));
create policy read_remove on public.chapter_reads for delete to authenticated using(user_id=(select auth.uid()));
create policy read_add on public.chapter_reads for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.chapters c join public.books b on b.id=c.book_id where c.id=chapter_id and b.status='published'));
create policy like_own on public.chapter_likes for select to authenticated using(user_id=(select auth.uid()));
create policy like_remove on public.chapter_likes for delete to authenticated using(user_id=(select auth.uid()));
create policy like_add on public.chapter_likes for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.chapters c join public.books b on b.id=c.book_id where c.id=chapter_id and b.status='published'));
create policy comment_visible on public.chapter_comments for select to anon,authenticated using(
 user_id=(select auth.uid()) or exists(select 1 from public.chapters c join public.books b on b.id=c.book_id where c.id=chapter_id and b.status='published'));
create policy comment_add on public.chapter_comments for insert to authenticated with check(user_id=(select auth.uid()) and exists(select 1 from public.chapters c join public.books b on b.id=c.book_id where c.id=chapter_id and b.status='published'));
create policy comment_remove on public.chapter_comments for delete to authenticated using(user_id=(select auth.uid()));
commit;
