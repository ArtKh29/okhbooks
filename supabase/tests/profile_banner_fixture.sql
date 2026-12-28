create table public.profiles(id uuid primary key references auth.users,display_name text,is_admin boolean default false);
alter table public.profiles enable row level security;
grant select(id,display_name),update(display_name) on public.profiles to authenticated;
grant select(id,display_name) on public.profiles to anon;
create policy profile_read on public.profiles for select using(true);
create policy profile_update on public.profiles for update using(auth.uid()=id);
insert into public.profiles(id,display_name) select id,'Fixture' from auth.users;
