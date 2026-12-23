---
title: Environment Variables Reference
description: Complete reference of all environment variables for the CIT Car Rental platform, extracted from src/lib/env/registry.ts
audience: [developers, devops, stakeholders]
lastUpdated: 2026-12-22
source: src/lib/env/registry.ts
---

# Environment Variables Reference

> **Source of Truth**: All variables are defined in `src/lib/env/registry.ts`. The `.env.example` file is **generated** from this registry. Never hand-edit `.env.example` — add variables to the registry instead.
>
> Run `npm run check:env -- --write` to regenerate `.env.example` / `.env.production.example`.

## Requirement Levels

| Level      | Description                                    | When It Breaks      |
| ---------- | ---------------------------------------------- | ------------------- |
| `boot`     | App cannot start or serve a page               | Startup             |
| `feature`  | One capability fails (usually at worst moment) | Feature use         |
| `dev-only` | Tooling/bootstrap; must NOT be in production   | Never in prod       |
| `optional` | Working default in code; set to override       | Never (has default) |

---

## Core

| Variable       | Requirement | Dev Default     | Prod Placeholder                                  | Secret | Public | Description                                                                                                                                                                                          |
| -------------- | ----------- | --------------- | ------------------------------------------------- | ------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL` | boot        | `file:./dev.db` | `mysql://USER:PASSWORD@HOST:3306/cit_car_rentals` |        |        | SQLite locally, MySQL connection string in production. Read in `prisma.config.ts` (Migrate) and `src/lib/db/prisma.ts` (driver adapter). The `file:` path resolves against repo root, NOT `prisma/`. |
| `PORT`         | optional    | `3030`          | `3030`                                            |        |        | Exclusive port for the application server (must be 3030).                                                                                                                                            |

---

## Bookings

| Variable                     | Requirement | Dev Default | Prod Placeholder | Secret | Public | Description                                                                                                                                                                                                                                                   |
| ---------------------------- | ----------- | ----------- | ---------------- | ------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BOOKING_TURNAROUND_MINUTES` | optional    | `0`         | `0`              |        |        | Turnaround buffer between bookings (minutes) for cleaning/inspection. Each booking blocks its vehicle for its window PLUS this many minutes. Default 0 = instant re-let. Set e.g. `120` for 2-hour gap. Used by both `/api/availability` and `/api/bookings`. |

---

## Authentication

| Variable                         | Requirement | Dev Default             | Prod Placeholder                  | Secret | Public | Description                                                                                                                              |
| -------------------------------- | ----------- | ----------------------- | --------------------------------- | ------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `BETTER_AUTH_SECRET`             | boot        | —                       | —                                 | ✅     |        | Signs every session cookie for BOTH auth realms. Generate: `openssl rand -base64 32`. Never reuse across environments.                   |
| `BETTER_AUTH_URL`                | boot        | `http://localhost:3030` | `https://booking.your-domain.com` |        |        | Canonical app URL. Must match browser origin exactly, or Better Auth rejects state-changing calls with `MISSING_OR_NULL_ORIGIN`.         |
| `TURNSTILE_SITE_KEY`             | feature     | —                       | —                                 |        |        | Cloudflare Turnstile site key — CAPTCHA on registration and repeated failed logins.                                                      |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | feature     | —                       | —                                 |        | ✅     | **Same value as `TURNSTILE_SITE_KEY`**. Next.js only exposes `NEXT_PUBLIC_*` to browser; widget renders client-side so both must be set. |
| `TURNSTILE_SECRET_KEY`           | feature     | —                       | —                                 | ✅     |        | Server-side Turnstile verification. Never expose to browser.                                                                             |

---

## Payments

