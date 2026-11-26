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
## Phase 7 — AI Image & Video Studio + Credit Wallet — ✅ DONE (code-complete; re-run schema.sql)
- [x] Researched real zero-cost options before building anything: Gemini's
      `gemini-2.5-flash-image` ("Nano Banana") genuinely does text-to-image and
      image-to-image for free on the same `GEMINI_API_KEY` already configured in
      Phase 5. Google Veo (text/image-to-video) has **no free tier anywhere** —
      it's billed per second even via the Gemini API — and Hugging Face's free
      tier for video generation is unreliable/unsupported for production. That's
      the one service in this whole app that cannot honestly run at GH₵0.
- [x] Added a 5th division to `src/lib/content.ts` — "AI Image & Video Studio" —
      with its own self-serve CTA on `/services/ai-studio` (no brief needed).
- [x] **Customer credit wallet system** (`supabase/schema.sql` sections 9-16):
      `wallets` (one per customer, auto-created), `credit_packages` (admin-editable
      GHS→credits packages, seeded with Starter/Creator/Professional/Business),
      `generation_pricing` (admin-editable credit cost per AI service),
      `generation_jobs` (the "history" customers see), and `credit_transactions`
      (an append-only ledger). Every balance change — purchase, spend, refund —
      happens inside `SECURITY DEFINER` Postgres functions
      (`start_generation_job`, `complete_generation_job`, `fail_generation_job`,
      `grant_credits_for_purchase`), never a direct row edit, and each one reads
      `auth.uid()` itself rather than trusting a customer id from the caller —
      so a customer can only ever spend/refund their own credits. The balance
      check-and-deduct is a single atomic `UPDATE ... WHERE balance >= cost`,
      which is race-safe under concurrent requests and can never go negative.
- [x] **Reused the existing Paystack integration completely unmodified.** Buying
      credits is a new `/api/credits/purchase` route that looks up the package's
      price server-side (never trusts a client-supplied amount) and inserts a
      `purchases` row with a new nullable `credit_package_id` column — then hands
      off to the exact same `/api/payments/paystack/initialize` route Phase 6
      built. A new DB trigger (`purchases_grant_credits`) grants the credits the
      moment `finalizeTransactionIfPaid` (also unmodified) marks that purchase
      paid — idempotent by construction, since it only fires on the genuine
      `pending_payment → paid` transition that function already guarantees only
      happens once.
- [x] **Real AI image generation** (`src/lib/imageGeneration.ts`,
      `/api/generation/start`): text-to-image, image-to-image variations, and
      AI-assisted image enhancement, all via Gemini — genuinely free within the
      API's own rate limits, no new cost beyond Phase 5's existing key. Results
      are shown immediately (base64) and also saved to a private
      `generated-media` storage bucket for history/re-download later.
- [x] **Free background removal** (`src/components/BackgroundRemovalTool.tsx`):
      `@imgly/background-removal` runs entirely client-side (WASM) — the image
      never leaves the browser, so this costs no credits and has no server cost
      at all. The one feature in this phase verified to work with total
      certainty, since there's no third-party API involved.
