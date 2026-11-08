# Project Progress Report

Tracks progress against the 7-phase plan from the original brief. Updated as work lands.

## Phase 1 — Architecture, website, navigation — ✅ DONE (this session)
- [x] Next.js + TypeScript + Tailwind project scaffolded
- [x] Responsive navigation (desktop + mobile menu) and footer with WhatsApp button
- [x] Dark navy / purple-blue accent design system
- [x] Homepage: hero, 4 service cards, portfolio preview, pricing, packages, testimonials, CTA
- [x] Public pages: About, Services (overview + 4 division pages), Portfolio, Pricing,
      FAQ, Contact, Terms, Privacy
- [x] Centralised, non-developer-editable content/pricing config (`src/lib/content.ts`)
- [x] Working contact/enquiry form with server-side validation, persisted to
      `data/leads.json` (zero-cost lead capture ahead of a real database)
- [x] Honest placeholder pages for login/register/dashboard (no fake auth UI)
- [x] Dev server verified working in-browser

## Phase 2 — Authentication, customer dashboard, admin dashboard, DB — ✅ DONE (code-complete; needs your Supabase project)
- [x] Supabase client/server/proxy helpers (`src/lib/supabase/`), graceful "not configured"
      fallback everywhere so the site still runs with zero env vars
- [x] DB schema (`supabase/schema.sql`): `profiles` (role-based access) and `enquiries`,
      with Row Level Security policies and an auto-create-profile trigger on signup
- [x] Email/password auth: register, login, logout, forgot/reset password, email
      confirmation callback — all real Supabase Auth calls, no mocked forms
- [x] Route protection in `src/proxy.ts` (Next 16 renamed `middleware.ts` to `proxy.ts`):
      `/dashboard/**` requires login, `/admin/**` requires `role = 'admin'`
- [x] Real customer dashboard (`/dashboard`) — shows the logged-in user; order/download
      sections are honestly empty until Phase 3/4 build the data behind them
- [x] Real admin dashboard (`/admin`) — password-protected once Supabase is connected,
      shows customer + enquiry counts and the live enquiry list from the database
- [x] Contact form now writes to the `enquiries` table when Supabase is configured,
      falling back to `data/leads.json` otherwise
- [x] **Verified live** against a real Supabase project (2026-11-08): signup → email
      confirmation → login → `/dashboard` → promoted to admin via SQL → `/admin` showing
      real customer/enquiry counts. Full loop confirmed working end to end.

## Phase 2.5 — Not yet done
- [ ] Automated tests for the auth flows (none exist yet — only manually smoke-tested
      against the "not configured" and build-time paths; the live Supabase flow itself
      cannot be verified until a real project is connected)

## Bugs found & fixed after connecting a real Supabase project
- **Infinite RLS recursion on `profiles`** — the original "Admins can view all profiles"
  policy queried `profiles` from inside its own policy (`exists (select 1 from profiles
  where ...)`), which Postgres can recurse into infinitely. The query failed silently
  (error was caught but swallowed), so `getAuthUser()` always fell back to
  `role: 'customer'` even after promoting an account to admin in the database. Fixed by
  adding a `SECURITY DEFINER` function `public.is_admin()` that both policies now call
  instead — this breaks the recursion by bypassing RLS for just that one internal check.
  If you ran the old schema.sql before this fix, re-run the updated file (it's
  idempotent) to pick up the corrected policies.
- Both `getAuthUser()` and the admin check in `src/proxy.ts` now log
  (`console.error`) when the profile lookup fails, instead of silently defaulting to
  `customer` — this exact bug would otherwise be very hard to notice again.

## Phase 3 — Service catalogues, order management, uploads — ✅ DONE & verified live
- [x] `orders`, `order_files`, `order_messages` tables added to `supabase/schema.sql`,
      with RLS: customers create/view their own orders and messages; only admins can
      change an order's status/price/revisions, so there is one source of truth
- [x] Private `order-files` Storage bucket, created by the same SQL file (no manual
      dashboard step), with a **server-enforced** 10MB-per-file limit and an allow-list
      of file types (images, PDF, Word, video, zip) — real file upload restrictions
