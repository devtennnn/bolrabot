# KHGRAM

Build Telegram bots without code. Users paste a bot token from @BotFather, install features from a marketplace, edit them with a live preview, and pay monthly or yearly with KHQR: **Starter $5** (1 bot, basic features), **Pro $12** (3 bots, every feature) or **Business $25** (10 bots); a year costs 10 months (via [KHQRPay](https://khqrpay.dev)).

បង្កើត Telegram Bot ដោយមិនចាំបាច់សរសេរកូដ — គ្រាន់តែត្រូវការ Bot Token។

## Features

**Web app**
- Landing page with an animated "token → features → live bot" hero
- User dashboard: bots, subscribers, messages handled, recent activity
- Feature marketplace with category filters: install / enable / disable / uninstall per bot
- Settings forms generated from each feature's schema, with a live Telegram chat preview
- Shop templates (`/dashboard/bots/<id>/templates`): coffee shop, clothing store, online seller, food, services/booking and general store. One tap sets up the welcome, menu, auto replies, shop (with sample products when the shop is empty), booking form, live chat and broadcast; `[✏️ …]` placeholders mark the details to replace, and the bot page lists the features that still have them (`src/templates/index.ts`)
- Activity logs (per user, plus a platform-wide log for admins)
- Billing: 3-day free trial, KHQR payment page with live status, payment history
- Admin panel (`/admin`, answers 404 to non-admins): platform stats, user management (suspend, re-activate, +30 days, admin role), bots, payments and the global activity log

**Bot features (modules)**

| Feature | What it does |
|---|---|
| Welcome Message | Greets users on `/start` with buttons; can also welcome new group members |
| Inline Keyboard Menus | Menus of buttons that open links, reply with text, or navigate to other menus (edited in place) |
| Auto Reply | Keyword rules (contains / exact), optionally in groups |
| Anti-Link Guard | Deletes links (and optionally @mentions) posted by non-admins in groups, with a warning |
| Broadcast | Sends a message to every subscriber; users who blocked the bot are skipped |
| Shop | Products with photos, categories, stock (sold-out products can't be ordered; stock is taken by each order and given back if it is cancelled) and options (size, colour, sugar… with extra prices), cart, promo codes, delivery areas with free delivery over an amount, checkout with KHQR or cash on delivery, orders handled from Telegram or the dashboard |

## How it works

- **One webhook endpoint for all bots**: `POST /api/telegram/<bot id>`. Each bot gets its own random `secret_token` on `setWebhook`, and requests without it are refused. Updates run through the bot's enabled modules in priority order (`src/lib/engine.ts`).
- **Tokens are encrypted** with AES-256-GCM (`ENCRYPTION_KEY`) and never shown again.
- **Bots only reply while the owner's plan is active** (trial or paid) and the account is not suspended. The plan (`src/lib/plans.ts`) also decides how many bots answer (the oldest ones) and which features run; trials are on Pro.
- **Payments**: `createCheckout` creates a KHQRPay payment (`reference_id` = our reference = `Idempotency-Key`). `POST /api/payments/khqrpay` verifies `X-KHQRPay-Signature` (HMAC-SHA256, 5-minute tolerance), de-duplicates on the event id, checks the amount, switches the account to the plan it bought and adds its days (30 or 365) in one transaction. Paid days left over are converted at the two plans' prices when the plan changes. After a payment, the Telegram sign-in bot sends the payer (if their account is linked to Telegram) a thank-you with a button to the invoice at `/invoice/<id>`, signed so it opens in Telegram's browser without signing in.
- **Support**: customers write from `/dashboard/help` or to the sign-in bot (once their Telegram is linked). Each message goes to every admin who linked Telegram, with the customer's plan; an admin answers by replying to it in Telegram or on `/admin/support`, and the answer reaches the customer in Telegram and on the Help page (`src/lib/help.ts`). This is the same protocol as the earlier `tradingjourney` project.

### Adding a new feature

1. Add a manifest to `src/modules/manifests.ts`: fields, defaults and a `preview()`. The settings form and live preview are generated from it.
2. Add a handler to `src/modules/handlers.ts`. It returns `true` when it handled the update.
3. Add its icon to `src/components/module-icon.tsx`.

## Languages

The whole interface is in **Khmer (default)** and **English**. Visitors switch with the ខ្មែរ | English toggle
(on the landing page, in the dashboard sidebar and in the admin bar); the choice is kept in the `lang` cookie.
New bots get their default welcome text and menus in the language of the person who connected them.

- Strings live in `src/i18n/en.ts` and `src/i18n/km.ts` (same keys; `npm test` fails if one is missing or a `{placeholder}` differs).
- To add a language: copy `km.ts`, translate it, and add it to `LOCALES`, `LOCALE_NAMES` and `dicts` in `src/i18n/index.ts`.

## Stack

Next.js 16 (App Router, server actions) on Cloudflare Workers (OpenNext) · React 19 · Tailwind CSS 4 · Framer Motion · Drizzle ORM · PostgreSQL (Supabase works) · jose (sessions) · bcrypt

## Run locally

```bash
cp .env.example .env.local      # fill in AUTH_SECRET and ENCRYPTION_KEY (openssl rand -base64 48)
npm install
npm run db:migrate
npm run dev
```

The first account you create becomes the admin (or list emails in `ADMIN_EMAILS`; or run `npm run make-admin -- you@example.com`).
Without `KHQRPAY_SECRET_KEY`, development builds simulate payments with a "Simulate payment" button.
Telegram can only call an **HTTPS** address, so to test a real bot locally, expose the app with a tunnel (for example `cloudflared` or `ngrok`) and set `APP_URL` to that address.

## Deploy (Cloudflare Workers + Supabase)

The app runs on Cloudflare Workers through the [OpenNext adapter](https://opennext.js.org/cloudflare) (`wrangler.jsonc`, `open-next.config.ts`).
A Workers **Paid** plan is needed: server rendering and password hashing take more CPU per request than the free plan allows.

1. Create a Supabase project and copy the **Transaction pooler** connection string into `DATABASE_URL`, then run `npm run db:migrate` once against it.
2. In the Cloudflare dashboard, **Workers & Pages → Create → Import a repository**, pick this repo, and set:
   - Build command: `npx opennextjs-cloudflare build`
   - Deploy command: `npx opennextjs-cloudflare deploy`
3. In the Worker's **Settings → Variables and Secrets**, add as *Secret*: `DATABASE_URL`, `AUTH_SECRET`, `ENCRYPTION_KEY`, `KHQRPAY_SECRET_KEY`, `KHQRPAY_WEBHOOK_SECRET`, and `ADMIN_EMAILS` (optional). `APP_URL` is set in `wrangler.jsonc`. When moving an existing install, `ENCRYPTION_KEY` must be the old value, or saved bot tokens can no longer be read.
4. Open `https://khgram.<subdomain>.workers.dev/api/health`; it lists missing settings and whether the database answers (never the values).
5. Add the domain under the Worker's **Settings → Domains & Routes → Custom domain**.
6. Optional: create a Hyperdrive config for the Supabase **direct** connection string and uncomment the `hyperdrive` binding in `wrangler.jsonc`; the app then connects through it.
7. Images: `wrangler.jsonc` binds the R2 bucket `khgram-images` (create it once with `npx wrangler r2 bucket create khgram-images --location apac`). New product photos and KHQR pictures then go to R2 (`bots/<botId>/<imageId>`); older ones move from Postgres to R2 the first time they are served.

Preview the Worker locally with `npm run cf:preview` (put local settings in `.dev.vars`).

## Deploy (Vercel + Supabase)

1. Create a Supabase project and copy the **Transaction pooler** connection string into `DATABASE_URL`.
2. Run `npm run db:migrate` once against it.
3. Import the repo into Vercel and set the environment variables from `.env.example`. Set `APP_URL` to your production domain.
4. In KHQRPay, create a webhook endpoint at `<APP_URL>/api/payments/khqrpay` and set `KHQRPAY_SECRET_KEY` and `KHQRPAY_WEBHOOK_SECRET`.
5. Open `<APP_URL>/api/health` to check the setup: it lists missing settings and whether the database answers (never the values).

## Scripts

| Command | |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run cf:build` / `cf:preview` / `cf:deploy` | Build, preview or deploy the Cloudflare Worker |
| `npm run typecheck` | Generate route types and run `tsc` |
| `npm test` | Unit tests (signature verification, settings sanitizing, keyboards) |
| `npm run db:generate` | New migration from `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run make-admin -- <email>` | Give an account the admin role |
