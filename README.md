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

| Tool | Model (fal.ai unless noted) | Credits |
|---|---|---|
| Character Creator: one sheet, every angle | Nano Banana Pro | 11 |
| Image Generator, with or without your character | Nano Banana 2 / edit | 6 |
| Image → video, Standard 5 s / 10 s | Kling 2.5 Turbo Pro | 25 / 50 |
| Image → video, Premium 5 s / 10 s | Seedance 2.0 Fast 720p | 85 / 170 |
| Talking video, up to 10 / 20 / 30 s | ElevenLabs voice + Kling AI Avatar | 41 / 82 / 123 |
| Prompt helper message | Claude Opus 5.6 (Anthropic) | 3 |

Credit prices are computed from provider cost in `web/src/lib/plans.ts`: the cheapest credit we sell is on Plus
($59 / 1,200, about $0.0475 after Stripe's fee), so a credit may cost us at most ~$0.0142 in AI fees for a 70% margin,
even if every subscriber spends every credit. Run `node scripts/check-margins.mjs` after changing any cost or price.
Provider prices were checked on 18 December 2026 (fal model pages and README via search, Anthropic's pricing page):
Nano Banana Pro $0.15/image (1K-2K), Nano Banana 2 $0.08/image (1K), Kling 2.5 Turbo Pro $0.07/s, Seedance 2.0 Fast
$0.2419/s (720p), ElevenLabs Multilingual v2 $0.10 per 1,000 characters, Kling AI Avatar v2 Standard
$0.0562/s, Claude Opus 5.6 $4 / $20 per million tokens. Premium video sits at exactly 70%: if Seedance's price rises,
the margin check fails and its credits must go up. Talking-video scripts are capped at 12 characters per second
because lip-sync is billed on audio length. All prices and each model's input fields were confirmed on fal.ai's own
model pages and API schemas in December 2026. Seedance bills by video tokens (width x height x seconds x 24 / 1024 at
$0.0112 per 1,000), which is $0.2419/s for a 1280x720 clip; a start image with a very wide shape could cost slightly more.

A character plus a 5-second Standard video = 36 credits, so Plus covers 33 of them (the same as Tezu's Plus).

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

1. **Videos on BytePlus (owner chose fal only, 23 Dec 2026; code kept, switched off):** Seedance videos go to BytePlus ModelArk (about half
   fal's price) whenever `BYTEPLUS_API_KEY` is set; Kling, images and characters stay on fal. Code:
   `web/src/lib/ai/byteplus.ts`. To finish: activate Dreamina-Seedance-2.5 and 2.5 Flash in the ModelArk console,
   check their model ids match `BYTEPLUS_MODELS` (or set `BYTEPLUS_MODEL_SEEDANCE` / `BYTEPLUS_MODEL_SEEDANCE_FLASH`),
   add the key in Vercel, run one paid test video (owner's OK), then lower `VIDEO_MODELS[...].perSec` to
   `BYTEPLUS_PER_SEC` in `web/src/lib/plans.ts` and re-run `node scripts/check-margins.mjs`.
2. **AI (after approval):** check model ids and prices, update `COSTS` / `VIDEO_MODELS` in `web/src/lib/plans.ts`
   and re-run the margin check, add `ANTHROPIC_API_KEY`, then set `ZIRA_AI_LIVE=1`. Set a spending limit first.
3. **Stripe live:** business and bank details, `STRIPE_SECRET_KEY=sk_live_... node scripts/stripe-setup.mjs`,
   live webhook and `STRIPE_WEBHOOK_SECRET`.
4. **Domain:** buy it, add it in Vercel, update Supabase's site and redirect URLs (`https://<domain>/auth/callback`).
5. **Paid tiers:** Vercel Pro (~$20/mo, required once taking payments) and Supabase Pro (~$25/mo).
6. **Google sign-in:** publish the OAuth app in Google Cloud.
7. Replace example art and the Story ideas cards with real Zira-made videos.
8. **Keep the AI accounts funded:** turn on OpenRouter auto top-up (Credits page: refill when under ~$10, add ~$25)
   so Seedance never falls back to fal at double the price. The "Zira" key also has a $50/month cap (set 24 Dec 2026):
   raise or remove it in OpenRouter → Keys as customers grow. Then turn on fal auto top-up (Billing: threshold ~$20, top-up ~$50; credits expire
   after 365 days, so keep it modest) with the card Stripe payouts land on. Do the same on BytePlus if it offers it.
9. **Low-balance alert:** when fal (or BytePlus) rejects a job for an empty balance, send an owner alert through
   `web/src/lib/alert.ts` (needs `ZIRA_ALERT_WEBHOOK`, a Discord or Slack webhook). Users are already refunded.
10. **Owner spending page:** this month's AI cost (from each generation's provider cost) next to revenue, so
    profit and fal burn rate are visible at a glance.
11. **Finish abandoned jobs on the server (needs Vercel Pro):** a job only moves forward while someone has its page
    (or Creations) open. Add a Vercel cron, e.g. every 5 minutes, that refreshes running jobs older than a minute, so
    a video finishes (or is refunded) even if the customer closes the app for good.
