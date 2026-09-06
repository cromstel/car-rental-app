# CIT Car Rentals Africa

Car rental and fleet management platform for Ghana — customer booking, branch
operations, and staff administration in one Next.js application, with a React
Native companion app.

## What's here

| Area | Status |
|---|---|
| Customer accounts, KYC (Smile ID), booking, payment (Paystack), cancellation | Built |
| Branch, fleet, pricing/tax administration | Built |
| GPS tracking + geofencing (Cartrack / Tramigo, dual-vendor failover) | Built |
| AI support agent (Claude API) | Built |
| Mobile app (Expo / React Native) | Registration, login + MFA, and Smile ID KYC built; other screens scaffolded |
| Loyalty, notifications delivery, object storage | **Not wired** — see [Known gaps](#known-gaps) |

Third-party integrations are implemented but inert without credentials — see
[Environment](#environment).

## Stack

- **Next.js 16** (App Router, Server Components) · **React 19** · **TypeScript** (strict)
- **Prisma 7** with driver adapters — SQLite in development, MySQL in production
- **Better Auth 1.7** — two separate realms (customers and staff) with different MFA policies
- **Tailwind CSS 4** + shadcn/ui · TanStack Query · React Hook Form + Zod
- **Vitest** for unit tests; HTTP-driven `verify:*` scripts for end-to-end checks
- **Expo SDK 57** for the mobile app (`mobile/`)

## Prerequisites

- Node.js 20.18+ (mobile tooling requires it; the web app runs on 20+)
- npm
- Optional: Redis (caching, rate limiting) — falls back to in-memory when absent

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

npm run dev           # http://localhost:3000
```

`npm run db:seed` exits non-zero and says so loudly if `SEED_ADMIN_PASSWORD`
is unset — reference data still seeds, but there would be no way to log in.

Staff sign in at `/admin`. MFA enrollment is mandatory for staff on first
login and optional for customers.

## Environment

Every variable is declared in `src/lib/env/registry.ts` — that registry is the
single source of truth, and `.env.example` is **generated** from it:

```bash
npm run check:env            # report what's missing, grouped by what breaks
npm run check:env -- --write # regenerate .env.example / .env.production.example
```

Never hand-edit `.env.example`. Add the variable to the registry instead.

Features whose credentials are unset stay inert rather than half-working:
Paystack, Smile ID, Cartrack/Tramigo, Claude, Turnstile, and object storage
each fail closed with a clear error.

## Scripts

```bash
npm run dev / build / start          # Next.js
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
npm run verify:ai-support  verify:smile-id  verify:expo-auth
```

Scripts skip the checks whose credentials are absent and say which they
skipped, rather than reporting a false pass.

## Project structure

```
src/
  app/            Next.js App Router — (customer)/, admin/(dashboard)/, api/
  components/     ui/ (shadcn), forms/, booking/, admin/, verification/, safety/
  lib/            auth/ db/ pricing/ booking/ payments/ gps/ smile-id/
                  paystack/ ai-support/ image/ notifications/ env/
  types/          Zod schemas shared across the app (and with mobile/)
prisma/           schema.prisma (source of truth) + generated schema.mysql.prisma
scripts/          seed, env check, verify-* end-to-end checks
tests/unit/       Vitest suites
mobile/           Expo / React Native app
```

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

- **Notification delivery** (`src/lib/notifications/`) — email and SMS are
  console-log stubs in development and throw in production. No provider is
  wired, so email verification, OTP, and password reset cannot send.
- **Object storage** (`src/lib/image/`) — the Sharp optimization pipeline runs,
  but `storeOptimizedImage` throws; vehicle and inspection photo uploads
  return 501 until a bucket is wired.
- **MySQL runtime** — adapter selection is unit-tested, but no MySQL instance
  has been reachable from any environment this was built in. Verify a
  read/write against a real instance before going live.
- **Loyalty** — schema and staff-side reads exist; no customer-facing endpoint
  or points-earning logic yet.
- Smile ID, Paystack, and GPS integrations need real credentials and, for
  Smile ID, a callback URL registered in its partner portal.
