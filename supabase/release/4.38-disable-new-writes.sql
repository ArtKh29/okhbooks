-- Emergency feature freeze AFTER all three migrations. Keeps data, policies,
-- existing legacy grants and schema intact. Not an ordinary migration.
begin;
revoke execute on function public.save_author_draft_v1(uuid,uuid,boolean,text,text,text,text) from public,anon,authenticated;
revoke insert(user_id,chapter_id) on public.chapter_reads,public.chapter_likes from authenticated;
revoke delete on public.chapter_reads,public.chapter_likes from authenticated;
revoke insert(user_id,chapter_id,body),update(hidden_at) on public.chapter_comments from authenticated;
revoke delete on public.chapter_comments from authenticated;
revoke insert(reporter_id,comment_id,reason),update(status) on public.chapter_comment_reports from authenticated;
commit;
