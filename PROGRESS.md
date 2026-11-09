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
## Phase 5 — AI integrations — ✅ DONE (code-complete; scoped down, see below)
The brief lists ten AI use-cases (scripts, captions, business/product descriptions,
marketing copy, chatbot responses, enquiry classification, design brief generation,
digital product drafting, video concepts). Building all ten as separate shallow
features would be worse than a few done well, so this phase covers the ones with the
clearest, most reusable payoff — the rest are listed as deferred below, not silently
dropped.

- [x] `src/lib/ai.ts` — server-only (`import "server-only"` enforces this at build
      time) wrapper around Google's Gemini API (`@google/genai`, model
      `gemini-2.5-flash`). Chosen over Anthropic's API specifically because Gemini's
      free tier needs no card at all, fitting the brief's "launch with zero cedis"
      requirement better than a prepaid-credits provider. `isAiConfigured()` gates
      every AI feature; nothing hardcodes a key — it's read from `GEMINI_API_KEY` only.
- [x] `POST /api/ai/assist` — one endpoint, two server-chosen system prompts
      (`expand-brief`, `product-description`); the client can only pick a task name,
      never supply its own prompt, which closes off prompt-injection-via-request-body.
      Requires a logged-in account (cheap abuse guard, not a security boundary).
  - **Covers**: advertising script / video concept / design brief generation (the
    order-brief expander's prompt adapts to whichever division was selected),
    product descriptions, digital product drafting, and general marketing copy for
    those descriptions.
  - Wired into `/dashboard/orders/new` (expand a quick idea into a full brief) and
    `/admin/products/new` + edit (write a product description from name/category/notes).
    Both buttons are hidden entirely when AI isn't configured — not shown disabled.
- [x] Site-wide AI support chat widget (bubble above the WhatsApp button, every page) — answers
      questions grounded only in this app's own `content.ts` data (services, FAQ);
      instructed not to invent prices or policies, and to hand off anything it can't
      answer to `/contact` or WhatsApp. **Covers**: chatbot responses.
- [x] **Real rule-based fallback** (`src/lib/chatFallback.ts`), not just an error
      message: keyword-overlap matching against the existing FAQ/division content.
      This runs (a) whenever `GEMINI_API_KEY` isn't set — the widget never even
      calls the server in that case — and (b) automatically if a live AI call fails
      or the endpoint's rate limit trips, so the chatbot keeps answering either way.
      This is the brief's own explicit requirement ("provide a rule-based chatbot
      fallback when AI services are unavailable"), not an afterthought.
- [x] Basic abuse guard on the public, unauthenticated chat endpoint: an in-memory
      per-IP rate limit (15 messages / 10 minutes). Noted as a known limitation in
      the code comment — it resets on restart and isn't shared across instances, fine
      for a single small-business deployment, worth revisiting if this ever scales
      behind a load balancer.
- [ ] **Deferred, not built**: a standalone social-media caption generator, a general
      marketing-copy tool decoupled from products, and automatic enquiry
      classification/tagging on the contact form (would add AI latency to a form that
      should stay fast and reliable). All smaller, separable additions — revisit if
      still wanted after this phase is live-tested.
- [ ] **You'll need to**: get a free API key from aistudio.google.com/apikey and add
      it to `.env.local` as `GEMINI_API_KEY` to turn any of this on — everything above
      works (via its fallback) with zero AI configuration too.
- [x] **Verified live** (no AI key — exactly the common case for someone just starting
      out): the "not configured" fallback was fully exercised end-to-end, not just
      inspected in code. Two real bugs surfaced and were fixed:
      1. The chat bubble's position (`bottom-5 left-5`) collided with Next.js's own
         dev-mode indicator badge, which sits in the same corner — moved the widget to
         stack above the WhatsApp button (`bottom-24 right-5`) instead, which also
         keeps every floating control on one side.
      2. Asked "how much does a logo cost?" and got only the generic "not sure" reply
         — the fallback matcher searched FAQs and division *descriptions* but not
         division *offerings* or the actual price list, so a specific product/price
         question like this had nothing to match against. Fixed by having
         `chatFallback.ts` also search `servicePricing` and each division's
         `offerings` array; the same question now correctly answers
         "Logo design: From GH₵100." Re-verified a plain FAQ question
         ("can I get revisions?") still matches correctly too.
- [x] **Verified live against a real Gemini API key** (2026-11-09) — the AI chat path
      specifically (brief expansion and product descriptions weren't retested this
      session since they need a logged-in session, which couldn't be driven from this
      side; same limitation as every Supabase-gated flow in earlier phases). Two real
      issues surfaced and were fixed:
      1. `gemini-3.8-flash` (what the API itself had recommended after `gemini-2.5-flash`
         404'd for new accounts) returned `503 UNAVAILABLE: high demand` — a brand-new
         model still under heavy load, not a bug. Queried `ai.models.list()` for this
         key, tried a few candidates, and switched to `gemini-3.1-flash-lite`, which
         answered correctly in ~2 seconds. If this model ever has the same problem,
         the same `ai.models.list()` check is the way to find a current alternative.
      2. The model naturally writes `**bold**` markdown, which rendered as literal
         asterisks since the chat widget only displays plain text — fixed by adding an
         explicit "plain text only, no markdown" instruction to the system prompt
         rather than adding a markdown renderer.
      Confirmed the final response is genuinely contextual (asked "I run a small
      bakery in Kumasi, what would you recommend?" and got a real, grounded
      recommendation, not a canned answer) and ran clean through curl, a fresh
      browser tab, and the actual chat widget UI.
## Phase 6 — Payment integration — ✅ DONE (code-complete; re-run schema.sql)
The brief said to investigate current Ghana availability/fees before building, not
just pick a name — this is what was actually confirmed, not estimated:

- [x] **Researched on Paystack's and Flutterwave's own pages, not third-party blog
      estimates** (which disagreed with each other by up to 2x on both providers'
      fees). Confirmed from Paystack's live Ghana pricing page: **1.95% per
      transaction** (cards, Mobile Money, bank transfer, local and international),
      **zero** integration fee, **zero** monthly fee, T+1 settlement, GH₵50 minimum
      bank payout (none for Mobile Money payout). Flutterwave's official pricing page
      returned HTTP 403 to automated fetches both times it was tried, and third-party
      estimates for it ranged 1.4%–2.6% with no two sources agreeing — so **Paystack**
      was chosen on confirmed numbers rather than a guess. Also confirmed: test-mode
      API keys need zero business verification (dummy test cards and a test MTN MoMo
      number are provided), so the whole flow could be built and tested for free before
      any real KYC step.
- [x] `transactions` table added to `supabase/schema.sql` — the real audit
      trail/receipt (provider, reference, amount, verified response), separate from
      `purchases.payment_reference` which still covers the Phase 4 manual flow. It has
      **no insert/update policy for any logged-in role** — only server code using the
      Supabase service-role key can write to it, so a transaction's status can only
      ever reflect what Paystack actually confirmed, never a hand-edited row.
- [x] `src/lib/paystack.ts` — plain `fetch()` calls (no SDK needed for two REST
      endpoints), covering: initialize transaction, verify transaction, webhook
      signature verification (HMAC SHA512 per Paystack's documented algorithm,
      constant-time comparison, 300-second replay tolerance), and a single
      `finalizeTransactionIfPaid()` used by both the checkout-callback page and the
      webhook handler — whichever fires first confirms the payment, the other is a
      safe no-op. **Always re-verifies with Paystack's API and checks the amount
      matches** before marking anything paid — never trusts the client redirect or
      the webhook payload's claims alone.
- [x] `/checkout` now offers a real "Pay with Paystack" button when configured,
      alongside a still-available "pay via Mobile Money directly" manual option for
      customers who prefer it; falls back to Phase 4's manual-only flow entirely when
      Paystack isn't configured — zero regression either way.
- [x] Customer (`/dashboard/purchases/[id]`) and admin (`/admin/purchases/[id]`) pages
      now show the real transaction/receipt info (provider, reference, status, paid
      date) when one exists.
- [ ] **Deferred, not built**: refund processing through the app, and automated email
      receipts/notifications. Refunds: process them in Paystack's own dashboard, then
      mark the transaction `refunded` by hand (the schema already allows that status) —
      a full refund-API integration is a separable addition, not core to taking
      payments correctly. Notifications: the brief's Phase 6 also mentions these;
      email sending needs its own provider decision and is being treated as its own
      small phase rather than bolted onto this one.
- [ ] **You'll need to**: re-run the updated `supabase/schema.sql`, create a free
      Paystack account, and add `PAYSTACK_SECRET_KEY` + `PAYSTACK_WEBHOOK_SECRET` +
      `SUPABASE_SERVICE_ROLE_KEY` to `.env.local` — see README for exact steps.
- [x] **Verified live** (2026-11-09) against a real Paystack test account: real card
      payment (`4084 0840 8408 4081`) through Paystack's actual hosted checkout,
      redirected back to `/checkout/callback`, verified server-side, purchase marked
      `paid`, download unlocked — confirmed on the purchase page ("Paid" badge,
      working Download button, real reference + timestamp from Paystack).
      One real bug surfaced: forgot to remind the user to re-run `schema.sql` after
      adding the Paystack keys, so the `transactions` insert failed with a generic
      500 (the table didn't exist yet). Added a `console.error` for that failure path
      so it's diagnosable immediately next time, and the schema re-run fixed it.
      Webhook not yet tested (needs a public URL via ngrok or similar — the
      callback-page verification already covers the core flow on its own).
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
- Built Phase 5's AI layer against the Anthropic API first, then switched it to
  Google's Gemini API (`@google/genai`) when the user hit Anthropic's prepaid-credit
  requirement and asked about alternatives. Gemini's free tier needs no card, which
  fits the "zero cedis to launch" goal directly — a cleaner fit than paying up front
  for a feature that already has a full no-AI fallback. If Gemini's free-tier limits
  (rate limits, not unlimited) ever become a problem, Anthropic remains a drop-in
  swap — the app only touches Gemini through `src/lib/ai.ts`.
- `SUPABASE_SERVICE_ROLE_KEY` was deliberately left out of `.env.example` during
  Phase 2 (nothing used it yet, and it's the most dangerous key in the whole app —
  full read/write, bypasses every RLS policy). Phase 6 brought it back because payment
  confirmation genuinely needs it: the checkout-callback page and webhook both run
  with no customer session to authenticate against, so there's no other correct way
  for them to write a `paid` status. It's used in exactly two places
  (`src/lib/supabase/serviceClient.ts`, consumed only by `src/lib/paystack.ts`) and
  nowhere else — never reach for it as a shortcut around RLS elsewhere.
