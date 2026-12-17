-- LECTORIA — moderation hold for books
-- Candidate only. NOT applied to Supabase.
-- Target branch: feature/design-integration
-- Prepared: 2026-12-17
--
-- Purpose:
--   * Admin can place/remove a moderation hold on a book.
--   * A held book cannot be updated by its owner through the Data API.
--   * An owner cannot set/clear moderation_hold or bypass the hold by changing status.
--   * Admin can still inspect and update any book.
--
-- Compatibility / preservation:
--   * Keeps public.books.owner_id as the ownership key.
--   * Does not delete, transfer, or rewrite any book row.
--   * Does not alter chapters or book_outline policies.
--   * Existing owners retain SELECT access to their own drafts and book_outline.
--   * Existing published-book visibility policy is retained.
--   * Does not decide hard-delete vs archive; the existing owner DELETE policy
--     is deliberately unchanged. A held owner may still be able to delete their
--     own book under that pre-existing policy; see the limitation below.
--
-- Prerequisites verified read-only against the current project:
--   public.books.owner_id uuid NOT NULL
--   public.books.status text NOT NULL
--   public.get_my_admin_status() returns boolean
--   Current books policies: books read, books insert own, books update own,
--   books delete own. Current book_outline owner policies are left untouched.
--
-- IMPORTANT:
--   Run only after review, in a disposable local Supabase/Postgres environment
--   first. Never paste this into Production SQL Editor without separate approval.
--   The admin check uses the existing public.get_my_admin_status() helper.

begin;

do $preflight$
begin
  if to_regclass('public.books') is null then
    raise exception 'Preflight failed: public.books does not exist';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'books'
      and column_name = 'owner_id'
      and data_type = 'uuid'
  ) then
    raise exception 'Preflight failed: public.books.owner_id uuid is required';
  end if;

  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'books'
      and column_name = 'status'
      and data_type = 'text'
  ) then
    raise exception 'Preflight failed: public.books.status text is required';
  end if;

  if to_regprocedure('public.get_my_admin_status()') is null then
    raise exception 'Preflight failed: public.get_my_admin_status() is required';
  end if;

  if not exists (
    select 1 from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname = 'books'
      and c.relrowsecurity
  ) then
    raise exception 'Preflight failed: RLS must already be enabled on public.books';
  end if;
end
$preflight$;

-- New column only; adding it with DEFAULT false initializes existing rows
-- as not held without changing their owner, status, chapters, or outline.
alter table public.books
  add column if not exists moderation_hold boolean not null default false;

comment on column public.books.moderation_hold is
  'Admin moderation lock. When true, the book owner cannot update the books row.';

-- Admins must be able to inspect other users' books in the moderation UI.
drop policy if exists "books admin read all" on public.books;
create policy "books admin read all"
  on public.books
  for select
  to authenticated
  using ((select public.get_my_admin_status()));

-- Admins can update books they do not own (including status and moderation_hold).
-- This policy is permissive; the restrictive policy below still applies to all
-- authenticated UPDATE paths and explicitly exempts verified admins.
drop policy if exists "books admin update all" on public.books;
create policy "books admin update all"
  on public.books
  for update
  to authenticated
  using ((select public.get_my_admin_status()))
  with check ((select public.get_my_admin_status()));

-- A restrictive policy is ANDed with existing permissive UPDATE policies.
-- For a non-admin owner:
--   * the old row must not be held (USING);
--   * the new row must not be held (WITH CHECK).
-- Therefore owners cannot set the flag, clear the flag, or update any field
-- while a hold is active. The existing owner UPDATE policy remains in place.
drop policy if exists "books moderation hold guard" on public.books;
create policy "books moderation hold guard"
  on public.books
  as restrictive
  for update
  to authenticated
  using (
    (select public.get_my_admin_status())
    or (
      owner_id = (select auth.uid())
      and moderation_hold is false
    )
  )
  with check (
    (select public.get_my_admin_status())
    or (
      owner_id = (select auth.uid())
      and moderation_hold is false
    )
  );

commit;

-- ---------------------------------------------------------------------------
-- POST-APPLY VERIFICATION (run only in the isolated test database)
-- ---------------------------------------------------------------------------
-- 1. Schema:
--    select column_name, data_type, is_nullable, column_default
--    from information_schema.columns
--    where table_schema='public' and table_name='books'
--      and column_name='moderation_hold';
--
-- 2. Policies:
--    select policyname, permissive, roles, cmd, qual, with_check
--    from pg_policies
--    where schemaname='public' and tablename='books'
--    order by cmd, policyname;
--
-- 3. Use real authenticated sessions (NOT the SQL Editor session) to test:
--    A. Guest: published books readable; drafts not readable.
--    B. Author A: own draft readable and editable; another author's draft
--       not readable or editable.
--    C. Author A: can set own unheld book status to 'published'.
--    D. Admin: can read another author's draft and set moderation_hold=true.
--    E. Author A: cannot set moderation_hold=true on an unheld row; after the
--       admin enables a hold, UPDATE of the book returns no row / is rejected;
--       cannot clear moderation_hold or set status='published'.
--    F. Admin: can still edit the held book and clear moderation_hold.
--    G. Existing unpublished ordinary-user book and its book_outline remain
--       owned by the same owner and accessible to that owner.
--    H. Chapters and book_outline owner policies remain unchanged.
--
-- LIMITATION KEPT EXPLICITLY:
--   The existing books delete-own policy is not changed. Until the product
--   decision on hard delete vs archive is made, an owner may still delete their
--   own held book if that existing policy permits it. This candidate only locks
--   UPDATE; it does not claim to make a moderation hold undeletable.
--
-- SQL Editor tests alone are insufficient: its auth.uid() is normally NULL.
-- Test via PostgREST with the corresponding user's access token.

-- ---------------------------------------------------------------------------
-- ROLLBACK (separate manual action; do not run as part of this candidate)
-- ---------------------------------------------------------------------------
-- First ensure no rows are currently held:
--   select count(*) from public.books where moderation_hold is true;
-- If the count is non-zero, resolve/review those holds before rollback.
--
-- begin;
-- do $rollback_guard$
-- begin
--   if exists (select 1 from public.books where moderation_hold is true) then
--     raise exception 'Rollback stopped: one or more books are still on hold';
--   end if;
-- end
-- $rollback_guard$;
-- drop policy if exists "books moderation hold guard" on public.books;
-- drop policy if exists "books admin update all" on public.books;
-- drop policy if exists "books admin read all" on public.books;
-- alter table public.books drop column if exists moderation_hold;
-- commit;
