do $$
begin
 if has_function_privilege('authenticated','public.save_author_draft_v1(uuid,uuid,boolean,text,text,text,text)','execute') or
 has_function_privilege('anon','public.save_author_draft_v1(uuid,uuid,boolean,text,text,text,text)','execute') then raise exception 'draft RPC not frozen'; end if;
 if exists(select 1 from information_schema.columns c
  where c.table_schema='public' and c.table_name in ('chapter_reads','chapter_likes','chapter_comments','chapter_comment_reports')
    and (has_column_privilege('authenticated','public.'||c.table_name,c.column_name,'insert') or has_column_privilege('authenticated','public.'||c.table_name,c.column_name,'update')
      or has_table_privilege('authenticated','public.'||c.table_name,'delete'))) then raise exception 'community write not frozen'; end if;
 if not has_table_privilege('authenticated','public.chapters','UPDATE') then raise exception 'legacy write affected'; end if;
 if (select count(*) from public.chapter_comments)<>1 or (select count(*) from public.chapter_comment_reports)<>1 then raise exception 'data lost';end if;
end $$;
select 'PASS: new writes frozen, legacy rights and existing community rows preserved' as result;
