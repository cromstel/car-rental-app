---
title: Local Development Setup Guide
description: Complete setup guide for local development of the CIT Car Rental platform
audience: [developers, contributors]
lastUpdated: 2026-12-22
prerequisites:
  - Node.js 20.18+
  - npm
  - Git
  - Optional: Redis (for rate limiting, GPS health state)
---

# Local Development Setup Guide

## Prerequisites

| Tool    | Version | Required    | Notes                                                           |
| ------- | ------- | ----------- | --------------------------------------------------------------- |
| Node.js | 20.18+  | ✅          | Mobile tooling requires 20.18+; web app runs on 20+             |
| npm     | 10+     | ✅          | Bundled with Node.js                                            |
| Git     | Latest  | ✅          | For version control                                             |
| Redis   | 7+      | ⚠️ Optional | For rate limiting, GPS health state — fails open if unavailable |

## Quick Start (5 minutes)

```bash
# 1. Clone and install
git clone <repository-url>
cd car-rental-app
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env with minimum required values (see below)

# 3. Generate Prisma client and migrate database
npm run db:generate
npm run db:migrate

# 4. Seed reference data + first admin
npm run db:seed

# 5. Start development server
npm run dev  # Runs on http://localhost:3030
```

## Minimum Required Environment Variables

Edit `.env` and set these **required** values:

```bash
# Core (boot - app won't start without these)
BETTER_AUTH_SECRET="<generate with: openssl rand -base64 32>"
BETTER_AUTH_URL="http://localhost:3030"
DATABASE_URL="file:./dev.db"

# Authentication (feature - CAPTCHA on registration/failed logins)
TURNSTILE_SITE_KEY="your-turnstile-site-key"
NEXT_PUBLIC_TURNSTILE_SITE_KEY="your-turnstile-site-key"  # Same as above
TURNSTILE_SECRET_KEY="your-turnstile-secret-key"

# Dev-only tooling (required for first admin login)
SEED_ADMIN_EMAIL="admin@local.dev"
SEED_ADMIN_PASSWORD="<min 12 chars, e.g. SuperSecret123!>"
```

> **Critical**: Without `SEED_ADMIN_PASSWORD` set, `npm run db:seed` will **silently skip** creating the first administrator account, and you will have no way to log into the admin dashboard.

## Optional Environment Variables (Enable Features)

Uncomment/add these in `.env` to enable specific features:

### Payments (Paystack)

```bash
PAYSTACK_SECRET_KEY="sk_test_..."          # From Paystack dashboard (test)
PAYSTACK_WEBHOOK_SECRET="whsec_..."        # From Paystack webhook settings
# PAYSTACK_PUBLIC_KEY="pk_test_..."        # Not currently used
```

### KYC Verification (Smile ID / Didit)

```bash
SMILE_ID_PARTNER_ID="your-partner-id"
SMILE_ID_API_KEY="your-api-key"            # Also serves as webhook HMAC secret
SMILE_ID_ENV="sandbox"

# Alternative: Didit
# DIDIT_API_KEY="your-didit-key"
# DIDIT_ENV="sandbox"
# DIDIT_WEBHOOK_SECRET="your-webhook-secret"
```

### GPS Tracking (Cartrack / Tramigo)

```bash
CARTRACK_API_KEY="your-cartrack-key"
CARTRACK_ACCOUNT_ID="your-account-id"
TRAMIGO_API_KEY="your-tramigo-key"
TRAMIGO_ACCOUNT_ID="your-account-id"

# Webhook secrets (required if using push webhooks)
# CARTRACK_WEBHOOK_SECRET="your-secret"
# TRAMIGO_WEBHOOK_SECRET="your-secret"
```

### AI Support Agent

```bash
# Using local FreeLLMAPI proxy (default)
OPENAI_API_KEY="your-freellmapi-key"
OPENAI_BASE_URL="http://127.0.0.1:3001/v1"
AI_SUPPORT_MODEL="particle-ai/particle-1:free"

# Or using OpenRouter
# OPENROUTER_API_KEY="your-openrouter-key"
# AI_SUPPORT_MODEL="openrouter/model-name"
```