| Variable                       | Requirement | Dev Default | Prod Placeholder                   | Secret | Public | Description                                                                                                                                                                                                                                                                       |
| ------------------------------ | ----------- | ----------- | ---------------------------------- | ------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MARKETPLACE_PARTNER_API_KEYS` | feature     | —           | `partner-key-1,partner-key-2`      | ✅     |        | Comma-separated API keys for fleet-marketplace partners reading availability/pricing feed. Sent as `x-marketplace-api-key` header, compared in constant time. Unset = feed CLOSED (401).                                                                                          |
| `MARKETPLACE_WEBHOOK_SECRET`   | feature     | —           | `replace-with-a-long-random-value` | ✅     |        | HMAC-SHA256 secret for inbound marketplace booking webhooks. Signature verified over RAW body in `x-marketplace-signature`. Unset = 500 (cannot verify). Generate: `openssl rand -hex 32`.                                                                                        |
| `PAYSTACK_SECRET_KEY`          | feature     | —           | `sk_live_XXXXXXXXXXXXXXXXXXXXXXXX` | ✅     |        | Card + Mobile Money charges and refunds. Server-side only. Without it, initializing payment and reversing cancellation both throw. Get from Paystack dashboard > API Keys.                                                                                                        |
| `PAYSTACK_PUBLIC_KEY`          | optional    | —           | `pk_live_XXXXXXXXXXXXXXXXXXXXXXXX` |        |        | Paystack publishable key. Not currently read by any code (checkout is server-initialized). Kept for future inline-checkout option.                                                                                                                                                |
| `PAYSTACK_WEBHOOK_SECRET`      | feature     | —           | `whsec_XXXXXXXXXXXXXXXXXXXXXXXX`   | ✅     |        | **CRITICAL**: HMAC-SHA512 verification of Paystack webhooks. The webhook is the ONLY thing that confirms a card/MoMo booking — browser redirect is a hint, never proof. Unset = every webhook rejected, no online payment ever confirmed. Get from Paystack dashboard > Webhooks. |
| `STRIPE_SECRET_KEY`            | optional    | —           | `sk_live_XXXXXXXXXXXXXXXXXXXXXXXX` | ✅     |        | **UNUSED**: Stripe is a retained alternative gateway only. `src/lib/stripe/index.ts` is not imported anywhere, `stripe` npm package not a dependency. Paystack is the live gateway. Do not set expecting Stripe checkout.                                                         |
| `STRIPE_WEBHOOK_SECRET`        | optional    | —           | `whsec_XXXXXXXXXXXXXXXXXXXXXXXX`   | ✅     |        | **UNUSED**: Same status as `STRIPE_SECRET_KEY`. Only `src/lib/stripe/index.ts` (unwired) would read it.                                                                                                                                                                           |

---

## Identity Verification (KYC)

| Variable               | Requirement | Dev Default | Prod Placeholder | Secret | Public | Description                                                                                                                               |
| ---------------------- | ----------- | ----------- | ---------------- | ------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `SMILE_ID_PARTNER_ID`  | feature     | —           | —                |        |        | Smile ID partner identifier — KYC document + selfie checks.                                                                               |
| `SMILE_ID_API_KEY`     | feature     | —           | —                | ✅     |        | Smile ID API key, also used as HMAC-SHA256 secret for webhook signature verification (dual-purpose). Server-side only.                    |
| `SMILE_ID_ENV`         | optional    | `sandbox`   | `production`     |        |        | `sandbox` or `production`. Defaults to sandbox in code (safe default).                                                                    |
| `DIDIT_API_KEY`        | feature     | —           | —                | ✅     |        | Didit API key — alternative KYC provider (`src/lib/didit`). Required for Didit verification session and webhook routes. Server-side only. |
| `DIDIT_ENV`            | optional    | `sandbox`   | `production`     |        |        | `sandbox` or `production` for Didit. Defaults to sandbox in code.                                                                         |
| `DIDIT_WEBHOOK_SECRET` | feature     | —           | —                | ✅     |        | Didit webhook signing secret. Without it, every Didit webhook is rejected (same fail-loudly rule as `PAYSTACK_WEBHOOK_SECRET`).           |

---

## GPS Tracking

| Variable                   | Requirement | Dev Default                             | Prod Placeholder                        | Secret | Public | Description                                                                                                                                                                                                                  |
| -------------------------- | ----------- | --------------------------------------- | --------------------------------------- | ------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CARTRACK_API_KEY`         | feature     | —                                       | —                                       | ✅     |        | Cartrack fleet tracking. Both vendors run in parallel — vehicle picks one via `Vehicle.gpsProvider`.                                                                                                                         |
| `CARTRACK_ACCOUNT_ID`      | feature     | —                                       | —                                       |        |        | Cartrack account identifier.                                                                                                                                                                                                 |
| `TRAMIGO_API_KEY`          | feature     | —                                       | —                                       | ✅     |        | Tramigo fleet tracking.                                                                                                                                                                                                      |
| `TRAMIGO_ACCOUNT_ID`       | feature     | —                                       | —                                       |        |        | Tramigo account identifier.                                                                                                                                                                                                  |
| `CARTRACK_WEBHOOK_SECRET`  | feature     | —                                       | —                                       | ✅     |        | HMAC-SHA256 verification of Cartrack push webhooks (`x-cartrack-signature` header). Header name is placeholder until Cartrack docs reachable — secret is real: unset = every webhook 500s. Get from Cartrack webhook config. |
| `TRAMIGO_WEBHOOK_SECRET`   | feature     | —                                       | —                                       | ✅     |        | Same role as above for Tramigo push webhook (`x-tramigo-signature`). Get from Tramigo webhook config.                                                                                                                        |
| `CARTRACK_API_URL`         | optional    | `https://fleetapi-za.cartrack.com/rest` | `https://fleetapi-ng.cartrack.com/rest` |        |        | Regional API base URL for Cartrack including `/rest` suffix. Cartrack is regional: credential from one region rejected by another.                                                                                           |
| `TRAMIGO_API_URL`          | optional    | `https://api.tracking.tramigocloud.com` | `https://api.tracking.tramigocloud.com` |        |        | Tramigo API base URL. Immobilisation commands sent to different host (see `TRAMIGO_COMMAND_BASE_URL`).                                                                                                                       |
| `TRAMIGO_COMMAND_BASE_URL` | optional    | `https://tramigocloud.com`              | `https://tramigocloud.com`              |        |        | Host Tramigo accepts remote commands on (immobilisation). Differs from API URL in vendor's setup.                                                                                                                            |

