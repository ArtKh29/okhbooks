-- Optional profile banner. Existing profiles remain unchanged (NULL).
begin;
alter table public.profiles add column banner_url text;
alter table public.profiles add constraint profiles_banner_url_owned check (
 banner_url is null or (
   length(banner_url)<=240 and
   banner_url ~ ('^https://qaxtkvqtskxpwmhfodah[.]supabase[.]co/storage/v1/object/public/media/'||id::text||'/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.](jpg|png|webp)$')
 )
);
grant select(banner_url),update(banner_url) on public.profiles to authenticated;
commit;
