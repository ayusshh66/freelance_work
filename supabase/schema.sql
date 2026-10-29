-- Run this once in Supabase -> SQL Editor -> New query -> Run.
-- Do NOT paste a service_role key into the frontend. Use only the publishable/anon key.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  address text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reference text not null unique,
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  total numeric(10,2) not null check (total >= 0),
  status text not null default 'awaiting_whatsapp' check (status in ('awaiting_whatsapp','confirmed','packed','shipped','completed','cancelled')),
  created_at timestamptz not null default now()
);
create index if not exists orders_user_date_idx on public.orders(user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.orders enable row level security;

-- Explicit privileges. No anonymous access to private information.
revoke all on table public.profiles from anon, authenticated;
revoke all on table public.orders from anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;
grant select, insert on table public.orders to authenticated;

drop policy if exists "profile_read_own" on public.profiles;
create policy "profile_read_own" on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
drop policy if exists "profile_insert_own" on public.profiles;
create policy "profile_insert_own" on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);
drop policy if exists "profile_update_own" on public.profiles;
create policy "profile_update_own" on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "order_read_own" on public.orders;
create policy "order_read_own" on public.orders for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "order_insert_own_request" on public.orders;
create policy "order_insert_own_request" on public.orders for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'awaiting_whatsapp');

-- Customers cannot update or delete orders. Seller can edit statuses in Supabase Dashboard.
-- Important: the cart total comes from the browser and must be checked by the seller.
-- This is an enquiry system, NOT an automated payment/fulfillment system.