### Notifications (Email/SMS)

```bash
# Email (Resend example)
NOTIFICATION_EMAIL_PROVIDER="resend"
NOTIFICATION_EMAIL_PROVIDER_KEY="re_..."
NOTIFICATION_EMAIL_FROM="CIT Car Rentals <no-reply@local.dev>"

# SMS (Africa's Talking sandbox)
NOTIFICATION_SMS_PROVIDER="africastalking"
NOTIFICATION_SMS_PROVIDER_KEY="your-api-key"
NOTIFICATION_SMS_USERNAME="sandbox"
NOTIFICATION_SMS_SENDER_ID="CITGROUP"
NOTIFICATION_SMS_SANDBOX="true"
```

### Media Storage

```bash
# Unset = 501 response (intentional - validates/optimizes but doesn't persist)
# IMAGE_STORAGE_BUCKET_URL="s3://bucket-name"  # or https://bucket.s3.region.amazonaws.com
IMAGE_MAX_UPLOAD_MB="15"
```

### Redis (Optional)

```bash
REDIS_URL="redis://localhost:6379"
```

### Scheduler (Cron Jobs)

```bash
# Required for automated sweeps (no-show, reminders, etc.)
# CRON_SECRET="<generate with: openssl rand -hex 32>"
```

## Verify Environment

```bash
# Check what's missing, grouped by impact
npm run check:env

# Regenerate .env.example from registry (if you added new vars)
npm run check:env -- --write
```

## Database Commands

| Command                           | Purpose                                        |
| --------------------------------- | ---------------------------------------------- |
| `npm run db:generate`             | Sync schemas + generate Prisma Client (SQLite) |
| `npm run db:generate:mysql`       | Generate Prisma Client against MySQL schema    |
| `npm run db:migrate`              | Create/apply migrations to dev.db              |
| `npm run db:migrate:deploy:mysql` | Apply pending migrations to MySQL              |
| `npm run db:seed`                 | Seed reference data + first admin              |
| `npm run db:studio`               | Open Prisma Studio (GUI)                       |

### Dual Schema Workflow

```
prisma/schema.prisma (SOURCE - SQLite)
        │
        ▼ npm run db:generate
        │   (runs scripts/sync-prisma-schemas.mjs)
        ▼
prisma/schema.mysql.prisma (GENERATED - MySQL)
        │
        ▼ npm run db:generate:mysql
        ▼
Generated Prisma Client (MySQL-compatible)
```

> **Important**: For production/staging, run `npm run db:generate:mysql` **before** `npm run build`. The generated client is provider-bound.

## Running the Application

```bash
# Development (hot reload, port 3030)
npm run dev

# Production build + start (port 3030)
npm run build
npm start
```

### Port Configuration

The application **must run on port 3030 exclusively** to avoid conflicts:

- `next.config.ts` does not set a port
- `package.json` scripts use `--port 3030` explicitly
- `BETTER_AUTH_URL` must match `http://localhost:3030` in development

## Accessing the Application

| Route                                    | Purpose                              | Auth Realm |
| ---------------------------------------- | ------------------------------------ | ---------- |
| `http://localhost:3030`                  | Landing page                         | Public     |
| `http://localhost:3030/auth/login`       | Customer login/register              | Customer   |
| `http://localhost:3030/admin/auth/login` | Staff/Admin login                    | Staff      |
| `http://localhost:3030/admin`            | Admin dashboard (redirects to login) | Staff      |
| `http://localhost:3030/api/health`       | Health check                         | Public     |

### First Login

1. **Staff/Admin**: Go to `/admin/auth/login`, use `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`
   - First login redirects to **mandatory MFA enrollment** (TOTP)
   - Scan QR code with authenticator app (Google Authenticator, Authy, etc.)

