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
  insert into public.wallets (customer_id) values (new.id)
    on conflict (customer_id) do nothing;
  insert into public.student_profiles (customer_id) values (new.id)
    on conflict (customer_id) do nothing;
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

-- 9. Credit wallets ---------------------------------------------------------
-- One row per customer, auto-created by handle_new_user() above (section 1).
-- Balance is in whole "credits" (an integer, not GHS) — customers spend
-- credits on AI generations; credits are bought with real GHS via Paystack
-- (see credit_packages/purchases below). Deliberately has NO insert/update
-- policy for customer or admin roles: balance changes ONLY through the
-- SECURITY DEFINER functions further down, so credit_transactions (the
-- ledger) can never drift from the number actually stored here.

create table if not exists public.wallets (
  customer_id uuid primary key references public.profiles (id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  total_purchased integer not null default 0,
  total_spent integer not null default 0,
  total_refunded integer not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.wallets enable row level security;

drop policy if exists "Customers can view their own wallet" on public.wallets;
create policy "Customers can view their own wallet"
  on public.wallets for select
  using (auth.uid() = customer_id or public.is_admin());

-- Backfill wallets for accounts created before this phase shipped. Safe to
-- re-run: "on conflict do nothing" skips anyone who already has one.
insert into public.wallets (customer_id)
select id from public.profiles
on conflict (customer_id) do nothing;

-- 10. Credit packages --------------------------------------------------------
-- What a customer actually buys at /credits — admin-editable GHS prices in
-- exchange for a fixed number of credits (plus an optional bonus).

create table if not exists public.credit_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  price numeric(10, 2) not null check (price >= 0),
  credits integer not null check (credits > 0),
  bonus_credits integer not null default 0 check (bonus_credits >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.credit_packages enable row level security;

drop trigger if exists credit_packages_set_updated_at on public.credit_packages;
create trigger credit_packages_set_updated_at
  before update on public.credit_packages
  for each row execute function public.set_updated_at();

drop policy if exists "Anyone can view active credit packages" on public.credit_packages;
create policy "Anyone can view active credit packages"
  on public.credit_packages for select
  using (is_active or public.is_admin());

drop policy if exists "Admins can manage credit packages" on public.credit_packages;
create policy "Admins can manage credit packages"
  on public.credit_packages for all
  using (public.is_admin())
  with check (public.is_admin());

-- Seed the four starter packages — only if the table is completely empty, so
-- re-running this file never overwrites prices an admin has since edited.
insert into public.credit_packages (name, description, price, credits, bonus_credits, sort_order)
select * from (values
  ('Starter', 'A small top-up to try AI image and video generation.', 20.00, 100, 0, 1),
  ('Creator', 'For regular use of image generation and short videos.', 50.00, 300, 0, 2),
  ('Professional', 'For frequent creators producing videos every week.', 100.00, 700, 0, 3),
  ('Business', 'Our best value for teams and agencies — bulk credits.', 200.00, 1600, 0, 4)
) as seed (name, description, price, credits, bonus_credits, sort_order)
where not exists (select 1 from public.credit_packages);

-- Extends the existing `purchases` table (section 7) so one can optionally
-- represent a credit top-up instead of a product order. NULL for every
-- ordinary marketplace purchase — existing checkout code is untouched.
alter table public.purchases add column if not exists credit_package_id uuid references public.credit_packages (id);

-- 11. Generation pricing ------------------------------------------------------
-- How many credits each AI service costs — admin-editable from /admin/credits.
-- Looked up server-side only (start_generation_job below); the frontend
-- displays these numbers but never gets to set them.

create table if not exists public.generation_pricing (
  service_key text primary key,
  label text not null,
  category text not null check (category in ('image', 'video')),
  credit_cost integer not null check (credit_cost >= 0),
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Widened to add 'document' (the CV builder) after 'image'/'video' shipped —
-- drop and re-add rather than edit the original check, so this file stays
-- safe to re-run against a database created with the narrower constraint.
alter table public.generation_pricing drop constraint if exists generation_pricing_category_check;
alter table public.generation_pricing add constraint generation_pricing_category_check
  check (category in ('image', 'video', 'document'));

alter table public.generation_pricing enable row level security;

drop trigger if exists generation_pricing_set_updated_at on public.generation_pricing;
create trigger generation_pricing_set_updated_at
  before update on public.generation_pricing
  for each row execute function public.set_updated_at();

drop policy if exists "Anyone can view active generation pricing" on public.generation_pricing;
create policy "Anyone can view active generation pricing"
  on public.generation_pricing for select
  using (is_active or public.is_admin());

drop policy if exists "Admins can manage generation pricing" on public.generation_pricing;
create policy "Admins can manage generation pricing"
  on public.generation_pricing for all
  using (public.is_admin())
  with check (public.is_admin());

insert into public.generation_pricing (service_key, label, category, credit_cost)
select * from (values
  ('image_standard', 'Standard image generation', 'image', 10),
  ('image_hq', 'High-quality image generation', 'image', 20),
  ('image_variation', 'Image variation', 'image', 5),
  ('image_enhance', 'Image enhancement', 'image', 5),
  ('video_short', 'Short AI video (up to ~5s)', 'video', 50),
  ('video_medium', 'Medium AI video (up to ~10s)', 'video', 100),
  ('video_long', 'Long AI video (up to ~20s)', 'video', 200),
  ('image_to_video', 'Image to video', 'video', 60)
) as seed (service_key, label, category, credit_cost)
where not exists (select 1 from public.generation_pricing);

-- Added after the initial seed above, so it's inserted even on a database
-- that already has rows (the "where not exists" guard above only runs once,
-- on a brand-new install) — the pattern to follow for any future new service.
insert into public.generation_pricing (service_key, label, category, credit_cost)
values ('image_custom', 'Custom design with your photo or logo', 'image', 15)
on conflict (service_key) do nothing;

insert into public.generation_pricing (service_key, label, category, credit_cost)
values ('cv_builder', 'AI-assisted CV builder (real .docx download)', 'document', 20)
on conflict (service_key) do nothing;

-- 12. Generation jobs ---------------------------------------------------------
-- One row per AI generation attempt — the "video/image history" customers
-- see, and the thing credits are actually spent/refunded against. Like
-- wallets, no insert/update policy for customers or admins: only the
-- SECURITY DEFINER functions below create/update these, so a job's status
-- and its wallet effect can never disagree.

create table if not exists public.generation_jobs (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  service_key text not null references public.generation_pricing (service_key),
  credit_cost integer not null,
  status text not null default 'processing'
    check (status in ('processing', 'completed', 'failed')),
  input jsonb not null default '{}'::jsonb,
  output jsonb,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.generation_jobs enable row level security;

drop trigger if exists generation_jobs_set_updated_at on public.generation_jobs;
create trigger generation_jobs_set_updated_at
  before update on public.generation_jobs
  for each row execute function public.set_updated_at();

drop policy if exists "Customers can view their own generation jobs" on public.generation_jobs;
create policy "Customers can view their own generation jobs"
  on public.generation_jobs for select
  using (auth.uid() = customer_id or public.is_admin());

-- 13. Credit transactions (ledger) -------------------------------------------
-- An append-only audit trail of every credit movement — purchases, spends on
-- a generation, and refunds when a generation fails. balance_after records
-- what the wallet balance was immediately after this row, so the ledger is
-- independently auditable against wallets.balance at any point in time.

create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('purchase', 'spend', 'refund', 'bonus', 'adjustment')),
  amount integer not null,
  balance_after integer not null,
  purchase_id uuid references public.purchases (id) on delete set null,
  generation_job_id uuid references public.generation_jobs (id) on delete set null,
  description text,
  created_at timestamptz not null default now()
);

alter table public.credit_transactions enable row level security;

drop policy if exists "Customers can view their own credit transactions" on public.credit_transactions;
create policy "Customers can view their own credit transactions"
  on public.credit_transactions for select
  using (auth.uid() = customer_id or public.is_admin());

-- 14. Credit-granting trigger -------------------------------------------------
-- Fires when an existing Paystack payment (section 8's finalizeTransactionIfPaid,
-- completely unmodified) flips a purchase to 'paid'. If that purchase was a
-- credit top-up (credit_package_id set), grants the credits exactly once —
-- "old.status = 'paid'" already being true is what makes this idempotent
-- against the callback-page/webhook double-fire this app already handles.

create or replace function public.grant_credits_for_purchase()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  pkg record;
  v_balance integer;
  v_total integer;
begin
  if new.credit_package_id is null then
    return new;
  end if;
  if old.status = 'paid' or new.status <> 'paid' then
    return new;
  end if;

  select credits, bonus_credits into pkg
  from public.credit_packages where id = new.credit_package_id;

  if pkg is null then
    return new;
  end if;

  v_total := pkg.credits + pkg.bonus_credits;

  update public.wallets w
    set balance = w.balance + v_total,
        total_purchased = w.total_purchased + v_total,
        updated_at = now()
    where w.customer_id = new.customer_id
    returning w.balance into v_balance;

  insert into public.credit_transactions (customer_id, type, amount, balance_after, purchase_id, description)
  values (new.customer_id, 'purchase', v_total, v_balance, new.id, 'Credit package purchase');

  return new;
end;
$$;

drop trigger if exists purchases_grant_credits on public.purchases;
create trigger purchases_grant_credits
  after update on public.purchases
  for each row execute function public.grant_credits_for_purchase();

-- 15. Generation billing functions -------------------------------------------
-- All three run as SECURITY DEFINER so they can update wallets/credit_transactions
-- (which customers have no direct write access to), but each one reads
-- auth.uid() itself rather than trusting a customer_id argument from the
-- caller — so a customer can only ever spend or be refunded their OWN
-- credits, never anyone else's.

-- Looks up the CURRENT admin-configured price server-side (never trusts a
-- cost from the frontend), atomically checks-and-deducts the balance (the
-- "where balance >= v_cost" makes this race-safe under concurrent requests —
-- it can never take a wallet negative), then records the job + ledger row.
create or replace function public.start_generation_job(p_service_key text, p_input jsonb)
returns table (job_id uuid, credit_cost integer, balance integer)
language plpgsql
security definer set search_path = public
as $$
declare
  v_customer uuid := auth.uid();
  v_cost integer;
  v_job_id uuid;
  v_balance integer;
begin
  if v_customer is null then
    raise exception 'Not authenticated';
  end if;

  select gp.credit_cost into v_cost
  from public.generation_pricing gp
  where gp.service_key = p_service_key and gp.is_active;

  if v_cost is null then
    raise exception 'Unknown or inactive service: %', p_service_key;
  end if;

  if v_cost > 0 then
    -- Table-qualified ("w.balance", not bare "balance") deliberately: this
    -- function's own RETURNS TABLE(..., balance integer) clause makes
    -- "balance" an implicit PL/pgSQL variable for the whole function body,
    -- which otherwise collides with the wallets.balance column here and
    -- raises "column reference balance is ambiguous" — every unqualified
    -- reference below must stay qualified, or this regresses.
    update public.wallets w
      set balance = w.balance - v_cost, total_spent = w.total_spent + v_cost, updated_at = now()
      where w.customer_id = v_customer and w.balance >= v_cost
      returning w.balance into v_balance;

    if v_balance is null then
      raise exception 'Insufficient credits';
    end if;
  else
    select w.balance into v_balance from public.wallets w where w.customer_id = v_customer;
  end if;

  insert into public.generation_jobs (customer_id, service_key, credit_cost, status, input)
  values (v_customer, p_service_key, v_cost, 'processing', p_input)
  returning id into v_job_id;

  if v_cost > 0 then
    insert into public.credit_transactions (customer_id, type, amount, balance_after, generation_job_id, description)
    values (v_customer, 'spend', -v_cost, v_balance, v_job_id, 'Spent on ' || p_service_key);
  end if;

  return query select v_job_id, v_cost, v_balance;
end;
$$;

grant execute on function public.start_generation_job(text, jsonb) to authenticated;

-- Marks a job completed once the AI provider has actually returned a result.
-- The credits were already deducted at start_generation_job time, so there
-- is nothing left to charge — this just records the output.
create or replace function public.complete_generation_job(p_job_id uuid, p_output jsonb)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.generation_jobs
    set status = 'completed', output = p_output, updated_at = now()
    where id = p_job_id and customer_id = auth.uid() and status = 'processing';

  if not found then
    raise exception 'Job not found or not in a completable state';
  end if;
end;
$$;

grant execute on function public.complete_generation_job(uuid, jsonb) to authenticated;

-- Marks a job failed and refunds its credits. "for update" row-locks the job
-- so two near-simultaneous failure reports (e.g. a retried request) can
-- never refund the same job twice — the second call finds status is no
-- longer 'processing' and raises instead.
create or replace function public.fail_generation_job(p_job_id uuid, p_error text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v_job record;
  v_balance integer;
begin
  select * into v_job from public.generation_jobs
    where id = p_job_id and customer_id = auth.uid() and status = 'processing'
    for update;

  if v_job is null then
    raise exception 'Job not found or not in a failable state';
  end if;

  update public.generation_jobs
    set status = 'failed', error = p_error, updated_at = now()
    where id = p_job_id;

  if v_job.credit_cost > 0 then
    update public.wallets w
      set balance = w.balance + v_job.credit_cost,
          total_spent = w.total_spent - v_job.credit_cost,
          total_refunded = w.total_refunded + v_job.credit_cost,
          updated_at = now()
      where w.customer_id = auth.uid()
      returning w.balance into v_balance;

    insert into public.credit_transactions (customer_id, type, amount, balance_after, generation_job_id, description)
    values (auth.uid(), 'refund', v_job.credit_cost, v_balance, p_job_id, coalesce(p_error, 'Generation failed'));
  end if;
end;
$$;

grant execute on function public.fail_generation_job(uuid, text) to authenticated;

-- 16. Storage for generated media --------------------------------------------
-- Private bucket for AI-generated images, CV documents, and (once video is
-- enabled) videos. Written only by server code using the service-role key (same
-- pattern as the `transactions` table) — never directly by a customer — so
-- there is deliberately no insert policy here, only read access scoped to
-- the job that produced the file.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'generated-media', 'generated-media', false, 52428800,
  array[
    'image/png', 'image/jpeg', 'image/webp', 'video/mp4',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Files are stored at "<generation_job_id>/<filename>".
drop policy if exists "Customers can read their own generated media" on storage.objects;
create policy "Customers can read their own generated media"
  on storage.objects for select
  using (
    bucket_id = 'generated-media'
    and (
      public.is_admin()
      or exists (
        select 1 from public.generation_jobs gj
        where gj.id::text = (storage.foldername(name))[1] and gj.customer_id = auth.uid()
      )
    )
  );

-- 17. AI Learning & Life Management Studio (Phase 1: student foundation) ----
-- A new, separate division reusing the same profiles/auth/wallet system —
-- deliberately NOT touching `profiles.role` (that's the commerce admin/
-- customer role; a teacher/institution-admin role system comes in a later
-- phase as its own `institution_memberships` table, not by overloading this
-- one). Only the foundational, zero-external-provider pieces ship this pass:
-- a 1:1 profile extension, personal courses/subjects, manual notes, tasks.
-- Document intelligence, lecture transcription, AI tutoring, exams, and
-- institutions all come in later phases, each after its own cost/feasibility
-- check for whatever external AI provider it would need.

create table if not exists public.student_profiles (
  customer_id uuid primary key references public.profiles (id) on delete cascade,
  learning_level text,
  institution_name text,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.student_profiles enable row level security;

drop trigger if exists student_profiles_set_updated_at on public.student_profiles;
create trigger student_profiles_set_updated_at
  before update on public.student_profiles
  for each row execute function public.set_updated_at();

drop policy if exists "Students can view their own learning profile" on public.student_profiles;
create policy "Students can view their own learning profile"
  on public.student_profiles for select
  using (auth.uid() = customer_id or public.is_admin());

drop policy if exists "Students can update their own learning profile" on public.student_profiles;
create policy "Students can update their own learning profile"
  on public.student_profiles for update
  using (auth.uid() = customer_id);

-- Backfill for accounts created before this phase shipped (same pattern as
-- the wallets backfill in section 9).
insert into public.student_profiles (customer_id)
select id from public.profiles
on conflict (customer_id) do nothing;

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  code text,
  description text,
  created_at timestamptz not null default now()
);

alter table public.courses enable row level security;

drop policy if exists "Students can manage their own courses" on public.courses;
create policy "Students can manage their own courses"
  on public.courses for all
  using (auth.uid() = customer_id or public.is_admin())
  with check (auth.uid() = customer_id);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

alter table public.subjects enable row level security;

drop policy if exists "Students can manage subjects of their own courses" on public.subjects;
create policy "Students can manage subjects of their own courses"
  on public.subjects for all
  using (
    public.is_admin()
    or exists (select 1 from public.courses c where c.id = course_id and c.customer_id = auth.uid())
  )
  with check (
    exists (select 1 from public.courses c where c.id = course_id and c.customer_id = auth.uid())
  );

create table if not exists public.student_notes (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid references public.courses (id) on delete set null,
  title text not null,
  body text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.student_notes enable row level security;

drop trigger if exists student_notes_set_updated_at on public.student_notes;
create trigger student_notes_set_updated_at
  before update on public.student_notes
  for each row execute function public.set_updated_at();

drop policy if exists "Students can manage their own notes" on public.student_notes;
create policy "Students can manage their own notes"
  on public.student_notes for all
  using (auth.uid() = customer_id or public.is_admin())
  with check (auth.uid() = customer_id);

create table if not exists public.personal_tasks (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid references public.courses (id) on delete set null,
  title text not null,
  description text,
  due_date date,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.personal_tasks enable row level security;

drop trigger if exists personal_tasks_set_updated_at on public.personal_tasks;
create trigger personal_tasks_set_updated_at
  before update on public.personal_tasks
  for each row execute function public.set_updated_at();

drop policy if exists "Students can manage their own tasks" on public.personal_tasks;
create policy "Students can manage their own tasks"
  on public.personal_tasks for all
  using (auth.uid() = customer_id or public.is_admin())
  with check (auth.uid() = customer_id);

-- Indexes for the Learning Studio's own ownership/filter/join columns — not
-- auto-created by Postgres for foreign keys, and these are exactly the
-- columns every RLS policy and dashboard query above filters or joins on.
create index if not exists idx_courses_customer_id on public.courses (customer_id);
create index if not exists idx_subjects_course_id on public.subjects (course_id);
create index if not exists idx_student_notes_customer_id on public.student_notes (customer_id);
create index if not exists idx_student_notes_course_id on public.student_notes (course_id);
create index if not exists idx_personal_tasks_customer_id on public.personal_tasks (customer_id);
create index if not exists idx_personal_tasks_course_id on public.personal_tasks (course_id);

-- 17.1 Learning Studio Phase 2a: Document Intelligence -----------------------
-- Upload a document (PDF/scanned image), extract its text with Gemini, and
-- ask questions about that one document. Live-verified this session against
-- the real GEMINI_API_KEY: image/document *understanding* (input) succeeds
-- with zero billing/quota error on gemini-3.1-flash-lite — the same model
-- already used for free text features everywhere else in this app. That is
-- a different capability from image *generation* (src/lib/imageGeneration.ts),
-- which genuinely does need Google Cloud Billing — so this feature is NOT
-- gated behind an *_ENABLED flag the way image/video generation is; it's
-- gated only on GEMINI_API_KEY being present, same as the plain-text AI
-- assist features. No credit-wallet involvement either: it costs nothing to
-- run, so there is nothing to bill for.

create table if not exists public.student_documents (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid references public.courses (id) on delete set null,
  file_name text not null,
  storage_path text not null,
  mime_type text not null,
  extracted_text text,
  status text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.student_documents enable row level security;

drop trigger if exists student_documents_set_updated_at on public.student_documents;
create trigger student_documents_set_updated_at
  before update on public.student_documents
  for each row execute function public.set_updated_at();

drop policy if exists "Students can manage their own documents" on public.student_documents;
create policy "Students can manage their own documents"
  on public.student_documents for all
  using (auth.uid() = customer_id or public.is_admin())
  with check (auth.uid() = customer_id);

create index if not exists idx_student_documents_customer_id on public.student_documents (customer_id);
create index if not exists idx_student_documents_course_id on public.student_documents (course_id);

-- Private bucket for uploaded documents, 10MB limit (matches order-files),
-- common scanned-document/image types, plus PPTX/XLSX slide decks and
-- spreadsheets. HEIC/HEIF added in Mobile Support Phase M2, PPTX/XLSX added
-- after students asked to upload slide decks and spreadsheets — Supabase
-- Storage enforces its own bucket-level allowed_mime_types independently of
-- the app's own ALLOWED_MIME_TYPES check in the API route, so both had to be
-- widened (found live: an image/heic upload passed the route's own check but
-- was then rejected by storage.objects' insert with "mime type image/heic is
-- not supported").
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'student-documents', 'student-documents', false, 10485760,
  array[
    'application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/heic', 'image/heif',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ]
)
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Files are stored at "<customer_id>/<filename>" — simpler than order-files'
-- "<order_id>/<filename>" because there's no pre-existing parent row to key
-- off; the folder itself is the owner id, checked directly against auth.uid().
drop policy if exists "Students can read their own documents in storage" on storage.objects;
create policy "Students can read their own documents in storage"
  on storage.objects for select
  using (
    bucket_id = 'student-documents'
    and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text)
  );

drop policy if exists "Students can upload their own documents to storage" on storage.objects;
create policy "Students can upload their own documents to storage"
  on storage.objects for insert
  with check (
    bucket_id = 'student-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Students can delete their own documents from storage" on storage.objects;
create policy "Students can delete their own documents from storage"
  on storage.objects for delete
  using (
    bucket_id = 'student-documents'
    and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text)
  );

-- 17.2 Learning Studio Phase 3a: Lecture Capture -----------------------------
-- Record (or upload) a lecture's audio, transcribe it, and optionally
-- generate a short AI summary on demand. Live-verified this session against
-- the real GEMINI_API_KEY: a synthetic tone AND a real spoken sentence
-- (generated locally with Windows' own text-to-speech, zero cost) both
-- transcribed correctly with zero billing/quota error on the same
-- gemini-3.1-flash-lite model already used everywhere else in this app — so,
-- like Document Intelligence, this needs no *_ENABLED flag and no credit cost.

create table if not exists public.lecture_recordings (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid references public.courses (id) on delete set null,
  file_name text not null,
  storage_path text not null,
  mime_type text not null,
  transcript text,
  summary text,
  status text not null default 'processing' check (status in ('processing', 'ready', 'failed')),
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.lecture_recordings enable row level security;

drop trigger if exists lecture_recordings_set_updated_at on public.lecture_recordings;
create trigger lecture_recordings_set_updated_at
  before update on public.lecture_recordings
  for each row execute function public.set_updated_at();

drop policy if exists "Students can manage their own lecture recordings" on public.lecture_recordings;
create policy "Students can manage their own lecture recordings"
  on public.lecture_recordings for all
  using (auth.uid() = customer_id or public.is_admin())
  with check (auth.uid() = customer_id);

create index if not exists idx_lecture_recordings_customer_id on public.lecture_recordings (customer_id);
create index if not exists idx_lecture_recordings_course_id on public.lecture_recordings (course_id);

-- Private bucket for recorded/uploaded lecture audio, 20MB limit — Gemini's
-- own inline-data ceiling, so nothing accepted here could fail to transcribe
-- for being too large anyway.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'lecture-recordings', 'lecture-recordings', false, 20971520,
  array['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/ogg']
)
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Same path convention as student-documents: "<customer_id>/<filename>".
drop policy if exists "Students can read their own lecture recordings in storage" on storage.objects;
create policy "Students can read their own lecture recordings in storage"
  on storage.objects for select
  using (
    bucket_id = 'lecture-recordings'
    and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text)
  );

drop policy if exists "Students can upload their own lecture recordings to storage" on storage.objects;
create policy "Students can upload their own lecture recordings to storage"
  on storage.objects for insert
  with check (
    bucket_id = 'lecture-recordings'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Students can delete their own lecture recordings from storage" on storage.objects;
create policy "Students can delete their own lecture recordings from storage"
  on storage.objects for delete
  using (
    bucket_id = 'lecture-recordings'
    and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text)
  );

-- 17.3 Learning Studio Phase 5a: Personal Goals -----------------------------
-- Plain CRUD, no AI, no new provider — structurally the same as
-- personal_tasks (title, optional course, optional date, status) but
-- semantically longer-term and without a priority/urgency field. Habits and
-- budgeting (the rest of the master brief's Phase 5) are deliberately
-- deferred to their own future sub-phases — genuinely separate domains.

create table if not exists public.personal_goals (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid references public.courses (id) on delete set null,
  title text not null,
  description text,
  target_date date,
  status text not null default 'active' check (status in ('active', 'completed', 'abandoned')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.personal_goals enable row level security;

drop trigger if exists personal_goals_set_updated_at on public.personal_goals;
create trigger personal_goals_set_updated_at
  before update on public.personal_goals
  for each row execute function public.set_updated_at();

drop policy if exists "Students can manage their own goals" on public.personal_goals;
create policy "Students can manage their own goals"
  on public.personal_goals for all
  using (auth.uid() = customer_id or public.is_admin())
  with check (auth.uid() = customer_id);

create index if not exists idx_personal_goals_customer_id on public.personal_goals (customer_id);
create index if not exists idx_personal_goals_course_id on public.personal_goals (course_id);

-- 17.4 AI Research & PDF Studio (Phase A: project dashboard + creation) ----
-- A separate master brief layered onto the Learning Studio: research project
-- metadata + supporting-material storage only this phase — no AI search,
-- writing, citations, or PDF export yet (those are later phases, each with
-- their own cost/feasibility verification before being scoped, same
-- discipline as every Learning Studio phase before this one).

create table if not exists public.research_projects (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  topic text,
  assignment_question text,
  subject text,
  academic_level text check (academic_level in
    ('secondary_school', 'shs', 'diploma', 'undergraduate', 'postgraduate')),
  objectives text,
  required_word_count integer,
  required_page_count integer,
  formatting_instructions text,
  referencing_style text check (referencing_style in ('APA', 'MLA', 'Harvard', 'IEEE')),
  lecturer_instructions text,
  status text not null default 'draft' check (status in ('draft', 'active', 'completed', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.research_projects enable row level security;

drop trigger if exists research_projects_set_updated_at on public.research_projects;
create trigger research_projects_set_updated_at
  before update on public.research_projects
  for each row execute function public.set_updated_at();

drop policy if exists "Students can manage their own research projects" on public.research_projects;
create policy "Students can manage their own research projects"
  on public.research_projects for all
  using (auth.uid() = customer_id or public.is_admin())
  with check (auth.uid() = customer_id);

create index if not exists idx_research_projects_customer_id on public.research_projects (customer_id);

create table if not exists public.research_documents (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects (id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  mime_type text not null,
  created_at timestamptz not null default now()
);

alter table public.research_documents enable row level security;

-- No customer_id column here — ownership is checked via a join to
-- research_projects, the same pattern "subjects" already uses for "courses".
drop policy if exists "Students can manage documents of their own research projects" on public.research_documents;
create policy "Students can manage documents of their own research projects"
  on public.research_documents for all
  using (
    public.is_admin()
    or exists (select 1 from public.research_projects rp where rp.id = project_id and rp.customer_id = auth.uid())
  )
  with check (
    exists (select 1 from public.research_projects rp where rp.id = project_id and rp.customer_id = auth.uid())
  );

create index if not exists idx_research_documents_project_id on public.research_documents (project_id);

-- Private bucket for uploaded supporting materials — stored as-is this
-- phase, not parsed (document-based research analysis is Phase B/C work).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'research-documents', 'research-documents', false, 10485760,
  array[
    'application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update
  set file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Same path convention as student-documents: "<customer_id>/<filename>".
drop policy if exists "Students can read their own research documents in storage" on storage.objects;
create policy "Students can read their own research documents in storage"
  on storage.objects for select
  using (
    bucket_id = 'research-documents'
    and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text)
  );

drop policy if exists "Students can upload their own research documents to storage" on storage.objects;
create policy "Students can upload their own research documents to storage"
  on storage.objects for insert
  with check (
    bucket_id = 'research-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Students can delete their own research documents from storage" on storage.objects;
create policy "Students can delete their own research documents from storage"
  on storage.objects for delete
  using (
    bucket_id = 'research-documents'
    and (public.is_admin() or (storage.foldername(name))[1] = auth.uid()::text)
  );

-- 17.5 AI Research & PDF Studio (Phase B: research search + sources) --------
-- Real web search via Tavily (not Gemini — Google Search grounding is
-- confirmed paid-only on Gemini 3.x's free tier; Tavily's free tier needs no
-- card). Sources are saved here only when the student explicitly chooses to
-- save a real search result — nothing here is AI-written or AI-invented.

create table if not exists public.research_sources (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects (id) on delete cascade,
  title text not null,
  url text not null,
  snippet text,
  published_date text,
  search_query text,
  created_at timestamptz not null default now()
);

alter table public.research_sources enable row level security;

-- No customer_id column here either — same join-to-research_projects
-- ownership pattern as research_documents above.
drop policy if exists "Students can manage sources of their own research projects" on public.research_sources;
create policy "Students can manage sources of their own research projects"
  on public.research_sources for all
  using (
    public.is_admin()
    or exists (select 1 from public.research_projects rp where rp.id = project_id and rp.customer_id = auth.uid())
  )
  with check (
    exists (select 1 from public.research_projects rp where rp.id = project_id and rp.customer_id = auth.uid())
  );

create index if not exists idx_research_sources_project_id on public.research_sources (project_id);

-- 17.6 AI Research & PDF Studio (Phase C: AI writing + citations) -----------
-- draft_content holds the single current draft (AI-written or hand-edited —
-- no version history yet, matching this phase's deliberately simple scope).
-- author is nullable and always student-entered, never auto-filled from a
-- search result (Tavily doesn't reliably provide one) — citations omit the
-- author rather than guess one when it's blank.
alter table public.research_projects add column if not exists draft_content text;
alter table public.research_sources add column if not exists author text;

-- 17.7 Learning Studio Phase 5b: Habits & Budgeting --------------------------
-- The two domains personal_goals (17.3) deliberately deferred — plain CRUD,
-- no AI, no new provider. habit_logs is a child table keyed via habit_id
-- (no denormalized customer_id), same ownership-via-join pattern already
-- used by research_sources against research_projects.

create table if not exists public.personal_habits (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.personal_habits enable row level security;

drop trigger if exists personal_habits_set_updated_at on public.personal_habits;
create trigger personal_habits_set_updated_at
  before update on public.personal_habits
  for each row execute function public.set_updated_at();

drop policy if exists "Students can manage their own habits" on public.personal_habits;
create policy "Students can manage their own habits"
  on public.personal_habits for all
  using (auth.uid() = customer_id or public.is_admin())
  with check (auth.uid() = customer_id);

create index if not exists idx_personal_habits_customer_id on public.personal_habits (customer_id);

create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.personal_habits (id) on delete cascade,
  log_date date not null,
  created_at timestamptz not null default now(),
  unique (habit_id, log_date)
);

alter table public.habit_logs enable row level security;

drop policy if exists "Students can manage their own habit logs" on public.habit_logs;
create policy "Students can manage their own habit logs"
  on public.habit_logs for all
  using (
    exists (
      select 1 from public.personal_habits h
      where h.id = habit_logs.habit_id
        and (h.customer_id = auth.uid() or public.is_admin())
    )
  )
  with check (
    exists (
      select 1 from public.personal_habits h
      where h.id = habit_logs.habit_id
        and h.customer_id = auth.uid()
    )
  );

create index if not exists idx_habit_logs_habit_id on public.habit_logs (habit_id);

create table if not exists public.budget_categories (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  monthly_limit numeric(10, 2),
  created_at timestamptz not null default now()
);

alter table public.budget_categories enable row level security;

drop policy if exists "Students can manage their own budget categories" on public.budget_categories;
create policy "Students can manage their own budget categories"
  on public.budget_categories for all
  using (auth.uid() = customer_id or public.is_admin())
  with check (auth.uid() = customer_id);

create index if not exists idx_budget_categories_customer_id on public.budget_categories (customer_id);

create table if not exists public.budget_transactions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  category_id uuid references public.budget_categories (id) on delete set null,
  type text not null check (type in ('income', 'expense')),
  amount numeric(10, 2) not null check (amount > 0),
  description text,
  occurred_on date not null default current_date,
  created_at timestamptz not null default now()
);

alter table public.budget_transactions enable row level security;

drop policy if exists "Students can manage their own budget transactions" on public.budget_transactions;
create policy "Students can manage their own budget transactions"
  on public.budget_transactions for all
  using (auth.uid() = customer_id or public.is_admin())
  with check (auth.uid() = customer_id);

create index if not exists idx_budget_transactions_customer_id on public.budget_transactions (customer_id);
create index if not exists idx_budget_transactions_category_id on public.budget_transactions (category_id);

-- 18. Learning Studio Phase 6a: Teacher Workspace (role + classes + roster) --
-- Deliberately NOT overloading profiles.role (the commerce admin/customer
-- role) — a self-serve teacher_profiles row, same 1:1-extension shape as
-- student_profiles, just without an admin carve-out (nothing sensitive).
-- Institutions (grouping multiple teachers/classes) and assignments/grading
-- are future sub-phases, not built here.

create table if not exists public.teacher_profiles (
  customer_id uuid primary key references public.profiles (id) on delete cascade,
  bio text,
  created_at timestamptz not null default now()
);

alter table public.teacher_profiles enable row level security;

drop policy if exists "Users can manage their own teacher profile" on public.teacher_profiles;
create policy "Users can manage their own teacher profile"
  on public.teacher_profiles for all
  using (auth.uid() = customer_id or public.is_admin())
  with check (auth.uid() = customer_id);

create or replace function public.is_teacher()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.teacher_profiles where customer_id = auth.uid());
$$;

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles (id) on delete cascade,
  name text not null,
  description text,
  join_code text not null unique,
  created_at timestamptz not null default now()
);

alter table public.classes enable row level security;

drop policy if exists "Teachers can manage their own classes" on public.classes;
create policy "Teachers can manage their own classes"
  on public.classes for all
  using (auth.uid() = teacher_id or public.is_admin())
  with check (auth.uid() = teacher_id);

create index if not exists idx_classes_teacher_id on public.classes (teacher_id);

create table if not exists public.class_enrollments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  unique (class_id, student_id)
);

alter table public.class_enrollments enable row level security;

drop policy if exists "Students can manage their own enrollments" on public.class_enrollments;
create policy "Students can manage their own enrollments"
  on public.class_enrollments for all
  using (auth.uid() = student_id or public.is_admin())
  with check (auth.uid() = student_id);

-- classes and class_enrollments each need to check a fact that lives in the
-- OTHER table ("is this student enrolled" / "does this teacher own this
-- class"). A plain EXISTS subquery against the other table re-triggers that
-- table's own RLS policies, which check back against this one, forever —
-- "infinite recursion detected in policy" (found live-testing this phase;
-- the exact failure mode public.is_admin()'s own comment above already
-- warns about for profiles' self-reference). SECURITY DEFINER breaks the
-- cycle the same way is_admin() does: each function bypasses RLS for just
-- its own internal lookup, so evaluating it doesn't re-enter the other
-- table's policies.
create or replace function public.is_enrolled_in_class(p_class_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.class_enrollments where class_id = p_class_id and student_id = auth.uid()
  );
$$;

create or replace function public.owns_class(p_class_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.classes where id = p_class_id and teacher_id = auth.uid()
  );
$$;

-- A select policy letting an enrolled student see the class(es) they've
-- joined — deliberately NOT a blanket "select using (true)" (that would let
-- any authenticated caller list every class's join_code via the API without
-- ever being given a code, defeating the point of the code). Joining itself
-- goes through join_class_by_code() below, a SECURITY DEFINER function in
-- the same "reads auth.uid() itself, atomic lookup+insert" style as the
-- credit-wallet functions in section 15 — it looks the class up by code
-- internally (bypassing RLS for just that one lookup) rather than requiring
-- a permissive table-wide policy.
drop policy if exists "Enrolled students can view their classes" on public.classes;
create policy "Enrolled students can view their classes"
  on public.classes for select
  using (public.is_enrolled_in_class(id));

create or replace function public.join_class_by_code(p_code text)
returns public.classes
language plpgsql
security definer
set search_path = public
as $$
declare
  v_class public.classes;
begin
  select * into v_class from public.classes where join_code = upper(trim(p_code));
  if not found then
    raise exception 'No class found with that code.';
  end if;

  insert into public.class_enrollments (class_id, student_id)
  values (v_class.id, auth.uid())
  on conflict (class_id, student_id) do nothing;

  return v_class;
end;
$$;

grant execute on function public.join_class_by_code(text) to authenticated;

-- Ownership-via-join (same pattern as habit_logs against personal_habits),
-- via owns_class() above to avoid re-triggering classes' own RLS policies.
drop policy if exists "Teachers can manage their classes' enrollments" on public.class_enrollments;
create policy "Teachers can manage their classes' enrollments"
  on public.class_enrollments for all
  using (public.owns_class(class_id));

create index if not exists idx_class_enrollments_class_id on public.class_enrollments (class_id);
create index if not exists idx_class_enrollments_student_id on public.class_enrollments (student_id);

-- Additive SELECT policy on profiles (sits alongside "own profile" and
-- "admin" without weakening either) — lets a teacher read the full_name of
-- students enrolled in a class THEY teach, for the roster view. Never grants
-- access to any other user's profile.
drop policy if exists "Teachers can view their enrolled students' profiles" on public.profiles;
create policy "Teachers can view their enrolled students' profiles"
  on public.profiles for select
  using (
    exists (
      select 1 from public.class_enrollments ce
      join public.classes c on c.id = ce.class_id
      where ce.student_id = profiles.id and c.teacher_id = auth.uid()
    )
  );

-- 19. Learning Studio Phase 6b: Institutions ---------------------------------
-- Grouping multiple teachers/classes under one organization, with an
-- institution-admin role — named `institution_memberships` back when §18 was
-- written, before this phase was built. Every cross-table RLS check below
-- goes through a SECURITY DEFINER function, never a raw subquery against a
-- table whose own policies query back into this one — the exact rule 6a's
-- "classes <-> class_enrollments" infinite-recursion bug was found to
-- violate. institution_memberships' own policies never reference
-- institutions, classes, or profiles at all, so nothing can cycle back
-- through it.

create table if not exists public.institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  invite_code text not null unique,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.institutions enable row level security;

create table if not exists public.institution_memberships (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references public.institutions (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('admin', 'teacher')),
  joined_at timestamptz not null default now(),
  unique (institution_id, customer_id)
);

alter table public.institution_memberships enable row level security;

create index if not exists idx_institution_memberships_institution_id on public.institution_memberships (institution_id);
create index if not exists idx_institution_memberships_customer_id on public.institution_memberships (customer_id);

create or replace function public.is_institution_admin(p_institution_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.institution_memberships
    where institution_id = p_institution_id and customer_id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.is_institution_member(p_institution_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.institution_memberships
    where institution_id = p_institution_id and customer_id = auth.uid()
  );
$$;

-- Atomic create: the institution row + the creator's own admin membership,
-- both or neither. Generates its own invite code (retry-on-conflict loop,
-- same alphabet as the client-side join-code generator in src/lib/classroom.ts)
-- rather than taking one from the caller.
create or replace function public.create_institution(p_name text)
returns public.institutions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_institution public.institutions;
  v_code text;
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_attempt int;
  v_i int;
begin
  for v_attempt in 1..5 loop
    v_code := '';
    for v_i in 1..6 loop
      v_code := v_code || substr(v_chars, (floor(random() * length(v_chars)) + 1)::int, 1);
    end loop;

    begin
      insert into public.institutions (name, invite_code, created_by)
      values (trim(p_name), v_code, auth.uid())
      returning * into v_institution;
      exit;
    exception when unique_violation then
      continue; -- invite_code collision — retry with a new one
    end;
  end loop;

  if v_institution.id is null then
    raise exception 'Could not generate a unique invite code — please try again.';
  end if;

  insert into public.institution_memberships (institution_id, customer_id, role)
  values (v_institution.id, auth.uid(), 'admin');

  return v_institution;
end;
$$;

grant execute on function public.create_institution(text) to authenticated;

-- Same "looks the code up internally, atomic lookup+insert" shape as
-- join_class_by_code() in §18 — no raw INSERT policy needed on either table
-- since every write goes through this function or create_institution() above.
create or replace function public.join_institution_by_code(p_code text)
returns public.institutions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_institution public.institutions;
begin
  select * into v_institution from public.institutions where invite_code = upper(trim(p_code));
  if not found then
    raise exception 'No institution found with that code.';
  end if;

  insert into public.institution_memberships (institution_id, customer_id, role)
  values (v_institution.id, auth.uid(), 'teacher')
  on conflict (institution_id, customer_id) do nothing;

  return v_institution;
end;
$$;

grant execute on function public.join_institution_by_code(text) to authenticated;

-- Deliberately returns an aggregate (teacher name + student COUNT), never
-- raw enrollment rows or a roster — the institution admin oversees classes
-- they don't personally teach, which stays narrower than 6a's own-class
-- roster view. Bypasses classes/profiles/class_enrollments RLS internally
-- as a SECURITY DEFINER read after checking admin status itself, so no new
-- SELECT policy is needed on any of those three tables for this feature.
create or replace function public.institution_class_summary(p_institution_id uuid)
returns table (class_id uuid, class_name text, teacher_name text, student_count bigint)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not public.is_institution_admin(p_institution_id) then
    raise exception 'Not an admin of this institution.';
  end if;

  return query
    select c.id, c.name, p.full_name, count(ce.id)
    from public.classes c
    join public.profiles p on p.id = c.teacher_id
    left join public.class_enrollments ce on ce.class_id = c.id
    where c.institution_id = p_institution_id
    group by c.id, c.name, p.full_name
    order by c.name;
end;
$$;

grant execute on function public.institution_class_summary(uuid) to authenticated;

drop policy if exists "Members can view their institution" on public.institutions;
create policy "Members can view their institution"
  on public.institutions for select
  using (public.is_institution_member(id));

drop policy if exists "Admins can delete their institution" on public.institutions;
create policy "Admins can delete their institution"
  on public.institutions for delete
  using (public.is_institution_admin(id));

drop policy if exists "Members can view their institution's memberships" on public.institution_memberships;
create policy "Members can view their institution's memberships"
  on public.institution_memberships for select
  using (customer_id = auth.uid() or public.is_institution_admin(institution_id));

-- An admin leaves by deleting the institution instead (cascades this row) —
-- this covers a plain teacher member leaving on their own.
drop policy if exists "Members can leave (non-admin)" on public.institution_memberships;
create policy "Members can leave (non-admin)"
  on public.institution_memberships for delete
  using (customer_id = auth.uid() and role <> 'admin');

alter table public.classes add column if not exists institution_id uuid
  references public.institutions (id) on delete set null;

-- Replaces the §18 policy of the same name — USING is unchanged, WITH CHECK
-- gains one condition: a teacher can only tag a class with an institution
-- they're actually a member of, checked via the function above, never a
-- raw subquery.
drop policy if exists "Teachers can manage their own classes" on public.classes;
create policy "Teachers can manage their own classes"
  on public.classes for all
  using (auth.uid() = teacher_id or public.is_admin())
  with check (
    auth.uid() = teacher_id
    and (institution_id is null or public.is_institution_member(institution_id))
  );

-- Additive SELECT policy on profiles (sits alongside the existing three
-- without weakening any of them) — lets an institution admin read the
-- full_name of members of institutions THEY admin, for the "Teachers in
-- this institution" list. The direct subquery into institution_memberships
-- here is safe: that table's own policies never query back into profiles,
-- classes, or institutions, so this is a one-directional edge, not a cycle.
drop policy if exists "Institution admins can view their members' profiles" on public.profiles;
create policy "Institution admins can view their members' profiles"
  on public.profiles for select
  using (
    exists (
      select 1 from public.institution_memberships im
      where im.customer_id = profiles.id and public.is_institution_admin(im.institution_id)
    )
  );

-- 20. Learning Studio Phase 6c: Assignments & Grading -----------------------
-- Reuses 6a's is_enrolled_in_class()/owns_class() directly — the only new
-- function is a one-hop lookup from a submission to its class. The
-- dependency chain (assignment_submissions -> class_assignments ->
-- classes/class_enrollments, each hop through a bypassing function) is
-- strictly one-directional, so this needs no new recursion audit.

create table if not exists public.class_assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes (id) on delete cascade,
  title text not null,
  description text,
  due_date date,
  points numeric(6, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.class_assignments enable row level security;

drop trigger if exists class_assignments_set_updated_at on public.class_assignments;
create trigger class_assignments_set_updated_at
  before update on public.class_assignments
  for each row execute function public.set_updated_at();

create index if not exists idx_class_assignments_class_id on public.class_assignments (class_id);

create table if not exists public.assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.class_assignments (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  content text not null,
  grade numeric(6, 2),
  feedback text,
  submitted_at timestamptz not null default now(),
  graded_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (assignment_id, student_id)
);

alter table public.assignment_submissions enable row level security;

drop trigger if exists assignment_submissions_set_updated_at on public.assignment_submissions;
create trigger assignment_submissions_set_updated_at
  before update on public.assignment_submissions
  for each row execute function public.set_updated_at();

create index if not exists idx_assignment_submissions_assignment_id on public.assignment_submissions (assignment_id);

create or replace function public.assignment_class_id(p_assignment_id uuid)
returns uuid
language sql
security definer
set search_path = public
stable
as $$
  select class_id from public.class_assignments where id = p_assignment_id;
$$;

-- class_assignments: the owning teacher has full control; any enrolled
-- student can read. Both calls reuse 6a's existing functions directly.
drop policy if exists "Teachers manage their class assignments" on public.class_assignments;
create policy "Teachers manage their class assignments"
  on public.class_assignments for all
  using (public.owns_class(class_id))
  with check (public.owns_class(class_id));

drop policy if exists "Enrolled students can view class assignments" on public.class_assignments;
create policy "Enrolled students can view class assignments"
  on public.class_assignments for select
  using (public.is_enrolled_in_class(class_id));

-- assignment_submissions: split per-action so "locked after grading" is a
-- real rule, not just a UI choice.
drop policy if exists "Students can submit their own work" on public.assignment_submissions;
create policy "Students can submit their own work"
  on public.assignment_submissions for insert
  with check (
    student_id = auth.uid() and public.is_enrolled_in_class(public.assignment_class_id(assignment_id))
  );

drop policy if exists "Students can view their own submissions" on public.assignment_submissions;
create policy "Students can view their own submissions"
  on public.assignment_submissions for select
  using (student_id = auth.uid());

drop policy if exists "Students can edit their own ungraded submission" on public.assignment_submissions;
create policy "Students can edit their own ungraded submission"
  on public.assignment_submissions for update
  using (student_id = auth.uid() and graded_at is null)
  with check (student_id = auth.uid());

drop policy if exists "Students can withdraw their own ungraded submission" on public.assignment_submissions;
create policy "Students can withdraw their own ungraded submission"
  on public.assignment_submissions for delete
  using (student_id = auth.uid() and graded_at is null);

drop policy if exists "Teachers can view and grade submissions to their assignments" on public.assignment_submissions;
create policy "Teachers can view and grade submissions to their assignments"
  on public.assignment_submissions for all
  using (public.owns_class(public.assignment_class_id(assignment_id)))
  with check (public.owns_class(public.assignment_class_id(assignment_id)));

-- 21. Learning Studio Phase 2b: Cross-Document Search (RAG) -----------------
-- One polymorphic table (source_type + source_id, no FK — a single column
-- can't reference three different tables) rather than three near-identical
-- *_chunks tables. No ANN index (ivfflat/hnsw): at this app's real
-- per-student scale, a sequential scan already narrowed to one customer_id
-- is fast enough, and this sidesteps pgvector's indexed-column dimension
-- limits entirely. match_content_chunks() is a plain (non-SECURITY-DEFINER)
-- function — it filters by auth.uid() itself and RLS still applies on top,
-- so it needs none of 6a/6b's recursion-safety reasoning.

create extension if not exists vector;

create table if not exists public.content_chunks (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  source_type text not null check (source_type in ('document', 'note', 'lecture')),
  source_id uuid not null,
  source_title text not null,
  chunk_index int not null,
  content text not null,
  embedding vector(3072) not null,
  created_at timestamptz not null default now()
);

alter table public.content_chunks enable row level security;

drop policy if exists "Students can manage their own content chunks" on public.content_chunks;
create policy "Students can manage their own content chunks"
  on public.content_chunks for all
  using (auth.uid() = customer_id or public.is_admin())
  with check (auth.uid() = customer_id);

create index if not exists idx_content_chunks_customer_id on public.content_chunks (customer_id);
create index if not exists idx_content_chunks_source on public.content_chunks (source_type, source_id);

create or replace function public.match_content_chunks(p_query_embedding vector(3072), p_match_count int default 6)
returns table (source_type text, source_id uuid, source_title text, content text, similarity float)
language sql
stable
as $$
  select source_type, source_id, source_title, content, 1 - (embedding <=> p_query_embedding) as similarity
  from public.content_chunks
  where customer_id = auth.uid()
  order by embedding <=> p_query_embedding
  limit p_match_count;
$$;

grant execute on function public.match_content_chunks(vector, int) to authenticated;

-- 22. Nova Lecture Capture Phase 2a: recording UX + ingestion architecture --
-- Transcription moves from inline-base64 Gemini calls (20MB ceiling) to the
-- Gemini File API (2GB/file, free, verified live this session), and uploads
-- move from one FormData POST through our own API route to a direct,
-- resumable client-to-storage upload (Supabase Storage's own TUS endpoint).
-- lecture_ai_jobs tracks the background transcription job so the UI can
-- poll real status instead of just the parent row's own status column —
-- more job_type values (notes/flashcards/etc.) are added in later phases,
-- not this one. RLS via join to lecture_recordings (ownership-via-join, the
-- same pattern research_sources/habit_logs already use) — not a raw
-- subquery against a table whose own policies query back (lecture_recordings'
-- policy never references lecture_ai_jobs, so there is no recursion risk).
alter table public.lecture_recordings
  add column if not exists lecturer_name text,
  add column if not exists duration_seconds integer,
  add column if not exists file_size_bytes bigint;

create table if not exists public.lecture_ai_jobs (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references public.lecture_recordings (id) on delete cascade,
  job_type text not null check (job_type in ('transcribe')),
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed')),
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.lecture_ai_jobs enable row level security;

drop trigger if exists lecture_ai_jobs_set_updated_at on public.lecture_ai_jobs;
create trigger lecture_ai_jobs_set_updated_at
  before update on public.lecture_ai_jobs
  for each row execute function public.set_updated_at();

-- One "for all" policy (select+insert+update+delete), same shape as
-- lecture_recordings' own policy — writes only ever happen from the server
-- route that owns the lecture's ingestion, acting as the session-respecting
-- (not service-role) client, so the ownership check is the same for reads
-- and writes.
drop policy if exists "Students can view their own lecture AI jobs" on public.lecture_ai_jobs;
drop policy if exists "Students can manage their own lecture AI jobs" on public.lecture_ai_jobs;
create policy "Students can manage their own lecture AI jobs"
  on public.lecture_ai_jobs for all
  using (exists (
    select 1 from public.lecture_recordings lr
    where lr.id = lecture_ai_jobs.lecture_id and (lr.customer_id = auth.uid() or public.is_admin())
  ))
  with check (exists (
    select 1 from public.lecture_recordings lr
    where lr.id = lecture_ai_jobs.lecture_id and lr.customer_id = auth.uid()
  ));

create index if not exists idx_lecture_ai_jobs_lecture_id on public.lecture_ai_jobs (lecture_id);

-- Raise the bucket's own ceiling from 20MB (Gemini inline-data's old limit,
-- no longer relevant now that transcription uses the File API) to 500MB —
-- comfortably covers a multi-hour lecture while leaving headroom under
-- Supabase's shared 1GB free-tier project quota (checked by
-- storage_usage_bytes() below, not enforced by the bucket limit alone).
-- video/webm and video/mp4 are added because Gemini's File API transcribes
-- a video container's audio track directly — no separate extraction step.
update storage.buckets
set file_size_limit = 524288000,
    allowed_mime_types = array['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'video/webm', 'video/mp4']
where id = 'lecture-recordings';

-- Sums the CALLER's own files (identified by the "<customer_id>/..." path
-- convention every bucket in this app already uses) across every bucket,
-- for the shared-project storage-quota warning — SECURITY DEFINER because it
-- reads storage.objects directly, bypassing its own RLS internally the same
-- way is_admin()/owns_class() etc. do. Deliberately takes no customer_id
-- argument and reads auth.uid() itself (the same discipline
-- match_content_chunks() uses) — a parameterized version would let any
-- authenticated caller query a different user's storage usage.
create or replace function public.storage_usage_bytes()
returns bigint
language sql
security definer
set search_path = public
stable
as $$
  select coalesce(sum((metadata->>'size')::bigint), 0)
  from storage.objects
  where bucket_id in ('order-files', 'generated-media', 'student-documents', 'research-documents', 'lecture-recordings')
    and (storage.foldername(name))[1] = auth.uid()::text;
$$;

grant execute on function public.storage_usage_bytes() to authenticated;

-- 23. Nova Lecture Capture Phase 2b: transcript segments, language, retry ---
-- Phase 2a's TranscriptionProvider already returns structured segments +
-- detected language + honest warnings (AI-estimated timestamps, no real
-- diarization) — this phase is what finally persists them instead of
-- discarding everything but the plain transcript text.
alter table public.lecture_recordings
  add column if not exists language text,
  add column if not exists transcript_warnings text[];

create table if not exists public.lecture_transcript_segments (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references public.lecture_recordings (id) on delete cascade,
  segment_index int not null,
  start_seconds numeric(10, 2) not null,
  end_seconds numeric(10, 2) not null,
  text text not null,
  speaker text, -- AI-inferred, best-effort only — never real diarization
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (lecture_id, segment_index)
);

alter table public.lecture_transcript_segments enable row level security;

drop trigger if exists lecture_transcript_segments_set_updated_at on public.lecture_transcript_segments;
create trigger lecture_transcript_segments_set_updated_at
  before update on public.lecture_transcript_segments
  for each row execute function public.set_updated_at();

-- Ownership-via-join RLS, same pattern as lecture_ai_jobs (Phase 2a) —
-- recursion-safe by construction (lecture_recordings' own policy never
-- references this table).
drop policy if exists "Students can manage their own lecture transcript segments" on public.lecture_transcript_segments;
create policy "Students can manage their own lecture transcript segments"
  on public.lecture_transcript_segments for all
  using (exists (
    select 1 from public.lecture_recordings lr
    where lr.id = lecture_transcript_segments.lecture_id and (lr.customer_id = auth.uid() or public.is_admin())
  ))
  with check (exists (
    select 1 from public.lecture_recordings lr
    where lr.id = lecture_transcript_segments.lecture_id and lr.customer_id = auth.uid()
  ));

create index if not exists idx_lecture_transcript_segments_lecture_id on public.lecture_transcript_segments (lecture_id);

-- 24. Nova Lecture Capture Phase 2c: AI notes, flashcards, short-answer, exam --
-- Flashcards and short-answer-question generation (src/lib/flashcardGenerator.ts,
-- src/lib/shortAnswerGenerator.ts) stay ephemeral, same as the existing MCQ quiz —
-- no table needed for either. This section only persists what genuinely needs to
-- survive a page refresh: the AI study-notes text, and a student's mock-exam
-- attempts (score/answers/timing), since those are explicitly a saved history,
-- not a regenerate-on-demand study aid.
alter table public.lecture_recordings
  add column if not exists notes text;

create table if not exists public.lecture_exam_attempts (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references public.lecture_recordings (id) on delete cascade,
  customer_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  time_limit_seconds int not null default 900,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  duration_seconds int,
  score numeric(5, 2),
  max_score int,
  created_at timestamptz not null default now()
);

alter table public.lecture_exam_attempts enable row level security;

-- Direct ownership (customer_id = auth.uid()), same shape as lecture_recordings
-- itself — this is a root-owned object, not a sub-record needing a join.
drop policy if exists "Students can manage their own exam attempts" on public.lecture_exam_attempts;
create policy "Students can manage their own exam attempts"
  on public.lecture_exam_attempts for all
  using (customer_id = auth.uid() or public.is_admin())
  with check (customer_id = auth.uid());

create index if not exists idx_lecture_exam_attempts_lecture_id on public.lecture_exam_attempts (lecture_id);

create table if not exists public.lecture_exam_attempt_answers (
  id uuid primary key default gen_random_uuid(),
  attempt_id uuid not null references public.lecture_exam_attempts (id) on delete cascade,
  question_index int not null,
  question_type text not null check (question_type in ('mcq', 'short_answer')),
  question_text text not null,
  options jsonb,               -- mcq only: string[4]
  correct_index int,           -- mcq only
  model_answer text,           -- short_answer only
  selected_index int,          -- mcq: student's chosen option
  student_answer text,         -- short_answer: student's typed text
  grading_mode text check (grading_mode in ('self', 'ai')),
  is_correct boolean,          -- mcq: exact match. short_answer+self: student's own mark.
  ai_score numeric(5, 2),      -- short_answer+ai: 0-100 from the grader
  ai_feedback text,
  points_awarded numeric(4, 2) not null default 0,
  unique (attempt_id, question_index)
);

alter table public.lecture_exam_attempt_answers enable row level security;

-- Ownership-via-join to lecture_exam_attempts, same recursion-safe pattern used
-- for lecture_transcript_segments/lecture_ai_jobs — never a raw subquery against
-- a table whose own policies query back.
drop policy if exists "Students can manage their own exam attempt answers" on public.lecture_exam_attempt_answers;
create policy "Students can manage their own exam attempt answers"
  on public.lecture_exam_attempt_answers for all
  using (exists (
    select 1 from public.lecture_exam_attempts a
    where a.id = lecture_exam_attempt_answers.attempt_id and (a.customer_id = auth.uid() or public.is_admin())
  ))
  with check (exists (
    select 1 from public.lecture_exam_attempts a
    where a.id = lecture_exam_attempt_answers.attempt_id and a.customer_id = auth.uid()
  ));

create index if not exists idx_lecture_exam_attempt_answers_attempt_id on public.lecture_exam_attempt_answers (attempt_id);

-- 25. Nova Lecture Capture Phase 2d: lecture-specific AI chat --------------
-- A single table, not an attempt/answers pair like the mock exam — there's
-- no session-level metadata (score/status/timing) here, just an ordered log
-- of messages per (lecture, customer). Direct ownership RLS, same reasoning
-- as lecture_exam_attempts: this is the student's own first-class data, not
-- a derived/joined sub-record.
create table if not exists public.lecture_chat_messages (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references public.lecture_recordings (id) on delete cascade,
  customer_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

alter table public.lecture_chat_messages enable row level security;

drop policy if exists "Students can manage their own lecture chat messages" on public.lecture_chat_messages;
create policy "Students can manage their own lecture chat messages"
  on public.lecture_chat_messages for all
  using (customer_id = auth.uid() or public.is_admin())
  with check (customer_id = auth.uid());

create index if not exists idx_lecture_chat_messages_lecture_customer
  on public.lecture_chat_messages (lecture_id, customer_id, created_at);

-- 26. Mobile Support Phase M2: multi-file document upload -------------------
-- student_documents.storage_path stays the first/primary file (every
-- existing row is unaffected); any extra pages from a multi-file upload go
-- here. Default '{}' keeps single-file uploads exactly as they were.
alter table public.student_documents
  add column if not exists additional_storage_paths text[] not null default '{}';

-- 27. Promote your own account to admin ------------------------------------
-- Run this manually (with your own email) AFTER you have signed up once
-- through /register. This is the only step that needs doing by hand —
-- there is no public "become an admin" button, by design.
--
--   update public.profiles set role = 'admin' where email = 'you@example.com';