---

## AI Support Agent

| Variable           | Requirement | Dev Default                   | Prod Placeholder | Secret | Public | Description                                                                                       |
| ------------------ | ----------- | ----------------------------- | ---------------- | ------ | ------ | ------------------------------------------------------------------------------------------------- |
| `OPENAI_API_KEY`   | feature     | —                             | —                | ✅     |        | Unified FreeLLMAPI proxy API key (authenticated via OpenAI-compatible endpoint).                  |
| `OPENAI_BASE_URL`  | optional    | `http://127.0.0.1:3001/v1`    | —                |        |        | OpenAI-compatible base URL for local FreeLLMAPI proxy.                                            |
| `NVIDIA_API_KEY`   | optional    | —                             | —                | ✅     |        | NVIDIA NIM API key for state-of-the-art open models (https://build.nvidia.com).                   |
| `AI_SUPPORT_MODEL` | optional    | `particle-ai/particle-1:free` | —                |        |        | Model identifier supporting 1M+ tokens. Defaults in code; review against current recommendations. |

> **Note**: The code uses the **Anthropic SDK** (`@anthropic-ai/sdk`) pointed at an OpenAI-compatible endpoint — the local FreeLLMAPI proxy by default, or OpenRouter when `OPENROUTER_API_KEY` is set. There is **no** `ANTHROPIC_API_KEY` variable.

---

## Media

| Variable                   | Requirement | Dev Default | Prod Placeholder | Secret | Public | Description                                                                                                                                  |
| -------------------------- | ----------- | ----------- | ---------------- | ------ | ------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `IMAGE_MAX_UPLOAD_MB`      | optional    | `15`        | —                |        |        | Rejects raw uploads above this size before Sharp pipeline.                                                                                   |
| `IMAGE_STORAGE_BUCKET_URL` | feature     | —           | —                |        |        | Object storage target for optimized images/thumbnails. Unset = upload route validates/optimizes then answers 501 (honest "not implemented"). |

---

## Caching & Rate Limiting

| Variable    | Requirement | Dev Default              | Prod Placeholder                  | Secret | Public | Description                                                                                                                                                                  |
| ----------- | ----------- | ------------------------ | --------------------------------- | ------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `REDIS_URL` | optional    | `redis://localhost:6379` | `redis://USER:PASSWORD@HOST:6379` |        |        | Redis connection string for query caching, API rate limiting, GPS provider health-check state. Falls back gracefully if unset — functionality degrades rather than crashing. |

---

## Notifications

| Variable                          | Requirement | Dev Default                              | Prod Placeholder                                  | Secret | Public | Description                                                                                                                                                                  |
| --------------------------------- | ----------- | ---------------------------------------- | ------------------------------------------------- | ------ | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NOTIFICATION_EMAIL_PROVIDER`     | optional    | `resend`                                 | `resend`                                          |        |        | Transactional email transport: `resend` (default), `sendgrid`, or `smtp`. All implemented against published API specs.                                                       |
| `SMTP_HOST`                       | optional    | `localhost`                              | `smtp.your-domain.com`                            |        |        | SMTP server hostname when `NOTIFICATION_EMAIL_PROVIDER=smtp`.                                                                                                                |
| `SMTP_PORT`                       | optional    | `587`                                    | `587`                                             |        |        | SMTP server port (587 for STARTTLS, 465 for implicit TLS).                                                                                                                   |
| `SMTP_USER`                       | optional    | —                                        | —                                                 |        |        | SMTP authentication username.                                                                                                                                                |
| `SMTP_PASSWORD`                   | optional    | —                                        | —                                                 | ✅     |        | SMTP authentication password.                                                                                                                                                |
| `SMTP_SECURE`                     | optional    | `false`                                  | —                                                 |        |        | Use implicit TLS for SMTP (true/false).                                                                                                                                      |
| `NOTIFICATION_EMAIL_PROVIDER_KEY` | feature     | —                                        | —                                                 | ✅     |        | Transactional email: booking confirmations, verification outcomes, invoice reminders, password resets. Resend API key (`re_…`) or SendGrid API key (`SG.…`).                 |
| `NOTIFICATION_EMAIL_FROM`         | feature     | `CIT Car Rentals <no-reply@example.com>` | `CIT Car Rentals <bookings@YOUR-VERIFIED-DOMAIN>` |        |        | Sending address for transactional email. Domain must be verified with provider, or every send is rejected with 403.                                                          |
| `NOTIFICATION_EMAIL_FROM_NAME`    | optional    | `CIT Car Rentals`                        | —                                                 |        |        | Display name used by SendGrid only (Resend takes name from `NOTIFICATION_EMAIL_FROM`).                                                                                       |
| `NOTIFICATION_SMS_PROVIDER`       | optional    | `africastalking`                         | `africastalking`                                  |        |        | SMS transport: `africastalking` (default) or `arkesel`. Both cover Ghana; Arkesel is Ghana-native and registers sender IDs over its API.                                     |
| `NOTIFICATION_SMS_PROVIDER_KEY`   | feature     | —                                        | —                                                 | ✅     |        | Transactional SMS including phone-verification OTP. Africa's Talking `apiKey` or Arkesel `api-key`.                                                                          |
| `NOTIFICATION_SMS_USERNAME`       | feature     | `sandbox`                                | `YOUR_AFRICAS_TALKING_USERNAME`                   |        |        | Africa's Talking app username (owns the API key). Use `sandbox` for free sandbox environment.                                                                                |
| `NOTIFICATION_SMS_SENDER_ID`      | feature     | `CITGROUP`                               | `CITGROUP`                                        |        |        | Registered sender ID shown on recipient's handset. Ghana REQUIRES registered sender ID: Africa's Talking default only works in Kenya, Arkesel caps at 11 chars.              |
| `NOTIFICATION_SMS_SANDBOX`        | optional    | `true`                                   | —                                                 |        |        | Set to `true` to send Arkesel messages to sandbox. Ignored by Africa's Talking (selects sandbox by username).                                                                |
| `PUSH_NOTIFICATION_KEY`           | feature     | —                                        | —                                                 | ✅     |        | Expo push access token for mobile companion app. Sent as `Authorization: Bearer <token>` to Expo push service; required when enhanced push security enabled on Expo project. |

---

## Scheduler

| Variable      | Requirement | Dev Default | Prod Placeholder                   | Secret | Public | Description                                                                                                                                                                                                                                                                                                                                                                             |
| ------------- | ----------- | ----------- | ---------------------------------- | ------ | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CRON_SECRET` | feature     | —           | `replace-with-a-long-random-value` | ✅     |        | Bearer credential scheduled job presents to sweep endpoints (booking reminders, invoice reminders, no-shows, licence expiry sweep, quarterly corporate review). Authorises ONLY allowlisted routes — not a general API key. Compared in constant time, never logged, never in URL. Generate: `openssl rand -hex 32`. Unset = sweeps only drivable by staff pressing button in admin UI. |

---

## Tooling (Dev/Staging Only)

| Variable              | Requirement | Dev Default                      | Prod Placeholder | Secret | Public | Description                                                                                                                                                                                                    |
| --------------------- | ----------- | -------------------------------- | ---------------- | ------ | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SEED_ADMIN_EMAIL`    | dev-only    | `superadmin@cit-car-rentals.com` | —                |        |        | Email for first Administrator created by `scripts/seed.ts`. Defaults in code but set deliberately.                                                                                                             |
| `SEED_ADMIN_PASSWORD` | dev-only    | —                                | —                | ✅     |        | Password for first Administrator. **WITHOUT IT THE SEED SILENTLY SKIPS creating any staff account**, and there is then no way to log into the admin dashboard. Minimum 12 characters. Never set in production. |
| `VERIFY_BASE_URL`     | optional    | `http://localhost:3030`          | —                |        |        | Base URL that `scripts/verify-auth.ts` drives HTTP against.                                                                                                                                                    |

---

## Variable Groups Summary

```
Core (2)
Bookings (1)
Authentication (5)
Payments (8)
Identity Verification (6)
GPS Tracking (10)
AI Support Agent (4)
Media (2)
Caching & Rate Limiting (1)
Notifications (17)
Scheduler (1)
Tooling (3)
─────────────
Total: 60 variables
```

---

## Quick Reference: Minimum for Local Dev

```bash
# .env - absolute minimum to run the app
BETTER_AUTH_SECRET="<openssl rand -base64 32>"
BETTER_AUTH_URL="http://localhost:3030"
DATABASE_URL="file:./dev.db"
SEED_ADMIN_PASSWORD="<min 12 chars>"
SEED_ADMIN_EMAIL="admin@local.dev"

# To enable CAPTCHA (recommended)
TURNSTILE_SITE_KEY="your-site-key"
NEXT_PUBLIC_TURNSTILE_SITE_KEY="your-site-key"
TURNSTILE_SECRET_KEY="your-secret-key"
```

---

## Validation

```bash
# Check what's missing (grouped by impact)
npm run check:env

# Check for production (includes feature requirements)
npm run check:env -- --production

# Regenerate .env.example from registry
npm run check:env -- --write
```

The checker reports three categories:

- **missing**: Required vars not set
- **present**: Vars currently set
- **misplaced**: Dev-only vars set in production environment

---

## Related Files

- `src/lib/env/registry.ts` — Source of truth (this doc is generated from it)
- `.env.example` — Generated template (run `npm run check:env -- --write`)
- `.env` — Your local overrides (gitignored)
- `.env.local` — Local-only overrides (gitignored, highest precedence)

---

## Revision History

| Date       | Author                   | Changes                                    |
| ---------- | ------------------------ | ------------------------------------------ |
| 2026-12-22 | Documentation Specialist | Initial version extracted from registry.ts |