2. **Customer**: Go to `/auth/register`, create account
   - Email verification required (OTP sent via email)
   - MFA optional (can enable in profile)

## Running Tests

```bash
# Unit tests (Vitest)
npm run test           # Run once
npm run test:watch    # Watch mode
npm run test:coverage # With coverage report
```

### Test Structure

```
tests/
├── unit/              # Business logic (pricing, auth, GPS, etc.)
├── integration/       # API routes + Prisma interactions
└── e2e/               # (Optional) Playwright - not configured yet
```

## Verification Scripts (End-to-End)

These scripts drive **real HTTP** against a running dev server (`npm run dev` in another terminal):

```bash
# Core flows
npm run verify:auth              # Registration, login, MFA
npm run verify:authorization     # Role/department checks
npm run verify:customer-kyc      # Smile ID/Didit flow

# Admin operations
npm run verify:admin-dashboard   # Dashboard features
npm run verify:user-management   # Staff CRUD, RBAC
npm run verify:branch-crud       # Branch management
npm run verify:vehicle-crud      # Vehicle management
npm run verify:tax-rules         # Tax/fee rule CRUD

# Booking flows
npm run verify:search-availability
npm run verify:cancellation
npm run verify:handover          # Pickup/return inspections

# GPS & Safety
npm run verify:geofence
npm run verify:sos

# Corporate
npm run verify:corporate-approval

# AI & Mobile
npm run verify:ai-support
npm run verify:smile-id
npm run verify:expo-auth
npm run verify:mobile-api
```

> Scripts skip checks whose credentials are absent and report which they skipped.

## Code Quality Commands

```bash
# TypeScript type checking
npm run type-check    # or npm run typecheck

# Linting
npm run lint          # Check
npm run lint:fix      # Auto-fix

# Formatting
npm run format        # Prettier write
npm run format:check  # Prettier check
```

## Project Structure Reference

```
src/
├── app/                          # Next.js App Router
│   ├── (auth)/                   # Public auth routes (login, register, OTP)
│   ├── (customer)/               # Customer portal routes
│   ├── admin/                    # Admin dashboard routes
│   │   ├── (dashboard)/          # Protected admin routes
│   │   ├── auth/                 # Staff login, MFA enrollment
│   │   └── unauthorized/         # Access denied page
│   └── api/                      # API routes + Server Actions
│
├── components/
│   ├── ui/                       # shadcn/ui primitives
│   ├── forms/                    # Reusable form components
│   ├── booking/                  # Booking flow components
│   ├── admin/                    # Admin dashboard components
│   └── ...                       # Domain-specific components
│
├── lib/
│   ├── auth/                     # Better Auth instances (customer.ts, staff.ts)
│   ├── db/                       # Prisma client + adapter selection
│   ├── env/                      # Environment registry (registry.ts)
│   ├── booking/                  # Booking engine, eligibility, availability
│   ├── pricing/                  # Pricing calculation, audit
│   ├── payment/                  # Paystack integration
│   ├── paystack/                 # Paystack webhook verification
│   ├── verification/             # Smile ID / Didit KYC
│   ├── gps/                      # GPS ingest, failover, geofencing
│   ├── loyalty/                  # Points, tiers, redemption
│   ├── notifications/            # Email/SMS/Push providers
│   ├── image/                    # Sharp optimization + upload
│   ├── support/                  # AI support agent (Claude SDK)
│   └── utils/                    # Shared utilities
│
└── types/                        # Zod schemas (shared with mobile/)

prisma/
├── schema.prisma                 # Source of truth (SQLite)
├── schema.mysql.prisma           # Auto-generated (do NOT hand-edit)
└── migrations/                   # Prisma migration files

scripts/
├── seed.ts                       # Reference data + first admin
├── sync-prisma-schemas.mjs       # SQLite → MySQL sync
├── check-env.ts                  # Environment validation
└── verify-*.ts                   # E2E verification scripts

mobile/                           # Expo/React Native app (separate)
```