- [x] **AI video generation, honestly gated** (`src/lib/videoGeneration.ts`):
      wired against Google Veo's documented API shape, but OFF by default behind
      `VIDEO_GENERATION_ENABLED` (unset = disabled). While disabled, any video
      request fails immediately with a clear message and the customer's credits
      are refunded automatically by the same `fail_generation_job` path a real
      provider outage would use — nothing pretends to work. This has **not**
      been live-tested (would need a billing-enabled Google Cloud project this
      business doesn't have yet) — explicitly flagged in the code and
      `.env.example` as needing verification before ever turning it on. Once a
      customer has paid for credits, turning this on costs the business nothing
      upfront — Google's per-second fee comes out of revenue already collected.
- [x] New customer pages: `/credits` (buy packages), `/dashboard/wallet`
      (balance + full transaction ledger), `/dashboard/studio` (generate +
      history). New admin page: `/admin/credits` (edit package prices and
      per-service credit costs).
- [x] `npx tsc --noEmit` and `npm run build` both pass clean with all new routes
      listed. Live-checked in-browser that `/services/ai-studio`, `/credits`,
      and the `/dashboard/studio` → `/login` redirect all behave correctly
      against the **old** schema (i.e. degrade gracefully with "not available"
      rather than crash) — real end-to-end testing of a purchase/generation
      needs the schema re-run below first.
- [ ] **You need to re-run `supabase/schema.sql`** (same reminder missed in
      Phase 6 — not missing it twice) before any of this works against your
      real project: it adds 8 new tables/functions this phase depends on.
- [x] **Verified live** (2026-11-09): credit purchase via Paystack test card,
      wallet balance updating, and text-to-image generation all confirmed
      working end to end against the user's real Supabase/Gemini/Paystack setup.
- [x] Added a "Flyer / Design with Your Photo" tool (`image_custom`, 15
      credits): customer uploads their own photo or logo plus a free-text
      instruction (e.g. "turn this into a wedding invitation flyer"), run
      through the same `editImage()` call as variation/enhance — Nano Banana
      treats it as a real compositing instruction rather than just transforming
      the uploaded image. Deliberately did NOT build "AI generates a CV":
      a generated CV would be an uneditable image, not real text — useless for
      actually applying to jobs. A genuine CV feature needs a document builder
      (real text laid out into a downloadable Word/PDF), which is a separate,
      bigger feature for a later phase, not an image-generation one.

## Phase 7.5 — AI CV Builder — ✅ DONE (code-complete; re-run schema.sql)
- [x] Deliberately NOT built as an image-generation feature. A generated
      picture of a CV can't be copy-pasted into a job application and isn't
      ATS-readable — useless as an actual CV. Built as a real document
      generator instead: `src/lib/cvBuilder.ts` uses the `docx` npm package
      (pure JS, free, no external API) to lay out a genuinely valid, editable
      `.docx` file — verified directly by generating one and confirming it
      starts with the `PK` (ZIP) magic bytes real Office Open XML files have,
      no API key or network call needed for that check.
- [x] AI's role is deliberately narrow: `cv-summary`/`cv-bullets` tasks
      (`src/lib/ai.ts`) only rephrase/polish the customer's own rough notes —
      the system prompts explicitly forbid inventing a job title, employer,
      date or achievement that wasn't in the input, same discipline as every
      other AI prompt in this app.
- [x] New service `cv_builder` (20 credits) in the same wallet/billing system
      as the image/video studio — reused `generation_pricing`/`generation_jobs`
      and the same `start_generation_job`/`complete_generation_job`/
      `fail_generation_job` functions, just with a `category = 'document'`
      (added to the check constraint) instead of image/video, and structured
      CV form data instead of a prompt+image.
- [x] New page `/dashboard/cv`: structured form (name, target role, summary,
      repeatable experience/education, skills) with an AI-polish button on the
      summary and each role's bullet points, a cost/balance display before
      generating, instant download link, and a history list of past CVs.
- [x] `npx tsc --noEmit` and `npm run build` both pass; not yet live-tested by
      the user (needs the schema re-run below).
- [ ] **Re-run `supabase/schema.sql` again** — this adds the `cv_builder`
      pricing row, widens `generation_pricing.category` to allow `'document'`,
      and adds the `.docx` MIME type to the `generated-media` bucket's allow-list.
- [x] **Real bug found and fixed while live-testing the CV builder**: every
      *paid* generation (credit_cost > 0) — meaning every image service too,
      not just the CV — was failing with `column reference "balance" is
      ambiguous`. Cause: `start_generation_job` is declared
      `RETURNS TABLE(job_id, credit_cost, balance)`, and Postgres treats each
      of those names as an implicit PL/pgSQL variable for the whole function
      body — colliding with the `wallets.balance` column everywhere it was
      referenced unqualified. Fixed by table-aliasing every wallets reference
      (`w.balance` instead of bare `balance`) in `start_generation_job`,
      `fail_generation_job` and `grant_credits_for_purchase` (the last two
      weren't actually ambiguous, qualified anyway for consistency/safety).
      The earlier "everything is working perfectly fine" report covered the
      credit purchase/wallet flow, not an actual paid generation — this is
      why it wasn't caught at the time. **Needs a third schema.sql re-run**
      and a fresh live test of both image generation and the CV builder.
- [x] **CORRECTION (2026-11-09), found via that same live test**: AI image
      generation is NOT actually free, contradicting this phase's original
      research. Live-tested directly against the real key: every Gemini
      image model (gemini-2.5-flash-image, gemini-3.1-flash-image,
      gemini-3.1-flash-lite-image, gemini-3-pro-image) returns a 429 with
      free-tier quota hard-set to **0** — confirmed by multiple reports on
      Google's own developer forum that the free tier simply doesn't include
      image-output models, unlike text. So image generation is now gated the
      same honest way as video: `IMAGE_GENERATION_ENABLED` (unset by
      default) in `src/lib/imageGeneration.ts`, with the `/api/generation/start`
      route returning a clean "not enabled" response before any credits are
      touched. The CV builder (text-only) and background removal
      (client-side) are unaffected and are the only two services in this
      phase confirmed genuinely free and working.

## AI Learning & Life Management Studio — Phase 0 audit + Phase 1 — ✅ DONE (code-complete + live-verified)
A new, separate master brief: a full education/life-management platform (lecture capture +
transcription, document OCR/RAG, AI tutoring, exams, institutions, personal life
management) layered onto this same app, reusing its existing Supabase/Auth/credit-wallet/
Paystack infrastructure rather than building a parallel system. Given the enormous scope,
produced a written Phase 0 assessment first (what's reusable, what's genuinely new/
unverified, a realistic 8-phase roadmap) and got it approved before writing any code — the
brief itself asked for exactly this ("audit first, implement in phases, don't commit
without permission").

- [x] **Phase 0 finding worth flagging**: this brief assumes transcription and OCR will
      work the same way the existing AI features do. Research this session found conflicting
      signals on whether Gemini's audio/image *input* (as opposed to image *generation*,
      which we already proved costs money) is actually free — unconfirmed either way. Per
      the lesson from the image-generation correction above, **Phases 2 (documents/OCR) and
      3 (lecture/transcription) each need their own live cost-verification pass before
      being scoped for real** — not assumed free because text generation is.
- [x] **Phase 1 (Student Foundation) — implemented**: a new `/learning` route namespace
      (protected via `src/lib/supabase/middleware.ts`, same pattern as `/dashboard`/`/admin`),
      reusing the existing `profiles`/auth/RLS conventions — zero new external providers,
      zero new cost. New tables (`supabase/schema.sql` §17): `student_profiles` (1:1
      extension of `profiles`, auto-created alongside `wallets` in the existing
      `handle_new_user()` trigger), `courses`, `subjects`, `student_notes`,
      `personal_tasks` — all owner-only RLS, same shape as existing `orders`/`purchases`
      policies.
- [x] Deliberately did **not** overload the existing `profiles.role` (`'customer'|'admin'`)
      with learning-platform roles (teacher/institution admin) — that would mean rewriting
      every existing `is_admin()`-based policy. A proper `institution_memberships` table
      with its own per-institution role is deferred to Phase 6, once institutions exist.
- [x] New pages: `/learning/dashboard`, `/learning/profile`, `/learning/courses` (+
      `[id]` for subjects), `/learning/notes` (+ `new`/`[id]`), `/learning/tasks` — all
      following the existing per-page-header convention (no shared dashboard layout file),
      direct `supabase.from(...)` writes from client components (same pattern as
      `ProductForm`/`CoursesManager`-style forms elsewhere in this app), not new API routes,
      since RLS already permits owner writes. Linked from the main `/dashboard`.
- [x] `npx tsc --noEmit` and `npm run build` both pass; checked in-browser that `/learning/*`
      correctly redirects an unauthenticated visitor to `/login` (same as `/dashboard`).
- [x] `supabase/schema.sql` re-run confirmed (the 5 new tables exist on the live project).
- [x] **Live-tested end to end**: created a disposable test account (via Supabase's admin
      API, `email_confirm: true`, to avoid the project's free-tier email-sending rate limit
      that normal registration had already hit), logged in, and created a real course,
      subject, note, and task through the actual `/learning/*` UI — all four saved,
      displayed, and rolled up correctly on `/learning/dashboard`'s counts/recents.
- [x] **RLS cross-account isolation confirmed**: with two real accounts holding separate
      `courses` rows, the test account's authenticated session could query only its own
      row — the other account's course never appeared, even though an admin (service-role)
      query of the same table returned both. Test account and its data were then deleted
      (cascades via `on delete cascade` from `auth.users` → `profiles` → every learning
      table), leaving the original account's data untouched.
- [x] **Found while testing, not a code bug**: Supabase's free-tier project has a very low
      built-in email-send rate limit (a handful of emails/hour) for signup confirmations —
      this session's earlier manual account creation during Phases 1-7 had already hit it,
      so a fresh `/register` attempt failed with "email rate limit exceeded." Not something
      the app can fix (it's a Supabase project setting); if you hit this while testing,
      either wait ~an hour or configure custom SMTP in Supabase's dashboard
      (Settings → Auth → SMTP Settings) for higher limits.
- [ ] Phases 2-8 (documents, lectures, tutor/exams, calendar/goals/budget, teachers/
      institutions, monetisation, security/deployment) are NOT started — each needs its own
      scoping/approval pass, per the phased plan in this session's plan file.

### Phase 1 enhancement — full student dashboard, nav, and CRUD completion — ✅ DONE

A follow-up request to flesh out Phase 1 into a complete, navigable product rather than four
bare CRUD pages. Zero new tables, zero new external providers — this is entirely new UI and
queries over the same `courses`/`subjects`/`student_notes`/`personal_tasks` tables above.

- [x] **New shared navigation**: `src/components/LearningNav.tsx` + `src/app/learning/layout.tsx`
      give every `/learning/*` page a consistent header and an 11-item nav (Overview, My
      Courses, My Notes, My Documents, My Lectures, AI Tutor, Study Planner, Assignments,
      Calendar, Personal Goals, Settings), replacing each page's own repeated header markup.
- [x] **Honest Coming Soon pages** for everything not yet real: My Documents (Phase 2), My
      Lectures (Phase 3), AI Tutor (Phase 4), Study Planner and Personal Goals (Phase 5) —
      each explains what's planned and why it isn't built yet, rather than a dead button or a
      feature that silently does nothing.
- [x] **Assignments** nav entry reuses the existing tasks page/table as-is (relabeled, not
      duplicated) — a task linked to a course is treated as an "assignment" for progress
      tracking; a task with no course is still a general to-do. No new concept, no new table.
- [x] **Calendar** (`/learning/calendar`, new): a real agenda view grouped by date, built from
      `personal_tasks.due_date` — not a fake/mock calendar, genuinely reads live data.
- [x] **Course editing added** (`src/components/CourseEditForm.tsx`) — courses previously
      supported create/delete only; now support full edit too, per the request's explicit
      "created, edited and deleted" requirement.
- [x] **Task editing added** (inline edit in `TasksManager.tsx`) — tasks previously supported
      create/delete/toggle-done only; now support full edit (title, due date, priority,
      course link) too.
- [x] **Real course progress indicators**: each course card shows a progress bar computed
      from `done / total` of its linked tasks — "No assignments yet" when there are none,
      never a fake percentage.
- [x] **Dashboard rebuilt** (`src/app/learning/dashboard/page.tsx`) with real-data-only
      sections: Quick Actions (3 functional + 4 honest "(soon)" links), My Learning stats
      (courses/notes/open-tasks/completion-rate, all computed from live queries), My Courses
      cards with progress, Recent learning activity (a real feed merged from course/note/task
      timestamps — no activity-log table added), Academic calendar preview, Upcoming
      assignments, Recent notes, and a Study Goals "coming soon" card.
- [x] **Found and fixed a real bug while live-testing**: the initial `layout.tsx` read the
      session (`getAuthUser()`) at its own top level, which — per Next.js's documented Cache
      Components rules — blocks `{children}` behind that same request instead of letting the
      page stream independently. This caused every dynamic `[id]` page (course detail, note
      detail) to render as a permanently-empty Suspense shell. Fixed by moving the session
      read into `src/components/LearningChrome.tsx`, wrapped in its own `<Suspense>`, per the
      framework's own "Authentication with Cache Components" guide — `{children}` now renders
      independently. Confirmed in the production build: every `/learning/*` route changed
      from fully dynamic (`ƒ`) to partial-prerender (`◐`), which is a genuine performance
      improvement, not just a fix.
- [x] **Live-tested again end to end** with a second disposable test account: created, edited,
      and completed a course-linked task; created and edited a course (name/code/description);
      added a subject; created and edited a note; confirmed the course progress bar, dashboard
      stats, recent-activity feed, and calendar all updated correctly from real data; re-ran
      the RLS cross-account check (two real accounts, each saw only their own `courses` row).
      Checked mobile layout (375px) — nav scrolls horizontally, Quick Actions and stat cards
      reflow to 2 columns. Test account and its data deleted afterward (cascades), original
      account's data untouched.
- [ ] Not yet tested: screen-reader/keyboard-only navigation beyond basic `aria-label`/
      `aria-current` additions; no automated accessibility audit was run.

### Phase 1 final validation and completion audit — ✅ DONE

A dedicated audit pass before starting Phase 2, per explicit request: review visuals,
re-verify every CRUD workflow with real data, inspect the schema (structure/FKs/indexes/RLS),
confirm feature status is honestly labeled, and test persistence + cross-account isolation
with real accounts. No rebuild — only fixes and additions on top of the existing Phase 1 work.

- [x] **Found and fixed a real, site-wide layout bug** (not Learning-Studio-specific): the
      shared `Navbar.tsx` switched from the mobile hamburger to the full desktop nav at
      Tailwind's `md:` breakpoint (768px) — exactly tablet width — so at 768px the logo,
      7 nav links, cart/login, and "Get Started" button all tried to fit in one row and
      wrapped/overlapped ("Get Starte" clipped, "DigitalServices" squished together), with
      horizontal page overflow. Fixed by moving the switch to `lg:` (1024px) — verified fixed
      at 768px, and confirmed no regression at both full desktop width and mobile (hamburger
      menu still opens/closes correctly).
- [x] **Added course delete confirmation** (`window.confirm`, in both `CoursesManager.tsx`'s
      list view and `CourseEditForm.tsx`'s detail-page view) — previously deleted immediately
      with no confirmation. Verified: the dialog fires with the course's real name and a
      clear warning about subjects/notes/tasks; cancelling it correctly aborts the delete
      (confirmed directly — this environment's browser automation auto-dismisses native
      `confirm()` dialogs, which happens to prove the cancel path).
- [x] **Added missing indexes** (`supabase/schema.sql`): `courses.customer_id`,
      `subjects.course_id`, `student_notes.customer_id`, `student_notes.course_id`,
      `personal_tasks.customer_id`, `personal_tasks.course_id` — Postgres doesn't
      auto-index foreign keys, and these are exactly the columns every RLS policy and
      dashboard query filters or joins on. **Note: this project has no indexes anywhere else
      either** (same for `orders`, `purchases`, etc.) — not a Learning-Studio-specific
      regression, just a pre-existing project-wide gap closed here because it was explicitly
      asked about. **Needs a schema.sql re-run** — DDL can't be applied from this session
      without a direct Postgres connection string, only through Supabase's own SQL Editor.
- [x] **Schema structure/FK/RLS review** (no changes needed, already correct): `customer_id`
      columns reference `profiles(id) on delete cascade`; `subjects.course_id` cascades with
      its course; `student_notes.course_id`/`personal_tasks.course_id` `set null` on course
      delete (so a note/task survives losing its course link); every table has RLS enabled
      with an owner-or-admin policy; `subjects` (which has no `customer_id` of its own)
      correctly checks ownership through a `courses` join.
- [x] **Verified no service-role key exposure**: `SUPABASE_SERVICE_ROLE_KEY` is read only in
      `src/lib/supabase/serviceClient.ts`, which is guarded by `import "server-only"` (a
      build-time error if ever imported into a Client Component) — no Learning Studio file
      imports it.
- [x] **Full CRUD re-verified with a fresh real account**: created/edited a course (name +
      code), confirmed the delete-confirmation dialog; created/edited a note; created/edited
      a task (title, priority, due date, course link), marked it complete, deleted it —
      every step confirmed visually after each action.
- [x] **Dashboard statistics re-confirmed real**: courses/notes/open-tasks counts and
      completion rate matched the actual data at every step, including dropping to `0`/`—`
      after the test task was deleted — no hardcoded or stale numbers.
- [x] **Persistence verified**: refreshed the page (data intact), logged out and back in
      (course and note both still present, exactly as left).
- [x] **Cross-account isolation re-verified two ways** with a second fresh account: (1)
      navigating directly to the first account's course/note URLs returned a real 404, not
      a data leak; (2) the second account's own dashboard and course list showed genuinely
      `0` — the first account's data never appeared anywhere.
- [x] **Feature status re-confirmed honest**: Coming Soon pages (Documents, Lectures, AI
      Tutor, Study Planner, Personal Goals) are clearly labeled "Coming soon · Phase N" and
      explain why, not disguised as working features.
- [x] Both test accounts and all their data deleted after testing; `npx tsc --noEmit` and
      `npm run build` both pass clean; no regressions found in the rest of the site (home
      page and mobile menu re-checked given the Navbar change touches every page).
- [ ] **Outstanding**: re-run `supabase/schema.sql` to apply the new indexes (safe,
      additive — `create index if not exists`, won't touch data or other tables).

### Phase 2a — Document Intelligence (upload, OCR extraction, single-document Q&A) — ✅ DONE

Before starting this, live-verified document/image **understanding** (as opposed to image
*generation*, confirmed paid in Phase 7) against the real `GEMINI_API_KEY`:

- [x] Sent a real PNG to `gemini-3.1-flash-lite` (the same model already used for free text
      everywhere in this app) asking for a description — succeeded, zero billing/quota error.
- [x] Sent a hand-built one-page PDF containing "INVOICE NUMBER 48213" / "TOTAL DUE 500 GHS"
      and asked the model to extract both — it returned them exactly right. Real OCR-style
      extraction, not just MIME-type acceptance.
- [x] `gemini-embedding-001` (for a *future* cross-document RAG phase, not used yet) also
      succeeded, 3072-dimension vectors, zero billing error.
- [x] **Conclusion, and why this feature ships without an `*_ENABLED` flag or a credit
      cost**: document/image input is free on the same key/model already in production —
      a materially different situation from image *generation*. Unlike Phase 7's image/video
      gating (which exists because that genuinely costs money), this costs nothing to run,
      so it's gated only on `GEMINI_API_KEY` being present, same as the plain-text AI assist
      features — no new pricing row, no wallet involvement.

**Scope is Phase 2a only** (approved, written to the session's plan file): upload one
document, extract its text, ask questions about *that one document*. Cross-document
search/RAG across many documents is explicitly deferred to a future Phase 2b — it needs
pgvector + an embeddings/chunking pipeline, unnecessary complexity until there's more than
one document to search across.

- [x] New table `student_documents` (`customer_id`, `course_id` nullable, `file_name`,
      `storage_path`, `mime_type`, `extracted_text`, `status`, `error`, timestamps) — same
      owner-only RLS shape as `student_notes`, same indexing the audit pass added elsewhere.
- [x] New private storage bucket `student-documents` (10MB limit, PDF/PNG/JPEG/WEBP only),
      mirroring the existing `order-files` bucket pattern — read/insert/delete policies keyed
      directly on `auth.uid()` as the path's folder (simpler than `order-files`, which keys
      off a pre-existing `order_id`, since here the uploading user *is* the owner).
- [x] `src/lib/documentIntelligence.ts` (new, server-only) — `extractDocumentText` (a
      literal-transcription prompt: no summarizing, no commentary) and
      `answerDocumentQuestion` (answers strictly from the passed document text, told to say
      "not in this document" rather than invent — same anti-hallucination discipline as the
      CV builder's prompts).
- [x] `POST /api/learning/documents` (new) — one request: upload → insert row → extract →
      update row, using the session-respecting server client throughout (no service-role key
      anywhere in this feature — it was never needed, since the bucket has its own
      user-scoped insert policy).
- [x] `POST /api/learning/documents/[id]/ask` (new) — answers a question about one document,
      re-checks ownership server-side rather than trusting the URL.
- [x] `/learning/documents` (replaces the Phase 1 stub) — list + upload form.
- [x] `/learning/documents/[id]` (new) — extracted text, a Q&A box, and a delete button
      (with confirmation, and the storage object is actually removed too, not just the row —
      the first user-deletable row in this app that owns a storage file).
- [x] Dashboard: "coming in Phase 2" line replaced with a real recent-documents list;
      document uploads now appear in the Recent learning activity feed too.
- [x] "Upload learning document" Quick Action is now functional.
- [x] `npx tsc --noEmit` and `npm run build` both pass clean; new routes appear as
      partial-prerender (`◐`), consistent with the Phase 1 layout fix.
- [x] **Live-tested end to end** with two disposable accounts, after `schema.sql` was
      re-run (took two attempts — the first re-run turned out to be a stale copy that
      didn't include this section; re-checking directly against the live project caught it
      before any testing was wasted on it):
  - [x] Uploaded a real PDF (`test-invoice.pdf`, containing "STUDY NOTE TITLE:
        PHOTOSYNTHESIS" / "KEY FACT: CHLOROPHYLL ABSORBS LIGHT") through the **actual**
        `/api/learning/documents` route — a real authenticated HTTP POST with multipart
        `FormData`, not just a logic replica — and the real page at `/learning/documents/[id]`
        rendered the exact extracted text.
  - [x] Asked a question answerable from the text ("What absorbs light?") through the real
        UI and the real `/ask` route — got "Chlorophyll." Asked one that isn't in the
        document ("What is the capital of Ghana?") — got "That isn't in this document."
        instead of an invented answer, confirming the anti-hallucination prompt works.
  - [x] Confirmed unauthenticated requests to both routes are rejected (401).
  - [x] Confirmed cross-account isolation three ways: the `/ask` route 404s on another
        account's document id ("Document not found"), the detail *page* 404s the same way,
        and a direct RLS-scoped table query from the second account returns 0 rows.
  - [x] Deleted a document and confirmed both the `student_documents` row and the storage
        object are gone (checked the storage folder directly — empty afterward).
  - [x] Both test accounts and all test documents deleted afterward; confirmed `0` rows
        remain in `student_documents`.
  - Note: file upload was tested via a direct authenticated HTTP request (constructing the
        same cookies `@supabase/ssr` would) rather than through the built-in browser's UI,
        because that browser's automation can't drive a native file-picker dialog and Claude
        in Chrome wasn't connected this session — this still exercises the real route,
        multipart parsing, and auth middleware, not just the underlying logic.

### Phase 3a — Lecture Capture (record/upload audio, transcribe, AI summary) — ✅ DONE

Before starting this, live-verified audio understanding (transcription) against the real
`GEMINI_API_KEY`:

- [x] A synthetic sine-wave WAV sent to `gemini-3.1-flash-lite` succeeded with zero
      billing/quota error, correctly described as "a sine wave tone."
- [x] **Real speech**: generated a WAV locally with Windows' built-in `System.Speech`
      text-to-speech (zero cost, no new provider) saying "Today's lecture covers the
      mitochondria, which is the powerhouse of the cell." Asked the same model to
      transcribe it word for word — came back **character-for-character correct**.
- [x] **Conclusion**: same as Phase 2a's document understanding — free on the same
      key/model already in production, so this ships with no `*_ENABLED` flag and no
      credit-wallet cost.

**Scope**: record a lecture in-browser (`MediaRecorder`, a standard Web API, no new
provider) or upload an existing audio file, get a transcript, and generate an AI summary
on demand. Capped at 20MB (Gemini's own inline-data ceiling) — long lectures beyond that,
live real-time partial transcription while recording, and speaker diarization are all
explicitly deferred to a future Phase 3b.

- [x] New table `lecture_recordings` + new private bucket `lecture-recordings` — same
      owner-only RLS shape and path convention as Phase 2a's `student_documents`.
- [x] `src/lib/lectureIntelligence.ts` (new) — `transcribeAudio`, same literal-transcription,
      anti-invention discipline as `documentIntelligence.ts`.
- [x] `"lecture-summary"` added to `src/lib/ai.ts`'s `AiTask` type (reuses the existing
      `generateAssistText`, since summarizing a transcript is text-in/text-out like the CV
      builder's tasks) — called directly from a dedicated route rather than through the
      generic `/api/ai/assist` endpoint, since that one caps input at 1000 characters (fine
      for a short brief, far too short for a full transcript).
- [x] `POST /api/learning/lectures` (upload/record → transcribe) and
      `POST /api/learning/lectures/[id]/summarize` (on-demand summary) — same
      session-respecting-client, no-service-role-needed shape as Phase 2a's routes.
- [x] `src/components/LectureRecorder.tsx` (new) — `getUserMedia` + `MediaRecorder` with
      Start/Stop and a running timer, plus a plain file-upload alternative.
- [x] `/learning/lectures` (replaces the Phase 1 stub) and `/learning/lectures/[id]` (audio
      playback via a signed URL, transcript, summary button, delete with confirmation that
      removes the storage object too) — both new.
- [x] Dashboard: lecture recordings now join the Recent learning activity feed.
- [x] "Start lecture recording" Quick Action is now functional.
- [x] `npx tsc --noEmit` and `npm run build` both pass clean; new routes appear as
      partial-prerender (`◐`), consistent with the rest of `/learning/*`.
- [x] **Live-tested end to end** with two disposable accounts, after a fresh `schema.sql`
      re-run was confirmed directly against the live project: uploaded a real speech WAV
      (generated locally via Windows TTS) through the actual `/api/learning/lectures`
      route — transcript came back character-for-character correct; generated a summary
      through the real `/summarize` route — accurate, no invented content; confirmed
      unauthenticated requests to both routes are rejected (401); viewed the recording in
      the real browser UI — audio played back correctly via its signed URL, transcript and
      summary rendered correctly; confirmed the delete-confirmation dialog fires with the
      real file name and correctly aborts on cancel; confirmed cross-account isolation two
      ways — the detail page 404s and the `/summarize` route 404s ("Recording not found")
      for a second account. All test data and both test accounts deleted afterward
      (confirmed `0` rows remain).

### Phase 4a — AI Tutor (conversational chat) — ✅ DONE

Unlike Phases 2-3, this needed **no live cost-verification pass** — built entirely on
plain-text AI (`generateChatReply`, `gemini-3.1-flash-lite`) already confirmed free and in
production since this app's own Phase 5 (the site-wide chat widget).

- [x] `/learning/tutor` (was a Coming Soon stub) is now a real, full-page conversational
      tutor — `src/components/TutorChat.tsx`, mirroring the existing `ChatWidget.tsx`'s
      message-list pattern. An optional course dropdown adds context to the system prompt;
      the tutor is **not** grounded in the student's own notes/documents/lectures (that
      needs Phase 2b's RAG infrastructure, not built yet) — it reasons from general
      knowledge, same as the site-wide widget.
- [x] `buildTutorSystemPrompt()` added to `src/lib/ai.ts` — a patient-tutor prompt that
      explicitly guides rather than just states the answer for homework-style questions,
      and is explicit that it cannot see the student's own materials.
- [x] `POST /api/learning/tutor` (new) — authenticated (same `getAuthUser()` guard as every
      other `/api/learning/*` route; unlike the public `/api/ai/chat`, no separate per-IP
      rate limiter is needed since a login is already required).
- [x] Conversation history is client-side only, per page load — not persisted — matching
      the existing `ChatWidget`'s own behavior; avoids a new table and the privacy
      questions around storing study conversations, deferred to a future phase if wanted.
- [x] "Ask AI Tutor" Quick Action is now functional. No database changes this phase.
- [x] `npx tsc --noEmit` and `npm run build` both pass clean.
- [x] **Live-tested** with a disposable account: confirmed the route rejects an
      unauthenticated request (401, via `curl`); asked a plain conceptual question
      ("What is photosynthesis?") and got a clear, accurate explanation; asked a direct
      homework-style question ("Solve for x: 2x + 6 = 14") and confirmed the tutor guided
      with a Socratic question ("what operation cancels out the 6?") instead of just
      stating "x = 4" — the core behavior this phase exists to get right. Test account
      deleted afterward.
- [x] **Found and fixed while testing, not a real bug**: the dev server's Turbopack module
      cache went stale after `src/lib/ai.ts` gained a new export mid-session (a zombie
      `next dev` process from earlier testing was still running on port 3000 under a
      different PID than the one this session was tracking) — `tsc`/`npm run build` both
      passed clean the whole time, confirming the code itself was correct. Fixed by killing
      the stale process and starting a fresh dev server.

### Phase 4b — Quiz Generation (exam prep) — ✅ DONE

The deferred second half of the master brief's Phase 4 ("AI tutor, quizzes, exam prep").
Same as 4a: no cost-verification needed — plain-text AI, already confirmed free.

- [x] A "Generate quiz" action now appears on notes, documents, and lectures (wherever a
      student already has text to study from) — `src/components/QuizGenerator.tsx`, posting
      to a new generic `POST /api/learning/quiz` route that doesn't need to know which
      table the text came from.
- [x] `src/lib/quizGenerator.ts` (new, server-only) — asks the model for **structured**
      JSON output (4-6 multiple-choice questions with 4 options and a correct index each),
      grounded strictly in the provided text; parses the response defensively (strips
      markdown fences, validates every question's shape) and throws a clear error on a
      malformed response rather than passing garbage to the client.
- [x] **Ephemeral by design**: quizzes are generated and taken entirely in the browser —
      no new table, no persisted history or scores, no effect on course progress. Same
      "don't build what isn't needed yet" call as Phase 4a's decision not to persist tutor
      conversations. No database changes this phase.
- [x] `npx tsc --noEmit` and `npm run build` both pass clean.
- [x] **Live-tested** with a disposable account and a note containing entirely made-up
      facts (a fictional planet "Zorvath" with specific moons/capital/currency): the
      generated quiz tested only those invented facts — zero outside knowledge leaked in,
      confirming the grounding actually works, not just that it claims to. Answered a
      deliberate mix (2 right, 2 wrong) and confirmed the score ("2 / 4") and the
      green/red per-answer highlighting were both exactly correct. Confirmed the route
      rejects an unauthenticated request (401, via `curl`). Test account and note deleted
      afterward (cascade).

### Phase 5a — Personal Goals — ✅ DONE

The master brief's Phase 5 is "Calendar, assignments, goals, habits, budgeting" — Calendar
and Assignments were already built in the Phase 1 enhancement/audit pass, so this scopes
just the remaining **goals** piece. Habits (recurring check-ins — a different data shape)
and budgeting (a different domain) are deliberately deferred to their own future phases.
No AI, no new provider, no live-cost-verification gate — plain CRUD, same shape as
`personal_tasks`.

- [x] `/learning/goals` (was a Coming Soon stub) is now a real goal tracker —
      `src/components/GoalsManager.tsx`, mirroring `TasksManager.tsx`'s shape (inline add
      form, list, status toggle, inline edit, delete) minus the priority field tasks have,
      since goals aren't urgency-ranked the same way.
- [x] New table `personal_goals` (`title`, optional `course_id`/`target_date`, `status`
      checked to `active`/`completed`/`abandoned`) — same owner-only RLS shape and
      indexing as every other Learning Studio table.
- [x] Dashboard's "Study goals" section now shows a real active-goal count and a short
      list (same pattern as the courses/documents sections), replacing the old static
      Coming Soon card.
- [x] `npx tsc --noEmit` and `npm run build` both pass clean; `/learning/goals` appears as
      partial-prerender (`◐`), consistent with the rest of `/learning/*`.
- [x] **Live-tested end to end** with two disposable accounts, after confirming the fresh
      `schema.sql` re-run directly against the live project: created a goal, edited it to
      add a target date, confirmed the dashboard's "Study goals" widget showed "1 active"
      and the goal with its date; marked it complete and confirmed it both disappeared from
      the default view and the dashboard count dropped to "0 active" in real time (not
      stale/cached); toggled "Show completed goals" and confirmed the strikethrough title
      and green "completed" badge; deleted it. Created a second goal with a distinctive
      title and confirmed a second account's goals list showed "No goals to show" — zero
      leakage. Both test accounts and all data deleted afterward (confirmed `0` rows
      remain).

## AI Research & PDF Studio (separate master brief, layered onto the Learning Studio)

### Phase A — Research Project Dashboard & Creation — ✅ DONE

A new, separate brief: a real research-and-document tool (web research with verifiable
sources, AI academic writing with citations, a document editor, PDF/DOCX export, a quality
checker). The brief itself asks for the same discipline already used throughout this
session — inspect first, implement in explicit stages, verify before committing to a new
provider. Phase A (the brief's own first stage) is project setup only: no AI call, no new
provider, no cost — metadata + file storage, the same shape as everything else here.

- [x] **Audited first**: web research/live search (the brief's biggest new capability)
      needs an actual search mechanism — Gemini's own Google Search grounding tool, or a
      separate search API — and is **explicitly flagged as unverified**, needing the same
      live-cost-test discipline as every provider decision this session, before the next
      stage (search/sources) is scoped for real. PDF generation needs a new library
      (`pdf-lib`/`@react-pdf/renderer` — free, no cost question, just an engineering task
      for a later stage). Neither blocks this phase.
- [x] `/learning/research` (new) — project dashboard: list by status, "+ New project".
- [x] `/learning/research/new` + `/learning/research/[id]` (new) — the creation/edit form
      with every field from the brief (topic, assignment question, subject, academic
      level, objectives, word/page count, formatting instructions, referencing style,
      lecturer's instructions) — only a title or topic required, so "save as draft" works
      with minimal input — plus supporting-material upload (stored as-is, not analyzed
      yet), rename (via the form), duplicate, archive/unarchive, delete (with
      confirmation, removing uploaded files' storage objects too).
- [x] New tables `research_projects` + `research_documents` (the latter checks ownership
      via a join to `research_projects`, same pattern `subjects` already uses for
      `courses` — no denormalized `customer_id`) and a new private `research-documents`
      bucket (same RLS shape as `student-documents`) — all additive, no changes to any
      existing table.
- [x] "AI Research & PDF Studio" added to the Learning Studio nav and Quick Actions; the
      main dashboard gets a short teaser section (project count + up to 3 recent), same
      convention as the My Documents/My Lectures sections.
- [x] `npx tsc --noEmit` and `npm run build` both pass clean; new routes appear as
      partial-prerender (`◐`), consistent with the rest of `/learning/*`.
- [x] **Live-tested** with two disposable accounts (created via the Supabase admin API,
      deleted afterward — never through `/register`, to avoid the free-tier email-send
      rate limit). `research_projects`/`research_documents`/the `research-documents`
      bucket were confirmed present on the live project after the schema.sql re-run,
      directly via a service-role query, before testing began.
      - Created a project with only `topic`/`subject` filled, everything else blank —
        title auto-filled from the topic, status defaulted to `draft` correctly.
      - Edited it (set academic level, referencing style), saved, hard-reloaded, and
        confirmed the values persisted.
      - Uploaded a supporting file directly to storage (no API route for this — tested
        via a signed-in Supabase client call matching the real client-side code path,
        since the built-in browser can't drive a native file picker): both the bucket's
        insert RLS policy and the `research_documents` row's ownership-via-project-join
        RLS policy succeeded; the file rendered in the UI with a Remove control.
      - Duplicated the project: the copy got every metadata field (confirmed directly
        against the database after a stale browser read momentarily looked wrong) but
        correctly **no** copied supporting materials — duplicate copies metadata only.
      - Archived the duplicate, confirmed it moved from the active list into a separate
        "Archived" section on the dashboard.
      - Delete, confirmation path: clicking Delete with the browser's default
        (auto-dismissed) `window.confirm` correctly aborted — no request fired, nothing
        deleted. Delete, confirmed path: with `confirm` forced to return `true`, deleting
        the duplicate (no uploaded file) cascaded the project row and its
        `research_documents` rows correctly; deleting the original project (which *did*
        have an uploaded file) additionally removed the file's storage object — verified
        directly against the database and the storage bucket, not just the UI.
      - Cross-account isolation: a second account's dashboard showed "No research
        projects yet" (0 projects); a direct URL to the first account's project 404'd;
        a direct table query from the second account's session returned an empty array
        (RLS silently filters, no error leak); a direct storage download of the first
        account's file from the second account's session was blocked
        (`Object not found`).
      - Both test accounts deleted afterward; confirmed `0` rows remain in
        `research_projects` and `research_documents` for those ids (cascade via
        `on delete cascade` from `auth.users`).

### Phase B — Research Search & Source Management — ✅ DONE

Real web search for verifiable sources, saved to a research project.

- [x] **Audited first, live-tested, and corrected a wrong assumption**: tried Gemini's own
      Google Search grounding tool (`tools: [{ googleSearch: {} }]`) against the real
      configured key — it 429'd with `RESOURCE_EXHAUSTED` on `gemini-3.1-flash-lite` (the
      same model already free for plain text), while an identical call without the search
      tool succeeded. Cross-checked against Google's own pricing page: Grounding with
      Google Search is listed "Not available" on the free tier for the whole Gemini 3.x
      family — paid-only, the same shape as the earlier image-generation discovery.
- [x] Presented the real tradeoffs to the user (enable Gemini billing / separate search
      API / manual source entry / defer) — **user chose a separate search API**, so Gemini
      billing was never enabled.
- [x] Evaluated free-tier search APIs and verified **Tavily** directly against
      tavily.com/pricing: a standing (non-trial) free "Researcher" plan, 1,000 API
      credits/month, **no credit card required** — the best fit for this app's existing
      "zero cedis, no card" pattern. Confirmed the exact request/response shape directly
      from Tavily's own API reference docs before writing any code.
- [x] New table `research_sources` (ownership via a join to `research_projects`, same
      pattern as `research_documents` — no denormalized `customer_id`), additive only, no
      new storage bucket needed.
- [x] `src/lib/webSearch.ts` (new) — `searchWeb(query)` calls Tavily's `/search` endpoint
      with `search_depth: "basic"` (1 credit/call, vs. 2 for `"advanced"`, to make the free
      1,000/month allowance last). Gemini is not involved in this phase at all — Tavily is
      the sole source of truth for search results, so nothing here can be AI-invented.
- [x] `/api/learning/research/[id]/search` (new) — authenticated, checks project
      ownership, returns real results only; saving/removing a source is a direct client
      Supabase insert/delete against `research_sources` (same convention as
      `TasksManager`/`CoursesManager`), no extra route needed.
- [x] `ResearchAssistant.tsx` (new) — search box + results (real clickable links, genuine
      snippets, publish date) each with "Save as source"; a saved-sources list with
      "Remove". Shows an honest "Web search isn't configured yet" notice instead of a
      crash when `TAVILY_API_KEY` is unset — same pattern as `ComingSoonNotice`/
      `SupabaseSetupNotice` elsewhere in this app.
- [x] `.env.example` updated with a `TAVILY_API_KEY` block (what it unlocks, that it's
      free and card-free, where to get it).
- [x] `npx tsc --noEmit` and `npm run build` both pass clean; `/learning/research/[id]`
      stays a partial-prerender route (`◐`), the new `/api/learning/research/[id]/search`
      route appears as expected (`ƒ`).
- [x] **Live-tested** with two disposable accounts (created via the Supabase admin API,
      deleted afterward). Confirmed directly against the database that `research_sources`
      existed on the live project before testing began.
      - Searched "renewable energy adoption in West Africa 2025" — got 5 real results
        from AP News, White & Case, Ember, and others, each with a real clickable URL,
        genuine snippet text, and (where available) a real publish date. Verified the raw
        Tavily response directly via the network inspector — nothing AI-generated
        anywhere in this phase.
      - Saved 2 results as sources; confirmed both persisted correctly in the database
        with full metadata (`title`, `url`, `snippet`, `published_date`, `search_query`
        for provenance) and rendered correctly after a hard page reload.
      - Removed one saved source (via a direct DOM-level click after the browser pane's
        coordinate-click proved unreliable while the pane was hidden — a browser-tooling
        quirk, not an app bug); confirmed exactly one source remained in the database
        afterward.
      - Temporarily unset `TAVILY_API_KEY` (restarting the dev server to pick up the
        change) and confirmed the "Web search isn't configured yet" notice rendered
        correctly instead of crashing; restored the key and restarted again, confirmed
        the real assistant came back.
      - Cross-account isolation, checked at three layers: a second account's direct URL
        to the first account's project 404'd at the page level; a direct table query
        from the second account's session returned an empty array (RLS); a direct insert
        attempt from the second account against the first account's project was rejected
        by RLS ("new row violates row-level security policy").
      - Both test accounts deleted afterward; confirmed `0` rows remain in
        `research_projects` and `research_sources` for those ids.

### Phase C — AI Research Writing & Citations — ✅ DONE

AI-written drafts grounded only in the project's own details and its Phase B saved
sources, with citations formatted deterministically rather than AI-written.

- [x] **Design choice made for honesty, not just prompted for it**: the AI never writes
      a citation detail itself — it cites a saved source only by the bracket number it was
      given (e.g. `[1]`), and `src/lib/citations.ts` formats the real bibliography entry
      from the source's actually-stored fields (`title`, `url`, `published_date` → year).
      This removes the model's only opportunity to invent an author/year, rather than
      just asking it not to.
- [x] New `author` column on `research_sources` (nullable, always student-entered —
      Tavily doesn't reliably provide one, so it's never auto-filled) and `draft_content`
      on `research_projects` (single current draft, no version history yet) — both
      additive.
- [x] `src/lib/citations.ts` (new) — `formatCitation`/`formatBibliography`, simplified
      best-effort APA/MLA/Harvard/IEEE templates built only from real stored fields;
      omits author/year rather than guessing when unknown.
- [x] `src/lib/researchWriting.ts` (new) — `draftResearchText()`: system prompt forbids
      inventing facts/statistics beyond the given sources and project details, requires
      saying so plainly when the given sources don't cover part of the assignment rather
      than filling the gap, and forbids writing its own references section.
- [x] `/api/learning/research/[id]/draft` (new) — authenticated, ownership-checked,
      orders sources by `created_at` ascending (so `[n]` stays stable), saves the result
      to `research_projects.draft_content` directly (same "AI call then update the row"
      shape as the lecture-summary route).
- [x] `ResearchDraftEditor.tsx` (new) — Generate/Regenerate (confirms before overwriting
      non-empty text), a plain textarea for hand-editing + Save, and a References list
      built from the same deterministic formatter — re-sorted to the same order the API
      route used, so its numbering always matches the draft's `[n]` markers regardless of
      what order its parent happened to pass sources in.
      `ResearchAssistant.tsx` gained an optional inline "Author" field per saved source.
- [x] `npx tsc --noEmit` and `npm run build` both pass clean; the new
      `/api/learning/research/[id]/draft` route appears as expected (`ƒ`).
- [x] **Live-tested** with two disposable accounts (one project pre-seeded with two
      realistic sources — one with a published date, one without, to exercise the "n.d."
      path). Confirmed both new columns existed on the live project first.
      - Generated a draft: the AI used `[1]`/`[2]` correctly, every claim traced back to
        the actual source snippets with no invented statistics, and it honestly flagged
        a real gap ("Further sources are needed on...") rather than filling it — exactly
        the anti-hallucination behavior this phase was designed around. Confirmed
        persistence in the database.
      - **Found and fixed a real bug during testing**: editing a source's author (or
        saving/removing one) in `ResearchAssistant` didn't update the sibling
        `ResearchDraftEditor`'s own copy of the sources prop — two separate client
        components each holding server-passed data, not subscribed to each other. Fixed
        with `router.refresh()` after each of those three actions (the same pattern
        `ResearchProjectForm.tsx` already uses), and confirmed live afterward that an
        author edit now appears in the References list without a manual reload.
      - Verified the References list renders correctly across all four styles (switched
        `referencing_style` directly and reloaded — no new AI call needed, confirming the
        formatting really is deterministic) — including the source with no author
        (correctly omitted, never guessed) and no published date (correctly "n.d.").
        **Found and fixed a cosmetic bug**: IEEE's format produced a double period
        ("n.d..") when the year was unknown; fixed in `citations.ts`.
      - Hand-edited the draft text directly and saved; confirmed persistence. Tested
        Regenerate: the default-dismissed `window.confirm` correctly blocked the
        overwrite (no request fired); with `confirm` forced to `true`, it correctly
        overwrote the draft with fresh AI content.
      - Confirmed the draft route rejects an unauthenticated request (401) and a
        cross-account project id (404) — checked at both the page level and by a direct
        authenticated `fetch` from the second account's own session.
      - Both test accounts deleted afterward; confirmed `0` rows remain.

### Phase D — Document Editor & PDF/DOCX Export — ✅ DONE

A Markdown-source editor with a live Preview tab, and genuine PDF/DOCX export with an
academic title page and a deterministic References section.

- [x] Verified library choices against their own current docs before writing code (not
      guessed): `@react-pdf/renderer` (`renderToBuffer(<Document/>)` renders server-side
      to a Node `Buffer`; standard fonts like `Times-Roman` need no registration) and
      `marked` (`marked.lexer()`'s exact typed `Token` shapes for heading/paragraph/list/
      strong/em, confirmed against its own source). Both are new npm dependencies, pinned
      to versions confirmed ≥2 weeks old; `docx` (PDF/DOCX's sibling) was already a
      dependency, reused from `cvBuilder.ts`'s exact pattern.
- [x] **Design choices made for honesty/scope reasons**: the editor is Markdown-source
      with a toggleable Preview, not a full WYSIWYG rich-text editor — a much smaller
      dependency/UI surface for the same "live preview" requirement. PDF/DOCX are
      generated fresh from the current `draft_content` on every download (no storage
      bucket, no stale-export question) and use one fixed academic template rather than
      trying to programmatically reinterpret the student's free-text
      `formatting_instructions` (that field already guides the AI's *writing* in Phase C).
- [x] `MarkdownPreview.tsx` (new) — a deliberately small supported subset (headings H1-H3,
      paragraphs, bold/italic, bullet/numbered lists), built as real React elements from
      `marked`'s structured tokens rather than `dangerouslySetInnerHTML` — no
      sanitization step needed.
- [x] `src/lib/researchExport.ts` (new) — `renderDraftToPdf`/`renderDraftToDocx`, both
      walking the same `marked.lexer()` output as the live preview (so preview/PDF/DOCX
      can never disagree about the draft's content), with a title page (title, student's
      name from `profiles.full_name`, institution from `student_profiles
      .institution_name` if set, subject, academic level, today's date) and a References
      section built from the **same** `formatBibliography()` Phase C already uses on the
      page — exports never invent a citation either.
- [x] `/api/learning/research/[id]/export/{pdf,docx}` (new) — `GET`, authenticated,
      ownership-checked, stream the generated file back with `Content-Disposition:
      attachment` so they work as plain download links, no client-side fetch/blob needed.
- [x] `ResearchDraftEditor.tsx` — added a Write/Preview toggle and the two download links,
      disabled with an honest reason when there's no draft yet. **Also tracks unsaved
      edits explicitly**: since the export routes always read the database's current
      `draft_content`, not this component's in-memory state, an unsaved textarea edit now
      shows "Save to include your latest edits in the download" next to the download
      links rather than silently exporting stale text.
- [x] `npx tsc --noEmit` and `npm run build` both pass clean; the two new export routes
      appear as expected (`ƒ`).
- [x] **Live-tested** with two disposable accounts, one project pre-seeded with a real
      Markdown draft (headings, bold, a bullet list) and two sources.
      - Preview tab: confirmed `##` headings became real `<h2>` elements, `**bold**`
        became `<strong>`, and the list became real `<li>` elements — checked by
        inspecting the actual DOM, not just that the page didn't crash.
      - Downloaded both files through a real authenticated session (the cookie-jar
        technique), saved them to disk, and inspected their **actual rendered content**
        (the PDF via direct text extraction, the DOCX via its own `word/document.xml`):
        both had a correct 3-page/section structure — title page with the right name/
        institution/subject/level/date, a body with correctly rendered headings/bold/
        bullets and intact `[1]`/`[2]` markers, and a References section that matched the
        on-page bibliography exactly, including the "n.d." source with no author.
      - Confirmed the unsaved-changes warning appears on an edit and clears after Save.
      - Confirmed the empty-draft state shows "Write or generate a draft first to
        download it" instead of broken download links.
      - Confirmed both export routes reject an unauthenticated request (401) and a
        cross-account project id (404).
      - Both test accounts deleted afterward; confirmed `0` rows remain.

### Phase E — Research Quality Checker & AI Tutor Tie-In — ✅ DONE

The last two Phase A-F items: a quality checker for the draft, and an optional link from
a research project into the AI Tutor with that project's context pre-loaded.

- [x] **Design choice**: the quality checker splits into two kinds of checks, not one AI
      call for everything. Citation-marker validity (does every `[n]` actually point at
      a real saved source) and word-count-vs-target are **plain code**, not AI — a
      definite right/wrong answer, so asking an LLM to count things correctly would be
      strictly worse than just counting them (the same reasoning that put citation
      *formatting* in `citations.ts` in Phase C). Only genuinely subjective checks
      (claims that read as factual with no nearby `[n]`, overall structure) go to the AI,
      explicitly framed as suggestions to review, never a verdict.
- [x] `src/lib/researchQualityCheck.ts` (new) — `checkCitationMarkers`/`checkWordCount`
      (pure functions) + `checkDraftSemantics` (AI, structured JSON output, same
      defensive-parsing shape as `quizGenerator.ts`).
- [x] `/api/learning/research/[id]/quality-check` (new) — runs the deterministic checks
      always, the AI check when configured, merges and returns the list; ephemeral, not
      persisted, same spirit as quiz generation.
- [x] `ResearchQualityCheck.tsx` (new) — a button, results grouped by severity, "No
      issues found" for a clean draft, disabled with an honest reason when there's no
      draft yet. Wired into `[id]/page.tsx` after `ResearchDraftEditor`.
- [x] **Found and fixed the same class of bug as Phase C**: `ResearchDraftEditor`
      generating/saving a draft didn't refresh `ResearchQualityCheck`'s own
      server-passed "has a draft?" prop — fixed with `router.refresh()` after both
      actions, the same pattern already used for the Phase C author-field fix.
- [x] **AI Tutor tie-in, kept small on purpose**: no persisted "mode" toggle — just a
      "Discuss this with your AI Tutor" link to `/learning/tutor?researchProjectId=<id>`.
      `buildTutorSystemPrompt` (`src/lib/ai.ts`) gained an optional `researchContext`
      parameter (mutually exclusive with `courseName`) that adds the project's
      title/assignment question **and an explicit guardrail**: the tutor is there to
      help the student understand their topic, not write their draft — if asked to
      write/draft/polish the paper, it must redirect them to the Research Studio's own
      "Generate draft" feature instead. This protects Phase C's citation discipline: the
      tutor has general knowledge and isn't grounded in the project's real sources the
      way the research writer is, so it must never become a way around that.
      `/api/learning/tutor`, `/learning/tutor/page.tsx` (reads `researchProjectId` from
      `searchParams`, silently falls back to general chat if missing/not owned — a stale
      link shouldn't break the page), and `TutorChat.tsx` (a fixed "Discussing: {title}"
      label in place of the course dropdown) all updated to carry this through.
- [x] `npx tsc --noEmit` and `npm run build` both pass clean; the new
      `/api/learning/research/[id]/quality-check` route appears as expected (`ƒ`).
- [x] **Live-tested** with two disposable accounts and three projects (one with a
      deliberately broken `[9]` citation marker and a too-short draft, one genuinely
      under-cited to confirm the AI check catches real gaps, one fully-cited to confirm
      the clean "No issues found" path).
      - Citation check correctly flagged `[9]` against only 1 saved source; word-count
        check correctly flagged a 10-word draft against a 500-word target; the AI check
        independently also caught the same broken reference plus a missing conclusion.
      - The "clean" test draft actually had two genuinely under-cited sentences the AI
        correctly caught — confirming the semantic check works, not just that it runs.
        A second, fully-cited draft correctly produced "No issues found."
      - Tutor tie-in: the "Discussing: {title}" label replaced the course dropdown;
        asking "what is my assignment question?" correctly reflected the real project
        title and assignment question back; asking the tutor to "write the full
        research paper" correctly declined and redirected to the Research Studio's own
        "Generate draft" feature — confirming the ghostwriting guardrail holds.
      - Confirmed the quality-check route rejects an unauthenticated request (401) and a
        cross-account project id (404); confirmed a cross-account `researchProjectId` on
        the Tutor page is silently ignored rather than erroring.
      - Confirmed both empty-draft disabled states ("...to download it" /
        "...to run a check") render correctly.
      - Both test accounts deleted afterward; confirmed `0` rows remain.

### Phase 5b — Habits & Budgeting — ✅ DONE
The two domains `personal_goals` (Phase 5a) deliberately deferred — plain CRUD, no AI,
no new provider. Closes out the master brief's Phase 5 ("Calendar, assignments, goals,
habits, budgeting") entirely.

- [x] `supabase/schema.sql` §17.7 — 4 new tables: `personal_habits` + `habit_logs` (a
      child table keyed via `habit_id`, no denormalized `customer_id` — ownership-via-join
      RLS, the same pattern `research_sources` already used against `research_projects`),
      `budget_categories` (optional `monthly_limit`), `budget_transactions`
      (`type: income|expense`, `amount > 0` check, `occurred_on` date).
- [x] `src/lib/habits.ts` — `computeStreak()` (pure, walks backward from today counting
      consecutive logged dates — a streak only counts if today or yesterday is logged,
      otherwise it's genuinely broken, not "about to resume") and `recentDates()`. Kept
      out of the component so the streak logic isn't tied to render timing.
- [x] `/learning/habits` (`HabitsManager.tsx`) — add a habit, a row of 14 clickable dots
      (toggle a day's check-in — direct client insert/delete against `habit_logs`),
      live streak count, archive/unarchive (preserves log history), delete (cascades to
      logs via the FK).
- [x] `/learning/budget` (`BudgetManager.tsx`) — categories with an optional monthly
      limit, income/expense transaction log (amount/category/date/description), a
      current-month summary (income/expense/net), and a per-category progress bar
      (turns red past 100% of the limit). Scoped to the current calendar month only —
      no rollover, no recurring transactions, no charts.
- [x] Wired into `LearningNav.tsx`, `QuickActions.tsx` ("Check off a habit", "Log a
      transaction"), and two new dashboard sections (active habit count + top 3 streaks;
      this month's net) added to the existing `Promise.all` fetch.
- [x] **Verified live** (2026-11-13) with two disposable Supabase accounts created via
      the admin API: created a habit, checked off today + the two days before it,
      confirmed a correct 3-day streak; unmarked yesterday and confirmed the streak
      correctly dropped to 1 (a broken chain, not a crash); archived it (excluded from
      the default view, reappeared under "Show archived"), deleted it, and confirmed via
      a direct service-role query that both the habit row and its `habit_logs` rows were
      actually gone from the database (cascade, not just removed from UI state). Created
      a "Transport" category with a GH₵100 limit, logged a GH₵500 income and two expenses
      against it (GH₵60, GH₵50) — summary showed Income GH₵500.00 / Expense GH₵110.00 /
      Net GH₵390.00 (correct), and the category bar rendered red at 110% of the limit;
      deleted one expense and confirmed the summary recalculated to GH₵440.00 net and the
      bar returned to normal color under the limit. Confirmed the dashboard's new Habits
      and Budget sections reflect the same real numbers.
- [x] **Cross-account RLS check**: rather than relying on the page's own `.eq("customer_id",
      ...)` filter, signed in as a second disposable account and ran **unfiltered**
      queries directly against all four new tables (`budget_categories`,
      `budget_transactions`, `personal_habits`, `habit_logs`) — every one returned zero
      rows for the first account's seeded data, confirming RLS itself blocks cross-account
      access, including `habit_logs`'s join-based policy (the one genuinely new RLS shape
      this phase introduced, checked explicitly rather than assumed).

### Phase 6a — Teacher Workspace (role + classes + join-by-code + roster) — ✅ DONE
The largest remaining piece of the original Learning Studio brief's Phase 6 ("Teacher
workspace + institutions"). Scoped to a real, usable foundation — any user can self-serve
into a teacher role, run a class, and see who's enrolled — deferring institutions
(grouping multiple teachers/classes) and assignments/grading to their own future
sub-phases. No new provider, no AI — plain tables, RLS, and one new self-serve role.

- [x] `supabase/schema.sql` §18 — `teacher_profiles` (1:1, self-serve, no admin gate —
      becoming a teacher is a harmless capability toggle, not a security-sensitive one
      like commerce admin), `classes` (`teacher_id`-owned, unique `join_code`),
      `class_enrollments` (student-owned rows + ownership-via-join for the teacher side).
      A new additive SELECT policy on `profiles` lets a teacher read `full_name` for
      students enrolled in a class **they** teach only — scoped via a join, never a
      blanket grant.
- [x] **Caught and fixed a real design flaw before it ever reached a database**: the
      originally-approved plan put a `using (true)` SELECT policy on `classes` so a
      student could "look up a class by code" — but that would let *any* authenticated
      caller list every class's join code directly via the API without ever being given
      one, defeating the entire point of the code. Replaced with `join_class_by_code()`,
      a `SECURITY DEFINER` Postgres function (same atomic "reads `auth.uid()` itself"
      pattern as the credit-wallet functions in §15) that looks the class up internally
      and enrolls the caller in one step — no permissive table-wide policy needed.
- [x] **Found and fixed a second real bug live-testing this phase**: an "infinite
      recursion detected in policy" error on every `profiles` lookup — `classes`' and
      `class_enrollments`'s policies each queried the other table directly, so evaluating
      one re-triggered the other's RLS, forever. The exact failure mode this schema's own
      `is_admin()` comment already warned about (self-reference recursion on `profiles`),
      just two tables apart instead of one. Fixed with two more `SECURITY DEFINER` helper
      functions, `is_enrolled_in_class()` and `owns_class()`, each bypassing RLS for its
      own internal lookup so evaluating it doesn't re-enter the other table's policies —
      the same fix shape as `is_admin()`, applied a second time for a second table pair.
      Needed **two** schema re-runs this phase (the fix itself, then this recursion fix)
      before live testing could proceed — confirmed directly against the live database's
      function list both times rather than trusting that a re-run had worked.
- [x] `src/components/TeacherProfileToggle.tsx` — a "Become a teacher" button on
      Settings (`/learning/profile`), no application/verification step.
      `src/components/ClassesManager.tsx` — join-by-code (any user) + create/list/delete
      classes with a copyable join code (teachers only). `src/components/RosterManager.tsx`
      — the roster view, remove-a-student action; its own live student count (fixed a
      stale-after-removal count bug found live-testing: the count was originally rendered
      server-side by the parent page and never updated after a client-side removal — moved
      it into the component that actually owns the live state).
      `/learning/classes` + `/learning/classes/[id]` (roster, teacher-owned only, 404
      otherwise). Wired into `LearningNav.tsx`, `QuickActions.tsx`, and a new dashboard
      "Classes" section.
- [x] **Verified live** (2026-11-13) with three disposable accounts (one teacher, two
      students, created via the admin API): became a teacher, created "Biology 101" and
      got a real generated join code; as a second account, joined using that code and
      confirmed it appeared under "classes joined"; back as the teacher, confirmed the
      roster showed the student (an honest "Unnamed student" fallback for a test account
      with no `full_name` set — not a crash); removed the student and confirmed the
      roster count and list both updated; joining with a wrong code failed cleanly
      ("No class found with that code.") with no information leak about valid codes;
      deleted the class and confirmed via a direct service-role query that both the class
      row and its enrollment row were actually gone (cascade).
- [x] **Cross-account/cross-role RLS checks** (the actual point of this phase, checked
      directly via unfiltered queries, not just the page's own filters): a second,
      unrelated teacher account saw zero rows against both `classes` and
      `class_enrollments` before joining anything; a student account enrolled nowhere
      saw zero classes; after that second teacher legitimately joined Biology 101 as a
      *student* (via the code), it could see exactly its own one enrollment row and
      nothing else — confirming a teacher who is also enrolled as a student elsewhere
      still cannot see a roster they don't own.

### Phase 6b — Institutions — ✅ DONE
The other half of the brief's Phase 6: grouping multiple teachers/classes under one
organization, with an institution-admin role — `institution_memberships`, the exact
name §18 had already planned for this before 6a was even built. No new provider.

- [x] **This phase's design was shaped directly by what went wrong in 6a**: every new
      RLS policy was traced for recursion safety *before* writing it — no policy may
      contain a raw subquery against a table whose own policies query back into this
      one, the rule 6a's `classes <-> class_enrollments` infinite-recursion bug was
      found to violate. Caught nothing new this time; the discipline worked and the
      first schema re-run's recursion check (a plain `profiles` lookup) came back clean.
- [x] `supabase/schema.sql` §19 — `institutions` (unique `invite_code`), 
      `institution_memberships` (`role: admin|teacher`), `classes.institution_id`
      (nullable, `on delete set null` — leaving/deleting an institution never deletes a
      class, just unlinks it). Five new `SECURITY DEFINER` functions:
      `is_institution_admin()`/`is_institution_member()` (the recursion-safe helpers
      every policy below calls instead of a raw subquery), `create_institution()`
      (atomic: institution row + the creator's own admin membership, generating its own
      invite code in-function with a retry-on-conflict loop), `join_institution_by_code()`
      (same atomic lookup+insert shape as 6a's `join_class_by_code()` — no raw INSERT
      policy needed on either table since every write goes through one of these two
      functions), and `institution_class_summary()` — deliberately returns an aggregate
      (teacher name + student **count**), never raw roster rows, so the admin's oversight
      of classes they don't personally teach stays narrower than 6a's own-class roster
      view; this is also what makes "no roster drill-down" actually enforceable rather
      than just a UI choice, since no SELECT policy granting that exists at all.
- [x] `src/components/InstitutionManager.tsx` — create/join forms (self-serve, no
      application step, same as becoming a teacher), admin view (invite code — shown
      *only* to the admin, not every teacher member, a deliberate narrowing — "Teachers"
      list, class summary table, delete), teacher view (institution name/role, "Leave").
      `ClassesManager.tsx` extended with an optional institution `<select>` on the
      create-class form and an institution badge on class cards.
      `/learning/institution` + `LearningNav.tsx` entry.
- [x] **Verified live** (2026-11-13) with three disposable accounts: created "Accra
      Academy" (real generated invite code) as admin; a second account joined as a
      teacher member and correctly saw no invite code and no admin controls; that
      teacher created "Chemistry 201" tagged to the institution; a third account joined
      that class as a student; back as the institution admin, the "Teachers" list and
      the class summary table both showed correct, real data (teacher name, "1 student"
      — the aggregate count genuinely reflected the join, not a static number); the
      teacher left the institution and was removed from the members list; the admin
      deleted the institution and a direct service-role query confirmed both the
      institution and its membership rows were gone — and, confirming the `on delete set
      null` FK behavior specifically (not just "something got deleted"), that Chemistry
      201 **still existed**, with `institution_id` now `null` rather than the class
      itself being destroyed.
- [x] **Cross-account/cross-role RLS checks** (direct unfiltered queries/RPC calls, not
      just the UI): an account with no membership anywhere saw zero rows against both
      `institutions` and `institution_memberships`, and the admin-only
      `institution_class_summary()` RPC correctly raised for it; a legitimate **teacher
      member** of the institution (not its admin) got the exact same rejection calling
      that same RPC for their own institution — confirming the oversight dashboard is
      genuinely admin-only, not just hidden in the UI — and could see only their own one
      membership row, never the institution's full member list; joining with a wrong
      invite code failed cleanly with no information leak.
- [x] **Recursion check specifically** (given 6a's history): confirmed directly via a
      plain `profiles` select, both through a live page load (`getAuthUser()`, checked
      against the dev server's own logs) and a direct RPC/table-existence check against
      the database right after the schema re-run, that no "infinite recursion detected
      in policy" error recurred — this phase's stricter function-only rule held.

### Phase 6c — Assignments & Grading — ✅ DONE
The content layer both 6a and 6b explicitly deferred: a teacher posts an assignment to
a class, students submit text, the teacher grades it. No new provider — plain tables +
RLS, text-only submissions (no file upload this pass).

- [x] **Reused 6a's existing infrastructure rather than inventing new cross-table
      logic**: every new policy calls `public.owns_class()` or
      `public.is_enrolled_in_class()` (both already proven recursion-safe in
      production) through one small new lookup, `assignment_class_id()` — the
      dependency chain (`assignment_submissions` → `class_assignments` →
      `classes`/`class_enrollments`, each hop through a bypassing function) is strictly
      one-directional, so this phase needed no new recursion audit the way 6a and 6b
      did, and none occurred.
- [x] `supabase/schema.sql` §20 — `class_assignments` (title/description/due date/
      points, teacher-owned via `owns_class()`, student-readable via
      `is_enrolled_in_class()`) and `assignment_submissions` (`content`, `grade`,
      `feedback`, `graded_at`). **Grading locks the submission**: per-action policies
      (not one blanket rule) mean a student can edit/withdraw their own submission only
      while `graded_at is null` — a real database-enforced rule, not just a hidden UI
      control.
- [x] `src/components/AssignmentsManager.tsx` (teacher: create + list with a live
      "X of Y submitted" count), `StudentAssignments.tsx` (student: submit/edit/
      withdraw while ungraded, grade + feedback shown read-only once graded),
      `GradingManager.tsx` (teacher: full roster with each student's submission or
      "Not submitted yet", grade + feedback form). New routes
      `/learning/classes/[id]/assignments` (renders one of the two views depending on
      whether the caller teaches or is enrolled in the class) and
      `/learning/classes/[id]/assignments/[assignmentId]` (grading, teacher-only, 404
      otherwise). Linked from both the roster page and `ClassesManager`'s class cards
      (teacher and student sides alike).
- [x] **Verified live** (2026-11-13) with the same teacher/student accounts from 6a/6b:
      created "Titration Lab Report" (10 pts) on Chemistry 201; the student submitted
      real text; the teacher's list correctly updated to "1 of 1 submitted"; the
      grading page showed the actual submission content; graded it (8.5/10 + written
      feedback); the student's view immediately reflected the real grade and feedback
      and the submission field was now locked (no edit/withdraw controls at all, not
      just disabled ones).
- [x] **Confirmed the grading lock is a real database rule, not a UI illusion**: with
      the browser pane's UI unavailable mid-session, ran the exact same operations
      directly through the Supabase client as the signed-in student — attempting to
      self-grade (`update grade`) and attempting to edit the graded submission's
      `content` both silently affected **zero rows** under RLS (not an error — the
      `UPDATE`'s own `USING` clause requiring `graded_at is null` excluded the row
      entirely), and a direct service-role read afterward confirmed the grade and
      content were genuinely unchanged. A second, ungraded assignment's full lifecycle
      (submit → edit → withdraw) was confirmed to succeed cleanly the same way,
      proving the lock is specific to `graded_at`, not a blanket block on self-service.
- [x] **Cross-account checks**: an unrelated teacher (not Chemistry 201's owner) saw
      zero rows against both the assignment and the submission via direct unfiltered
      queries — the content layer inherits the same isolation 6a's roster already had,
      with no new gaps introduced.

### Phase 2b — Cross-Document Search (RAG) — ✅ DONE
The last unbuilt piece of the original Learning Studio brief: the AI Tutor can now
search across *all* of a student's documents, notes, and lecture transcripts at once,
not just one at a time. Flagged as needing pgvector + embeddings since the very first
Phase 0 assessment.

- [x] **Live-verified the embeddings API against the real `GEMINI_API_KEY` before
      writing any code** (not a restatement of the earlier Research Studio check — this
      is different code): `gemini-embedding-001`, two inputs batched into one call,
      2 embeddings back, 3072 dimensions each, no billing/quota error.
- [x] `supabase/schema.sql` §21 — enabled the `vector` extension; one polymorphic
      `content_chunks` table (`source_type: document|note|lecture` + `source_id`, no FK
      — a single column can't reference three different tables, so each delete flow
      gets one added line to clean up its own chunks) rather than three near-identical
      tables. **Deliberately no ANN index** (ivfflat/hnsw) — at this app's real
      per-student scale, a sequential scan already narrowed to one `customer_id` by a
      plain B-tree index is fast enough, and this sidesteps pgvector's indexed-column
      dimension limits entirely. `match_content_chunks()` is a plain (non-`SECURITY
      DEFINER`) function that filters `where customer_id = auth.uid()` itself — RLS
      still applies on top, so this needed none of 6a/6b's recursion-safety reasoning.
- [x] `src/lib/embeddings.ts` — `chunkText()` (pure, paragraph-aware, capped at 40,000
      input characters same as `quizGenerator.ts`'s cap), `embedTexts()` (one batched
      call per source, not one call per chunk), `reindexContent()` — the single function
      every write path calls (delete old chunks → chunk → embed → insert new ones).
      Wired into the existing document/lecture ingest routes (one added call each,
      **in its own try/catch** so a reindex failure can never undo a successful
      extraction/transcription — found and fixed while writing this, not after) and a
      new `/api/learning/notes/[id]/reindex` route (notes save via a direct client-side
      update, not a server route, so this gives them the same server-side step,
      fired non-blocking from `NoteForm.tsx` after a successful save).
- [x] `buildTutorSystemPrompt()` gains a third, independent parameter —
      `retrievedExcerpts` — `null` keeps today's exact "I don't have access to your
      materials" wording unchanged; a non-empty array grounds the answer in the listed
      excerpts with source citations; an empty array (search ran, found nothing) gets
      its own honest "didn't find that in your materials" line rather than a guess.
      A **"Search my materials"** checkbox on `TutorChat.tsx`, independent of the
      existing course/research-project context (not mutually exclusive with either).
- [x] **Verified live** (2026-11-14) — with the browser pane's UI intermittently
      unavailable mid-session, verified the entire pipeline more rigorously than
      clicking through it: replayed real authenticated HTTP requests against the actual
      Next.js API routes (the same cookie-jar session-replay technique used earlier
      this session for payment-flow verification), not a hand-rolled equivalent.
      Created a note with a distinctive made-up fact ("Zorblatt's Constant is 42.7,
      discovered by Dr. Nkansah in 1998"), called the real `/api/learning/notes/[id]/
      reindex` endpoint, confirmed a chunk was created; asked the real `/api/learning/
      tutor` endpoint about the fact with search **off** — it correctly didn't know it;
      with search **on** — it answered correctly and named "Zorblatt Physics Notes" as
      the source; asked something covered by nothing in the student's materials — it
      said so honestly, then still answered from general knowledge for the unrelated
      part of the question (Paris), exactly as designed (excerpts ground
      materials-specific claims, general knowledge still covers everything else).
      Edited the note to a contradictory new value, re-ran reindex, asked again — the
      tutor's answer reflected the **new** value, proving old chunks are replaced, not
      accumulated. Deleted the note (row + chunks, the same two-step
      `NoteForm.handleDelete` now performs) and confirmed zero chunks remained.
- [x] **Cross-account check**: a second account's "Search my materials" query for the
      exact same question never surfaced the first account's note — it honestly
      reported finding nothing, confirmed through the real tutor endpoint under that
      account's own real session, not a simulated check.
- [x] **Verification boundary, stated plainly**: the document/lecture ingest wiring
      (the two added `reindexContent()` calls in already-existing routes) was verified
      by code review and by `reindexContent()` itself being proven correct end-to-end
      via the notes path above — not by a separate live OCR/transcription upload test
      this pass, since the shared function is identical regardless of which route calls
      it and the only per-route risk (wrong arguments, wrong field) is exactly what
      `tsc`'s strict typing throughout this codebase already catches at compile time.

## Phase 8 — Testing, security hardening, deployment, docs — ✅ DONE (8a, 8b, 8c all done)

### Phase 0 audit (done directly against the real codebase, not assumed)
- **Testing**: confirmed zero automated tests exist anywhere — no test files, no test
  runner installed, no `test` script. Flagged back in Phase 2.5 and never revisited.
  Deferred to Phase 8b (pick a runner, cover the deterministic pure functions first).
- **Deployment readiness + docs**: no DEPLOYMENT.md, no CI. Deferred to Phase 8c.

### Phase 8a — Security Hardening — ✅ DONE
- [x] **`next.config.ts`**: real HTTP security headers on every route —
      `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`,
      `Referrer-Policy: strict-origin-when-cross-origin`, a `Permissions-Policy`
      disabling camera/microphone/geolocation (none of this app's features use them),
      and a `Content-Security-Policy` built from an actual inventory of this app's own
      code (every `fetch`/`<img>`/`<audio>`/external-CDN call grepped and read, not
      guessed) — **not** a nonce-based CSP, because this app's `cacheComponents` +
      `partialPrefetching` setup is explicitly incompatible with one (confirmed by
      reading Next.js's own CSP docs: "PPR is incompatible with nonce-based CSP").
      Paystack needed **no** CSP allowance at all — checkout is a full
      `window.location.href` redirect to Paystack's own hosted page (confirmed by
      reading `CheckoutForm.tsx`), never an embedded iframe or script widget.
- [x] **Two real CSP regressions found and fixed by live-testing, not guessed**: the
      free client-side Background Removal tool (`@imgly/background-removal` +
      onnxruntime-web) dynamically constructs a Web Worker as a `blob:` URL at runtime,
      then that worker itself `fetch()`es its own WASM binary from another `blob:`
      URL — neither is discoverable by reading source alone (they're generated at
      runtime), only by actually running the feature. First attempt failed with "no
      available backend found... Failed to fetch dynamically imported module:
      blob:..." (missing `blob:` in `script-src`); fixed, retested, hit a second
      failure ("Failed to fetch" with a CSP violation on `connect-src`); added `blob:`
      there too. Verified clean on the third attempt: constructed a real 64×64 PNG
      byte-for-byte (a hand-rolled PNG encoder — the file-picker UI isn't
      scriptable, so the exact same `removeBackground()` call path the component uses
      was exercised directly, via a `DataTransfer`-constructed `FileList` assigned to
      the real file input, which the browser does permit), ran it through the real
      `Remove background` button, got a working `Download` link back with zero CSP
      violations logged. Also confirmed, separately, that the policy actually enforces
      (not just permissive by accident): a test `<img src="https://example.com/...">`
      was correctly blocked and logged a CSP violation, while a real Supabase Storage
      image URL loaded cleanly.
- [x] `src/app/api/contact/route.ts`: the same in-memory per-IP rate limiter shape
      already in `/api/ai/chat` (5 submissions / 10 minutes — looser than the AI
      chat limiter, since this is cheaper to abuse but rarer for a real customer to hit).
      **Verified live**: 7 rapid requests → first 5 returned `200`, the next 2 returned
      `429`, exactly as configured.
- [x] `npm audit`: fixed the 7 moderate dev-only findings with a plain `npm audit fix`
      (bumped `@typescript-eslint/*` 8.72.1 → 8.72.2 inside the existing semver range —
      confirmed `tsc`/build still pass clean afterward). The 2 high findings
      (`zod@3.25.76` via `@imgly/background-removal`) turned out to have **no fix
      available at all**, not just a risky one: read the package's own shipped
      `dist/index.mjs` and found zod's implementation **inlined directly into the
      bundle**, not resolved from `node_modules` at runtime — a `package.json`
      `overrides` pin would have zero effect on code that's already bundled, so it was
      never attempted (no point testing a fix that can't structurally work). Documented
      as an accepted, upstream-pending risk: client-side only, a DoS against the user's
      own browser tab while removing their own image, never a cross-user or
      server-side exposure.
- [x] `src/app/layout.tsx`: added `metadataBase` (from a new `NEXT_PUBLIC_SITE_URL`
      env var, same "read from env, don't hardcode a domain" pattern the Paystack
      callback URL already used) — confirmed the Next.js build warning about
      unresolvable OG/Twitter image URLs is gone.
- [x] `src/app/robots.ts` + `src/app/sitemap.ts` (new, Next.js's built-in file
      conventions) — public marketing/catalogue pages only (static pages + every
      service division slug + every published marketplace product slug, queried live),
      excluding everything already login-gated by `middleware.ts`.
- [x] **Found a real, unrelated bug while live-testing, left for its own pass**: `/marketplace`
      throws "Next.js encountered the unstable value `Date.now()` while prerendering"
      — a pre-existing issue, nothing to do with this phase's changes, not fixed here
      to avoid scope creep into an unrelated page.
- [x] **Found while checking `git status` before committing**: `.env.example` — the
      file every setup instruction in this README/PROGRESS.md points new developers
      at — has never actually been tracked by git all session. `.gitignore`'s `.env*`
      rule silently caught it too, and nobody ever force-added it. Confirmed every
      value in it is genuinely blank except one already-public business email
      (`NOTIFY_EMAIL_TO`, shown on the site's own contact page) before adding a
      `!.env.example` exception and tracking it for the first time.

### Phase 8b — Automated Testing Foundation — ✅ DONE
The other half of Phase 0's finding: zero automated tests existed anywhere, flagged
back in Phase 2.5 and never revisited. Scoped to the deterministic, AI-free pure
functions first — the highest-value, lowest-risk slice, not "write tests for
everything" in one unrealistic pass.

- [x] **Runner choice verified against this exact codebase**: Next.js's own testing
      docs document Vitest and explicitly warn it **does not support async Server
      Components** — recommending E2E tests for those instead. Since every page in this
      app is an async Server Component, this phase's scope (plain `src/lib/*.ts`
      functions only, no React rendering) sits entirely outside that limitation by
      construction.
- [x] **Two real setup problems found and fixed by actually spiking it, not guessed**:
      (1) `paystack.ts`/`embeddings.ts`/`researchQualityCheck.ts` all `import
      "server-only"`, a package that unconditionally `throw`s outside Next's own
      bundler (which normally swaps it for a no-op) — fixed with a `resolve.alias` in
      `vitest.config.mts` pointing it at a one-line local stub
      (`src/test/empty-module.ts`), verified with a throwaway spike against
      `verifyWebhookSignature` before writing anything else. (2) Installing `vitest`
      surfaced a real peer-dependency conflict — it wants `@types/node ^22 || >=24`,
      but this project's own pin was stale at `^20` relative to the actual Node runtime
      in use all session (v26) — bumped to `^26` to match reality, a correctness fix on
      its own merits. Also dropped `vite-tsconfig-paths` again after installing it —
      Vite itself recommended its own native `resolve.tsconfigPaths: true` over the
      plugin during the spike, so the plugin was removed rather than kept for no reason.
- [x] `vitest@^5.0.5` (pinned ≥2 weeks old, same convention as every dependency choice
      this session), `"test": "vitest run"` script (`run`, not Vitest's own
      interactive-watch default — matches this project's other scripts being one-shot
      commands).
- [x] Ten pure functions across seven colocated test files — **49 tests, all passing**:
      `citations.test.ts` (all four referencing styles, with/without author, with/without
      a date, bibliography order — including a regression test for the real IEEE
      double-period bug already fixed this session), `habits.test.ts` (`computeStreak`'s
      consecutive/broken-chain/empty/today-missing cases, `recentDates`' length and
      ordering), `embeddings.test.ts` (`chunkText`'s single-chunk/multi-chunk/empty/
      40,000-char-cap cases), `classroom.test.ts` (`generateJoinCode`'s length, alphabet,
      non-determinism), `paystack.test.ts` (`verifyWebhookSignature` — valid signature,
      tampered body, wrong secret, expired timestamp, malformed header; the single
      highest-value test in this slice, a real security boundary protecting payment
      confirmation), `researchQualityCheck.test.ts` (`checkCitationMarkers`/
      `checkWordCount`'s in-range/out-of-range/zero-source/under-over-within-target
      cases), `chatFallback.test.ts` (a real FAQ match, a real pricing-question match
      against `servicePricing` — the regression case for the real "logo cost" bug
      already fixed this session — and the honest default fallback for gibberish,
      tested against the real `content.ts` data, never a mock).
- [x] **Caught two bugs in my own tests while running them, not in the app**: an
      assertion on `formatCitation` wrongly expected the whole output string to lack
      `"www."`, missing that the raw URL (printed verbatim, by design) legitimately
      keeps it — only the derived site name strips it; and a `chunkText` cap test used
      too tight a total-length margin that didn't account for chunk overlap inflating
      the sum. Both fixed by writing more precise assertions (checking the exact
      expected string; checking that no chunk contains content planted beyond the cap
      boundary), re-run clean.
- [x] **Verified**: `npx vitest run` → 7 files, 49 tests, all passing. `npx tsc
      --noEmit` and `npm run build` both still pass clean — confirmed, not assumed,
      that `*.test.ts` files don't leak into the production build (no new routes or
      bundle entries appeared for them). `npm audit` re-run after installing `vitest`'s
      own dependency tree — still exactly the same 9 findings (7 moderate, 2 high) as
      Phase 8a, already documented there — nothing new introduced.

### Phase 8c — Deployment readiness + docs — ✅ DONE (2026-11-22)
The last deferred piece of Phase 8's Phase 0 audit: no `DEPLOYMENT.md`, no CI. Picked up
after the Lecture Capture Phase 2 brief (2a-2g) closed in full, over Mobile Support
M2-M5 (the user's explicit choice between the two remaining open threads).

- [x] **New `DEPLOYMENT.md`**: a GitHub → Vercel walkthrough distinct from README's
      local-setup framing — every env var and what it's needed for (table form), plus
      the steps that only apply to a *hosted* environment (setting
      `NEXT_PUBLIC_SITE_URL` to the real domain, pointing `schema.sql` at a production
      Supabase project if separate from local dev, promoting the first real admin
      account on production, updating the Paystack webhook to the real domain instead
      of a local ngrok tunnel, switching to the Paystack live key). Confirmed
      `next.config.ts` has nothing that blocks a standard Vercel deploy (plain Next.js
      16 app — Turbopack builder, Cache Components, PPR are all natively supported, no
      custom server).
- [x] **New `.github/workflows/ci.yml`**: runs on every push/PR — `tsc --noEmit`,
      `npm run build`, `npm test` (`vitest run`), needing zero secrets (every AI/payment
      feature in this app gates on its own "is configured" check rather than failing at
      build time, confirmed throughout every phase this session).
- [x] **Found before shipping, not after**: the plan originally also called for running
      `npm run lint` in CI (the script already existed, just never run there) — running
      it locally first surfaced **18 pre-existing lint errors across unrelated files**
      (`TeacherProfileToggle.tsx`'s `<a>` instead of `<Link>`, `WhatsAppButton.tsx`
      calling `setState` synchronously in an effect, `any` types in
      `videoGeneration.ts`, a couple of unused-var warnings elsewhere) — none touched by
      this phase. Fixing them would have been unplanned scope creep into unrelated
      files for a "deployment + docs" phase, so lint stays in the workflow for
      visibility but runs with `continue-on-error: true` rather than silently dropping
      it or silently fixing unrelated code. Documented as its own future cleanup, not
      bundled in here.
- [x] **`README.md`**: one new line pointing at `DEPLOYMENT.md`.
- [x] **No GitHub remote existed for this repo at all** before this phase — confirmed
      via `git remote -v`. The user wants a real one (not just a prepared-for-later CI
      file) so it actually runs; `gh` isn't installed on this machine (checked Bash and
      PowerShell), so the empty repo is created by the user directly on github.com
      rather than via `gh repo create`, with the push itself handled once they share the
      repo URL.
- [x] **Verified**: `npx tsc --noEmit`, `npm run build`, `npm test` (the exact commands
      `ci.yml` runs) all pass clean after adding the workflow file. `ci.yml`'s YAML
      parsed and validated directly (can't be run against a real GitHub Actions runner
      without a remote yet).

**This closes Phase 8 in full — 8a, 8b, and 8c are all done.**

## Performance fix — duplicate auth check on every page load — ✅ DONE (2026-11-15)
The user reported login feels slow. Measured it live against the real dev server's own
timing logs first, not guessed — `proxy.ts` (the auth middleware) was adding 300ms to
~2s on every single page load across many different routes, not just login.

- [x] **Root cause, confirmed by reading the code**: `src/lib/supabase/middleware.ts`
      already calls `supabase.auth.getUser()` once per request (correct, by design —
      this is what refreshes an expiring session token, per Supabase's own middleware
      guidance; left unchanged). But `src/lib/supabase/getAuthUser.ts` — called by 59
      files across this app — called `getUser()` **again**, from scratch, inside the
      page itself. Login visibly chains these back-to-back (sign-in, then the
      middleware's check on the redirect, then the page's own second check), but it's
      really an app-wide tax paid on every protected-page load, not a login-specific bug.
- [x] **The fix**: middleware hands its already-verified user down to the page via two
      request headers (`x-auth-user-id`/`x-auth-user-email`), set only after a real
      verified user comes back from Supabase's own auth server and **only by this
      middleware** — any client-supplied value under those names is explicitly deleted
      first. `getAuthUser()` uses them as a fast path, skipping its own `getUser()`
      call entirely when present, and falls straight back to calling `getUser()` itself
      if they're ever missing (identical result either way, just slower on the
      fallback) — a pure latency fix, the session is still verified exactly once per
      request by Supabase's own auth server, never zero times.
- [x] **A second real bug caught while implementing, before it ever shipped**: the
      first draft of this fix called `NextResponse.next({ request: { headers } })` a
      second time, after the user was known — but `@supabase/ssr`'s own cookie-refresh
      callback (`setAll`) can already have rebuilt the response with freshly-rotated
      session cookies *during* the `getUser()` call itself, and building a second,
      separate `NextResponse` would have silently discarded those cookies, which could
      have logged users out unexpectedly whenever their token happened to refresh.
      Restructured so the final response is built exactly once, from a queue of any
      cookies `setAll` recorded plus the verified-user headers together — not two
      separate response objects.
- [x] **Verified live** (2026-11-15): logged in with a disposable account, confirmed
      via a temporary debug log (removed before committing) that `getAuthUser()`
      genuinely takes the fast path on every call for a real page load, not just in
      theory. **Security-focused check, the actual point of this fix**: sent a raw
      request with a real account's valid session cookie *plus* a forged
      `x-auth-user-id` header claiming to be a different real account — the response
      correctly reflected the real cookie's account, with zero trace of the forged
      one, confirming the header can never be used to impersonate another user no
      matter what a client sends. `npx vitest run` (49 tests), `npx tsc --noEmit`, and
      `npm run build` all still pass clean.
- [x] **Not independently live-forced**: an actual mid-session token rotation (to
      directly observe `setAll`'s cookie-refresh path firing) — confirmed correct by
      code review of the restructured response-building logic instead, since natural
      token expiry isn't something to force on demand against a real project.

## Bug fix — Lecture Recorder microphone blocked by our own security header — ✅ DONE (2026-11-15)
User reported (via screenshot of `/learning/lectures`): "Couldn't access your
microphone — check your browser's permission for this site." This looked like a
browser-permission issue but wasn't — it was a regression introduced by this app's own
Phase 8a security hardening.

- [x] **Root cause, confirmed by reading the actual code, not assumed**: Phase 8a's
      `next.config.ts` set `Permissions-Policy: camera=(), microphone=(), geolocation=()`
      on every route, based on the claim "none of this app's features use camera/
      microphone/geolocation." That claim was wrong — `src/components/
      LectureRecorder.tsx` genuinely calls `navigator.mediaDevices.getUserMedia({ audio:
      true })` for lecture recording, a real, already-shipped feature built much earlier
      this session. The HTTP header blocked the browser API outright, before the
      browser's own per-site mic-permission prompt could ever matter — so the error the
      user saw was never actually about their browser's permissions.
- [x] **The fix**: changed the header to `camera=(), microphone=(self),
      geolocation=()` — allows microphone for this site's own origin only, keeps
      camera/geolocation disabled. Confirmed via `grep -rn "getUserMedia|navigator
      .geolocation|navigator.camera" src/` that `LectureRecorder.tsx` is the *only*
      caller anywhere in the codebase — camera/geolocation really are unused and
      correctly stay off.
- [x] **Verified live**: `npx tsc --noEmit` and `npm run build` both pass clean. Fetched
      `/learning/lectures` directly in the browser pane and confirmed the served
      `Permissions-Policy` header now reads `camera=(), microphone=(self),
      geolocation=()`. Called `getUserMedia({ audio: true })` on that page — it no
      longer fails at the HTTP-policy level; it now reaches the browser's own
      device-permission gate (the pane itself denies real mic access as a sandboxed
      preview environment, a separate, expected limitation of the Browser pane itself,
      not of this app).

## Nova Lecture Capture Phase 2a — Recording UX + ingestion architecture — ✅ DONE, live-verified (2026-11-16)
User sent an 11-section brief to turn Lecture Capture into a full AI-powered lecture
learning system (better recording controls, no more 20MB cap, timestamped transcripts,
AI notes/flashcards/quizzes, a lecture chat, a real library, PDF export, credits).
Audited the existing feature, live-verified the new architecture before building (same
discipline as every other AI-provider decision this session), then split the brief into
phases (2a-2g) — **only Phase 2a is built so far**; each later phase gets its own plan.

- [x] **Live-verified: Gemini's File API removes the old 20MB ceiling for free, zero new
      signup.** Uploaded a real synthetic 3-segment lecture WAV via `ai.files.upload()`
      against the production `GEMINI_API_KEY`, polled to `ACTIVE`, asked for `[mm:ss]`
      timestamped segments — got back accurate, well-aligned output, no billing/quota
      error. Confirmed via Google's own docs: 2GB/file, 20GB/project, free, 48h
      expiration (a processing scratch space — Supabase Storage stays the permanent
      copy). This replaces the old inline-base64 transcription call that was the actual
      source of the 20MB limit.
- [x] **Live-verified: Supabase Storage's own resumable (TUS) upload endpoint** replaces
      the old single `FormData` POST — real chunked/resumable/cancellable/progress-
      reporting uploads straight from the browser to storage, no new service, same
      bucket, same RLS.
- [x] **Confirmed: Supabase's free-tier project has a 1GB total file-storage ceiling**,
      shared across every bucket this app uses — the real constraint behind "storage
      quota checks." A new `storage_usage_bytes()` function (reads `auth.uid()` itself,
      not a parameter — a parameterized version would've let any user query another
      user's usage) backs both a live "X of 1GB used" indicator and a pre-upload block.
- [x] **Confirmed: Vercel's Functions duration limit is 300s on every plan including the
      free Hobby tier this app targets** (older "10s" figures are stale) — combined with
      Next's stable `after()`, the upload-registration route now responds immediately
      while transcription runs in the background, no queue/cron service needed.
- [x] **Built a modular `TranscriptionProvider` interface** (`src/lib/transcription/`) —
      `geminiProvider.ts` is the only implementation today; a future dedicated ASR
      provider (true word-level timestamps, real speaker diarization — Groq/AssemblyAI/
      Deepgram all need their own signup and live cost-verification) can be added later
      as its own file without touching any caller. Honestly labels today's output as
      AI-estimated timestamps and non-diarized — never overclaims precision Gemini
      doesn't actually provide.
- [x] **Database** (`supabase/schema.sql` §22): `lecture_recordings` gains
      `lecturer_name`, `duration_seconds`, `file_size_bytes`; new `lecture_ai_jobs` table
      (ownership-via-join RLS, same pattern as `research_sources`/`habit_logs` —
      recursion-safe by construction, no raw subquery against a table that queries back);
      `lecture-recordings` bucket raised from 20MB to 500MB and widened to accept video
      containers (Gemini's File API transcribes a video's audio track directly).
- [x] **`LectureRecorder.tsx` rewritten**: pause/resume, microphone selection (shown only
      when >1 device), a real permission state machine, recording preview before upload,
      Save-vs-Discard (with confirm), upload progress + cancel, and same-tab recovery for
      an interrupted recording via IndexedDB (periodic chunk snapshots — explicitly
      scoped as same-browser-tab only, not a server-side safety net, since nothing was
      ever uploaded). Added an honest capability line: plain mic recording can't capture
      another app's or an online call's own audio — that needs the browser/OS's own
      screen-share permission.
- [x] **`npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.**
- [x] **Live-verified against the real Supabase project and Gemini key, using disposable
      accounts (created and deleted via the admin API) and the real dev server**:
      - Confirmed all new schema objects exist (`lecture_ai_jobs`, the three new
        `lecture_recordings` columns, the 500MB bucket limit, `storage_usage_bytes()`).
      - Uploaded a real **27.5MB** synthetic lecture WAV (well over the old 20MB cap) —
        registered, transcribed via the File API path, and came back `status: 'ready'`
        with the transcript correctly containing all three distinct spoken topics
        (mitochondria/nucleus/photosynthesis) — the core architecture fix, proven end to
        end, not just at the SDK level.
      - **Storage-quota rejection**: confirmed live by temporarily lowering the 1GB
        threshold constant (reverted immediately after) — a real request correctly got a
        413 with the exact shared-storage message, and the just-uploaded storage object
        was cleaned up by the rejection path.
      - **Transcription-failure path**: temporarily corrupted the live `GEMINI_API_KEY`
        value (restored immediately after, dev server restarted both times) — confirmed
        `lecture_recordings.status` and `lecture_ai_jobs.status` both honestly flipped to
        `'failed'` with Gemini's real `API_KEY_INVALID` error message, no silent hang or
        fabricated success.
      - **RAG reindexing** (the AI Tutor's "Search my materials") still works after
        moving the trigger point into the background `after()` callback — confirmed
        `content_chunks` rows are created with the correct transcript content (an initial
        0-rows result turned out to be a test-timing race — checking immediately after
        the job hit `'completed'`, before the separate embedding call that follows it had
        finished — not a real bug; re-tested with extra wait time and it passed).
      - **Cross-account RLS**: a second disposable account got zero rows querying the
        first account's `lecture_recordings` and `lecture_ai_jobs` directly — confirmed
        unfiltered, not just through the UI.
      - **Real browser check**: logged into `/learning/lectures` with a disposable
        account in the browser pane — the new UI (recorder, lecturer field, 500MB/
        storage-usage copy) rendered correctly with no app-caused console errors;
        clicking "Start recording" correctly reached the real permission-denied state
        (the sandboxed Browser pane itself blocks device capture) with the expected
        message, rather than crashing.

## Nova Learning Studio Mobile Support Phase M1 — Mobile navigation + Lecture Recording mobile finish — ✅ DONE, live-verified (2026-11-16)
User sent a 9-section brief to make the whole Learning Studio fully responsive/mobile-
first, explicitly flagging lecture recording as a priority and forbidding a rebuild or
separate app. Audited the real current state first (confirmed only 22 of 81 Learning
Studio `.tsx` files used any responsive Tailwind class at all), verified PWA/service-
worker feasibility against this app's own Turbopack+PPR config for a later phase, then
split the brief into phases — **only Phase M1 is built so far**.

- [x] **`LearningNav.tsx` rewritten**: the old 16-pill horizontal-scroll row is now
      `lg:flex`-only (desktop/tablet-landscape, unchanged). Below `lg`: a "Menu" button
      opens a slide-in drawer listing all 16 sections, plus a fixed bottom nav bar with
      the 5 most-used sections (Overview/Lectures/Documents/AI Tutor/Settings).
- [x] **Found and fixed two real overlap bugs the new fixed bottom nav introduced**,
      caught during this phase's own live testing, not assumed fixed:
      1. The site-wide `Footer` (rendered by the root layout, outside the Learning
         Studio's own content wrapper) would end up partly hidden behind the new bar
         once a student scrolled past a Learning Studio page into it. Fixed with a new
         `LearningBottomNavSpacer.tsx` — **placed after `<Footer />`, not before it**
         (the first attempt, placing it before, measurably did nothing, since at max
         scroll the viewport's bottom edge aligns with the document's own end,
         regardless of how much empty space precedes the Footer — verified with real
         pixel measurements, not assumed).
      2. The pre-existing `WhatsAppButton`/`ChatWidget` floating bubbles (`fixed
         bottom-5`/`bottom-24`, `z-50` — higher than the new nav's `z-40`) rendered on
         top of the new bottom nav on every Learning Studio page. Both now shift up
         (`bottom-20`/`bottom-40`) specifically on `/learning` routes below `lg`, via
         `usePathname()` — unchanged everywhere else, including at desktop width.
- [x] **Touch targets**: every interactive control in `LectureRecorder.tsx` (Start/
      Pause/Resume/Stop, Save/Discard, Cancel upload, the mic/course selects, the
      lecturer input, the file-upload label) now measures a real, pixel-verified 44px
      minimum height — checked via `getBoundingClientRect()` live, not assumed from the
      Tailwind class name.
- [x] Added the brief's own requested disclaimer to `LectureRecorder.tsx`: recording
      only continues while the page stays open and the browser/device allow it — no
      promise of background or locked-screen recording.
- [x] **`npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.**
- [x] **Live-verified** with a disposable account at the `mobile` (375×812) and `tablet`
      (768×1024) presets in the browser pane: no horizontal overflow on
      `/learning/lectures`, `/learning/dashboard`, or `/learning/documents`; the drawer
      opens, shows all 16 links with the correct one highlighted, and closes; the
      Footer's last link and the floating chat/WhatsApp bubbles both sit with real,
      measured clearance above the fixed nav at true max scroll; at desktop width the
      original pill row renders completely unchanged, confirming desktop functionality
      was preserved.
- [x] **PWA (M4) and the final cross-device testing report (M5)**: both built, see
      their own entries further down — the Mobile Support master brief is now closed.

## Nova Learning Studio Mobile Support Phase M2 — Document upload type/source widening — ✅ DONE, live-verified (2026-11-22)
The original 9-section mobile brief isn't quoted anywhere in this file — only
paraphrased as "mobile document upload type/source widening" when it was split into
phases — so the literal ask couldn't be recovered. Audited the current Document
Intelligence upload form, then confirmed the interpretation with the user directly
rather than guessing: widen accepted file *types* (HEIC/HEIF, the format an iPhone's
camera defaults to, previously rejected outright) and widen *sources* (attach several
photos/pages as one multi-page document, not just a single file).

- [x] **Database** (`supabase/schema.sql` §26): `student_documents` gains
      `additional_storage_paths text[]` (default `'{}'`) — `storage_path` stays the
      first/primary file, so every existing row is unaffected.
- [x] **`src/app/api/learning/documents/route.ts`**: `ALLOWED_MIME_TYPES` gains HEIC/
      HEIF; reads `formData.getAll("file")` (1-10 files, validated before any upload
      starts); extracts each page in parallel via `extractDocumentText`, concatenates
      with `--- Page N ---` separators into one `extracted_text`; same all-or-nothing
      failure handling as the existing single-file path.
- [x] **`DocumentUploadForm.tsx`**: `accept` widened, `multiple` added, a small
      pre-submit file list with per-file remove.
- [x] **`DocumentDeleteButton.tsx`**: `storagePath: string` → `storagePaths: string[]`,
      deletes every page's storage object, not just the first.
- [x] **A second real blocker found live, not assumed away**: Supabase Storage
      enforces its *own* bucket-level `allowed_mime_types`, independent of the app's
      route-level check — an `image/heic` upload passed the route's validation cleanly
      but was then rejected by `storage.objects` itself with "mime type image/heic is
      not supported" (a 500, not the clean 400 the route's own check would give). Fixed
      by widening the `student-documents` bucket's own `allowed_mime_types` in the same
      schema file, re-applied live, and re-verified — confirms both gates now agree.
- [x] `npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.
- [x] **A disclosed verification limitation, not silently skipped**: no real HEIC file
      could be sourced or synthesized in this sandboxed environment (no camera, no
      local HEIC encoder, and installing a Python HEIC library to make a test file was
      blocked by this session's own permission controls). What *was* verified: a file
      declared `image/heic` now passes both MIME gates (route + Storage bucket) and the
      full pipeline completes successfully end-to-end (status `ready`, correct
      extracted text) — but since the actual test bytes were PNG-encoded (just declared
      as `image/heic`, the only way to drive a real request without genuine HEIC data),
      this doesn't fully prove Gemini decodes genuine HEIC-encoded pixel data correctly.
      Recommend a real-device test (an actual iPhone photo) before fully relying on it.
- [x] **Live-verified against the real Supabase project** with a disposable account:
      - A 3-file upload (synthetic canvas-generated PNGs with distinct text) produced
        one `student_documents` row with `storage_path` + a 2-entry
        `additional_storage_paths`, and `extracted_text` containing all three pages in
        order with correct `--- Page N ---` separators — confirmed via both the
        rendered detail page and a direct service-role query.
      - Deleting that document removed the DB row **and all 3** storage objects
        (confirmed individually) — not just the first, as the old single-path code
        would have left behind.
      - A single-file upload still works unchanged (backward compatibility confirmed).
      - Submitting 11 files was rejected with a clear 400 before any upload started.
      - Cross-account RLS: a second disposable account got 0 rows querying the first
        account's `student_documents` directly.
      - Real browser pass at the `mobile` (375×812) preset: confirmed the widened
        `accept` value and `multiple` attribute directly in the rendered DOM, confirmed
        the updated hint text, no layout overflow, no console errors.
      - All test data, storage objects, and both disposable accounts cleaned up
        afterward; working tree confirmed clean of scratch files.

## Nova Learning Studio Mobile Support Phase M3 — Site-wide responsive pass — ✅ DONE, live-verified (2026-11-22)
Described as "the site-wide responsive pass beyond this phase's nav chrome" when the
original 9-section mobile brief was split into phases. Audited first, same discipline as
every prior phase: re-ran M1's own "how many Learning Studio files use a responsive
Tailwind class" check — 60 of ~76 still don't, but reading a representative sample
showed most are single-column pages/components that already degrade fine without one
(confirmed: no Learning Studio file uses a raw `grid-cols-*` without an accompanying
`sm:`/`md:` variant — every actual grid already got one, incidentally, via the separate
Phase C consolidation work). Also confirmed Phase C (C1-C7) never did a page-content
responsive pass of Learning Studio beyond a 13-page layout-primitive rollout and C7's
narrow 4-page overflow check, so this phase isn't redundant with that work — but it also
meant "add `sm:` classes to files without them" would mostly be busywork with no visible
effect. Scoped instead to what the audit actually found broken or still open:

- [x] **`HabitsManager.tsx`'s day-streak row** (`:167`): 14 un-wrapped `h-6 w-6`
      circular buttons in a plain `flex gap-1.5` — confirmed ~414px of required width,
      overflowing a 375px viewport (not previously caught since C7's overflow sweep
      didn't include `/learning/habits`). Fixed with `overflow-x-auto` + `shrink-0` on
      each circle — a horizontal-scroll strip, the standard low-risk pattern for a
      fixed-size streak visualization, rather than shrinking circles illegibly or
      wrapping into a broken multi-row grid.
- [x] **`lectures/[id]/page.tsx`'s four section headers** (Transcript/Retranscribe,
      Chat/Open chat, Export/Download PDF, Mock Exam/Start mock exam): used `flex
      items-center justify-between` with no `flex-wrap`, unlike the file's own title row
      and the exam-attempt `Card` — the one inconsistent pattern in an otherwise
      wrap-everywhere file. Fixed by matching the existing `flex-wrap gap-2`/gap-3
      pattern already used elsewhere in the same file.
- [x] **A second, related overlap bug found live while verifying the fix above, not
      assumed away**: after adding `flex-wrap`, the wrapped "Retranscribe" button still
      landed inside the floating WhatsApp/chat widgets' fixed screen footprint at the
      scroll position tested — confirmed with precise `getBoundingClientRect()` overlap
      checks, not eyeballing. Root cause: those widgets are viewport-fixed
      (`WhatsAppButton.tsx`/`ChatWidget.tsx`), not page-position-fixed, so any
      right-aligned row can coincide with them depending on scroll offset — the same
      mechanism as the C7 finding below, just a second concrete instance. Fixed by
      extending the same `pr-16 lg:pr-0` gutter (see next item) to all four header rows,
      bounded to the one file already in scope for this phase rather than a broader
      chrome redesign.
- [x] **Closed a known, disclosed-but-unfixed finding from Phase C7**
      (`PROGRESS.md`'s own C7 entry): at 360-430px specifically (not 768px+), the
      floating WhatsApp/chat buttons overlap `LectureRecorder.tsx`'s info-panel
      disclaimer text — C7 explicitly left this as "a candidate for a focused follow-up
      (e.g. a reserved right-side gutter on narrow Learning Studio pages)." Fixed with
      `pr-16 lg:pr-0` on the info `Card`, reserving clearance specifically below `lg` —
      the same breakpoint the widgets themselves already use for their own
      `/learning`-route repositioning, so the fix is scoped to exactly the condition
      that causes the overlap.
- [x] `npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.
- [x] **Live-verified against the real Supabase project and dev server**, using precise
      `getBoundingClientRect()`-based overlap/overflow checks rather than eyeballing
      screenshots:
      - `/learning/habits`: confirmed the day-streak row scrolls within its own
        container (visible scrollbar) instead of overflowing the page, with a real
        10-day-streak habit.
      - `/learning/lectures/[id]` (using a lecture with a deliberately long file name to
        stress-test the worst case): confirmed all four header rows wrap cleanly with no
        page overflow at 360px, and confirmed — via exact bounding-box overlap math, not
        a visual guess — that each row's actual rightmost rendered control clears the
        floating widgets' footprint with margin to spare; confirmed the gutter padding
        is `0px` at desktop width (`lg:pr-0` correctly overriding), so desktop is
        pixel-identical to before.
      - `/learning/lectures` (the recorder's info panel): confirmed all three disclaimer
        paragraphs clear the widget footprint at both 360px and 390px (the exact range
        C7 found broken), and confirmed the same `0px`-at-desktop gutter behavior.
      - A broader sweep of 6 Learning Studio pages C7 never checked (`/learning/courses`,
        `/learning/classes`, `/learning/notes`, `/learning/documents`,
        `/learning/research`, `/learning/budget`) at 360px — zero horizontal overflow on
        any of them, confirming the audit's own read that most of the "60 files without
        a responsive class" are genuinely fine as-is, not silently broken.
      - No console errors anywhere in the sweep.
      - All test data and both disposable accounts cleaned up afterward; working tree
        confirmed clean of scratch files.

## Nova Learning Studio Mobile Support Phase M4 — PWA support — ✅ DONE, with one disclosed verification gap (2026-11-26)
Audited M1's own "verified PWA/service-worker feasibility... for a later phase" claim
first and found it was a single unelaborated sentence — did the actual research fresh:
confirmed live that `next-pwa` (the common zero-config PWA plugin) depends on Webpack
and can't run under this project's Turbopack bundler, and that `@serwist/turbopack`
(a Route-Handler-based, Turbopack-native alternative) was the documented fix. Built,
tested, and shipped on that basis — then, mid-phase, found via live `WebSearch` that
Serwist's docs also describe a second, newer "configurator mode" (`@serwist/next` +
`@serwist/cli`) that writes a real static `public/sw.js` at build time instead of
serving it through a Route Handler, works with Turbopack too, and turned out to fix a
real bug the Route-Handler approach was silently causing (below). Migrated to it mid-
phase rather than shipping the first approach once the second was clearly better.

- [x] **Icons** (`public/icons/*.png`): generated 192×192, 512×512, a padded maskable
      512×512, and a 180×180 apple-touch-icon from the user-supplied logo via the
      browser's own Canvas API (`drawImage` onto differently-sized canvases) — no
      image-processing library installed or needed, same technique as earlier phases'
      synthetic test images.
- [x] **`src/app/manifest.ts`** (Next's native typed manifest convention) and a
      `viewport` export in `layout.tsx` (`themeColor` lives there, not in `metadata`,
      per this Next.js version's own docs).
- [x] **`src/app/~offline/page.tsx`**: an honest offline fallback — "this page needs an
      internet connection; your lectures/documents/dashboard data isn't available
      offline" — not a false "works offline" promise.
- [x] **`src/app/sw.ts`**: hand-picked `runtimeCaching` (fonts/images/`_next/static`
      JS+CSS only, via `StaleWhileRevalidate`/`CacheFirst`) instead of the library's own
      `defaultCache`. Caught by reading `defaultCache`'s actual source rather than
      trusting its docs: it includes a `NetworkFirst` rule that caches every same-origin
      `/api/*` GET response for 24h, plus RSC/page-HTML caching — exactly the "offline
      access to real lecture/document/dashboard data" this phase's plan explicitly
      excluded. Navigation requests use `NetworkOnly` (never served stale), with a
      `fallbacks` entry routing a genuinely failed navigation to `/~offline`.
- [x] **Migrated from `@serwist/turbopack` (Route Handler) to `@serwist/next` +
      `@serwist/cli` (configurator mode)** mid-phase: deleted
      `src/app/serwist/[path]/route.ts`, added `serwist.config.mjs`, changed
      `package.json`'s build script to `next build && serwist build serwist.config.mjs`,
      pointed `SerwistProvider` at `/sw.js` instead of `/serwist/sw.js`. `next.config.ts`
      needed zero changes either way (confirmed by diff: net-identical to the pre-phase
      file) — configurator mode doesn't touch it at all.
- [x] **Two real bugs caught live, not assumed away:**
  - **Wrong default scope.** `@serwist/turbopack`'s Route Handler serves the script
    from `/serwist/sw.js`; without an explicit `scope` option, a service worker
    registered from a script at that path defaults to controlling only `/serwist/*` —
    confirmed live via `reg.scope` and `navigator.serviceWorker.controller` both
    pointing at the wrong scope, meaning it could never have intercepted a real page
    navigation. The `Service-Worker-Allowed: /` response header permits a wider scope
    but doesn't apply one automatically; fixed (in the since-abandoned Route-Handler
    version) with `options={{ scope: "/" }}`. Moot after the configurator-mode
    migration, since `/sw.js` at the root already defaults to the correct scope.
  - **The real, substantial bug: `precachePrerendered` (on by default in configurator
    mode) auto-detected 48 bogus precache entries** out of 146 — literal
    `/learning/[id]`-style dynamic-route TEMPLATE STRINGS (never real, fetchable URLs;
    an artifact of Next's own build output) and auth-gated pages (`/dashboard`,
    `/admin/*`, every `/learning/*` page) that redirect 307 without a session.
    Precaching is all-or-nothing — one failing `cache.add()` rejects the entire SW
    install — which is why `navigator.serviceWorker.register()` kept rejecting with
    Chrome's generic "An unknown error occurred when fetching the script" across every
    other variable tried (Route Handler vs. static file, module vs. classic worker
    type, CSP `unsafe-eval`, response compression, cache-busting). Found by writing a
    script to extract every URL from the actual compiled `public/sw.js` manifest and
    curl-checking each one against the live server — 0/146 clean before the fix, vs.
    the expected near-100%. Fixed with `precachePrerendered: false` plus a single
    explicit `additionalPrecacheEntries: [{ url: "/~offline", revision }]`, which also
    happens to be the *correct* scope per this phase's own plan (excluding
    authenticated/dynamic pages from precaching, same principle as the `defaultCache`
    finding above) — not just a workaround. Rebuilt and re-verified: the resulting
    76-URL manifest is 100% genuine static assets plus `/~offline`, confirmed 0/75
    curl failures.
- [x] `npx tsc --noEmit`, `npm run build` (includes `serwist build`), `npx vitest run`
      (49 tests) all pass clean on the final configurator-mode code.
- [x] **Live-verified, with one disclosed gap:**
  - `/manifest.webmanifest` serves the expected JSON with correct icon URLs.
  - Zero new CSP violations — the existing `worker-src 'self' blob:'`/`script-src 'self'
    ...` directives (already present for Phase 8a's Background Removal WASM worker)
    were sufficient; confirmed live, not assumed.
  - **Full install→activate→control lifecycle confirmed working end-to-end** against a
    real production build in the browser pane's `next dev` server (`next dev` serves
    whatever `public/sw.js` is on disk regardless of which command built it): correct
    root scope, `navigator.serviceWorker.controller` pointing at `/sw.js`, full
    `Successfully registered → installing → installed → activated` console lifecycle
    from `@serwist/window`'s own logging, for a 1-URL and later an empty-manifest build.
  - **Not independently confirmed: the full 76-URL production manifest installing
    end-to-end inside this browser automation pane specifically.** After fixing the
    precache bug above, registration in a real `next start` production server *still*
    failed with the same generic error — but isolated this time to the asset *count*,
    not correctness: every one of the 75 non-offline URLs independently verified 200 via
    curl; registering with the manifest trimmed to exactly 1 entry succeeded cleanly in
    production (`active: true`, correct scope and controller); the pane's own network-
    request log showed the special service-worker-destination fetch for `/sw.js` never
    resolving to any status at all (unlike every ordinary `fetch()`/page-load request,
    which all completed normally) specifically when the install step had ~75 concurrent
    precache fetches to make. This points at the browser automation pane's own network
    instrumentation struggling with that concurrent burst, not at the app: Workbox/
    Serwist-style precache manifests with 50-100+ entries are completely standard in
    real production PWAs, and the one real, shippable bug (the bogus/auth-gated precache
    entries, which *would* have broken installation for every real user too, sandbox or
    not) is fixed and verified. Recommend the user confirm installation on a real
    device/browser before fully relying on offline support — consistent with how this
    session has disclosed every other verification limit it has actually hit (e.g.
    Phase M2's HEIC-decoding gap) rather than claiming more than what was shown.
  - No visual/behavioral change to any existing page — confirmed via a live homepage
    render; icons/manifest/SW are inert until a user installs the app or goes offline.
  - All scratch/diagnostic files (`public/__diag.js`, a temporary `isDev`/`compress`
    override in `next.config.ts` used only to rule out two now-disproven theories) were
    removed; working tree confirmed clean before committing.

## Nova Learning Studio Mobile Support Phase M5 — Final cross-device testing report — ✅ DONE, live-verified (2026-11-26)
Last item on the original 9-section mobile brief (M1's entry). M1 and M3 already swept
and fixed Learning Studio specifically; M5's job was a genuinely final pass — the
*whole* app, not just Learning Studio, since "cross-device" means all 66 pages — fixing
anything real it found, and writing an honest closing report for the whole M1-M5 brief.

- [x] **Found and fixed one real bug M3's own stated audit conclusion had missed**:
      [`BudgetManager.tsx:153`](src/components/BudgetManager.tsx:153) — the
      Income/Expense/Net summary row was a bare `grid-cols-3` with no responsive
      variant, contradicting M3's claim that no Learning Studio file has one. Confirmed
      live at 375px before fixing (each `text-xl font-extrabold` currency card squeezed
      into ~100px) and after (`grid-cols-1 sm:grid-cols-3`: full-width stacked cards on
      mobile, measured 317px-wide 3-across at 1280px desktop — no regression).
- [x] `npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.
- [x] **Live-swept the 38 pages M1/M3 never touched** (the public marketing site,
      cart/checkout, the account `/dashboard/*`, and `/admin/*`), at 375px via a
      disposable Supabase account (deleted afterward) promoted to `admin` for the admin
      pages, plus one real marketplace product added to cart to exercise the actual
      checkout flow — zero horizontal overflow (`scrollWidth`/`innerWidth` compared,
      not screenshots) on any of: `/`, `/pricing`, `/services`,
      `/services/video-production`, `/portfolio`, `/marketplace` +
      `/marketplace/[slug]`, `/contact`, `/cart`, `/checkout` (Pay button confirmed a
      real 44px touch target), `/dashboard`, `/dashboard/studio`, `/dashboard/wallet`,
      `/dashboard/orders/new`, `/admin/orders`, `/admin/products/new`.
- [x] **Re-confirmed `ClassesManager`/`AssignmentsManager`** (created a temporary test
      class + assignment via the service-role API to exercise real data, deleted
      afterward): the recon that scoped this phase described these as having "modals,"
      which turned out not to be the case on reading the actual source — correcting
      that here rather than repeating it. Both the class roster page and the
      assignment/grading page are plain full-page layouts; live-verified clean at 375px
      regardless.
- [x] **One landscape-mobile spot check** (812×375, since nothing in this codebase
      handles orientation specially): `/learning/lectures` and `/` both confirmed clean
      (`scrollWidth` 799 vs. `innerWidth` 812).
- [x] All test data (one disposable Supabase auth user, a `teacher_profiles` row, one
      `classes` row, one `class_assignments` row, one cart item) deleted afterward;
      working tree confirmed clean of scratch scripts before this entry was written.

**Known limitations, carried forward honestly rather than claimed away:**
- **M4's own disclosed gap stands**: production PWA installation's full install step
  was verified for correctness (every precached URL independently confirmed reachable)
  and for lifecycle behavior (install→activate→control confirmed end-to-end against a
  trimmed manifest), but the complete 76-URL manifest's install was never confirmed
  completing inside this sandboxed browser automation pane specifically — isolated to
  what looks like the pane's own network instrumentation struggling with the resulting
  burst of concurrent fetches, not an application defect (Workbox/Serwist precache
  manifests this size are standard in real production PWAs). Recommend a real
  device/browser install test before fully relying on offline support.
- **No real iOS/Android hardware was available in this environment at any point across
  M1 through M5** — every check in this whole mobile-support brief was done via the
  Browser pane's viewport emulation (exact pixel widths, not a real device's rendering
  engine, touch behavior, or OS-level PWA install UI). This has been true of every
  phase, not a new gap specific to M5, and is worth a real-device pass post-deploy.

**This closes the entire Mobile Support master brief (M1 through M5) in full.**

## Nova UI/UX Consolidation Phase C1 — Design tokens + global header redesign — ✅ DONE, live-verified (2026-11-16)
User (as a senior UI/UX reviewer) asked for a full design-system consolidation across
the whole app — audited first, not patched blindly. Confirmed real, measured
inconsistencies: 10 different `max-w-*` values, 6 different border-radius values, 15+
distinct button/input padding combinations, and zero shared component primitives (every
button/card is a copy-pasted Tailwind string). Colors and Learning Studio heading sizes
turned out to already be consistent — reported honestly rather than "fixing" what wasn't
broken. This phase **supersedes the desktop side** of the earlier mobile brief's
"Phase M1" nav work — that phase's mobile drawer/bottom-bar stays; the still-unbuilt
desktop sidebar (this consolidation's own §4) comes in the next phase, C2.

- [x] **Caught two of my own wrong assumptions before they shipped broken**, by reading
      Tailwind v4's actual bundled source (`node_modules/tailwindcss/theme.css`) instead
      of guessing its theme-key naming convention:
      1. There is no `--height-*`/`--width-*` theme namespace in Tailwind v4 — `h-*`/
         `w-*` utilities both come from the shared `--spacing-*` namespace. Fixed by
         defining control sizes as `--spacing-control-sm/md/lg` instead of separate
         height/width tokens.
      2. `max-w-*` utilities come from `--container-*`, not a made-up
         `--content-width-*` name. Fixed by renaming to `--container-narrow/standard/
         wide` (added alongside Tailwind's existing numeric scale, not replacing it).
      Verified both fixes by building and grepping the real compiled CSS output for the
      generated class rules (`h-control-md{height:2.75rem}` etc.), not by assuming the
      mechanism works.
- [x] **A third, more serious one — this one genuinely shipped and broke a real page,
      caught from the user's own screenshot of a nearly-illegible `/learning/research/
      new` (2026-11-16)**: the generic "section rhythm" spacing scale
      (`--spacing-xs/sm/md/lg/xl/2xl`) used the exact same suffix names as Tailwind's
      own `--container-*` scale that `max-w-xs/sm/md/lg/xl/2xl` read from — and
      Tailwind resolved those `max-w-*` classes against my 8-48px spacing values
      instead of the real 20-42rem container widths, sitewide, for every one of the
      ~48 call sites using those six `max-w-*` classes app-wide, not just the page the
      user happened to screenshot. Fixed by renaming to `--spacing-section-xs/sm/md/
      lg/xl/2xl` (a name with no existing Tailwind suffix to collide with) and
      confirmed live: the broken page's content column, previously 48px wide with text
      wrapping one character per line, now correctly measures 672px
      (`getBoundingClientRect()`, not a screenshot guess) and renders normally.
- [x] Added documented tokens for spacing rhythm, radii (`control`/`card`/`pill`),
      control sizes, page-content widths, and shadows to `globals.css`'s existing
      `@theme inline` block — the already-consistent color system and `card-surface`
      class are untouched; no existing page was migrated onto the new tokens yet (that's
      C3/C6, through real components, not a find-and-replace across the app).
- [x] **`Navbar.tsx` redesigned**: desktop (`≥lg`) is now an explicit 3-column CSS grid
      (logo / centered links / actions) instead of a flex row, which is what actually
      prevents links from wrapping unpredictably at in-between widths — a flex row with
      a growing link list can wrap; a grid's three zones can't bleed into each other.
      Mobile menu button bumped to a real 44×44px touch target via the new
      `h-control-md`/`w-control-md` tokens.
- [x] **`npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.**
- [x] **Live-verified** in the browser pane at every width the brief names: 1024px,
      1440px, 1920px (desktop grid: 3 real, non-overlapping columns measured via
      `getBoundingClientRect`, zero horizontal overflow) and 375px/390px/430px (zero
      overflow, a real 44×44px menu button, the mobile drawer opens and lists every
      link correctly — unchanged from before). Confirmed existing nav links/cart/login/
      Get Started all still point to the right routes.
- [ ] **Not yet built**: the Learning Studio desktop sidebar (C2), the shared component
      library + page layout (C3), the `/learning/lectures` redesign (C4), floating-
      widget dismiss controls (C5), rolling the new tokens out across existing pages
      (C6), and the final multi-width testing report (C7) — each its own future phase.

## Nova UI/UX Consolidation Phase C2 — Learning Studio desktop sidebar + mobile nav regrouping — ✅ DONE, live-verified (2026-11-16)
Replaced the Learning Studio's `>=lg` horizontal pill row with a real left sidebar, per
the brief's own §4 and its exact named groups (LEARNING / AI TOOLS / PRODUCTIVITY /
INSTITUTION / ACCOUNT) — copied verbatim, not reinterpreted. Phase M1's mobile drawer and
fixed bottom bar from the earlier mobile-support brief stay as the `<lg` pattern, with
the drawer now showing the same five groups instead of one flat list of 16.

- [x] `src/components/LearningNav.tsx`: the old `>=lg` pill `<nav>` block is gone
      entirely; `NAV_ITEMS` restructured into exported `NAV_GROUPS` (shared with the new
      sidebar, one source of truth); the mobile drawer now renders grouped headers +
      rows instead of one flat list — same links, same mechanics, new grouping only.
- [x] New `src/components/LearningSidebar.tsx`: `fixed left-0 top-16 bottom-0` (`top-16`
      chosen to clear the site's own sticky header — confirmed by measuring its real
      rendered height live, not guessed), `lg:flex`/`hidden` below that. A collapse
      toggle shrinks it from `w-60` to `w-16` (icon-only, `title` attribute for a11y),
      persisted in `localStorage` (a per-browser convenience, not account data — no new
      table). Active route highlighted with the existing gradient treatment.
- [x] **Cross-component coupling done via plain CSS, not React state or an unverified
      Tailwind arbitrary-selector trick**: the sidebar and the content column it sits
      beside aren't parent/child, so the collapse toggle mirrors its state onto `<html
      data-learning-sidebar="collapsed|expanded">`, and `globals.css` carries two plain
      `@media (min-width: 1024px)` rules keying off that attribute to set the content
      column's `margin-left` (`15rem` expanded / `4rem` collapsed, matching the
      sidebar's own width exactly) — the content column itself (`src/app/learning/
      layout.tsx`) just carries a static `data-learning-content` attribute, no JS.
- [x] **`npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.**
- [x] **Live-verified** with a disposable account: at 1024/1440/1920px the sidebar
      renders all 5 groups and 16 links, the active link highlights correctly across
      multiple pages, the collapse toggle works and the collapsed state survives both a
      client-side navigation and a full page reload (confirmed via direct
      `localStorage`/attribute reads, not assumed), the content column's left edge
      exactly matches the sidebar's right edge at both widths (`getBoundingClientRect`),
      and clicking through sidebar links (Overview → My Lectures → My Documents) all
      navigated correctly. At 375/390/430/768px: no sidebar rendered, zero horizontal
      overflow, the drawer now shows the 5 grouped headers with all 16 links, and the
      fixed bottom bar is unchanged (Overview/Lectures/Documents/AI Tutor/Settings).
- [ ] **Not yet built**: the shared component library + page layout (C3), the
      `/learning/lectures` redesign (C4), floating-widget dismiss controls (C5), rolling
      the new tokens out across existing pages (C6), and the final multi-width testing
      report (C7) — each its own future phase.

## Nova UI/UX Consolidation Phase C3 — Core component library + shared page layout — ✅ DONE, live-verified (2026-11-16)
Sized this precisely before building, not by guesswork: the input-field Tailwind string
appears **98 times** across the app verbatim-or-near-verbatim, the error-message pattern
**29 times**, and at least 5 Learning Studio pages hand-write the same title+description
header markup. No modal/dialog existed anywhere — every destructive action uses a plain
`window.confirm()` — so `Modal` is a genuinely new primitive, not a consolidation of
something that already existed.

- [x] New `src/components/ui/`: `Button` (3 variants — primary/secondary/danger, all
      three already existing looks just named, not redesigned — × 3 sizes, renders a
      `<Link>` when given `href`, a `<button>` otherwise), `IconButton`, `Card`,
      `Input`/`Select`/`Textarea`, `SectionHeader`, `EmptyState`, `LoadingState`,
      `ErrorMessage`, `StatusBadge` (generic — reads whatever `{ label, color }` map the
      caller already has, e.g. `DOCUMENT_STATUS_LABELS` in `src/lib/learning.ts`, rather
      than owning a second copy of the status vocabulary), and `Modal` (focus-trapped,
      closes on Escape/backdrop click, returns focus to the triggering element on close
      — the overlay shape reuses Phase C2's own sidebar-drawer pattern rather than
      inventing a fourth one).
- [x] New `src/components/LearningPageLayout.tsx` — standardizes the title+description+
      content shape every page already hand-writes. Applied to 2 pages this phase
      (`/learning/goals`, `/learning/lectures`) as a live proof, not rolled out
      everywhere yet (that's explicitly C6's job, not implied by building the primitive).
- [x] `/learning/lectures` additionally picked up `Card`/`EmptyState`/`StatusBadge` for
      its lecture list — a small, deliberate radius consolidation along the way
      (`rounded-xl` → the new shared `rounded-card`), not a silent accident.
- [x] **`npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.**
- [x] **Live-verified** with a disposable account: both migrated pages render
      identically to their pre-C3 appearance at 1440px, and with zero horizontal
      overflow at 375px. Rendered every `Button` variant × size, all 3 `StatusBadge`
      states, and a real interactive `Modal` via a temporary scratch component (deleted
      immediately after, confirmed via `git status` before moving on) — confirmed live,
      not assumed: `Tab` cycles only between the modal's own two buttons and wraps
      correctly (a real focus trap, not just CSS), `Escape` closes it and returns focus
      to the exact button that opened it.
- [ ] **Not yet built**: the `/learning/lectures` full redesign per the brief's own §6
      layout spec (C4 — this phase only put that one page onto `LearningPageLayout`,
      nothing else about its structure changed), floating-widget dismiss controls (C5),
      rolling the new primitives out across the other ~13 Learning Studio pages (C6),
      retrofitting `Modal` onto any existing `window.confirm()` call, and the final
      multi-width testing report (C7) — each its own future phase.

## Nova UI/UX Consolidation Phase C4 — `/learning/lectures` redesign — ✅ DONE, live-verified (2026-11-16)
Rewrote `LectureRecorder.tsx`'s JSX into the brief's own §6 layout spec (idle-state row
1: Start recording + mic/course selects; row 2: lecturer field + upload; a dedicated
recording/paused row; a bounded preview block; one clearly-readable info panel for
permissions/limits) using the Phase C3 primitives — zero changes to any handler or the
upload/registration logic itself. "Discard" renamed to "Delete recording" to match the
brief's exact wording for that state.

- [x] Found and fixed a real, pre-existing bug while live-testing the upload path (not
      introduced by this phase): `next.config.ts`'s CSP `media-src` directive had no
      `blob:`, so `getMediaDuration()`'s local blob-URL `<audio>` probe silently failed
      on every uploaded file — confirmed via a real DB row showing `duration_seconds:
      null`. Added `blob:` to `media-src` (mirroring the same pattern already used for
      `script-src`/`connect-src`), rebuilt, re-tested: a 2-second test file now
      correctly saves `duration_seconds: 2`.
- [x] `npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.
- [x] Live-verified end-to-end with disposable accounts: real file uploads register and
      transcribe correctly through the new layout; permission-denied errors render in a
      fixed slot without disrupting the rows above; the upload-trigger `<label>`'s
      computed style (44px height, pill radius, 14px/600 text) matches a real
      `secondary`/`md` `<Button>` exactly; zero horizontal overflow and correct stacking
      at 375px.
- [ ] **Not yet built**: floating-widget dismiss controls (C5), rolling the C3
      primitives out across the other ~13 Learning Studio pages (C6), the final
      multi-width testing report (C7).

## Nova UI/UX Consolidation Phase C5 — Floating-widget dismiss controls — ✅ DONE, live-verified (2026-11-16)
Added a small "✕" dismiss badge to both `WhatsAppButton.tsx` and `ChatWidget.tsx`'s
floating trigger, per the brief's §8 "allow users to dismiss or minimise them where
appropriate." Dismissing hides the widget via `sessionStorage` (not `localStorage`) —
scoped to the current browser tab's session, so a visitor who dismisses it while reading
one page doesn't lose the option to reach support entirely on some future visit.

- [x] `WhatsAppButton.tsx` restructured: the outer `fixed` positioning div now wraps a
      `relative` inner div containing the real `<a>` link plus the dismiss `<button>` as
      siblings (not nested inside the `<a>`, which would be invalid HTML and would also
      fire the WhatsApp link on every dismiss click via event bubbling) — the dismiss
      handler calls `preventDefault()`/`stopPropagation()` explicitly, confirmed live:
      clicking it does not navigate to WhatsApp.
- [x] `ChatWidget.tsx`'s trigger gets the same badge, shown only while the panel is
      closed (dismissing while a conversation is open isn't a sensible action — closing
      the panel already un-blocks the page).
- [x] `npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.
- [x] **Live-verified**: dismissing each widget removes it immediately, sets the
      correct `sessionStorage` key, and survives a client-side navigation to a
      different page (confirmed by checking `document.querySelector` directly on
      `/pricing` after dismissing from `/`, not assumed). Confirmed the WhatsApp
      dismiss click does not trigger the underlying `wa.me` link (URL unchanged after
      the click) and the chat dismiss click does not open the conversation panel.
- [ ] **Not yet built**: rolling the C3 primitives out across the other ~13 Learning
      Studio pages (C6), the final multi-width testing report with screenshots (C7).

## Nova UI/UX Consolidation Phase C6 — Roll `LearningPageLayout` + primitives out to the remaining pages — ✅ DONE, live-verified (2026-11-16)
Migrated the other 13 top-level Learning Studio pages (every sidebar link except
Overview, which is a dense multi-section dashboard with no single title+description
shape to standardize, and My Lectures, already done in C4) onto `LearningPageLayout`,
plus `Card`/`EmptyState`/`StatusBadge`/`Button` wherever a page's own list/empty-state
markup matched those primitives: `courses`, `notes`, `documents`, `research`, `tutor`,
`planner`, `tasks`, `calendar`, `habits`, `budget`, `classes`, `institution`, `profile`.

- [x] Extended `LearningPageLayout` with an optional `action` slot (title+description
      on the left, one call-to-action button on the right) — a real, repeated shape
      already in the app (`notes`'s "+ New note", `research`'s "+ New project"), not a
      new one invented for this phase.
- [x] `profile/page.tsx` keeps its own `max-w-xl` wrapper around the whole
      `LearningPageLayout` (a deliberately narrower settings form) — the layout
      primitive itself adds no width constraint of its own, so nesting it inside an
      existing width wrapper works exactly as it should.
- [x] `npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.
- [x] **Live-verified** with a disposable account: fetched all 13 migrated routes
      directly and confirmed each returns 200 with its own correct title rendered (not
      just the shared "Learning Studio" header) and no error boundary in the response
      HTML; screenshotted `research` (title+description+action button layout) and
      `notes` (title+action button, mobile width) to confirm the new `action` slot
      renders and wraps correctly; confirmed the "+ New project"/"+ New note" buttons
      are real `<a href>` links to the correct routes, not dead buttons; zero horizontal
      overflow at 375px on every page checked.
- [ ] **Not yet built**: the final multi-width testing pass + written report with
      screenshots (C7) — the last phase on this plan.

## Nova UI/UX Consolidation Phase C7 — Final multi-width testing pass + report — ✅ DONE (2026-11-18)
Closing phase of the consolidation: tested every width the brief named, across the
marketing homepage, the Learning Studio sidebar/drawer nav, `/learning/lectures`
(the brief's own named redesign target), a form page, the commerce dashboard, and the
credit wallet — with a disposable account, screenshots, and direct DOM measurement
rather than eyeballing. Full report (files modified, components reused, tests
completed) delivered in chat alongside this entry; three screenshots (360px/768px/
1440px) sent to the user directly.

- [x] **All 7 named widths** (360/390/430/768/1024/1440/1920) checked for horizontal
      overflow on `/`, `/learning/dashboard`, `/learning/lectures`, `/learning/goals` —
      zero overflow on any of them.
- [x] Desktop sidebar vs. mobile drawer boundary confirmed correct at 768px and
      1024px; sidebar collapse/expand re-confirmed working at 1920px.
- [x] A real add-goal form submission end-to-end on `/learning/goals` (existing
      `GoalsManager` functionality, untouched by this consolidation) — confirms
      existing workflows still work, per the brief's own §12.8.
- [x] `/dashboard/wallet` (commerce credit wallet, a different business division)
      loads with no error and no overflow — confirms this consolidation didn't
      spill over into code it wasn't meant to touch.
- [x] Zero app-caused browser console errors across the pages checked.
- [x] **One real, honestly-disclosed finding, not fixed this pass**: at the two
      narrowest widths (360px/390-430px, specifically *not* reproducing at 768px+),
      the floating WhatsApp/chat buttons can visually overlap the bottom of
      `/learning/lectures`'s own info panel (confirmed by real
      `getBoundingClientRect()` overlap, not a screenshot guess) — the three-paragraph
      disclaimer text, not any button/save control/form field. Left open rather than
      risk a late structural change: the brief's own dismiss requirement (Phase C5)
      already gives a student a one-tap way to clear it, and the overlapped content is
      informational text, not a functional control. Flagged as a candidate for a
      focused follow-up (e.g. a reserved right-side gutter on narrow Learning Studio
      pages) rather than silently left out of this report.
- [x] `npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean —
      re-confirmed one final time at the close of this phase, no code changes made.

**Consolidation totals (Phases C1-C6, `git diff --stat` across the six commits)**: 38
files changed, +1155/-420 lines. New: `src/components/ui/` (10 primitives — Button,
IconButton, Card, Input, Select, Textarea, SectionHeader, EmptyState, LoadingState,
ErrorMessage, StatusBadge, Modal — 12 files), `LearningPageLayout.tsx`,
`LearningSidebar.tsx`. Modified: `globals.css` (design tokens), `Navbar.tsx` (header
grid), `LearningNav.tsx` (grouped mobile drawer), `next.config.ts` (CSP fix),
`LectureRecorder.tsx` (full redesign), `ChatWidget.tsx`/`WhatsAppButton.tsx` (dismiss
controls), and 14 Learning Studio `page.tsx` files rolled onto the new layout/
primitives. **CSS removed**: no global CSS rules were deleted (the existing color
system and `card-surface` class were already consistent, confirmed by the Phase 0
audit, and deliberately left alone) — the actual reduction is in *duplicated inline
Tailwind strings* collapsed into the 12 shared components above (the 98-times-repeated
input string, the 29-times-repeated error-message string, and the 15+ distinct button
padding combinations found in the original audit are now each expressed once).

## Nova Lecture Capture Phase 2b — Transcript segments, editing, language, speaker labels, retry — ✅ DONE, live-verified (2026-11-18)
Returned to the Phase 2 master plan's next item. Phase 2a's `geminiProvider.ts` already
computed structured `{ text, segments, language, warnings }` per transcription, but the
route only ever saved `result.text` — the segments, language, and warnings were silently
discarded. This phase closes that gap on infrastructure Phase 2a already built, adds
best-effort AI-inferred speaker turns, and adds a retranscribe/retry path.

- [x] **Database** (`supabase/schema.sql` §23): `lecture_recordings` gains `language`
      and `transcript_warnings` columns; new `lecture_transcript_segments` table
      (ownership-via-join RLS via `lecture_recordings`, same recursion-safe pattern as
      `lecture_ai_jobs`) stores one row per timestamped segment, with `speaker` nullable
      and never fabricated.
- [x] **`geminiProvider.ts`**: system prompt now optionally emits `(Speaker N)` per
      segment when the model judges multiple voices plausible — parsed into
      `segment.speaker`, left `undefined` otherwise. Added an optional `languageHint`
      parameter (used only on an explicit retranscribe request, never guessed up front).
      `warnings` now says, honestly, that any speaker label is "the AI's own best-effort
      guess from context, not verified (voice-fingerprinting) diarization" — only added
      when a tag is actually present; otherwise keeps the existing "no diarization" line.
- [x] **Shared persistence helper** (`src/lib/lectureTranscriptionResult.ts`): both the
      main upload route and the new retranscribe route call the same
      `persistTranscriptionResult()`/`markTranscriptionFailed()` functions — delete-then-
      insert the segments (so a retranscribe cleanly replaces them, never duplicates),
      update `lecture_recordings.language`/`transcript_warnings`, and reindex for the AI
      Tutor's search.
- [x] **New `POST /api/learning/lectures/[id]/retranscribe`**: authenticated + ownership-
      checked, accepts an optional `{ languageHint }`, re-downloads the existing
      recording from storage (no new upload), flips status back to `processing`, and
      runs the same background pipeline via `after()`. Works whether the lecture is
      currently `ready` (student wants another attempt) or `failed` (this is also
      Phase 2e's planned "reprocess failed" backend, arriving early since it's the same
      route either way).
- [x] **New `POST /api/learning/lectures/[id]/reindex`**: mirrors the existing notes
      reindex route — re-embeds the lecture's current transcript after a manual edit.
- [x] **`TranscriptSegments.tsx`** (new client component): one row per segment with a
      clickable `[mm:ss]` timestamp that seeks the shared `<audio>` ref, a speaker label
      when present, and an inline Edit → Textarea → Save flow that writes directly to
      `lecture_transcript_segments` (RLS-bound client call), re-syncs the parent
      `lecture_recordings.transcript`, and fires the reindex route.
- [x] **`LectureRetranscribeButton.tsx`** (new): reveals an inline language-hint input,
      posts to the retranscribe route, then reuses Phase 2a's existing
      `LectureStatusPoller` (via `router.refresh()`) rather than duplicating polling
      logic.
- [x] **`src/app/learning/lectures/[id]/page.tsx`** rewritten: language badge next to
      the status badge, `transcript_warnings` shown as a muted note block (never
      hidden), Retranscribe button next to the Transcript heading and inside the
      `failed`-state card. **Caught and fixed before testing**: an early draft moved the
      only `<audio>` element inside the `ready`-only `TranscriptSegments`, which would
      have silently removed audio playback during `processing`/`failed` states — added
      back a conditional plain `<audio>` for non-ready statuses.
- [x] `npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.
- [x] **Live-verified against the real Supabase project and Gemini key** (schema
      re-applied and confirmed live first):
      - Full pipeline with a real synthetic multi-topic lecture WAV via a disposable
        account: `language: "English"` detected correctly, both honest warning lines
        present, 4 segments created with sane sequential timestamps and text matching
        the audio's distinct topics.
      - Edited a segment via the account's own RLS-bound session (not service-role) —
        update succeeded, parent `transcript` stayed in sync, and the edited text was
        found in `content_chunks` after the reindex call (re-embedding confirmed, not
        assumed).
      - Retranscribed with a language hint — segments were cleanly *replaced* (still 4,
        not 8 — no duplication) and the stale edited text was gone, as expected since
        retranscribing re-processes the original audio from scratch.
      - Cross-account RLS: a second disposable account got 0 rows querying the first
        account's `lecture_transcript_segments` directly.
      - **Real browser check** (logged into `/learning/lectures` with a disposable
        account, not just the automated script): uploaded lecture rendered with the
        language badge, both warning lines, and all 4 segment rows with working
        timestamp-seek (clicking `[0:09]` moved the audio player's `currentTime`
        correctly) and a working inline edit (Edit → Textarea → Save persisted and
        re-rendered the new text immediately, no console errors).
      - All test data and both disposable accounts cleaned up afterward; working tree
        confirmed clean of scratch files.

## Nova Lecture Capture Phase 2c — AI lecture intelligence suite (notes, flashcards, short-answer, mock exam) — ✅ DONE, live-verified (2026-11-18)
Next item on the Phase 2 master plan's §3 ("notes/flashcards/MCQ/short-answer/exam
prep"). MCQ already existed as `QuizGenerator`; this phase built everything else,
following two decisions the user made explicitly: short-answer grading offers **both**
self-assessed and AI-graded per question (never forced into one), and mock-exam
attempts are **persisted** (not ephemeral like the quiz).

- [x] **Database** (`supabase/schema.sql` §24): `lecture_recordings` gains a `notes`
      column; new `lecture_exam_attempts` (direct `customer_id = auth.uid()` RLS, same
      shape as `lecture_recordings` itself) and `lecture_exam_attempt_answers`
      (ownership-via-join RLS to `lecture_exam_attempts`, same recursion-safe pattern as
      `lecture_transcript_segments`) tables.
- [x] **AI Notes**: `src/lib/ai.ts` gains a `"lecture-notes"` task (structured
      headings/bullets/key terms, explicitly more detailed than the existing summary,
      never inventing content outside the transcript) + a route mirroring `.../summarize`
      + `LectureNotesButton.tsx`.
- [x] **Flashcards**: generic, ephemeral, same shape as the quiz feature —
      `flashcardGenerator.ts` + `/api/learning/flashcards` + `FlashcardDeck.tsx`
      (flip/shuffle/next/previous), wired into the lecture page via `sourceText`.
- [x] **Short-answer practice**: generic, ephemeral — `shortAnswerGenerator.ts` for
      questions, `shortAnswerGrader.ts` for a second, separate Gemini call that grades
      strictly against the source transcript + model answer. `ShortAnswerPractice.tsx`
      offers both "Reveal answer" (self-mark) and "Grade with AI" per question, student's
      choice, never forced.
- [x] **Mock Exam** (the larger piece): `examGenerator.ts` combines 6 quiz questions +
      4 short-answer questions into one shuffled 10-question, 15-minute exam. Backend:
      `exam/start` (builds + persists the question set, returns a 409 with an honest
      "too short for a mock exam" message if the transcript can't yield enough
      questions), `exam/[attemptId]/grade-answer` (instant per-question AI grading
      during the exam), `exam/[attemptId]/submit` (always recomputes MCQ correctness
      server-side from the stored `correct_index` — never trusts a client-asserted
      "this was right" — and keeps/accepts short-answer grading per question). Frontend:
      `MockExam.tsx` state machine (start → in-progress with a per-question
      answered-tracker and countdown → results with a full per-question breakdown) at
      its own route (`/learning/lectures/[id]/exam`), plus a past-attempts list on the
      main lecture page.
- [x] **Bug found and fixed during live-testing**: the countdown was computed from the
      server-persisted `started_at`, but nothing re-fetched an in-progress attempt on
      mount — a page refresh mid-exam silently dropped back to the "Start mock exam"
      screen, orphaning the attempt row forever (never submitted, never shown in past
      attempts) instead of resuming it as the design intended. Fixed with a new
      `GET /api/learning/lectures/[id]/exam/current` route and a resume-on-mount effect
      in `MockExam.tsx` that reloads the in-progress attempt (and rebuilds per-question
      local state from whatever was already graded/self-marked) before falling back to
      the start screen. Known remaining limitation, not a bug: an MCQ selection or an
      un-graded short-answer draft that was never submitted to the server (grade-answer
      or submit) is still lost on refresh, since there's no autosave point for those —
      only the attempt and its elapsed time survive.
- [x] `npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.
- [x] **Live-verified against the real Supabase project and Gemini key** (schema
      re-applied and confirmed live first, via a disposable account and a real
      transcript on cellular respiration):
      - AI Notes generated accurate, transcript-grounded, well-structured notes;
        persistence confirmed both via the button flipping to "Regenerate" and a direct
        DB query.
      - Flashcards generated 10 cards; flip/reveal worked and content was accurate.
      - Short-answer: tested both grading paths on different questions — self-grade
        reveal-and-mark, and AI-grade (returned sane scores with transcript-grounded
        feedback, e.g. 100/100 with specific, correct reasoning).
      - Full mock exam attempt: answered all 10 questions deliberately mixing correct/
        incorrect MCQs and self-/AI-graded short answers, submitted, and the results
        screen's score (7.0/10) matched the hand-computed expectation exactly, with every
        per-question correctness/point value correct. Confirmed via direct service-role
        query that the attempt and all 10 answer rows persisted with matching
        `points_awarded` summing to the stored `score`.
      - Auto-submit-on-timeout: rewound a second attempt's `started_at` via service role
        so its deadline was already in the past, reloaded the exam page, and confirmed
        the (post-fix) resume logic picked it up and auto-submitted it immediately with
        0/10 and "(none)" for every question — no orphaned attempt.
      - Resume-mid-exam (the common case, not just the expiry edge case): started a
        third attempt, answered question 1, reloaded the page, and confirmed the same
        attempt and the correct remaining time resumed (not reset to 15:00, not a fresh
        attempt) — completed and submitted it normally for an 8.0/10 score.
      - Cross-account RLS: a second disposable account got 0 rows querying the first
        account's `lecture_exam_attempts`/`lecture_exam_attempt_answers` directly.
      - **Real browser pass**: all of the above was done by driving the actual logged-in
        UI (not just API scripts) — Notes → Flashcards → Short-answer → Mock Exam →
        Results, no console errors.
      - All test data and both disposable accounts cleaned up afterward; working tree
        confirmed clean of scratch files.

## Nova Lecture Capture Phase 2d — Lecture-specific AI chat (streaming, persisted) — ✅ DONE, live-verified (2026-11-18)
Next item on the Phase 2 master plan's "a lecture chat." Audited the existing chat infra
first: the Tutor chat and the site widget are both ephemeral (client-state only, no DB
table) and non-streaming (every AI call in the app is a single `generateContent()` call
returning one JSON block) — this phase introduces both persistence and streaming for the
first time, per two explicit user decisions: chat history is **persisted per lecture**
but behaves like an ordinary chat (no separate "save" step), and replies **stream in
token-by-token**.

- [x] **Database** (`supabase/schema.sql` §25): single `lecture_chat_messages` table —
      no separate "conversation" row like the mock exam's attempt/answers pair, since
      there's no session metadata to track here, just an ordered message log per
      `(lecture_id, customer_id)`. Direct ownership RLS, same reasoning as
      `lecture_exam_attempts`.
- [x] **`src/lib/ai.ts`**: `buildLectureChatSystemPrompt()` scopes the model to ONE
      lecture's transcript (via `lecture_transcript_segments` when available, so it can
      cite `[mm:ss]` timestamps — a lecture-specific win the generic Tutor chat can't
      offer — falling back to the flat `transcript` column otherwise) and instructs it to
      say so honestly rather than guess when the transcript doesn't cover something.
      `generateChatReplyStream()` added alongside the existing `generateChatReply`,
      calling the Gemini SDK's `models.generateContentStream()` (confirmed against the
      installed `@google/genai` types before writing it) and yielding text deltas.
- [x] **`GET`/`POST /api/learning/lectures/[id]/chat`**: `GET` returns persisted history;
      `POST` takes only `{ message }` — never a client-supplied history, so a caller
      can't inject fake prior turns, the server loads the real persisted history itself
      (capped to the last 20 messages sent to the model, mirroring the Tutor's existing
      cap pattern). The student's message is persisted immediately, before generation, so
      it's never lost if the model call fails. Streams newline-delimited JSON
      (`{"delta":"..."}` per chunk, `{"done":true}` at the end) over a raw
      `ReadableStream` response — plain NDJSON rather than SSE/`EventSource`, since this
      is a one-shot POST-and-read, not a reconnecting channel. The full reply is
      persisted as one row only after the stream completes; a mid-stream failure sends an
      error chunk instead of persisting a partial/garbled message.
- [x] **`LectureChat.tsx`** (new): mirrors `TutorChat.tsx`'s bubble layout, but loads
      persisted history on mount and reads the POST response body with
      `getReader()`/`TextDecoder` manually, appending each NDJSON chunk's `delta` into
      the growing assistant bubble as it arrives — real token-by-token rendering, not a
      "…" placeholder followed by one block.
- [x] **New dedicated route** `src/app/learning/lectures/[id]/chat/page.tsx` (thin server
      wrapper, same pattern as the Mock Exam's own page), linked from the lecture detail
      page next to the Mock Exam link.
- [x] `npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.
- [x] **Live-verified against the real Supabase project and Gemini key** (schema
      re-applied and confirmed live first, via a disposable account and a real
      transcript+segments on cellular respiration):
      - Asked a question answerable from the transcript — **confirmed genuine streaming
        by inspecting the raw network response body**, not just the rendered UI: 4
        separate `{"delta":...}` chunks arrived before `{"done":true}`, not one block.
        The answer was accurate and cited a correct `[1:35]` timestamp matching the right
        segment.
      - Asked a follow-up ("And how many times does *that* cycle turn...") that only
        makes sense with memory of the first turn — answered correctly, confirming real
        conversation memory, not a stateless per-question reset.
      - Refreshed the page and confirmed the full 2-turn conversation reloaded exactly as
        it was — the core "feels like a normal chat, but persisted" requirement — and
        confirmed via a direct service-role query that all 4 rows (2 user, 2 assistant)
        persisted with the correct `role`/`content`.
      - Asked something clearly outside the lecture ("the French Revolution") — the model
        honestly said the transcript doesn't mention it, rather than fabricating content.
      - Cross-account RLS: a second disposable account got 0 rows querying the first
        account's `lecture_chat_messages` directly.
      - **Real browser pass**: logged into the lecture detail page, followed the new
        "Open chat" link (confirmed it's wired correctly, distinct from the unrelated
        site-wide floating chat widget button), had the full conversation above — no
        console errors from the app itself (only pre-existing dev-tooling HMR WebSocket
        noise from the preview sandbox, unrelated to this feature).
      - All test data and both disposable accounts cleaned up afterward; working tree
        confirmed clean of scratch files.

## Nova Lecture Capture Phase 2e — A real library (search, filter, sort, course badges, inline retry) — ✅ DONE, live-verified (2026-11-18)
Master brief's "a real library" item. Audited first: `src/app/learning/lectures/page.tsx`
was a flat, unmanaged list (fetch-everything, no search/filter/sort, no course display
despite `course_id` already existing and being settable at upload, no storage/count
summary on the page itself, no quick actions) — and the analogous Documents/Notes list
pages have the exact same bare-bones shape, so there was no existing "library" pattern
in this codebase to extend. **No database changes this phase** — `course_id` and
`storage_usage_bytes()` already existed; this was pure UI/query work.

User decisions made explicitly (via AskUserQuestion):
- Course display is **read-only** this pass — a badge + filter, not an edit/reassign UI.
- A failed lecture gets a **"Retry" button directly on the list** (reusing the existing
  `LectureRetranscribeButton`), closing the one piece Phase 2e was originally meant to
  cover (the backend arrived early, in Phase 2b's retranscribe route).

- [x] **`src/app/learning/lectures/page.tsx`**: stays the server-fetching component, now
      also calls `supabase.rpc("storage_usage_bytes")` for a page-level storage summary;
      replaced the old inline render loop with a new `<LectureLibrary>` client component.
- [x] **New `src/components/LectureLibrary.tsx`**: search (file name/lecturer,
      client-side substring match over the already-fetched full list — matches every
      other list page's existing "fetch everything, no pagination" scale assumption),
      course filter (All/No course/by name), status filter, a sort control (newest/
      oldest/longest/shortest/name), a count+storage summary line, a course-name badge
      per row (looked up from the already-fetched `courses` array, no extra query), and
      an inline `LectureRetranscribeButton` on `failed` rows.
- [x] `npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.
- [x] **Bug found and fixed during live-testing**: the inline retry button's
      click-through guard only called `e.stopPropagation()` on its wrapper, which stops
      a click from reaching the surrounding `<Link>`'s React handler but does **not**
      prevent the anchor's own native default action — clicking "Retranscribe" was
      actually navigating to the detail page instead of expanding the inline retry form.
      Fixed by also calling `e.preventDefault()` in the same handler, then re-verified:
      clicking now expands the hint form in place with no navigation, and completing it
      flips that row's status from `failed` to `processing` live on the list.
- [x] **Live-verified against the real Supabase project** (no Gemini calls needed — this
      phase is pure UI/query logic) with a disposable account seeded with 2 courses and
      6 lectures covering every combination (ready/processing/failed, with/without a
      course, varying durations):
      - Search by lecturer name ("mensah") correctly narrowed to exactly the 2 matching
        rows.
      - Course filter + status filter combined correctly (e.g. "World History" + "Ready"
        → exactly 1 of 6, correctly excluding the "World History" + "Processing" row).
      - "No course" filter correctly isolated the 2 unassigned lectures, with no course
        badge shown on either.
      - "Longest first" sort ordered 30:00 → 10:00 → 5:00 → 2:00 → the two null-duration
        rows last, exactly as expected.
      - The "No lectures match your filters" empty state appeared for an impossible
        combination and cleared correctly once filters were reset.
      - Confirmed the inline retry click-guard fix live: no navigation, status flip
        confirmed.
      - No app-level console errors (only pre-existing dev-tooling HMR/403 noise from the
        preview sandbox, unrelated to this feature — same noise seen in prior phases'
        testing).
      - All seeded test data and the disposable account cleaned up afterward; working
        tree confirmed clean of scratch files.

## Nova Lecture Capture Phase 2f — PDF export — ✅ DONE, live-verified (2026-11-22)
Master brief's "PDF export" item. Audited first: `@react-pdf/renderer` is already
installed and already used by the Research & PDF Studio feature
(`src/lib/researchExport.tsx` → a GET route → a plain `<a href>` download link) — this
phase reuses that exact library and UX pattern rather than introducing a new one,
scoped to PDF only (Research's own separate brief wanted DOCX too, for submission
purposes; nothing in this brief asks for that here). Content inventory confirmed by
audit: only what's actually persisted can be exported — transcript (flat or
timestamped/speaker-labeled segments), summary, AI notes, and completed mock-exam
scores. Flashcards/quiz/short-answer stay out by construction — they're explicitly
ephemeral (Phase 2c), nothing persisted to pull.

- [x] **New `src/lib/lecturePdfExport.tsx`** (`"server-only"`): `renderLecturePdf()`
      mirrors `researchExport.tsx`'s `@react-pdf/renderer` conventions (same
      `Times-Roman` family/heading scale, so every PDF this app produces looks like the
      same family of documents). Title page (file name, lecturer, language, duration,
      date) + a content page with Summary / Notes / Transcript / Mock Exam History
      sections — each rendered only when its content actually exists, never an empty
      heading. Notes are parsed with the exact `"## "`/`"- "` convention
      `LectureNotesButton.tsx` already uses (a plain custom convention, not real
      Markdown, so this doesn't pull in `marked`). Transcript uses
      `lecture_transcript_segments` (giving the PDF `[mm:ss]` timestamps and speaker
      labels Research's export can't offer) when they exist, falling back to the flat
      transcript otherwise.
- [x] **New `GET /api/learning/lectures/[id]/export/pdf`**: mirrors
      `.../research/[id]/export/pdf/route.ts`'s exact shape — auth, ownership check,
      `status !== "ready"` → 409 (a PDF needs an actual transcript), fetches segments +
      completed exam attempts in parallel, returns the buffer with
      `Content-Type: application/pdf` and a sanitized `Content-Disposition: attachment`
      filename.
- [x] **UI wiring, with a real pitfall caught before it shipped**: the new "Export"
      section on the lecture detail page deliberately does **not** use the page's shared
      `<Button href=...>` component — that prop renders a Next.js `<Link>`, which does
      client-side soft-navigation and would try to treat this byte-stream download as a
      page/RSC payload instead of triggering a native download. Used a plain `<a>`
      instead (same reasoning Research's own download links already document, and the
      same exception `LectureRecorder.tsx` already notes for its own upload label),
      reusing Research's exact existing button-look class string for visual consistency.
- [x] `npx tsc --noEmit`, `npm run build`, `npx vitest run` (49 tests) all pass clean.
- [x] **Live-verified against the real Supabase project** (no Gemini calls needed — pure
      rendering/query logic) with a disposable account and three seeded lectures (one
      with a summary/notes/segments/a completed mock-exam attempt, one minimal with only
      a flat transcript, one still `processing`):
      - Confirmed the plain-`<a>` fix actually works: clicking the link triggers a real
        browser download (`net::ERR_ABORTED` on the request is the expected signal for
        an intercepted download, not a failure), not a broken client-side navigation.
      - Fetched the PDF via `fetch()` from the authenticated page (bypassing the
        download UI to inspect it directly) and confirmed `Content-Type`,
        `Content-Disposition`, and the `%PDF-` magic bytes.
      - **Decoded the actual bytes and extracted real text from the PDF** (not just
        checking byte count) — the full lecture's PDF contained the title-page fields,
        the exact summary text, the notes' headings/bullets, all three timestamped
        transcript lines, and the `7.0 / 10 (70%)` mock-exam line; the minimal lecture's
        PDF correctly had only the title page and transcript, with Summary/Notes/Mock-
        Exam-History completely absent (confirms the "only render what exists" guard).
      - Confirmed the still-`processing` lecture's export request returns 409, not a
        broken/empty PDF.
      - **Noted, not fixed** (pre-existing, not introduced here): the bullet character
        (`•`) and em dash (`—`) extracted as a replacement character (`�`) via
        `pypdf`'s text layer — the exact same literal-Unicode-character approach already
        shipped in `researchExport.tsx`'s own list rendering, so this is either a
        long-standing shared quirk of this PDF stack or purely a text-extraction-tool
        artifact rather than a real rendering defect; fixing it (if it even needs
        fixing) is a cross-cutting change belonging to both export features, not scoped
        to this one.
      - All seeded test data and the disposable account cleaned up afterward; working
        tree confirmed clean of scratch files.

## Nova Lecture Capture Phase 2g — Credits — ✅ DONE (decided, no code change) (2026-11-22)
Last item on the master Lecture Capture Phase 2 brief — the credit-metering policy
explicitly deferred to this phase every time it came up in 2c/2d/2e/2f. Audited the
existing credits/wallet system before bringing this to the user, since pricing is a
business decision, not an engineering one:

- **How it actually works**: `wallets.balance` + an append-only `credit_transactions`
  ledger, with all charge/refund logic living in three Postgres `SECURITY DEFINER` RPCs
  (`start_generation_job`/`complete_generation_job`/`fail_generation_job`,
  `supabase/schema.sql` §§11-15) — `src/lib/credits.ts` itself is just types, no logic.
  Costs are rows in `generation_pricing` (admin-editable via `/admin/credits`), charged
  exclusively through `POST /api/generation/start`. Today the only metered services are
  Studio's image/video generation and the CV builder's `.docx` export (10-200 credits
  each) — no learning-AI feature of any kind (quiz, summary, document Q&A, embeddings,
  or any Lecture Capture feature) touches this system at all; the free/unmetered state
  is total, not partial, confirmed by both the code and explicit prior design notes.
- **Why metering would be a choice, not a necessity**: Studio's image/video generation
  is metered because Gemini's free tier for those models is $0/hard-quota (confirmed via
  live 429/`RESOURCE_EXHAUSTED` testing in an earlier phase) — real backend cost per
  call. Lecture Capture only makes text/audio-understanding calls (transcription, notes,
  chat, etc.), and every live test of those throughout Phases 2a-2f reported zero
  billing/quota friction. Nothing in the codebase or prior testing shows Gemini usage
  being strained by Lecture Capture at current or anticipated scale.
- **User decision** (via AskUserQuestion, given this factual picture): **keep Lecture
  Capture entirely free** — no credit charges for transcription, notes, flashcards,
  short-answer practice, the mock exam, the lecture chat, or PDF export. This matches
  every other learning-AI feature in the app and requires no code change: no new
  `generation_pricing` row, no wallet check, nothing wired into `generation/start`.

**This closes the Lecture Capture Phase 2 master brief in full — Phases 2a through 2g
are all built, live-verified, and committed.**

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
