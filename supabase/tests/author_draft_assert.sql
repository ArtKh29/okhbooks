do $$ begin
 if has_function_privilege('anon','public.save_author_draft_v1(uuid,uuid,boolean,text,text,text,text)','execute') then raise exception 'anon execute allowed'; end if;
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',false);
do $$
declare b uuid:='11111111-1111-1111-1111-111111111111'; c uuid:='44444444-4444-4444-4444-444444444444'; 
begin
 if public.save_author_draft_v1(b,c,true,'Title','Original',null,null)<>c then raise exception 'create failed'; end if;
 if public.save_author_draft_v1(b,c,true,'Title','Original',null,null)<>c then raise exception 'retry failed'; end if;
 if (select count(*) from public.chapters where book_id=b)<>1 then raise exception 'duplicate'; end if;
 perform public.save_author_draft_v1(b,c,false,'Changed','New','Title','Original');
 begin
   perform public.save_author_draft_v1(b,c,false,'Oops','Lost','Title','Original'); raise exception 'stale edit allowed';
 exception when serialization_failure then null; end;
 if (select content from public.chapters where id=c)<>'New' then raise exception 'content overwritten'; end if;
 begin
   perform public.save_author_draft_v1('22222222-2222-2222-2222-222222222222',c,true,'test','test',null,null); raise exception 'other owner allowed';
 exception when insufficient_privilege then null; end;
 begin
   perform public.save_author_draft_v1('33333333-3333-3333-3333-333333333333',c,true,'test','test',null,null); raise exception 'published allowed';
 exception when insufficient_privilege then null; end;
 begin
   perform public.save_author_draft_v1(b,c,false,'','test','Changed','New'); raise exception 'empty title allowed';
 exception when invalid_parameter_value then null; end;
end $$;
reset role;
select 'PASS: owner, draft-only, idempotent create, stale write, anon permission, invalid input' as result;