- [x] Customer: `/dashboard/orders/new` (brief + file upload), real order list on
      `/dashboard`, `/dashboard/orders/[id]` detail page with files and a message thread
- [x] Admin: `/admin/orders` list, `/admin/orders/[id]` detail with status/price/revision
      controls, deliverable upload, and the same shared message thread
- [x] Division pages' "Start an Order" now points at the real order flow (login
      required); kept a secondary "ask a question" link to the no-login contact form
- [x] **Verified live** (2026-11-08): submitted a real order with a file attachment as a
      customer, confirmed it appeared in `/admin/orders`, updated its status to
      "In progress" and set a price from the admin panel, sent messages both ways, and
      confirmed the customer-side page reflected the update after a refresh.
- [x] Fixed a UI bug found during testing: native `<select>` dropdowns (service picker,
      order status, etc.) rendered as white-on-white in some browsers because the page
      never told the browser it's always dark. Added `color-scheme: dark` plus explicit
      `<option>` colors in `globals.css` — fixes every dropdown on the site.
## Phase 4 — Digital products marketplace, cart, checkout, downloads — ✅ DONE & verified live
- [x] `products`, `purchases`, `purchase_items` tables added to `supabase/schema.sql`,
      plus two storage buckets: `product-previews` (public thumbnails) and
      `product-files` (private, gated by a **paid** purchase — never by checkout alone)
- [x] Public `/marketplace` catalogue with client-side search/category filtering, and
      `/marketplace/[slug]` product pages — no login needed to browse
- [x] Per-browser cart (`localStorage`, `src/lib/cart.ts`) — add to cart without an
      account; login is only required at checkout, same pattern as orders
- [x] `/checkout`: shows Mobile Money payment instructions and an optional transaction
      reference field, then creates a `pending_payment` purchase. **No payment gateway
      is wired up yet (that's Phase 6)** — this follows the brief's own rule: "do not
      mark an order as paid based only on a customer clicking a payment button."
- [x] `/dashboard/purchases` + `/dashboard/purchases/[id]` — order history, with secure
      signed download links that only appear once an admin has marked the purchase paid
- [x] `/admin/products` (list/create/edit/delete, with preview-image and file upload)
      and `/admin/purchases` (list + mark paid/cancelled after manually checking the
      payment reference against your own Mobile Money/bank account)
- [x] Cart icon with live item count in the nav; homepage, pricing page and the Digital
      Products division page all point at the real marketplace now
- [ ] **Deferred, not built**: product reviews, discount codes. Both are listed in the
      original brief but are smaller, separable features — revisit after Phase 4 is
      live-tested if still wanted.
- [x] **Verified live** (2026-11-08): created a published test product, confirmed it
      appeared in `/marketplace`, added it to cart, checked out with a fake payment
      reference, confirmed the download was locked on "awaiting confirmation," marked
      the purchase paid from `/admin/purchases`, and confirmed the download unlocked
      on the customer side.
## Phase 5 — AI integrations (scripts, captions, chatbot builder) — ⏳ NOT STARTED
## Phase 6 — Payment integration (Paystack/Flutterwave), notifications — ⏳ NOT STARTED
## Phase 7 — Testing, security hardening, deployment, docs — ⏳ NOT STARTED

## Notes / decisions made
- Chose Next.js over separate React + Express so one free Vercel deployment covers
  both frontend and backend — fewer moving parts for a non-developer to operate.
- Did not create any third-party accounts (Supabase, Paystack, etc.) — those require
  the business owner's own sign-up and credentials.
- Admin page falls back to an unauthenticated view only when Supabase isn't configured
  at all, and says so loudly in the UI; once connected it's fully protected.
- `npm audit` reports 8 moderate advisories, all inside ESLint's dev-only TypeScript
  tooling (not shipped in production, not related to Supabase). Fixing them requires a
  breaking `eslint-config-next` downgrade — left alone intentionally; revisit later.
- Used `src/proxy.ts`, not `middleware.ts` — Next.js 16 renamed the file convention.
