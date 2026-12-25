# Zira

Original AI characters that look the same from every angle, then put them in images, videos and talking clips with
natural voices. Credit-based plans: **Lite $9** (120 credits), **Starter $19** (270), **Plus $59** (1,200).

Zira is a separate product from Reka (the clipping app). Its design, sign-in and Stripe code started from Reka's,
but it has its own logo, Supabase project, Stripe account and domain.

```
web/      Next.js 16 + Tailwind 4: home, tools, plans, billing, API routes
db/       schema.sql for Zira's Supabase project (profiles, credit ledger, generations, storage bucket)
scripts/  stripe-setup.mjs (creates the three plans), check-margins.mjs (proves every price clears 70%)
```

## Tools and what they cost

Every paid creation runs on **OpenRouter** (one account, one balance; since 24 Dec 2026). The prompt helper uses
Claude (Anthropic) when `ANTHROPIC_API_KEY` is set, otherwise a free built-in helper.

| Tool | Model on OpenRouter | Cost to us |
|---|---|---|
| Character sheet (from a description or a photo) | Nano Banana Pro (google/gemini-3-pro-image), 1K | ~$0.134 |
| Image | Nano Banana 2 / Nano Banana Pro / Seedream 4.5 | ~$0.067–0.24 / $0.04 |
| Video, best quality | Seedance 2.5 (bytedance/seedance-2.5), 720p, sound | $0.231/s |
| Video, Flash HD | Seedance 2.6 Flash (bytedance/seedance-2.6-flash), 720p, sound | $0.102/s (10 s test: $1.02) |
| Video, Flash | Seedance 2.5 Flash, 480p, sound | $0.0673/s |

Credit prices are computed from provider cost in `web/src/lib/plans.ts`: the cheapest credit we sell is on Plus
($59 / 1,200, about $0.0475 after Stripe's fee), so a credit may cost us at most ~$0.0142 in AI fees for a 70% margin,
even if every subscriber spends every credit. Run `node scripts/check-margins.mjs` after changing any cost or price.
Prices: `openrouter.ai/api/v1/videos/models` and `openrouter.ai/api/v1/images/models/<id>/endpoints`. The first real
videos matched: Seedance 2.5 10 s cost $2.32. Kling was removed on 24 Dec 2026 (the owner found it worse).

## Safety and money rules built in

- **No paid AI calls** unless `ZIRA_AI_LIVE=1` *and* the key is set. Otherwise a free mock returns labelled previews.
- **Provider cost per creation** is saved in `generations.params.cost_usd` (for the owner spending page). There is no
  daily cap, by the owner's choice: users can only spend credits they paid for.
- Prices are computed on the server; the browser never sends a price.
- Credits are taken before a job starts and refunded automatically (to the bucket they came from) if it fails.
- Generating needs an active plan (like Tezu). New accounts start with 0 credits.
- Monthly credits reset each paid month; upgrades top up the difference; downgrade-then-upgrade can't refill.
- Prompts with sexual content, minors in sexual context, graphic violence or real/famous people are blocked.
- Finished files are copied to Zira's Supabase Storage so they don't expire at the provider.

## Run it locally (free)

```bash
cd web && npm install
cp ../.env.example .env.local      # then set ZIRA_DEV_PLAN=plus to try the create flow without Stripe
npm run dev
```

Open http://localhost:3000. With no Supabase keys you're one local test user, data lives in `web/.data/`.
Add `mockfail` to any prompt to test the failure + refund path.

## Preview on Vercel (free, no accounts needed)

1. On vercel.com: **Add New → Project**, import `danielgililov-dev/zira`.
2. Set **Root Directory** to `web` (the framework is detected as Next.js).
3. Add these environment variables, then **Deploy**:
   - `ZIRA_ALLOW_NO_AUTH` = `1` (no sign-in: every visitor shares one demo account)
   - `ZIRA_DEV_PLAN` = `plus` (the demo account gets Plus credits, so the tools can be tried)

The preview uses the free mock AI only: with `ZIRA_ALLOW_NO_AUTH=1` paid AI is refused even if keys are added.
Its data lives in `/tmp` and resets whenever Vercel restarts the server. For the real site, remove both variables
and follow the checklist below.

## Go live checklist

Supabase, Stripe (test mode), Vercel and Google sign-in are already set up. Before charging real customers:

1. **AI provider:** everything runs on OpenRouter (`OPENROUTER_API_KEY` in Vercel). fal and BytePlus were removed
   on 24 Dec 2026: the owner's fal account can be closed once its balance is no longer wanted.
2. **AI (after approval):** check model ids and prices, update `COSTS` / `VIDEO_MODELS` in `web/src/lib/plans.ts`
   and re-run the margin check, add `ANTHROPIC_API_KEY`, then set `ZIRA_AI_LIVE=1`. Set a spending limit first.
3. **Stripe live:** business and bank details, `STRIPE_SECRET_KEY=sk_live_... node scripts/stripe-setup.mjs`,
   live webhook and `STRIPE_WEBHOOK_SECRET`.
4. **Domain:** buy it, add it in Vercel, update Supabase's site and redirect URLs (`https://<domain>/auth/callback`).
5. **Paid tiers:** Vercel Pro (~$20/mo, required once taking payments) and Supabase Pro (~$25/mo).
6. **Google sign-in:** publish the OAuth app in Google Cloud.
7. Replace example art and the Story ideas cards with real Zira-made videos.
8. **Keep OpenRouter funded:** turn on OpenRouter auto top-up (Credits page: refill when under ~$10, add ~$25) with the
   card Stripe payouts land on; with $0 every creation fails (and is refunded). The "Zira" key also has a $50/month
   cap (set 24 Dec 2026): raise or remove it in OpenRouter → Keys as customers grow.
9. **Low-balance alert:** when OpenRouter rejects a job for an empty balance or the key cap, send an owner alert through
   `web/src/lib/alert.ts` (needs `ZIRA_ALERT_WEBHOOK`, a Discord or Slack webhook). Users are already refunded.
10. **Owner spending page:** this month's AI cost (from each generation's provider cost) next to revenue, so
    profit and OpenRouter burn rate are visible at a glance.
11. **Finish abandoned jobs on the server (needs Vercel Pro):** a job only moves forward while someone has its page
    (or Creations) open. Add a Vercel cron, e.g. every 5 minutes, that refreshes running jobs older than a minute, so
    a video finishes (or is refunded) even if the customer closes the app for good.
