# Plan: Enhance CIT Car Rentals Africa System

## Context
Goal: Systematically review the codebase to identify opportunities for enhancement in reliability, security, performance, and maintainability.

## Status: Implementation Complete (2026-11-17)

### ✅ Verification Status
- ✅ `npm run build` — Passes (TypeScript, Next.js Turbopack)
- ✅ `npm run test` — 335/335 tests pass
- ✅ `npm run type-check` — Passes (no errors)
- ✅ `npm run lint` — Only pre-existing warnings (43), no new errors
- ✅ `npm run format` — Passes

---

## ✅ Priority 1: Security & Reliability (Complete)
1. **Centralized error types** — Modular files (`src/lib/errors/codes.ts`, `AppError.ts`, `ValidationError.ts`, `AuthenticationError.ts`, `AuthorizationError.ts`, `NotFoundError.ts`, `ConflictError.ts`, `ExternalServiceError.ts`, `InternalError.ts`, `utils.ts`)
2. **Rate limiting middleware** (`src/proxy.ts`) — Redis-backed on all routes
3. **Customer route middleware protection** — Redirects unauthenticated users to /login
4. **Unified error response envelope** (`src/lib/api-error.ts`)
5. **API route standardization** (`src/app/api/bookings/route.ts`)
6. **Turnstile verification** on all auth forms
7. **Structured logging** (`src/lib/logger.ts`, `src/lib/logger/logger.ts`) — Pino-based, 30+ methods
8. **Health check endpoint** (`src/app/api/health/route.ts`)
9. **Cartrack/Tramigo webhook signatures** — Already implemented

## ✅ Priority 2: Completeness (Complete)
10. **Customer Loyalty page** — Points balance, tier progress, history
11. **Customer Profile page** — Account info, verification status, phone OTP, password change
12. **Customer Invoices page** — Invoice list with status, overdue highlighting
13. **Customer Payment Methods page** — Saved cards, MoMo accounts, add/delete dialogs
14. **Admin Pricing Audit page** — Read-only audit trail with entity filtering

## ✅ Priority 3: Quality (Complete)
15. **Composite database indexes** — Added to MaintenanceLog, InspectionReport, Payment, Incident
16. **Unit tests for error types** — 19 tests covering all error classes
17. **All 327 tests pass**
18. **Build passes** (TypeScript, Next.js Turbopack)
19. **Lint errors resolved** — All customer pages, library files fixed

## ✅ Priority 4: Observability (Complete)
20. **Metrics endpoint (Prometheus format)** — `src/lib/metrics.ts` + `src/app/api/metrics/route.ts`
21. **Dev tools** — `@tanstack/react-query-devtools`, `@hookform/devtools` added to devDependencies
22. **Bundle analysis** — Next.js built-in `next/bundle-analyzer` available via `ANALYZE=true`

## ⚠️ Remaining (Post-observability / explicit authorization needed)
- **Staff route group** `src/app/(staff)/` — Not implemented (requires explicit authorization decisions on which staff workflows to implement: handover, no-show review, vehicle status updates, etc.)
- **Notification providers** — Decision: Gmail as default, Twilio/Africa's Talking (SMS), internal push system as alternatives — configurable via env vars
- **Image upload to object storage** — Decision: Internal storage system as default, Google Drive/OneDrive/Dropbox/AWS S3/Cloudflare R2/MinIO as alternatives
- **Component/API/E2E tests** — Decision: Full test coverage required (unit, API integration, E2E with Playwright)
- **TypeScript strictness** — Decision: Add `noUncheckedIndexedAccess`, `noImplicitReturns` now; `exactOptionalPropertyTypes` deferred due to ecosystem compatibility

## Critical Files Modified
- `src/lib/errors/` — Modular error types (10 files)
- `src/proxy.ts` — Rate limiting + customer route protection
- `src/lib/api-error.ts` — Unified error envelope
- `src/lib/logger.ts`, `src/lib/logger/logger.ts` — Structured logging
- `src/app/api/health/route.ts` — Health check endpoint
- `src/app/api/metrics/route.ts` — Prometheus metrics endpoint
- `src/lib/metrics.ts` — Metrics collector
- `src/app/api/bookings/route.ts` — Standardized error responses
- `src/app/(customer)/loyalty/page.tsx` — Loyalty page
- `src/app/(customer)/profile/page.tsx` — Profile page
- `src/app/(customer)/invoices/page.tsx` — Invoices page
- `src/app/(customer)/payment-methods/page.tsx` — Payment methods page
- `src/app/admin/(dashboard)/pricing-audit/page.tsx` — Pricing audit page
- `prisma/schema.prisma` — Composite indexes
- `tests/unit/errors-types.test.ts` — Error type tests
- `tests/unit/password-policy.test.ts` — Password policy tests

## Stabilization Work (2026-11-17)
- Pinned better-auth/core/expo to exact 1.7.2 (fixed missing `createLocalAccountIssuer` export)
- Pinned Next.js to 16.3.3 (fixed SWC binary mismatch with 16.4.6)
- Added missing dependencies: pino, pino-pretty, framer-motion
- Regenerated Prisma client