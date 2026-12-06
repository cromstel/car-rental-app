# CIT Car Rentals

Car rental and fleet management platform for Ghana — customer booking, branch
operations, and staff administration in one Next.js application, with a React
Native companion app.

## What's here

| Area                                                                                 | Status                                                                  |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Customer accounts, KYC (Smile ID / Didit), booking, payment (Paystack), cancellation | Built                                                                   |
| Branch, fleet, pricing/tax administration                                            | Built                                                                   |
| GPS tracking + geofencing (Cartrack / Tramigo, dual-vendor failover)                 | Built                                                                   |
| AI support agent (Anthropic SDK against an OpenAI-compatible endpoint)               | Built                                                                   |
| Notifications delivery (email + SMS providers wired)                                 | Built                                                                   |
| Loyalty (points, tiers, redemption)                                                  | Built                                                                   |
| Mobile app (Expo / React Native)                                                     | Search, booking, payment, tracking, SOS, loyalty, chat, profile — built |
| Object storage for photos                                                            | **Not wired** — see [Known gaps](#known-gaps)                           |

Third-party integrations are implemented but inert without credentials — see
[Environment](#environment).

New staff member? Start with **[GUIDE.md](./GUIDE.md)** — it walks through the
dashboard as it actually exists, with the real navigation labels.

## Stack

- **Next.js 16** (App Router, Server Components) · **React 19** · **TypeScript** (strict)
- **Prisma 7** with driver adapters — SQLite in development, MySQL in production
- **Better Auth 1.7** — two separate realms (customers and staff) with different MFA policies
- **Tailwind CSS 4** + shadcn/ui · TanStack Query · React Hook Form + Zod
- **Vitest** for unit tests; HTTP-driven `verify:*` scripts for end-to-end checks
- **Expo SDK 57** for the mobile app (`mobile/`)

## Prerequisites

- Node.js 20.18+ (mobile tooling requires it; the web app runs on 20+; CI
  runs on Node 22)
- npm
- Optional: Redis — backs API rate limiting and GPS provider health state.
  Rate limiting **fails open** when Redis is unavailable, so the app works
  without it.

## Quick start

```bash
npm install

cp .env.example .env
# Set at minimum:
#   BETTER_AUTH_SECRET   — openssl rand -base64 32
#   SEED_ADMIN_PASSWORD  — min 12 chars, needed to create the first admin login

npm run db:generate   # generate the Prisma client
npm run db:migrate    # create/patch dev.db
npm run db:seed       # reference data + first administrator

npm run dev           # http://localhost:3030
```

`npm run db:seed` exits non-zero and says so loudly if `SEED_ADMIN_PASSWORD`
is unset — reference data still seeds, but there would be no way to log in.

Staff sign in at `/admin/auth/login` (the dashboard at `/admin` redirects
there). MFA enrollment is mandatory for staff on first login and optional for
customers. Customers sign in at `/auth/login`.

## Environment

Every variable is declared in `src/lib/env/registry.ts` — that registry is the
single source of truth, and `.env.example` is **generated** from it:

```bash
npm run check:env            # report what's missing, grouped by what breaks
npm run check:env -- --write # regenerate .env.example / .env.production.example
```

Never hand-edit `.env.example`. Add the variable to the registry instead.

Features whose credentials are unset stay inert rather than half-working:
Paystack, Smile ID / Didit, Cartrack/Tramigo, the AI support agent, Turnstile, and
object storage each fail closed with a clear error.

### Credentials that are actually read

| Feature                | Variables read from the environment                                                                             |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| Sessions               | `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`                                                                         |
| AI support agent       | `OPENAI_API_KEY` (or `OPENROUTER_API_KEY`), `OPENAI_BASE_URL`, `AI_SUPPORT_MODEL`                               |
| Payments               | `PAYSTACK_SECRET_KEY`, `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_WEBHOOK_SECRET`                                         |
| KYC (Smile ID / Didit) | `SMILE_ID_PARTNER_ID`, `SMILE_ID_API_KEY`, `SMILE_ID_ENV`, `DIDIT_API_KEY`, `DIDIT_ENV`, `DIDIT_WEBHOOK_SECRET` |
| GPS                    | `CARTRACK_API_KEY`, `CARTRACK_ACCOUNT_ID`, `TRAMIGO_API_KEY`, `TRAMIGO_ACCOUNT_ID`                              |
| Email                  | `NOTIFICATION_EMAIL_PROVIDER`, `NOTIFICATION_EMAIL_PROVIDER_KEY`, `NOTIFICATION_EMAIL_FROM`                     |
| SMS                    | `NOTIFICATION_SMS_PROVIDER`, `NOTIFICATION_SMS_PROVIDER_KEY`, `NOTIFICATION_SMS_SENDER_ID`                      |
| CAPTCHA                | `TURNSTILE_SITE_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`                                  |
| Photo storage          | `IMAGE_STORAGE_BUCKET_URL`, `IMAGE_MAX_UPLOAD_MB`                                                               |

> **Note on the AI support agent.** The code uses the **Anthropic SDK**
> (`@anthropic-ai/sdk`) pointed at an OpenAI-compatible endpoint — the local
> FreeLLMAPI proxy (`OPENAI_BASE_URL`) by default, or OpenRouter when
> `OPENROUTER_API_KEY` is set. There is **no** `ANTHROPIC_API_KEY` variable
> in the registry; the key that matters is `OPENAI_API_KEY`.

## Scripts

```bash
npm run dev / build / start          # Next.js (port 3030)
npm run type-check                   # tsc --noEmit
npm run lint / lint:fix              # ESLint (Airbnb + TS + Next)
npm run format / format:check        # Prettier
npm run test / test:watch            # Vitest unit tests
npm run test:coverage                # + coverage thresholds

npm run db:migrate / db:generate / db:seed / db:studio
npm run db:generate:mysql            # generate the client against schema.mysql.prisma
npm run db:migrate:deploy:mysql      # apply migrations to MySQL
```

### Verification scripts

`scripts/verify-*.ts` drive real HTTP against a running server (`npm run dev`
in another terminal) and assert against the real database — they cover ground
unit tests can't, such as authorization and webhook handling:

```bash
npm run verify:auth  verify:authorization  verify:customer-kyc
npm run verify:branch-crud  verify:vehicle-crud  verify:tax-rules
npm run verify:search-availability  verify:cancellation  verify:handover
npm run verify:sos  verify:geofence  verify:corporate-approval
npm run verify:admin-dashboard  verify:user-management
npm run verify:ai-support  verify:smile-id  verify:expo-auth  verify:mobile-api
```

Scripts skip the checks whose credentials are absent and say which they
skipped, rather than reporting a false pass.

## Project structure

```
src/
  app/            Next.js App Router — (public)/, (customer)/, admin/(dashboard)/, api/
  components/     ui/ (shadcn), forms/, booking/, dashboard/, customer/, gps/,
                  invoices/, layout/, safety/, support/, verification/, citgroup/
  lib/            auth/ db/ pricing/ booking/ payments/ paystack/ gps/ smile-id/
                  didit/ ai-support/ image/ notifications/ loyalty/ redis/ env/
  types/          Zod schemas shared across the app (and with mobile/)
prisma/           schema.prisma (source of truth) + generated schema.mysql.prisma
scripts/          seed, env check, verify-* end-to-end checks
tests/            Vitest suites — unit/ and integration/
mobile/           Expo / React Native app
```

There is no `src/app/(staff)` group — staff routes live under
`src/app/admin/(dashboard)/`, with `admin/auth/` and `admin/unauthorized/`
as siblings of that group so they stay reachable without a session.

## Mobile app

```bash
cd mobile
cp .env.example .env    # point EXPO_PUBLIC_API_BASE_URL at the web app
npm install
npx expo start
```

The mobile app shares Zod schemas and framework-free business logic
(pricing, booking rules, holidays, tax) directly from the web app's `src/`
via Metro aliases — see `mobile/metro.config.js`. Prisma-coupled modules are
deliberately excluded and fail loudly at bundle time if imported.

Set `EXPO_PUBLIC_API_BASE_URL` to the web app's origin. On a physical device
use the machine's LAN IP (e.g. `http://192.168.1.23:3030`), not `localhost`.

Smile ID KYC uses native modules, so it needs a development build
(`npx expo run:android` / `run:ios`) — Expo Go cannot run it.

## Deployment

1. Provision MySQL 8+ and set `DATABASE_URL=mysql://...`
2. **`npm run db:generate:mysql` before `npm run build`** — the generated Prisma
   client is bound to its schema's provider. Building with the SQLite-generated
   client and a MySQL `DATABASE_URL` fails at runtime with an adapter/provider
   mismatch.
3. `npm run db:migrate:deploy:mysql`
4. Set all production secrets via your platform's secret store (never commit them)
5. `npm run build && npm start`

`BETTER_AUTH_URL` must exactly match the browser's origin, or Better Auth
rejects state-changing requests.

## Known gaps

These fail closed with explicit errors rather than silently misbehaving:

- **Object storage** (`src/lib/image/`) — the Sharp optimization pipeline runs
  and `storeOptimizedImage` will write to a `file://` path or an HTTP(S)
  bucket when `IMAGE_STORAGE_BUCKET_URL` is set, but no bucket is configured
  in any environment this was built in. Vehicle photos, inspection photos,
  and customer document uploads therefore return 501 until one is wired.
- **MySQL runtime** — adapter selection is unit-tested, but no MySQL instance
  has been reachable from any environment this was built in. Verify a
  read/write against a real instance before going live.
- **Scheduled jobs** — no scheduler runs in this stack. The no-show sweep
  (`/api/bookings/no-shows`), booking reminders (`/api/bookings/reminders`),
  invoice reminders (`/api/invoices/reminders`) and verification expiry
  sweep (`/api/verifications/expiry-sweep`) are idempotent HTTP endpoints
  that a cron, a queue worker, or a staff member must call. Nothing fires
  them on a timer by itself.
- Smile ID, Didit, Paystack, and GPS integrations need real credentials and, for
  Smile ID / Didit, callback URLs registered in their partner portals.

### Loyalty, notifications, and the AI agent — how they actually behave

- **Loyalty** is built end to end: customers have a balance and ledger
  history at `/loyalty` (`GET /api/customers/me/loyalty`), points are earned
  when a rental is completed (`src/lib/booking/execute-inspection.ts`) and
  on booking creation, and redemption is validated at booking time. The earn
  rate (`POINTS_PER_GHS`) and tier thresholds in `src/lib/loyalty/` are
  **placeholder values awaiting CIT sign-off** — the PRD names a
  BRONZE/SILVER/GOLD scheme but sets no numbers.
- **Notifications** have real transports: email via Resend or SendGrid, SMS
  via Africa's Talking or Arkesel (`src/lib/notifications/providers/`). With
  no provider key set they log to the console in development and throw in
  production — that is the fallback, not the wired state. Ghanaian SMS
  sending needs a registered `NOTIFICATION_SMS_SENDER_ID`; Africa's
  Talking's default sender ID is Kenya-only.
- **The AI support agent** runs against an OpenAI-compatible endpoint via
  the Anthropic SDK. The local FreeLLMAPI proxy (`OPENAI_BASE_URL`) is the
  default; OpenRouter is used when `OPENROUTER_API_KEY` is set. If neither
  `OPENAI_API_KEY` nor `OPENROUTER_API_KEY` is present the agent throws
  rather than replying.
