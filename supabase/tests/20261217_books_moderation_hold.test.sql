-- LECTORIA moderation-hold RLS tests (pgTAP)
-- Run ONLY against an isolated local Supabase database after applying
-- supabase/candidates/2026-12-17-books-moderation-hold.sql there.
--
-- Command: supabase test db
-- The transaction is rolled back, including fixture users, profiles, books,
-- chapters-independent outline fixtures, and all test updates.
-- Never run this file against Production.

begin;

create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public, auth, pg_temp;

select plan(16);

-- Fixed fixture IDs keep assertions readable. The transaction rollback removes
-- these rows after the test suite completes.
insert into auth.users (id, email)
values
  ('10000000-0000-4000-8000-000000000001', 'lectoria-author-a@test.invalid'),
  ('10000000-0000-4000-8000-000000000002', 'lectoria-author-b@test.invalid'),
  ('10000000-0000-4000-8000-000000000003', 'lectoria-admin@test.invalid');

-- The production on_auth_user_created trigger creates profiles automatically.
-- Promote only this disposable fixture account to admin inside the test txn.
update public.profiles
set display_name = 'Test Author A', is_admin = false
where id = '10000000-0000-4000-8000-000000000001';

update public.profiles
set display_name = 'Test Author B', is_admin = false
where id = '10000000-0000-4000-8000-000000000002';

update public.profiles
set display_name = 'Test Admin', is_admin = true
where id = '10000000-0000-4000-8000-000000000003';

insert into public.books (id, owner_id, title, status)
values
  ('20000000-0000-4000-8000-000000000001',
   '10000000-0000-4000-8000-000000000001', 'Author A editable draft', 'draft'),
  ('20000000-0000-4000-8000-000000000002',
   '10000000-0000-4000-8000-000000000001', 'Author A moderation target', 'draft'),
  ('20000000-0000-4000-8000-000000000003',
   '10000000-0000-4000-8000-000000000002', 'Author B private draft', 'draft');

insert into public.book_outline (book_id, data)
values
  ('20000000-0000-4000-8000-000000000001', '[{"id":"a-outline","title":"A private outline"}]'::jsonb),
  ('20000000-0000-4000-8000-000000000003', '[{"id":"b-outline","title":"B private outline"}]'::jsonb);

-- Authenticate as Author A.
set local role authenticated;
select set_config('request.jwt.claim.sub',
  '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select is(
  (select count(*) from public.books where id in (
    '20000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000002'
  )),
  2::bigint,
  'Author A can read both of their own drafts'
);

select is(
  (select count(*) from public.books
   where id = '20000000-0000-4000-8000-000000000003'),
  0::bigint,
  'Author A cannot read Author B draft'
);

select results_eq(
  $$with changed as (
      update public.books set title = 'Author A updated title'
      where id = '20000000-0000-4000-8000-000000000001'
      returning id
    ) select count(*)::bigint from changed$$,
  $$values (1::bigint)$$,
  'Author A can update own unheld book'
);

select results_eq(
  $$with changed as (
      update public.books set status = 'published'
      where id = '20000000-0000-4000-8000-000000000001'
      returning id
    ) select count(*)::bigint from changed$$,
  $$values (1::bigint)$$,
  'Author A can publish own unheld book'
);

select is(
  (select count(*) from public.book_outline
   where book_id = '20000000-0000-4000-8000-000000000001'),
  1::bigint,
  'Author A retains access to own book_outline'
);

select is(
  (select count(*) from public.book_outline
   where book_id = '20000000-0000-4000-8000-000000000003'),
  0::bigint,
  'Author A cannot read Author B book_outline'
);

select results_eq(
  $$with changed as (
      update public.book_outline
      set data = '[{"id":"a-outline","title":"A outline edited"}]'::jsonb
      where book_id = '20000000-0000-4000-8000-000000000001'
      returning book_id
    ) select count(*)::bigint from changed$$,
  $$values (1::bigint)$$,
  'Author A can update own book_outline'
);

-- An author must not be able to set the moderation flag themselves.
select results_eq(
  $$with changed as (
      update public.books set moderation_hold = true
      where id = '20000000-0000-4000-8000-000000000002'
      returning id
    ) select count(*)::bigint from changed$$,
  $$values (0::bigint)$$,
  'Author A cannot place a moderation hold on own book'
);

reset role;

select is(
  (select moderation_hold from public.books
   where id = '20000000-0000-4000-8000-000000000002'),
  false,
  'Rejected author update leaves moderation_hold false'
);

-- Admin can see and hold another author's book.
set local role authenticated;
select set_config('request.jwt.claim.sub',
  '10000000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated"}', true);

select is(
  (select count(*) from public.books
   where id = '20000000-0000-4000-8000-000000000003'),
  1::bigint,
  'Admin can read another author draft'
);

select results_eq(
  $$with changed as (
      update public.books set moderation_hold = true
      where id = '20000000-0000-4000-8000-000000000002'
      returning id
    ) select count(*)::bigint from changed$$,
  $$values (1::bigint)$$,
  'Admin can place moderation hold'
);

-- Owner A can still read their held draft, but cannot update it or clear hold.
select set_config('request.jwt.claim.sub',
  '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select is(
  (select count(*) from public.books
   where id = '20000000-0000-4000-8000-000000000002'),
  1::bigint,
  'Owner can still read own held draft'
);

select results_eq(
  $$with changed as (
      update public.books set title = 'Attempted bypass'
      where id = '20000000-0000-4000-8000-000000000002'
      returning id
    ) select count(*)::bigint from changed$$,
  $$values (0::bigint)$$,
  'Owner cannot update a held book'
);

select results_eq(
  $$with changed as (
      update public.books
      set moderation_hold = false, status = 'published'
      where id = '20000000-0000-4000-8000-000000000002'
      returning id
    ) select count(*)::bigint from changed$$,
  $$values (0::bigint)$$,
  'Owner cannot clear hold or republish through direct UPDATE'
);

-- Admin removes the hold; the owner regains normal update access.
select set_config('request.jwt.claim.sub',
  '10000000-0000-4000-8000-000000000003', true);
select set_config('request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000003","role":"authenticated"}', true);

select results_eq(
  $$with changed as (
      update public.books set moderation_hold = false
      where id = '20000000-0000-4000-8000-000000000002'
      returning id
    ) select count(*)::bigint from changed$$,
  $$values (1::bigint)$$,
  'Admin can remove moderation hold'
);

select set_config('request.jwt.claim.sub',
  '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims',
  '{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}', true);

select results_eq(
  $$with changed as (
      update public.books set title = 'Owner access restored'
      where id = '20000000-0000-4000-8000-000000000002'
      returning id
    ) select count(*)::bigint from changed$$,
  $$values (1::bigint)$$,
  'Owner can update book again after admin releases hold'
);

select * from finish();
rollback;