## Common Tasks

### Adding a New Booking Field

1. Update `prisma/schema.prisma` (e.g., add `specialRequests: String?`)
2. Run `npm run db:generate` (syncs MySQL schema, regenerates client)
3. Run `npm run db:migrate -- --name add_special_requests`
4. Update Zod validation schema in booking form/API
5. Update API/UI to read/write field
6. Test: booking creation, retrieval, updates

### Adding GPS Provider Support

1. Add provider enum to `prisma/schema.prisma` (`Vehicle.gpsProvider`)
2. Implement polling logic in `src/lib/gps/providers/[provider].ts`
3. Add to `lib/gps/ingest.ts` switch statement
4. Update `lib/gps/failover.ts` for dual-vendor logic
5. Test: sync GPS fix, verify failover on provider outage

### Changing Pricing Rules

1. Update rule in admin dashboard (TaxRule/FeeRule CRUD)
2. Changes auto-logged to `PricingAuditLog` (who/what/when)
3. New bookings use new rate; existing bookings unaffected
4. Recalculate active/pending bookings if retroactive change needed (manual script)

### Working with Migrations

```bash
# Local development
npm run db:migrate -- --name descriptive_name

# Staging/Production deployment
npm run db:generate:mysql
npm run build
# Deploy
npm run db:migrate:deploy:mysql

# Rollback if needed
prisma migrate resolve --rolled-back [migration-name]
```

## Troubleshooting

### "MISSING_OR_NULL_ORIGIN" from Better Auth

- `BETTER_AUTH_URL` must **exactly match** browser origin (protocol + domain + port)
- In dev: `http://localhost:3030` (not `127.0.0.1`, not `localhost:3000`)

### No Staff Account Created by Seed

- Check `SEED_ADMIN_PASSWORD` is set AND ≥ 12 characters
- Missing password = seed skips staff creation silently

### GPS Tracking Not Updating

- Check GPS provider credentials (`CARTRACK_API_KEY`, etc.)
- Check ingest task is scheduled (depends on deployment)
- Run `npm run verify:geofence` to debug

### Paystack Webhook Not Confirming Payment

- `PAYSTACK_WEBHOOK_SECRET` not set = every webhook rejected (by design)
- HMAC verification fails = malformed secret or webhook body mutation
- Check Paystack dashboard > Webhooks for delivery status

### Image Upload Returns 501

- `IMAGE_STORAGE_BUCKET_URL` not set = intentional "not implemented" response
- Unset is OK for dev (validation/optimization still runs, just not persisted)

### Geofence State Out of Sync

- `GeofenceVehicleState.wasInside` incorrect after boundary crossing?
- Ingest updates this on every fix; check GPS logs in dashboard
- Manual fix: run `npm run verify:geofence`

### Prisma Client Mismatch (Production)

- Error: "Driver Adapter `@prisma/adapter-mariadb` ... not compatible with provider `sqlite`"
- Fix: Run `npm run db:generate:mysql` **before** `npm run build`

## Useful Commands Reference

```bash
# Full reset (careful - destroys local data)
rm -f prisma/dev.db
npm run db:generate
npm run db:migrate
npm run db:seed

# Check env without writing
npm run check:env

# View Prisma Studio
npm run db:studio

# Lint + type check + format check (CI pipeline)
npm run lint && npm run type-check && npm run format:check

# Run specific test file
npx vitest run tests/unit/pricing.test.ts
```

## Related Documentation

- [System Overview Architecture](../architecture/system-overview.md)
- [Environment Variables Reference](../reference/environment-variables.md)
- [API Reference Index](../api/README.md)
- [README.md](../README.md) — Project overview
- [IMPLEMENT.md](../IMPLEMENT.md) — Product specification (if exists)

## Revision History

| Date       | Author                   | Changes         |
| ---------- | ------------------------ | --------------- |
| 2026-12-22 | Documentation Specialist | Initial version |
