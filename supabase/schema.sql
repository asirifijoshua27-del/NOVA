-- Nova Digital Studio — database schema (Phase 2: auth/profiles, Phase 3: orders)
--
-- How to use this file:
--   1. Create a free project at https://supabase.com
--   2. Open the SQL Editor in your Supabase dashboard
--   3. Paste this entire file and click "Run"
--   4. Copy your Project URL and anon key (Settings -> API) into .env.local
--
-- Safe to re-run: every statement below is idempotent.

-- 1. Profiles -----------------------------------------------------------
-- One row per signed-up user. Created automatically by the trigger below
-- whenever someone registers through Supabase Auth. "role" controls access
-- to /admin — every new signup defaults to 'customer'.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  email text not null,
  phone text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can view their own profile" on public.profiles;
create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Checks whether the current user is an admin, WITHOUT triggering Postgres's
-- "infinite recursion detected in policy for relation profiles" error. A
-- policy that queries its own table directly (e.g. `exists (select 1 from
-- profiles where ...)` inside a policy ON profiles) recurses into itself.
-- SECURITY DEFINER runs this check as the function owner, bypassing RLS for
-- just this one lookup, which breaks the recursion.
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

drop policy if exists "Admins can view all profiles" on public.profiles;
create policy "Admins can view all profiles"
  on public.profiles for select
  using (public.is_admin());

-- Auto-create a profile row whenever a new user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, phone)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.email,
    new.raw_user_meta_data ->> 'phone'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Enquiries ------------------------------------------------------------
-- Public contact-form submissions. Anyone can insert (the public contact
-- form has no login), but only admins can read them back.

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text,
  service text,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.enquiries enable row level security;

drop policy if exists "Anyone can submit an enquiry" on public.enquiries;
create policy "Anyone can submit an enquiry"
  on public.enquiries for insert
  with check (true);

drop policy if exists "Admins can view enquiries" on public.enquiries;
create policy "Admins can view enquiries"
  on public.enquiries for select
  using (public.is_admin());

-- 3. Orders ----------------------------------------------------------------
-- A real, trackable order placed by a logged-in customer (as opposed to an
-- "enquiry", which is an anonymous pre-sale question with no login needed).
-- Status moves forward only by an admin — customers can create an order and
-- talk about it (see order_messages below), but cannot edit it afterwards,
-- so there is one source of truth for what was actually agreed.

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  division text not null,
  title text not null,
  brief text not null,
  status text not null default 'pending'
    check (status in ('pending', 'in_review', 'in_progress', 'awaiting_feedback', 'completed', 'cancelled')),
  price numeric(10, 2),
  revisions_included int not null default 1,
  revisions_used int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders enable row level security;

drop policy if exists "Customers can view their own orders" on public.orders;
create policy "Customers can view their own orders"
  on public.orders for select
  using (auth.uid() = customer_id or public.is_admin());

drop policy if exists "Customers can create their own orders" on public.orders;
create policy "Customers can create their own orders"
  on public.orders for insert
  with check (auth.uid() = customer_id);

drop policy if exists "Admins can update orders" on public.orders;
create policy "Admins can update orders"
  on public.orders for update
  using (public.is_admin());

-- Keeps updated_at current whenever an admin changes an order.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- 4. Order files -------------------------------------------------------
-- Brief attachments from the customer, and delivered work from the studio.
-- The actual bytes live in Supabase Storage (bucket "order-files", created
-- below); this table just indexes who uploaded what, against which order.

create table if not exists public.order_files (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  uploaded_by uuid not null references public.profiles (id),
  file_path text not null,
  file_name text not null,
  kind text not null default 'brief' check (kind in ('brief', 'deliverable')),
  created_at timestamptz not null default now()
);

alter table public.order_files enable row level security;

drop policy if exists "Order participants can view files" on public.order_files;
create policy "Order participants can view files"
  on public.order_files for select
  using (
    public.is_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
  );

drop policy if exists "Order participants can add files" on public.order_files;
create policy "Order participants can add files"
  on public.order_files for insert
  with check (
    uploaded_by = auth.uid()
    and (
      public.is_admin()
      or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
    )
  );

