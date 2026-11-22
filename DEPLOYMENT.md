# Deploying Nova Digital Studio

This walks through taking the app from your machine to a live URL. For what each
environment variable does and how local setup/testing works, see
[README.md](./README.md) and [`.env.example`](./.env.example) — this file only covers
the steps specific to a real, hosted deployment.

## 1. Push to GitHub

Vercel (and the CI workflow in `.github/workflows/ci.yml`) both deploy/run from a
GitHub repository.

```bash
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin master
```

Once pushed, `.github/workflows/ci.yml` starts running automatically on every push and
pull request — type-checking, building, and running the test suite.

## 2. Import into Vercel (free tier)

1. Sign in at [vercel.com](https://vercel.com) with your GitHub account.
2. **Add New → Project**, select the repository you just pushed.
3. Vercel auto-detects Next.js — no build command overrides needed (`next build` is the
   default and is exactly what this project uses).
4. Before the first deploy, add environment variables (**Project Settings →
   Environment Variables**). Add whichever of these you're ready to use — the app is
   designed to run with none of them set, lighting up features progressively as you add
   each one (see README.md for exactly what each one unlocks):

   | Variable | Needed for |
   |---|---|
   | `NEXT_PUBLIC_SITE_URL` | Sitemap + Open Graph/Twitter image URLs (set this one — see step 4 below) |
   | `NEXT_PUBLIC_SUPABASE_URL` | Auth, database, storage |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Auth, database, storage |
   | `SUPABASE_SERVICE_ROLE_KEY` | Payment confirmation (Paystack callback/webhook) — keep this one especially private |
   | `PAYSTACK_SECRET_KEY` | Real online payments |
   | `PAYSTACK_WEBHOOK_SECRET` | Real online payments |
   | `GEMINI_API_KEY` | All AI features (text) |
   | `IMAGE_GENERATION_ENABLED` | AI image generation (leave unset until Google Cloud Billing is confirmed working — see `.env.example`) |
   | `VIDEO_GENERATION_ENABLED` | AI video generation (leave unset — no free tier at all, see `.env.example`) |
   | `TAVILY_API_KEY` | Research & PDF Studio's web search |
   | `NOTIFY_EMAIL_TO` | Contact form notification address |

5. Click **Deploy**.

## 3. Post-deploy steps (things that only make sense once you have a real domain)

1. **Set `NEXT_PUBLIC_SITE_URL`** to your real Vercel URL (e.g.
   `https://your-project.vercel.app`) or custom domain, then redeploy. Without this, the
   sitemap and Open Graph/Twitter image URLs fall back to `localhost:3000`, which is
   wrong once the site is live.
2. **Point `supabase/schema.sql` at the right project.** If your production Supabase
   project is the same one you used for local development, there's nothing to do here.
   If it's a separate project, run the full `supabase/schema.sql` against it via its SQL
   Editor first — it's idempotent, same as every time you've re-run it locally.
3. **Promote your own account to admin** on the production database (same step as
   local setup, README's "Connecting the database & auth" section): sign up through
   `/register` on the live site, then in the production Supabase project's SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
4. **Update the Paystack webhook URL** to your real domain:
   `https://your-domain.com/api/payments/paystack/webhook` (Paystack dashboard →
   Settings → API Keys & Webhooks). Locally you'd use ngrok for this; in production you
   use the real domain directly, no tunnel needed.
5. **Switch to the Paystack live secret key** (`PAYSTACK_SECRET_KEY`) once you're ready
   to accept real payments — this needs Paystack's business verification first. Keep
   using the test key until then; nothing about the app needs to change, just the key.

## Redeploying

Vercel auto-deploys on every push to the branch you connected (`master` by default) —
there's no separate manual deploy command. Push your changes, and Vercel picks it up.

## Continuous Integration

`.github/workflows/ci.yml` runs on every push and pull request: type-checking
(`tsc --noEmit`), a production build, and the test suite (`npm test`) — no secrets
required, since the app is designed to build and type-check cleanly with zero
environment variables set (every AI/payment feature gates on its own "is configured"
check rather than failing at build time). A failing build or test here means something
is broken before it ever reaches Vercel.

Lint (`npm run lint`) also runs, but non-blocking (`continue-on-error: true`): this
codebase currently has pre-existing lint errors in a handful of unrelated files
(confirmed before adding this step). It still runs so new issues show up in the Actions
log, without turning every CI run red over existing debt. Worth its own cleanup pass —
see the lint output in any CI run for the current list.
