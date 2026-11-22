# Nova Digital Studio — AI Digital Solutions & Creative Studio

A zero-cost-to-start platform for an AI-powered digital agency in Ghana, offering five
services: AI video production, AI chatbot development, graphic design, digital
products, and a self-serve AI Image & Video Studio. See [PROGRESS.md](./PROGRESS.md)
for exactly what is built vs. still planned.

## Tech stack (all free-tier)

- **Frontend & backend:** [Next.js 16](https://nextjs.org) (React + TypeScript, API routes
  double as the backend — no separate Express server needed)
- **Styling:** Tailwind CSS v4
- **Planned for Phase 2:** [Supabase](https://supabase.com) free tier for Postgres
  database, authentication and file storage
- **Planned hosting:** [Vercel](https://vercel.com) free tier

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The public website works with
**zero environment variables** — auth/dashboards light up once you connect Supabase
(see below).

Ready to put this online? See [DEPLOYMENT.md](./DEPLOYMENT.md) for the full
GitHub → Vercel walkthrough, including post-deploy steps like setting your real domain
and switching Paystack to its live key.

## Connecting the database & auth (Supabase, free tier)

1. Create a free project at [supabase.com](https://supabase.com) (no card required).
2. In the Supabase dashboard, open **SQL Editor**, paste the entire contents of
   [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**. (If you ran an
   older version of this file before, just re-run the current one — it's idempotent and
   will add the new `orders` tables and storage bucket without touching your data.)
3. Go to **Settings → API** and copy the **Project URL** and **anon public key**.
4. Copy `.env.example` to `.env.local` and paste those two values in.
5. Restart `npm run dev`.
6. Sign up once through `/register`, then in the SQL Editor run:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
   to make that account an admin and unlock `/admin`.

Until you do this, `/login`, `/register`, `/dashboard` and `/admin` show a plain-language
"setup required" message instead of a broken or fake form.

### Browsing the database with pgAdmin4 (optional)

Supabase's own SQL Editor is enough to run `schema.sql`, but if you'd rather browse and
edit tables with [pgAdmin4](https://www.pgadmin.org/) instead of (or alongside) the
Supabase web UI, point it at the same database — no code changes needed:

1. In the Supabase dashboard: **Settings → Database → Connection string** (choose the
   "URI" or "Session pooler" option — the pooler is recommended if your network blocks
   direct Postgres connections).
2. In pgAdmin4: right-click **Servers → Register → Server…**
   - **General tab** → Name: anything, e.g. `Nova Digital Studio`
   - **Connection tab** → Host, Port, Database, Username, Password: copy these from the
     connection string Supabase gave you (or paste the full URI if pgAdmin4's dialog
     offers that option)
   - **SSL tab** → Set SSL mode to `Require`
3. Click **Save**. You'll see `auth` (Supabase's own user tables — don't edit these
   directly) and `public` (the `profiles`, `enquiries`, `orders`, `order_files`,
   `order_messages`, `products`, `purchases`, `purchase_items` and `transactions`
   tables from `schema.sql`) under your new server.

Treat this connection string like a password — it has full read/write access to your
database. Never commit it to git or paste it into a public chat.

## Connecting real payments (Paystack, free tier)

Confirmed on Paystack's own Ghana pricing page (not a third-party estimate): **1.95%
per transaction**, zero integration fee, zero monthly fee — you only ever pay the
percentage on money that actually comes in. Supports Mobile Money (MTN, Telecel,
AirtelTigo), card, and Apple Pay.

1. Create a free account at [dashboard.paystack.com/#/signup](https://dashboard.paystack.com/#/signup).
2. **Settings → API Keys & Webhooks** → copy the **Test Secret Key** (starts `sk_test_`)
   — this needs no business verification at all, so you can build and fully test the
   whole payment flow for free before ever going live.
3. On the same page, set your webhook URL (once deployed) to
   `https://your-domain.com/api/payments/paystack/webhook`, then copy its **signing
   secret**.
4. Add both to `.env.local` as `PAYSTACK_SECRET_KEY` and `PAYSTACK_WEBHOOK_SECRET`.
5. You'll also need `SUPABASE_SERVICE_ROLE_KEY` (from Supabase **Settings → API**) —
   payment confirmation writes to the database from server code that has no customer
   session (the Paystack callback and webhook), so it uses this admin-level key instead
   of the usual per-user one. **Keep this one especially private** — it bypasses every
   database security rule in `schema.sql`.
6. Testing locally: Paystack's webhook can't reach `localhost` directly — use
   [ngrok](https://ngrok.com) (free) to get a public URL that forwards to your dev
   server, and put that ngrok URL in step 3 instead. The checkout-success page also
   confirms payment on its own, so you can test the whole buy flow without a working
   webhook; the webhook exists as a reliability backstop.

Until this is configured, `/checkout` just shows the Phase 4 manual Mobile Money flow
— nothing breaks, it simply doesn't offer instant online payment yet.

## AI Image & Video Studio + credit wallet (Phase 7)

A 5th division: customers buy credits (via the same Paystack checkout above),
then spend them on AI image/video generation, a free CV builder, and free
background removal.

1. Re-run `supabase/schema.sql` (it adds the wallet/credits tables — safe and
   idempotent, like every time before).
2. **AI image generation is off by default — and this one surprised us.**
   Verified live against a real key: unlike text (which has a genuinely free
   tier), Gemini's free tier has image-generation quota hard-set to **0** on
   every image model, confirmed by multiple reports on Google's own developer
   forum that this isn't a one-off bug — the free tier just doesn't include
   image output. So, same as video below, leave `IMAGE_GENERATION_ENABLED`
   unset until you've enabled Google Cloud Billing on the project *and*
   confirmed a real test call actually succeeds (several developers report
   the same limit:0 error persisting even with billing on, sometimes needing
   a freshly-generated API key afterwards).
3. Video generation stays **off by default** too — real AI video has no free
   tier anywhere (Google Veo bills per second, even via a Gemini API key).
   Leave `VIDEO_GENERATION_ENABLED` unset until you're ready for the business
   to carry that cost (funded by credits customers already paid for) — and
   test `src/lib/videoGeneration.ts` directly first, since it hasn't been
   live-tested here.
4. **What works today without any of the above**: buying credits, the free
   background-removal tool, and the AI CV builder (`/dashboard/cv` — a real
   downloadable `.docx`, not an image, so it isn't affected by any of this).
5. Edit package prices and per-service credit costs anytime from
   `/admin/credits` — no code changes needed.

## What actually works right now

**Without any setup:**
- The full public website: home, about, services (+ 4 division detail pages),
  portfolio, pricing, FAQ, contact, terms, privacy.
- A working contact/enquiry form (`/contact`) — saved to `data/leads.json`.
- All prices, packages, service descriptions and nav links are centralised in
  `src/lib/content.ts` — edit that one file (plain text/numbers, no coding needed).

**Once Supabase is connected (see above):**
- Real customer registration/login/logout, with password-reset email flow.
- A real customer dashboard (`/dashboard`), protected so you must be logged in.
- A real, password-protected admin dashboard (`/admin`) — only accounts with
  `role = 'admin'` in the `profiles` table can see it. It shows registered-customer,
  order and enquiry counts, and the enquiry list (now read from the database).
- The contact form switches to writing straight into the database instead of the local
  JSON file.
- Route protection runs in `src/proxy.ts` (Next.js 16's renamed `middleware.ts`).
- **Order management**: a logged-in customer can submit a real order with a brief and
  file attachments (`/dashboard/orders/new`), track its status, and message the studio
  about it. Admins manage every order's status/price/revisions, upload the finished
  work, and reply to messages from `/admin/orders`. Files live in a private Supabase
  Storage bucket with a 10MB-per-file limit and a type allow-list, both enforced by
  Supabase itself (not just the app) — created automatically by `schema.sql`, no manual
  dashboard step needed.
- **Digital products marketplace**: browse and search real products at `/marketplace`
  (no login needed), add to a per-browser cart, then check out. Add products (with a
  preview image and the real downloadable file) from `/admin/products`.
- **Real payments** (need `PAYSTACK_SECRET_KEY`, `PAYSTACK_WEBHOOK_SECRET` and
  `SUPABASE_SERVICE_ROLE_KEY` — see "Connecting real payments" above): checkout offers
  instant card/Mobile Money payment through Paystack. The download only unlocks after
  the payment is independently re-verified with Paystack's API (never trusted from the
  browser redirect alone) by **both** the checkout-success page and a signature-checked
  webhook — whichever confirms first wins, the other is a safe no-op. Every attempt is
  recorded in the `transactions` table as a real audit trail/receipt. Without Paystack
  configured, checkout falls back to the Phase 4 manual Mobile Money flow — an admin
  verifies the payment by hand and marks it paid from `/admin/purchases`, so nothing is
  ever auto-marked paid just because a button was clicked.
- **AI features** (need `GEMINI_API_KEY` in `.env.local` — see `.env.example`). Uses
  Google's Gemini API (free tier, no card required) rather than a paid-credits
  provider, in line with the brief's "launch with zero cedis" goal — get a key at
  [aistudio.google.com/apikey](https://aistudio.google.com/apikey). An "✨ Help me
  write this" button on the order form expands a quick idea into a full brief, and the
  same on the admin product form writes a marketing description from a product
  name/category/notes. A site-wide chat widget (bubble above the WhatsApp button)
  answers questions about the business. **None of this requires the key to work at
  all** — without it, the write-for-me buttons are simply hidden, and the chat widget
  runs a built-in keyword-matching FAQ bot instead (see `src/lib/chatFallback.ts`), per
  the brief's own rule that AI-dependent features must keep working when AI is
  unavailable. The same fallback also kicks in automatically if a live AI call fails or
  gets rate-limited, not just when the key is missing entirely.

- **AI Image & Video Studio** (`/dashboard/studio`) + **credit wallet**
  (`/dashboard/wallet`, buy at `/credits`): text-to-image, image-to-image
  variations and AI enhancement exist in code, spending credits from a wallet
  customers top up via the same Paystack checkout — but both image and video
  generation are **off by default** (see the section above for why; it's not
  what we originally assumed). Background removal is free and runs entirely
  in the browser, no credits and no AI provider needed at all.
- **AI CV Builder** (`/dashboard/cv`): a real, editable `.docx` download, not
  a generated image. Customers fill in their own details and rough notes; AI
  only polishes the wording (it never invents a job, employer or
  qualification). Uses the same credit wallet as the studio above.
- **Learning Studio** (`/learning/dashboard`): a separate education/life-management
  division — courses (with real progress bars from linked assignments), subjects,
  notes, tasks/assignments, a due-date calendar, longer-term personal goals, recurring
  **habits** (check off a day, watch a real streak build from the actual log history,
  not a stored counter), and personal **budgeting** (income/expense transactions,
  optional categories with a monthly limit and a progress bar, a current-month
  income/expense/net summary) — all with full create/edit/delete, no AI or extra setup
  needed. A consistent nav covers 16 sections; anything not yet built (study planner)
  shows an honest "coming soon" page instead of a dead button.
  **My Documents**: upload a PDF or scanned image, get real AI text extraction, and ask
  questions about that one document. **My Lectures**: record audio right in the browser
  or upload a file, get a real transcript and an on-demand AI summary. **AI Tutor**: a
  real conversational tutor that explains concepts and guides through homework-style
  questions rather than just stating answers — with a **"Search my materials"** option
  that embeds every document, note, and lecture transcript (pgvector) so the tutor can
  search across *all* of them at once, citing which one an answer came from, and saying
  so honestly when nothing relevant is found rather than guessing. A **"Generate quiz"** action on any note,
  document, or lecture makes a short multiple-choice quiz from that text (and only that
  text — grounded in what's actually there, nothing invented), taken right in the
  browser. **Classes**: self-serve into a teacher role (no application step), create a
  class and get a real join code to share, see a roster of who's enrolled; any student
  can join a class with a code. Each class has **Assignments**: a teacher posts one
  (title, due date, points), a student submits plain text, and the teacher grades it
  with a score and written feedback — once graded, the submission locks (a real
  database rule, not just a disabled button) so the grade always matches what was
  actually turned in. **Institution**: group classes under one organization —
  create one to become its admin (a real invite code to share) or join one as a teacher;
  the admin gets a read-only oversight dashboard (each class, its teacher, a student
  count) without ever seeing individual student names, a deliberately narrower scope
  than a teacher's own roster. All of this uses the same free Gemini key as the rest of
  the app's AI features (where AI is involved at all — Classes/Assignments/Institution
  need none), confirmed live to need no billing (unlike AI image/video generation), so
  none of it costs credits either. See PROGRESS.md for the much larger brief this
  completes (Phase 1-6c plus 2b) — only monetisation (Paystack subscriptions) remains
  deliberately not started.
- **AI Research & PDF Studio** (`/learning/research`): a separate module, also layered
  onto the Learning Studio, for turning an assignment question into a researched, cited,
  downloadable document. Create a project with the full set of assignment details, attach
  supporting files, and duplicate/archive/delete projects. A **research assistant**
  searches the real web (via Tavily — Gemini's own search grounding turned out to be
  paid-only, confirmed live before building) and lets a student save real, clickable
  sources. An **AI writing assistant** drafts from the project's own details and those
  saved sources only, citing each by a plain `[1]`/`[2]` marker — it never writes a
  citation detail itself; the actual APA/MLA/Harvard/IEEE formatting is done by
  deterministic code from the source's real stored fields, so nothing is ever invented. A
  **Markdown editor with a live Preview tab** and genuine **PDF/DOCX export** (a real title
  page, formatted body, and matching References section) round it out. A **quality
  checker** flags citation markers that don't match a real saved source, drafts well off
  a target word count, and (via AI, as suggestions only — never a verdict) claims that
  read as unsupported or a missing conclusion. A **"Discuss this with your AI Tutor"**
  link pre-loads a project's topic into a tutor conversation — the tutor is there to help
  the student understand the material, and explicitly redirects to the Research Studio's
  own "Generate draft" feature if asked to write the paper instead. This completes all six
  of the brief's planned stages (A-F); see PROGRESS.md for the full phase breakdown.

## What's not built yet (by design — see PROGRESS.md)

Product reviews, discount codes, refund processing through the app (process refunds
in Paystack's own dashboard for now, then mark the transaction `refunded` manually),
and marketing automation (campaign planner, referral tracking). These are being built
in the phases described in PROGRESS.md.

## Before going live

1. Update `whatsappNumber` and `contactEmail` in `src/lib/content.ts` with the real
   business WhatsApp number and email.
2. Replace the portfolio placeholders with real project images once available.
3. Connect Supabase and promote your own account to admin (see above) before relying
   on `/admin` for anything real — without it, `/admin` has no login protection at all.
4. Switch Paystack from its test secret key to the live one (needs Paystack's business
   verification first) before accepting real payments, and update the webhook URL to
   your real production domain.
5. Set `NEXT_PUBLIC_SITE_URL` to your real domain — used to resolve Open Graph/Twitter
   image URLs and to build the sitemap. Without it, both fall back to `localhost:3000`.

## Security (Phase 8a — see PROGRESS.md for the full audit)

Real HTTP security headers (CSP, `X-Frame-Options`, `X-Content-Type-Options`,
`Referrer-Policy`, `Permissions-Policy`) are set in `next.config.ts` on every route,
built from this app's own actual external calls rather than a generic template — live
re-verified after every dependency or feature change that touches what the browser
loads, since a CSP can silently break a feature it didn't anticipate (this happened
twice while building it — the free Background Removal tool's `blob:`-based WASM worker
needed two additions caught only by actually running the feature, not by reading code).
`/api/contact` has the same per-IP rate limiter shape as the public AI chat widget.
One accepted, documented risk: `@imgly/background-removal`'s shipped bundle has an old,
vulnerable `zod` version compiled directly into it (not resolved from `node_modules`,
so a dependency override can't reach it) — client-side only, pending an upstream fix.

## Testing (Phase 8b — see PROGRESS.md for the full writeup)

```bash
npm test
```

Vitest, scoped to this app's deterministic, AI-free pure functions (citation
formatting, streak math, text chunking, join-code generation, quiz/quality-check
rules, the chat fallback matcher, and — the highest-value one — the Paystack webhook
signature verification). Next.js's own docs say Vitest doesn't support async Server
Components, which is every page in this app, so component/page tests aren't attempted
here — see PROGRESS.md for why and what's deferred.
