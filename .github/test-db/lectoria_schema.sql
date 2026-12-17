-- Disposable, minimal schema fixture based on a READ-ONLY catalog snapshot
-- of LECTORIA Production taken 2026-12-17.
-- No Production rows, credentials, or data are copied here.

create schema if not exists auth;
create schema if not exists extensions;

do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;

create or replace function auth.uid()
returns uuid
language sql stable
as $$
  select nullif(
    coalesce(
      current_setting('request.jwt.claim.sub', true),
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
    ), ''
  )::uuid;
$$;
grant usage on schema auth to public;
grant execute on function auth.uid() to public;

create table auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  is_admin boolean not null default false,
  username text,
  bio text,
  is_public boolean not null default true,
  last_seen_at timestamptz
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles(id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name',
             split_part(coalesce(new.email, 'читатель'), '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.protect_admin_flag()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.is_admin is distinct from old.is_admin and auth.uid() is not null then
    if coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false) is not true then
      new.is_admin := old.is_admin;
    end if;
  end if;
  return new;
end;
$$;
create trigger profiles_protect_admin
before update on public.profiles
for each row execute function public.protect_admin_flag();

create or replace function public.get_my_admin_status()
returns boolean language sql stable security definer
set search_path = public, pg_temp
as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false);
$$;

create table public.books (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  title text not null,
  author text,
  genre text,
  description text,
  cover_url text,
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  stage text not null default 'writing',
  sort_order integer not null default 0
);

create table public.book_outline (
  book_id uuid primary key references public.books(id) on delete cascade,
  data jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.books enable row level security;
alter table public.book_outline enable row level security;
alter table public.profiles enable row level security;

create policy "books read" on public.books for select to public
using (status = 'published' or owner_id = auth.uid());
create policy "books insert own" on public.books for insert to public
with check (owner_id = auth.uid());
create policy "books update own" on public.books for update to public
using (owner_id = auth.uid());
create policy "books delete own" on public.books for delete to public
using (owner_id = auth.uid());

create policy "outline read own" on public.book_outline for select to public
using (exists (select 1 from public.books b where b.id = book_outline.book_id and b.owner_id = auth.uid()));
create policy "outline write own" on public.book_outline for all to public
using (exists (select 1 from public.books b where b.id = book_outline.book_id and b.owner_id = auth.uid()))
with check (exists (select 1 from public.books b where b.id = book_outline.book_id and b.owner_id = auth.uid()));

create policy "profile update self" on public.profiles for update to public
using (auth.uid() = id);
create policy "profile insert self" on public.profiles for insert to authenticated
with check (auth.uid() = id);
create policy "profiles readable" on public.profiles for select to public
using (is_public = true or auth.uid() = id);

grant usage on schema public to anon, authenticated;
grant usage on schema extensions to anon, authenticated;
grant select, insert, update, delete on public.books to authenticated;
grant select, insert, update, delete on public.book_outline to authenticated;
grant select, insert, update on public.profiles to authenticated;
