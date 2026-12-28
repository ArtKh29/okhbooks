-- Read-only inspection of production. Review output before any migration.
begin read only;
select status,count(*) from public.books group by status order by status;
select count(*) as chapters from public.chapters;
select count(*) as outlines from public.book_outline;
select relname,relrowsecurity from pg_class where relnamespace='public'::regnamespace
 and relname in ('books','chapters','book_outline','profiles','book_marks','reading_progress','reviews','media','chapter_reads','chapter_likes','chapter_comments','chapter_comment_reports') order by relname;
select to_regprocedure('public.get_my_admin_status()') as admin_check,
 to_regprocedure('public.save_author_draft_v1(uuid,uuid,boolean,text,text,text,text)') as draft_rpc,
 to_regclass('public.chapter_reads') as reads,to_regclass('public.chapter_likes') as likes,
 to_regclass('public.chapter_comments') as comments,to_regclass('public.chapter_comment_reports') as reports;
rollback;
