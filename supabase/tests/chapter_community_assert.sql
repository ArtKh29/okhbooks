set role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',false);
do $$
declare c uuid:='55555555-5555-5555-5555-555555555555'; d uuid:='44444444-4444-4444-4444-444444444444'; a uuid:=auth.uid();
begin
 insert into public.chapter_comments(user_id,chapter_id,body) values(a,c,'Hello');
 insert into public.chapter_likes(user_id,chapter_id) values(a,c);
 insert into public.chapter_reads(user_id,chapter_id) values(a,c);
 insert into public.chapter_reads(user_id,chapter_id) values(a,c) on conflict do nothing;
 if (select count(*) from public.chapter_reads)<>1 then raise exception 'duplicate read'; end if;
 begin
  insert into public.chapter_comments(user_id,chapter_id,body) values(a,d,'draft');raise exception 'draft comment allowed';
 exception when insufficient_privilege then null;end;
 begin
  insert into public.chapter_likes(user_id,chapter_id) values('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',c);raise exception 'spoofed owner';
 exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',false);
do $$ begin
 if (select count(*) from public.chapter_reads)<>0 or (select count(*) from public.chapter_likes)<>0 then raise exception 'private rows leaked'; end if;
 if (select count(*) from public.chapter_comments)<>1 then raise exception 'published comment missing'; end if;
 delete from public.chapter_comments where true;
 if found then raise exception 'other comment deleted'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','',false);
set role anon;
do $$ begin
 if (select count(*) from public.chapter_comments)<>1 then raise exception 'guest comment missing'; end if;
 if has_table_privilege('anon','public.chapter_likes','SELECT') or has_table_privilege('anon','public.chapter_reads','SELECT') then raise exception 'guest private access'; end if;
end $$;
reset role;
update public.books set status='draft' where id='33333333-3333-3333-3333-333333333333';
set role anon;
do $$ begin if (select count(*) from public.chapter_comments)<>0 then raise exception 'unpublished comments exposed'; end if;end $$;
reset role;
select 'PASS: public comments only for published books; own private reads/likes; no spoofing or foreign deletion' as result;