-- Private bucket for order files, with server-enforced size/type limits —
-- 10MB per file, common document/image/video/archive types only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'order-files', 'order-files', false, 10485760,
  array[
    'image/png', 'image/jpeg', 'image/webp', 'image/gif',
    'application/pdf', 'video/mp4', 'application/zip',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Files are stored at "<order_id>/<filename>" — these policies check that
-- the order referenced by the path's first folder belongs to the caller.
drop policy if exists "Order participants can read order files" on storage.objects;
create policy "Order participants can read order files"
  on storage.objects for select
  using (
    bucket_id = 'order-files'
    and (
      public.is_admin()
      or exists (
        select 1 from public.orders o
        where o.id::text = (storage.foldername(name))[1] and o.customer_id = auth.uid()
      )
    )
  );

drop policy if exists "Order participants can upload order files" on storage.objects;
create policy "Order participants can upload order files"
  on storage.objects for insert
  with check (
    bucket_id = 'order-files'
    and (
      public.is_admin()
      or exists (
        select 1 from public.orders o
        where o.id::text = (storage.foldername(name))[1] and o.customer_id = auth.uid()
      )
    )
  );

-- 5. Order messages ----------------------------------------------------
-- A simple comment thread per order — how customers ask for revisions or
-- extra information, and how admins respond, without needing email/WhatsApp.

create table if not exists public.order_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  sender_id uuid not null references public.profiles (id),
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.order_messages enable row level security;

drop policy if exists "Order participants can view messages" on public.order_messages;
create policy "Order participants can view messages"
  on public.order_messages for select
  using (
    public.is_admin()
    or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
  );

drop policy if exists "Order participants can send messages" on public.order_messages;
create policy "Order participants can send messages"
  on public.order_messages for insert
  with check (
    sender_id = auth.uid()
    and (
      public.is_admin()
      or exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
    )
  );

-- 6. Digital products -------------------------------------------------
-- The marketplace catalogue. Published products are visible to everyone
-- (no login needed to browse); only admins can create/edit/delete them.

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null,
  category text not null,
  price numeric(10, 2) not null check (price >= 0),
  preview_image_path text,
  file_path text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products enable row level security;

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

drop policy if exists "Anyone can view published products" on public.products;
create policy "Anyone can view published products"
  on public.products for select
  using (is_published or public.is_admin());

drop policy if exists "Admins can manage products" on public.products;
create policy "Admins can manage products"
  on public.products for all
  using (public.is_admin())
  with check (public.is_admin());

-- Public bucket for preview thumbnails — these are just marketing images,
-- shown in the catalogue grid, so there is nothing to protect.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-previews', 'product-previews', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone can view product previews" on storage.objects;
create policy "Anyone can view product previews"
  on storage.objects for select
  using (bucket_id = 'product-previews');

drop policy if exists "Admins can manage product previews" on storage.objects;
create policy "Admins can manage product previews"
  on storage.objects for all
  using (bucket_id = 'product-previews' and public.is_admin())
  with check (bucket_id = 'product-previews' and public.is_admin());

-- Private bucket for the actual downloadable files — only unlocked for a
-- customer once their purchase of that product is marked "paid" (see below).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-files', 'product-files', false, 20971520,
  array[
    'application/pdf', 'application/zip',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'image/png', 'image/jpeg', 'text/csv'
  ]
)
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Admins can manage product files" on storage.objects;
create policy "Admins can manage product files"
  on storage.objects for all
  using (bucket_id = 'product-files' and public.is_admin())
  with check (bucket_id = 'product-files' and public.is_admin());

-- 7. Purchases -----------------------------------------------------------
-- A cart's worth of products becomes one "purchase". There is no live
-- payment gateway yet (Phase 6), so every purchase starts as
-- 'pending_payment' with a customer-entered payment reference (e.g. a
-- Mobile Money transaction ID), and only moves to 'paid' once an admin has
-- manually checked that reference against their own momo/bank account and
-- approved it. Downloads only unlock after that — never on checkout alone.

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending_payment'
    check (status in ('pending_payment', 'paid', 'cancelled')),
  total numeric(10, 2) not null check (total >= 0),
  payment_reference text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.purchases enable row level security;

