-- Mini Order Management System: tables, rules and permissions.
-- Run once in the Supabase SQL Editor (or with `supabase db push`).

create type public.order_status as enum ('pending', 'processing', 'completed', 'cancelled');

-- ---------------------------------------------------------------------------
-- Profiles: a public name for each account in auth.users
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  created_at timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(
      nullif(left(btrim(new.raw_user_meta_data ->> 'full_name'), 80), ''),
      split_part(coalesce(new.email, 'user'), '@', 1)
    )
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Accounts that existed before this migration also need a profile.
insert into public.profiles (id, full_name)
select
  id,
  coalesce(
    nullif(left(btrim(raw_user_meta_data ->> 'full_name'), 80), ''),
    split_part(coalesce(email, 'user'), '@', 1)
  )
from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity (start with 1001) unique,
  customer_name text not null check (char_length(btrim(customer_name)) between 2 and 100),
  customer_phone text not null check (customer_phone ~ '^\+?[0-9]{7,15}$'),
  product_name text not null check (char_length(btrim(product_name)) between 2 and 150),
  quantity integer not null check (quantity between 1 and 10000),
  unit_price numeric(12, 2) not null check (unit_price between 0 and 1000000),
  -- Calculated by the database, so it can never disagree with quantity and price.
  total numeric(16, 2) generated always as (quantity * unit_price) stored,
  notes text check (char_length(notes) <= 500),
  status public.order_status not null default 'pending',
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One searchable column keeps the search a single, safely escaped filter.
  search_text text generated always as (
    order_number::text || ' ' || customer_name || ' ' || customer_phone || ' ' || product_name
  ) stored
);

create index orders_status_number_idx on public.orders (status, order_number desc);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Status history: written only by the trigger below, never by the app
-- ---------------------------------------------------------------------------
create table public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  from_status public.order_status,
  to_status public.order_status not null,
  changed_by uuid references public.profiles (id) on delete set null,
  changed_at timestamptz not null default now()
);

create index order_status_history_order_idx on public.order_status_history (order_id, id desc);

create function public.log_order_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by)
    values (new.id, null, new.status, auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by)
    values (new.id, old.status, new.status, auth.uid());
  end if;
  return new;
end;
$$;

create trigger orders_log_status
  after insert or update of status on public.orders
  for each row execute function public.log_order_status();

-- Trigger functions are not meant to be called through the API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.log_order_status() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Dashboard numbers. security_invoker makes the view obey the policies below.
-- ---------------------------------------------------------------------------
create view public.order_status_counts
with (security_invoker = true) as
select status, count(*) as order_count, sum(total) as total_value
from public.orders
group by status;

-- ---------------------------------------------------------------------------
-- Permissions: visitors get nothing, signed-in users share one order book
-- ---------------------------------------------------------------------------
revoke all on public.profiles, public.orders, public.order_status_history, public.order_status_counts
  from anon, authenticated;

grant select on public.profiles, public.orders, public.order_status_history, public.order_status_counts
  to authenticated;
grant insert (customer_name, customer_phone, product_name, quantity, unit_price, notes)
  on public.orders to authenticated;
grant update (customer_name, customer_phone, product_name, quantity, unit_price, notes, status)
  on public.orders to authenticated;
grant delete on public.orders to authenticated;

alter table public.profiles enable row level security;
alter table public.orders enable row level security;
alter table public.order_status_history enable row level security;

create policy "Signed-in users can read profiles"
  on public.profiles for select to authenticated using (true);

create policy "Signed-in users can read orders"
  on public.orders for select to authenticated using (true);
create policy "Signed-in users can add orders as themselves"
  on public.orders for insert to authenticated with check (created_by = (select auth.uid()));
create policy "Signed-in users can update orders"
  on public.orders for update to authenticated using (true) with check (true);
create policy "Signed-in users can delete orders"
  on public.orders for delete to authenticated using (true);

create policy "Signed-in users can read status history"
  on public.order_status_history for select to authenticated using (true);
