do $$ begin
 if exists(select 1 from public.profiles where banner_url is not null) then raise exception 'nonempty default';end if;
 if has_column_privilege('anon','public.profiles','banner_url','select') then raise exception 'guest sees banner field';end if;
 if has_column_privilege('authenticated','public.profiles','is_admin','update') then raise exception 'admin permission expanded';end if;
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',false);
do $$ declare own uuid:=auth.uid(); remote text:='https://qaxtkvqtskxpwmhfodah.supabase.co/storage/v1/object/public/media/'; filename text:='/12345678-1234-1234-1234-123456789abc.jpg';begin
 update public.profiles set banner_url=remote||own::text||filename where id=own;
 if not found then raise exception 'owner update failed';end if;
 update public.profiles set banner_url=null where id='bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';if found then raise exception 'foreign update';end if;
 begin update public.profiles set banner_url=remote||'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'||filename where id=own;raise exception 'foreign image accepted';exception when check_violation then null;end;
 update public.profiles set banner_url=null where id=own;
 if not found then raise exception 'owner reset failed';end if;
end $$;
reset role;
select 'PASS: no default banners; owner-only update; owned URL; no guest field or admin grant' as result;
