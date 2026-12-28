set role authenticated;
select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',false);
do $$
declare cid uuid;
begin
 select id into cid from public.chapter_comments limit 1;
 insert into public.chapter_comment_reports(reporter_id,comment_id,reason) values(auth.uid(),cid,'spam');
 insert into public.chapter_comment_reports(reporter_id,comment_id,reason) values(auth.uid(),cid,'spam') on conflict do nothing;
 if (select count(*) from public.chapter_comment_reports)<>1 then raise exception 'duplicate report';end if;
 update public.chapter_comments set hidden_at=now() where id=cid;
 if found then raise exception 'reader moderated comment';end if;
 update public.chapter_comment_reports set status='resolved' where comment_id=cid;
 if found then raise exception 'reader resolved report';end if;
end $$;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',false);
do $$ begin
 if (select count(*) from public.chapter_comment_reports)<>0 then raise exception 'reports leaked to commenter';end if;
 begin
  insert into public.chapter_comment_reports(reporter_id,comment_id,reason) select auth.uid(),id,'other' from public.chapter_comments limit 1;
  raise exception 'self report allowed';
 exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','cccccccc-cccc-cccc-cccc-cccccccccccc',false);
do $$ begin
 if (select count(*) from public.chapter_comment_reports)<>1 then raise exception 'admin report missing';end if;
 update public.chapter_comments set hidden_at=now();if not found then raise exception 'admin hide failed';end if;
 update public.chapter_comment_reports set status='resolved';if not found then raise exception 'admin resolve failed';end if;
end $$;
reset role;
select set_config('request.jwt.claim.sub','',false);
set role anon;
do $$ begin if (select count(*) from public.chapter_comments)<>0 then raise exception 'hidden comment public';end if;if has_table_privilege('anon','public.chapter_comment_reports','SELECT') then raise exception 'reports public';end if;end $$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','cccccccc-cccc-cccc-cccc-cccccccccccc',false);
update public.chapter_comments set hidden_at=null;
reset role;
set role anon;
do $$ begin if (select count(*) from public.chapter_comments)<>1 then raise exception 'restore failed';end if;end $$;
reset role;
select 'PASS: report privacy, admin-only moderation, hidden comment visibility, restore' as result;
