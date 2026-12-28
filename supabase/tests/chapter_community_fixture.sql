create table auth.users(id uuid primary key);
insert into auth.users values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');
grant select on public.books,public.chapters to anon;
create policy chapter_public on public.chapters for select using(exists(select 1 from public.books b where b.id=book_id and b.status='published'));
insert into public.chapters values ('55555555-5555-5555-5555-555555555555','33333333-3333-3333-3333-333333333333',1,'Published','Text',0);
