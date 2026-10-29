-- House of JankiBallabh admin catalog schema. RUN ONCE in Supabase SQL Editor.
-- SAFE to run alongside the original profile/orders schema; does not modify customer orders.
-- Only designated admin users can create, edit, delete or upload product media.

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.admin_users enable row level security;
revoke all on public.admin_users from anon, authenticated;
grant select on public.admin_users to authenticated;
drop policy if exists "jb_admin_self_read" on public.admin_users;
create policy "jb_admin_self_read" on public.admin_users
  for select to authenticated using (user_id = (select auth.uid()));

-- SECURITY DEFINER prevents recursive admin_users RLS checks in product/storage policies.
create or replace function public.is_jb_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.admin_users where user_id = (select auth.uid())
  );
$$;
revoke all on function public.is_jb_admin() from public, anon;
grant execute on function public.is_jb_admin() to authenticated;

create table if not exists public.products (
  id text primary key,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (length(trim(name)) > 0),
  category text not null default 'Scented',
  price numeric(10,2) not null check (price >= 0),
  variants jsonb not null check (jsonb_typeof(variants) = 'array' and jsonb_array_length(variants) >= 1),
  image text not null default '',
  images text[] not null default '{}',
  video text,
  shade text not null default '#F7F3E8',
  description text not null default '',
  notes text not null default '',
  availability text not null default 'enquire'
    check (availability in ('enquire','in_stock','made_to_order','sold_out')),
  featured boolean not null default false,
  published boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists jb_products_published_position_idx on public.products (published, position);
alter table public.products enable row level security;
revoke all on public.products from anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

drop policy if exists "jb_public_published_products" on public.products;
create policy "jb_public_published_products" on public.products
  for select to anon, authenticated using (published = true);
drop policy if exists "jb_admin_read_all_products" on public.products;
create policy "jb_admin_read_all_products" on public.products
  for select to authenticated using ((select public.is_jb_admin()));
drop policy if exists "jb_admin_insert_products" on public.products;
create policy "jb_admin_insert_products" on public.products
  for insert to authenticated with check ((select public.is_jb_admin()));
drop policy if exists "jb_admin_update_products" on public.products;
create policy "jb_admin_update_products" on public.products
  for update to authenticated using ((select public.is_jb_admin()))
  with check ((select public.is_jb_admin()));
drop policy if exists "jb_admin_delete_products" on public.products;
create policy "jb_admin_delete_products" on public.products
  for delete to authenticated using ((select public.is_jb_admin()));

-- Public images can be displayed by all site visitors; only admins can upload/change.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('jb-product-media', 'jb-product-media', true, 20971520,
  array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm'])
on conflict (id) do update set public = true,
  file_size_limit = 20971520,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "jb_admin_media_insert" on storage.objects;
create policy "jb_admin_media_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'jb-product-media' and (select public.is_jb_admin()));
drop policy if exists "jb_admin_media_update" on storage.objects;
create policy "jb_admin_media_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'jb-product-media' and (select public.is_jb_admin()))
  with check (bucket_id = 'jb-product-media' and (select public.is_jb_admin()));
drop policy if exists "jb_admin_media_delete" on storage.objects;
create policy "jb_admin_media_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'jb-product-media' and (select public.is_jb_admin()));

-- No admin is automatically granted. An administrator must be added manually using
-- supabase/GRANT_ADMIN_AFTER_SIGNUP.sql after signup and email verification.
