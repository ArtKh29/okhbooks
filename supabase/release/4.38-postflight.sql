-- Read-only, after all three candidates.
begin read only;
select relname,relrowsecurity from pg_class where relnamespace='public'::regnamespace
 and relname in ('chapter_reads','chapter_likes','chapter_comments','chapter_comment_reports') order by relname;
select has_function_privilege('authenticated','public.save_author_draft_v1(uuid,uuid,boolean,text,text,text,text)','EXECUTE') as owner_rpc,
 has_function_privilege('anon','public.save_author_draft_v1(uuid,uuid,boolean,text,text,text,text)','EXECUTE') as guest_rpc,
 has_table_privilege('anon','public.chapter_comment_reports','SELECT') as guest_reports,
 has_column_privilege('authenticated','public.chapter_comments','hidden_at','UPDATE') as moderation_grant;
select status,count(*) from public.books group by status order by status;
select count(*) as chapters from public.chapters;
rollback;