drop trigger if exists purchases_set_updated_at on public.purchases;
create trigger purchases_set_updated_at
  before update on public.purchases
  for each row execute function public.set_updated_at();

drop policy if exists "Customers can view their own purchases" on public.purchases;
create policy "Customers can view their own purchases"
  on public.purchases for select
  using (auth.uid() = customer_id or public.is_admin());

drop policy if exists "Customers can create their own purchases" on public.purchases;
create policy "Customers can create their own purchases"
  on public.purchases for insert
  with check (auth.uid() = customer_id and status = 'pending_payment');

drop policy if exists "Admins can update purchases" on public.purchases;
create policy "Admins can update purchases"
  on public.purchases for update
  using (public.is_admin());

create table if not exists public.purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases (id) on delete cascade,
  product_id uuid not null references public.products (id),
  unit_price numeric(10, 2) not null,
  quantity int not null default 1 check (quantity > 0)
);

alter table public.purchase_items enable row level security;

drop policy if exists "Purchase participants can view items" on public.purchase_items;
create policy "Purchase participants can view items"
  on public.purchase_items for select
  using (
    public.is_admin()
    or exists (select 1 from public.purchases p where p.id = purchase_id and p.customer_id = auth.uid())
  );

drop policy if exists "Customers can add items to their own purchase" on public.purchase_items;
create policy "Customers can add items to their own purchase"
  on public.purchase_items for insert
  with check (
    exists (select 1 from public.purchases p where p.id = purchase_id and p.customer_id = auth.uid())
  );

-- Files are stored at "<product_id>/<filename>" — a customer can read one
-- only through a purchase_items row proving they paid for that product.
drop policy if exists "Paid customers can download their product files" on storage.objects;
create policy "Paid customers can download their product files"
  on storage.objects for select
  using (
    bucket_id = 'product-files'
    and (
      public.is_admin()
      or exists (
        select 1 from public.purchase_items pi
        join public.purchases p on p.id = pi.purchase_id
        where pi.product_id::text = (storage.foldername(name))[1]
          and p.customer_id = auth.uid()
          and p.status = 'paid'
      )
    )
  );

-- 8. Payment transactions -------------------------------------------------
-- One row per Paystack transaction attempt against a purchase. Separate
-- from `purchases.status`/`payment_reference` (which still cover the manual
-- Mobile Money fallback from Phase 4) because a purchase can have more than
-- one payment attempt, and because this is the real audit trail/receipt —
-- amount, provider reference, and the raw verified response, all set only
-- by code that has actually confirmed payment with Paystack.
--
-- Deliberately has NO insert/update policy for the anon or authenticated
-- roles. Every write comes from server code using the Supabase *service
-- role* key (src/lib/supabase/serviceClient.ts), which bypasses RLS — never
-- from a customer or admin editing a row by hand. That is the point: a
-- transaction's status must only ever reflect what Paystack actually
-- confirmed, via the initialize/verify/webhook code in src/lib/paystack.ts.

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references public.purchases (id) on delete cascade,
  provider text not null default 'paystack',
  reference text not null unique,
  status text not null default 'pending' check (status in ('pending', 'success', 'failed', 'abandoned', 'refunded')),
  amount numeric(10, 2) not null,
  currency text not null default 'GHS',
  paid_at timestamptz,
  raw_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.transactions enable row level security;

drop trigger if exists transactions_set_updated_at on public.transactions;
create trigger transactions_set_updated_at
  before update on public.transactions
  for each row execute function public.set_updated_at();

drop policy if exists "Customers can view their own transactions" on public.transactions;
create policy "Customers can view their own transactions"
  on public.transactions for select
  using (
    public.is_admin()
    or exists (select 1 from public.purchases p where p.id = purchase_id and p.customer_id = auth.uid())
  );

-- 9. Promote your own account to admin ------------------------------------
-- Run this manually (with your own email) AFTER you have signed up once
-- through /register. This is the only step that needs doing by hand —
-- there is no public "become an admin" button, by design.
--
--   update public.profiles set role = 'admin' where email = 'you@example.com';
