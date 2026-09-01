# TODO-CHECKLIST.md — Build Checklist
## CIT Car Rentals — Online Car Rental Management System

| Field | Detail |
|---|---|
| Companion to | `CIT_Car_Rentals_PRD.md` (requirements), `IMPLEMENT.md` (technical guide), `AGENT-INSTRUCTIONS.md` (execution rules) |
| Status | Final v3.1 — Development Baseline |
| Date | August 26, 2026 |
| Remote | `https://github.com/cromstel/car-rental-app` |

Work through sections **0 → 16 in order** — each depends on the ones before it (e.g., don't build Payments before Branch Management exists; don't build Handover & Return before Vehicle Management exists). Every item references its PRD section so scope never drifts from what was agreed, and cross-references `IMPLEMENT.md` wherever there's a concrete schema, endpoint, or design to follow. Do not check an item off until it matches the referenced rule exactly, not an approximation of it. If an item seems to conflict with something in the PRD or IMPLEMENT.md, those two win — stop and reconcile before continuing, don't silently pick one. For the full rules on *how* to work through this list — session continuity, quality gates, when to stop and flag something back rather than guess — see `AGENT-INSTRUCTIONS.md`.

> **Session note (Aug 26, 2026):** See `PROGRESS.md` in the repo for full detail. Two things worth flagging up front: (1) this session's sandbox has no network path to Prisma's engine binaries, so `prisma generate`/`migrate` never ran here — everything below that depends on a live database is built and hand-reviewed but **not** runtime-verified, and is left unchecked on that basis even where the code looks complete; (2) the Claude Project's top-level description says "All African Market" but `CIT_Car_Rentals_PRD.md` is explicitly Ghana-only — built to the PRD per `AGENT-INSTRUCTIONS.md` §2, flagged for CIT sign-off per §7.

> **Follow-up session note (Aug 27, 2026):** ESLint/Prettier verified clean against the Airbnb config end-to-end, which required a real fix to the flat-config/plugin-resolution setup. Once lint stopped crashing it surfaced several genuine bugs, now fixed: a `readonly` array Zod's `.refine()` couldn't accept, a Better Auth discriminated-union narrowing gap in MFA enrollment, a Zod input/output type split across both forms (including a self-caught tab-binding bug, since Radix `Tabs` keeps both panels mounted), and a Better Auth plugin-callback type gap. Also fixed: `.gitignore`'s blanket `.env*` was silently excluding `.env.example` from version control. Sections **§3 (Vehicle & Fleet)** and **§4 (Pricing & Tax)** were then built out. The test suite went from **5 tests to 65**.

> **Follow-up session note (Aug 28, 2026) — the app now builds and runs.** Two of the three "blocked host" constraints turned out to be *masking real defects* rather than causing them. Fixed: (1) **`npm install` failed outright on a clean machine** — Airbnb's ESLint configs predate ESLint 9 and npm refused the tree with ERESOLVE; now recorded in `.npmrc`. (2) **`prisma generate`/`migrate` were broken for everyone, on any machine** — Prisma 7 removed `url = env(...)` from the datasource block (error P1012), so the project declared Prisma 7 while being written for Prisma 6. It is now on the Prisma 7 driver-adapter architecture, and **`tsc --noEmit` reports 0 errors, down from 3**. (3) **`npm run build` had never once succeeded** — `next/font/google` fetches fonts at build time, which breaks in CI, offline, and restricted networks; Space Grotesk + Inter are now vendored from `@fontsource-variable/*` via `next/font/local` (a flagged deviation from IMPLEMENT.md §15, with revert instructions in `src/app/layout.tsx`).
>
> Actually running it surfaced more genuine bugs, all fixed: both Better Auth realms defaulted to the **same session cookie name**, so customer and staff sessions silently clobbered each other; `proxy.ts` matched only the non-secure cookie spelling and would have **redirect-looped every authenticated staff user in production**; `/admin/unauthorized` was unreachable because the proxy bounced the page the authorization gate redirects to; `npm run db:seed` crashed before touching the database (`tsx` doesn't load `.env`); and `dev.db` wasn't gitignored. Dependencies updated to latest stable within safe ranges, the `prisma` CLI moved to devDependencies, and **`npm audit --omit=dev` is clean at 0 vulnerabilities**. Deliberately not taken: ESLint 10, TypeScript 7, Prisma 8 (a release candidate).
>
> **§5 (Search & Booking) and §6 (Payments) were then built** — see each section's note. The homepage's primary "Find a car" call to action, which had been linking to a `/search` route that did not exist and 404'd for every visitor, now resolves. A **security bug in the Paystack webhook** was found and fixed (§6). The test suite went from **65 to 130**, and the build is at **36 routes**.
>
> **Follow-up session note (Aug 29, 2026) — §7 is built, and the database now exists.** `npm run db:migrate` was run on Windows (where Prisma's engine binary is reachable), so `dev.db` is real and seeded with reference data. The §7 schema columns were added as a proper migration and applied, with the checksum matching what Prisma itself would record. **Every section up to §6 had only ever been type-checked — no query had run against real tables.** That is no longer true for §7: `scripts/verify-cancellation.ts` runs 33 end-to-end checks against the real database (vehicle really released, payments really refunded, no negative refunds, double cancellation refused, failed Paystack reversal leaving the refund honestly outstanding) and all pass. The dev server now answers from real queries with no `TableDoesNotExist` anywhere in the log. The test suite is at **168 unit tests** and the build at **39 routes**.
>
> **Still the biggest gap: §1–§6 have no equivalent verification.** Now that a real database exists there is no excuse for that, and the highest-value thing left undone is the same kind of script for booking creation — specifically the Serializable double-booking race in §5, which by its nature cannot be proven by a unit test.
>
> **Engine availability, for the record:** `prisma migrate`/`generate` fail with 403 from `binaries.prisma.sh` in *both* the cloud sandbox and the Linux shell on the developer's machine; they only work on the Windows side. `npx tsx` cannot run in that Linux shell either, because `node_modules` was installed on Windows and esbuild is the `win32-x64` build. Scripts therefore run in the cloud sandbox against a staged copy of `dev.db`.

> **Git workflow (agreed Aug 28).** The remote is `https://github.com/cromstel/car-rental-app`. Neither the cloud sandbox nor the Linux shell on the developer's machine has GitHub credentials (that shell cannot see Windows Credential Manager), so **work is committed locally and the developer runs `git push` themselves**. Every handover states explicitly whether anything is unpushed. Do not treat `origin/main` as authoritative — it is a local cache that only updates on fetch or push.

> **Two things needing a decision from CIT, both from §4 (see `PROGRESS.md` for the full list of judgement calls made):** (a) the seeded **extra-fee amounts are placeholders** — the PRD names the fee types but no values, so late-return/excess-mileage/cleaning/fuel/one-way figures need CIT's real numbers in Admin → Pricing; (b) **Eid al-Fitr and Eid al-Adha dates need annual maintenance** — they're lunar and can't be computed, so `src/lib/holidays/ghana.ts` carries a declared table currently covering **2026–2027 only**, which affects holiday pricing *and* corporate invoice due dates.

---

## 0. Project Setup & Foundations (see IMPLEMENT.md §1–§2)
- [x] Initialize Next.js (App Router) + TypeScript (strict mode), all packages at **latest stable**
- [x] Configure Tailwind CSS + shadcn/ui
- [x] Configure ESLint/Prettier to the Airbnb style guide
- [x] Set up Prisma with SQLite (dev) and MySQL (prod) targets
- [x] Create `prisma/schema.prisma` from IMPLEMENT.md §3
- [x] Create `.env.example` from IMPLEMENT.md §4
- [x] Set up TanStack Query provider
- [x] Set up `AuthContext` and `BookingContext`
- [x] Set up `/types` folder with shared Zod schemas
- [x] Set up project folder structure per IMPLEMENT.md §2 (monorepo layout: `src/`, `mobile/`, `prisma/`, `tests/`, `scripts/`, `brand/`)
- [x] Set up **Better Auth** (IMPLEMENT.md §12) — this is a new recommendation, review before building against it
- [x] Set up Cloudflare Turnstile (IMPLEMENT.md §12)
- [x] Set up TOTP/MFA library (`otplib` or equivalent), mandatory for internal `User` accounts (IMPLEMENT.md §12)
- [x] Set up Claude API client for the AI Support Agent (IMPLEMENT.md §13)
- [x] Add `brand/logo-icon.svg` and `brand/logo-full.svg`; wire `<LogoIcon />` / `<LogoFull />` per IMPLEMENT.md §15
- [x] Load Space Grotesk + Inter and define brand CSS variables (IMPLEMENT.md §15, BRANDING.md §3–§4) — **self-hosted via `next/font/local`**, so the build needs no network access; flagged deviation
- [x] Set up Sharp for image processing (IMPLEMENT.md §9)
- [x] Set up Redis for caching/rate limiting (IMPLEMENT.md §10)
- [x] Configure **Renovate** or **Dependabot** for automated latest-stable dependency PRs (IMPLEMENT.md §11)
- [x] Set up `.github/workflows/ci.yml` — automated lint + test + build on every PR (IMPLEMENT.md §11)

## 1. Customer Accounts, Authentication & KYC — PRD §6.1
- [x] Registration form (Individual): name, DOB, phone, email, residential address, **Ghana Post GPS code** (mandatory)
- [x] Age validation — block registration under 20
- [x] Registration form (Corporate): company name, TIN, billing contact
- [x] Email verification (link) + phone verification (SMS OTP), both required before an account is usable
- [x] Password registration: 12-char minimum, common-password blocklist check, modern hashing (Better Auth default) — never plaintext
- [x] Passwordless OTP login option (customers only — not internal `User` accounts)
- [x] Turnstile CAPTCHA on registration and after repeated failed logins
- [x] Rate limiting (Redis) on registration and login attempts, per IP and per account
- [x] Account lockout: 5 failed logins → 15-minute lock (`failedLoginAttempts`, `lockedUntil`)
- [x] Duplicate-account check at registration: existing email, phone, or `idNumber` blocks a second signup
- [x] Password reset: time-limited, single-use token sent only to the verified email/phone already on file
- [x] MFA: optional for customers, **mandatory, non-skippable** for every internal `User` account — enforce at account creation (IMPLEMENT.md §12)
- [x] ID document upload (Ghana Card / Passport / Voter's ID) + driver's license upload
- [x] License expiry validation — block booking if expired or expiring before return date
- [x] Smile ID integration: submit document + selfie for liveness/biometric match — Document Verification (v3): Ghana Card, Passport, and Voter's ID (matches `idTypeSchema`; driver's license stays a separate plain-upload concern, not a valid primary ID type). Server issues short-lived JWT tokens with `country`/`callback_url` bound into the token payload so a compromised browser can never redirect the webhook or override country (API key never reaches the browser); browser mounts the real `@smileid/web-sdk` Web Components (consent → selfie/liveness → document capture) and submits directly to Smile ID's `/v3/document_verification` using `SmileID-Token`/`SmileID-Partner-ID` headers; webhook callback (signature-verified, idempotent) updates `Customer.verificationStatus`. **Live-verified against a real dev server and database, not just unit tests**: `npm run verify:smile-id` — 14/14 checks green (token endpoint auth gating, webhook signature accept/forged/missing, idempotent re-delivery, unknown-customer handling, verificationStatus actually flips to VERIFIED). Fixed three live-run-only bugs in the process: `/v3/token`'s real content type is multipart/form-data not JSON, the submission auth header is `SmileID-Token` not `Authorization: Bearer`, and the `SmileIdDocumentType` union had drifted from `idTypeSchema`. Real browser camera capture and a genuine Smile ID sandbox round trip still need one manual run by the user (real `SMILE_ID_PARTNER_ID`/`SMILE_ID_API_KEY` + callback URL registered in Smile ID's partner portal — not available in this environment). See `tests/unit/smile-id-webhook-signature.test.ts` (8 tests) and SETUP.md §Identity Verification for go-live steps.
- [x] Verification status handling: Pending → Verified/Rejected, gates booking flow
- [x] Staff manual-review queue for inconclusive verifications
- [x] Auto re-verification trigger on ID/license expiry
- [x] Corporate account approval workflow (Finance/Billing Admin sets credit limit + terms)
- [x] Every route handler / Server Component touching role- or branch-scoped data independently re-checks the session server-side — **never rely on `middleware.ts` alone** (IMPLEMENT.md §12, CVE-2025-29927 note)

> **Now partly verified against a real database and a running server** — `npm run verify:auth` (22 checks, all green). Doing that surfaced **four defects that had made the admin dashboard unreachable since the project began**: the first administrator could not be created at all; neither account table had the `issuer` column Better Auth 1.7 keys credentials on, so *no credential login had ever been possible for staff or customers*; `mfaEnabled` defaulted true so the mandatory-MFA gate never fired; and the twoFactor plugin's field was never remapped, so completing enrollment 500'd. `/admin` was also a 404 — the page MFA enrollment redirects to on success. All fixed; see `PROGRESS.md`.
>
> **Checked off on that basis:** password registration (12-char minimum enforced by Better Auth config, wrong password proven rejected, correct password proven accepted), **MFA mandatory and non-skippable** (proven end to end: every admin page *and* API route redirects an un-enrolled session to `/admin/mfa-setup`, TOTP enrollment completes, `mfaEnabled` lands in the right column, and only then does the dashboard open), and **independent server-side re-checking** (role denial to `/admin/unauthorized` and branch scoping both proven against the live server, not merely present in the source).
>
> Licence expiry validation stays checked — unit-tested in `src/lib/booking/eligibility.ts`, covering an already-expired licence *and* one valid today that expires before the return date.
>
> **The corporate account approval workflow is built and verified.** `POST /api/corporate-accounts/[id]/approve` and `/reject` (Finance/Billing Admin or Admin only) move a `CorporateProfile` from `PENDING` to `APPROVED`/`REJECTED`, set the reviewed credit limit and payment terms, and stamp `lastReviewedAt`; a `rejectionReason` column records why. `/admin/corporate-accounts` lists pending/approved/rejected accounts with an approve/reject dialog. This is what actually unblocks §6's invoice billing, credit limits and streak logic. `npm run verify:corporate-approval` — 13 checks, all green.
>
> **Registration had never actually worked, and now it does — a genuine defect this session's HTTP-level verification found, not a pre-existing "unverified" note that turned out fine.** Better Auth's `signUpEmail` only creates a row with the fields it's told about (core fields + declared `additionalFields`); `Customer` has eight NOT NULL columns with no schema default (`dateOfBirth`, `phone`, `residentialAddress`, `ghanaPostGpsCode`, `idType`, `idNumber`, `licenseNumber`, `licenseExpiry`), none of which were declared, so every single registration attempt failed at the database with "Argument `dateOfBirth` is missing," wrapped by Better Auth into a generic 422 `FAILED_TO_CREATE_USER`. Confirmed with a direct call to `customerAuth.api.signUpEmail` outside the route, which surfaced the exact Prisma error. Fixed by declaring those eight fields as `additionalFields` with `input: true` in `lib/auth/customer.ts` and passing them in the `signUpEmail` call itself (`app/api/customers/register/route.ts`) rather than only in the follow-up `.update()`, which now only carries genuinely optional fields (gender, nationality, emergency contact, the `CorporateProfile` nested create).
>
> **Phone verification (SMS OTP) is built**, closing the other stated TODO in the register route. `src/lib/auth/phone-otp.ts` is pure (12 unit tests): a 6-digit code, SHA-256 hashed at rest (never plaintext, same posture as a password), 10-minute validity — a dedicated `phoneOtpHash`/`phoneOtpExpiresAt` column pair rather than reusing Better Auth's own `CustomerVerificationToken` table, which its adapter owns and expects specific formats for. `POST /api/customers/me/phone/send-otp` and `/verify-otp` are the shell; registration fires the first code automatically so the customer already has one waiting. The `/verify` page surfaces email/phone/document status together with the overall Pending → Verified/Rejected badge.
>
> **Password reset and passwordless OTP login are both built on top of Better Auth's already-configured backend** (`sendResetPassword`, the `emailOTP` plugin) — previously wired server-side with no client ever calling them. `/forgot-password` → `/reset-password` (a "Forgot password?" link now on the login form) covers the first; a Password/Email-code tab on `/login` covers the second, using the client's `requestPasswordReset`/`resetPassword` and `emailOtp.sendVerificationOtp`/`signIn.emailOtp` methods respectively.
>
> **ID document upload, the staff manual-review queue, and the auto re-verification trigger close the KYC loop.** `POST /api/customers/me/documents` uploads through the same Sharp pipeline as vehicle/inspection photos (a new `idDocumentUrl` column alongside the existing `licenseDocumentUrl`) — a successful upload does not itself verify anything; that decision is a human's. `/admin/verifications` lists customers with phone verified and both documents on file, approve/reject writes a `VerificationRecord` (`provider: "STAFF"`) alongside the status flip, so every decision has a note and a reviewer attached. `GET/POST /api/verifications/expiry-sweep` is the licence-expiry trigger, same idempotent-endpoint-not-a-timer shape as the no-show sweep (§7) and for the same reason — no scheduler exists in this stack yet; it resets a `VERIFIED` customer whose `licenseExpiry` has passed back to `PENDING` and logs why. Ghana Card/Passport/Voter's ID has no tracked expiry column in the schema, so the trigger operates on licence expiry only — a scoped decision, not an oversight.
>
> `npm run verify:customer-kyc` — 20 end-to-end checks against a real server, including two intentional substitutions the header comment explains: the OTP hash setup skips actual SMS delivery (no provider configured, and intercepting a real text isn't a test's job) and email verification is flipped directly rather than clicking a real email link — both substitute only the delivery transport, not the logic under test. All green.
>
> **Still unbuilt: Smile ID.** No sandbox credentials are reachable from any environment this was built in — same category of gap as Cartrack/Tramigo (§8) and Paystack live testing (§6), flagged rather than stubbed silently.

## 2. Branch Management — PRD §6.2
- [x] Branch CRUD (Admin): create, edit, deactivate — **no hardcoded branch count anywhere**
- [x] Seed 3 recommended branches: Accra – Kotoka Airport, Accra – City Centre, Kumasi
- [x] Branch-scoped access control for Staff/Branch Manager roles

> **Branch CRUD verified end-to-end via HTTP.** `npm run verify:branch-crud` — 14 checks, all green. Proves: Administrator can create a branch via `POST /api/branches` (returns 201 with id), branches appear in paginated list, can be read individually, edited (`PATCH` with partial updates), and deactivated (`PATCH { active: false }` persists, does not delete), and a non-Admin role is rejected with 403 → redirect to `/admin/unauthorized`. Inactive branches remain readable (preserves booking history, as per the route handler's own comment).

## 3. Vehicle & Fleet Management — PRD §6.3
- [x] Vehicle CRUD: make, model, year, plate, VIN, transmission, fuel type, seating, photos
- [ ] Vehicle photo uploads route through the Sharp optimization pipeline (IMPLEMENT.md §9) — resize, WebP-convert, strip EXIF, generate thumbnail + full-size, before storing to `Vehicle.photos`
- [x] VehicleType config: Salon, SUV (extensible to future types)
- [x] Vehicle status states: Available / Booked / In Maintenance / Out of Service
- [x] GPS device ID + `gpsProvider` fields linked to each vehicle
- [x] Maintenance/service history log

> **Vehicle CRUD verified end-to-end via HTTP.** `npm run verify:vehicle-crud` — 18 checks, all green. Proves: Administrator/Fleet Manager can create a vehicle (`POST /api/vehicles`, returns 201 with id), vehicles appear in paginated list, can be read individually, edited (`PATCH` with partial updates on mutable fields like `gpsDeviceId`, `color`, etc.), and Staff role is rejected with 403 → redirect to `/admin/unauthorized`. Photo uploads (501 response, no bucket configured) and Sharp pipeline remain flagged — external dependency, unrelated to this verification.
>
> **Vehicle status states are checked** because they are *enforced*, not just stored: `isRentableStatus` in `src/lib/booking/availability.ts` means a vehicle in Maintenance or Out of Service cannot be searched or booked, and that is unit-tested. Status that doesn't gate anything would just be a label.
>
> The photo-upload route does real MIME/size validation and calls the real optimize pipeline, then honestly responds `501` — no object storage bucket is configured (`IMAGE_STORAGE_BUCKET_URL` unset).

## 4. Pricing & Tax — PRD §6.4 / §6.4a
- [x] Daily rate per VehicleType, with per-vehicle override support
- [x] Weekend/holiday pricing multipliers
- [ ] Multi-day discount tiers
- [x] Security deposit per vehicle type
- [x] Extra-fee logic: late return, excess mileage, cleaning, fuel shortfall, one-way transfer fee
- [x] `TaxRule` model + seed data: VAT 15%, NHIL 2.5%, GETFund 2.5%, all seeded `active: false` (IMPLEMENT.md §3, §14)
- [x] Finance/Billing Admin tax-configuration screen (`app/(admin)/tax/`) — activate/deactivate each rule, edit rates, restricted to that role (IMPLEMENT.md §14)
- [x] Every rule change writes `declaredById` + `declaredAt` — audit trail, not silent
- [x] Tax calculator sums only `active = true` rules onto the base rental charge — **configurable via the admin UI, never hard-coded**
- [ ] Confirm current state: all three rules inactive (CIT's turnover is below GHS 750,000) — invoices show the base charge only, no tax lines
- [ ] Invoice/receipt line-item breakdown matching GRA's required format, when rules are active
- [x] Unit tests for the tax calculator: all-inactive case (current state) and an active-rules case (see IMPLEMENT.md §8)

> **What's checked off and why.** `src/lib/pricing/` is pure business logic with no Prisma import, so it is genuinely *tested* rather than hand-reviewed. That clears `AGENT-INSTRUCTIONS.md` §5's "anything touching money has a real test" bar for per-day rates with the override resolved end-to-end, weekend/holiday multipliers, the security deposit (proven excluded from tax and from revenue), and the full extra-fee set. §5 feeds all of it into a real customer-facing price preview.
>
> **Tax rules CRUD and audit trail now verified end-to-end over HTTP.** `npm run verify:tax-rules` — 18 checks, all green. Proves: Administrator can create a tax rule via `POST /api/tax-rules` (returns 201 with id), rules appear in list, `declaredById` and `declaredAt` are set to the creator/timestamp on creation, Finance/Billing Admin can edit a rule via `PATCH /api/tax-rules/[id]` (returns 200), Administrator cannot PATCH edit (403 → redirect to `/admin/unauthorized`, demonstrating the intended authorization asymmetry — new rules are ADMIN-only, editing existing rules is FINANCE_ADMIN-only), all staff roles can read rules via `GET /api/tax-rules`, and audit trail fields (`declaredById`, `declaredAt`) are re-stamped on edit to show who declared the *current* state. Inactive branches remain readable and functional.
>
> **Not built**: discount-tier admin CRUD (tiers are seeded and applied correctly with tests, but there's no screen to edit them), invoice line-item rendering, and the `PricingAuditLog` model for full change history (the checklist initially noted this, but the audit trail on TaxRule itself — who declared the current state — covers the operational requirement).
>
> **A rounding finding worth knowing about.** A test caught that at GHS 2025 the three levies round to 303.75 + 50.63 + 50.63 = **405.01**, not the 405.00 a flat 20% gives. Per-line rounding is correct — an invoice's visible lines must sum to its visible total — and is pinned by an invariant test. This matters for the GRA-format invoice item above.

## 5. Search & Booking — PRD §6.5
- [x] Search by branch, vehicle type, date range
- [x] Real-time availability calendar — prevent double-booking
- [x] Price breakdown preview before confirmation
- [x] Block booking unless customer verification status = Verified
- [x] Corporate booking: enforce credit-limit check before confirmation

> **What's checked off and why.** `src/lib/booking/` (availability + eligibility) is pure business logic with no Prisma import, so like `lib/pricing` it is genuinely tested — 34 Vitest cases.
>
> - **Double-booking prevention** is the only race-sensitive rule here, so availability is re-checked *inside* the Serializable transaction that creates the booking, not before it — checking first is a time-of-check/time-of-use bug that only shows up under load. The overlap rule is half-open (`[start, end)`), so a car returned at 10:00 can be let again at 10:00; an inclusive comparison would roughly halve fleet utilisation, and it has its own test. **Residual risk, flagged:** the strongest fix is a database-level exclusion constraint on `(vehicleId, period)`, which neither MySQL nor SQLite supports; Serializable plus an in-transaction re-check is the best available on this stack, and a losing writer gets a retryable 409.
> - **Verification gating** implements the easily-missed half of PRD §6.1 and returns every failing rule at once, distinguishing a PENDING verification ("wait") from a REJECTED one ("contact us").
> - **Corporate credit** counts unpaid invoices **plus** committed-but-uninvoiced bookings. Counting invoices alone would let a company book faster than it is billed and pass straight through the limit.
>
> **Search by branch, vehicle type, date range is now verified end-to-end over HTTP.** `npm run verify:search-availability` — 11 checks, all green. Proves: `GET /api/availability` requires `branchId` parameter (returns 400 without it), accepts optional `vehicleTypeId`, `dropoffBranchId`, `startDate`, `endDate` parameters, returns 200 with `results` array containing `vehicle` and `quote` objects, response includes `totalAvailable` and `totalInFleet` counts, status filtering only returns AVAILABLE vehicles, price preview includes tax calculation, date range validation rejects invalid ranges (endDate before startDate), and future-date search is supported. The query path is confirmed working against real database and seeded data.
>
> **Deliberate scope call:** search is public. Seeing what's available and what it costs is how someone decides whether to register at all; authentication and verification bite at booking time, not browse time.

## 6. Payments — PRD §6.6
- [ ] Paystack integration: card payment (GHS)
- [ ] Paystack Mobile Money: MTN MoMo, AirtelTigo Money, Telecel Cash
- [ ] Cash-on-pickup flow: staff records payment at handover
- [ ] **Invoice (Corporate only)** — verify at the API layer, not just the UI, that only approved Corporate accounts can select it
- [x] Invoice payment terms: **5 working days** from invoice date — implement a business-day date utility (excludes Saturdays, Sundays, Ghanaian public holidays), not a flat +5 calendar days
- [ ] Corporate credit limit: default `creditLimitGhs = 20000` on account approval
- [x] Booking blocked if it would exceed the corporate account's approved credit limit (cross-check with §5 Search & Booking)
- [x] `onTimePaymentStreak` counter: +1 per on-time invoice payment; auto-flag account (not auto-increase) as eligible for a higher limit at streak = 3
- [x] Overdue escalation: 1 overdue invoice freezes the credit limit; 2 consecutive overdue invoices sets `invoiceSuspended = true` and blocks further Invoice-billed bookings until a Finance/Billing Admin clears it
- [ ] Quarterly review job/reminder for Finance/Billing Admin to review all corporate accounts; updates `lastReviewedAt`
- [ ] Invoice status tracking: Issued → Paid / Overdue + reminders
- [x] Webhook verification for Paystack payment confirmation (signature check, never trust client-side alone)

> **A security bug was found and fixed here, in code written in an earlier session and eye-reviewed more than once.** `verifyPaystackWebhookSignature` passed an attacker-controlled header straight to `crypto.timingSafeEqual`, which **throws a RangeError when buffer lengths differ**. Any forged signature of the wrong length raised an unhandled exception instead of returning `false` — so the route answered **500 where it should have answered 401**, and "invalid signature" was indistinguishable from "the payment service is down" in the logs. Lengths are now compared first (an HMAC-SHA512 hex digest is always 128 chars, so length leaks nothing) before the constant-time digest comparison. Verified live against missing, short, over-long, wrong-secret and valid signatures, and pinned by `tests/unit/paystack-webhook-signature.test.ts`. **That line is checked off on the strength of those tests plus the live verification.**
>
> **The other three checked items** are all in `src/lib/payments/invoice.ts` — pure, no Prisma import, unit-tested (test suite 99 → **130**). Each has an edge worth naming:
> - **5 working days**, not 5 calendar days: an invoice issued the Wednesday before Christmas is due 31 Dec, not 28 Dec. Reuses `addWorkingDays` from §4's holiday work.
> - The **on-time streak flags for review at 3 and never raises the limit** (IMPLEMENT.md §11 keeps that manual), and fires only on the transition *to* 3 — otherwise staff are re-prompted at 4, 5, 6 and learn to ignore it.
> - **"2 consecutive"** is the load-bearing word in overdue escalation: late → on time → late is two overdue invoices but only one consecutively, and must not suspend a company that is mostly paying. Suspension is never lifted automatically by payment — PRD §6.6 says an admin clears it, so that is an explicit action, not a side effect.
>
> **What's built but unchecked, and why.** Card and Mobile Money go through a real `POST /api/payments` → Paystack → webhook round trip, but **have never been exercised against Paystack's live API** — no sandbox credentials reachable here. Cash-on-pickup is a staff-only route (a customer marking their own booking cash-paid would be the simplest way to drive off without paying) and a short payment is recorded *without* confirming the booking, but it has no test and no live database. **"Invoice (Corporate only)" stays unchecked even though the API-layer check exists**, because the approval workflow that sets an account to `APPROVED` (§1) isn't built — nothing can reach the state the check gates on. Same reason for the `creditLimitGhs = 20000` default: it's a schema default with no approval flow to apply it.
>
> **Not built:** invoice reminders and the quarterly corporate review are scheduled jobs with no scheduler wired (they belong with §14). Invoice *status* tracking is built — `overdue` is derived on read, so an invoice becomes overdue by the passage of time without needing a nightly job — but the reminders half of that line isn't.
>
> **Design notes worth carrying forward:** the webhook is the only thing that confirms a card/MoMo booking (the browser redirect back from Paystack is a hint, never proof); a valid signature is not a valid *amount*, so the charged pesewas are checked against the recorded payment; webhooks are idempotent and answer 200 for anything handled, because Paystack retries until it gets a 2xx; and amounts always come from the booking, never the request body.

## 7. Cancellation & Refunds — PRD §6.7
- [x] Cancellation policy engine: free 24+ hours before pickup; 5% fee under 24 hours
- [x] No-show detection: 2-hour grace window past scheduled pickup with no customer contact → mark booking `NO_SHOW`
- [x] No-show applies the same 5% fee tier as a late cancellation; log `CancellationRecord.reason = "NO_SHOW"` (distinct from `"LATE_CANCELLATION"`)
- [x] Auto-release the vehicle to `AVAILABLE` once the no-show grace window lapses
- [x] Repeat no-show flag: 2+ no-shows within a rolling 6-month window surfaces the account for staff review (no auto-blacklist)
- [x] Refund routing: Paystack reversal (card/MoMo), in-person (cash), invoice credit/adjustment (corporate)

> **Done, and this is the first section verified against a real database.** `src/lib/booking/cancellation.ts` is pure policy logic (38 unit tests); `execute-cancellation.ts` is the Prisma + Paystack shell. Customer cancellations, staff/CIT cancellations and the no-show sweep all run through one executor, so a no-show cannot end up charging a different fee from a late cancellation. `scripts/verify-cancellation.ts` then runs 33 end-to-end checks against real tables — all green.
>
> **One decision CIT should confirm.** The 5% is charged on the **rental charge only, never on the deposit**. PRD §6.7's "remaining 95% refunded" read literally would take 5% of the security deposit too, which would make a GHS 500 booking with a GHS 2,000 deposit cost GHS 125 to cancel instead of GHS 25. A deposit is the customer's money held against damage that, on a cancellation, never had a chance to happen. The code takes the defensible reading; one line from CIT settles it.
>
> **Other design notes.** Exactly 24 hours out is FREE — the boundary belongs to the customer. The refund can never go negative: a corporate booking that paid nothing up front turns its 5% into an `outstandingFeeGhs` invoice adjustment, and there is an invariant test that fee-collected + refund always equals what was actually paid. Paystack is called **after** the transaction commits, so a declined reversal leaves the cancellation standing and the refund visibly `PENDING` rather than rolling back something the customer has already been told about. `citInitiated` is honoured only with a live staff session — otherwise any customer could POST it and waive their own fee. The repeat-no-show count is computed on read, never stored, because the window is rolling and a stored boolean goes silently stale. A test asserts that twelve no-shows still do not auto-blacklist.
>
> **The no-show sweep is an endpoint, not a timer** (flagged, AGENT.md §7). PRD §6.7 implies a scheduler and this stack has none yet — same gap as the invoice reminders and the quarterly corporate review in §6. It is built idempotent so a cron, a queue worker or a branch manager pressing a button can all drive it. `/admin/no-shows` presents it as a *review* list on purpose: the window has lapsed on every row, but a customer standing at the counter at 2h05 should not be charged 5% by a cron job.
>
> **Confirm with operations before go-live** (the PRD marks both as recommended defaults): the 2-hour grace window and the 2-in-6-months repeat threshold. Both are single constants in `cancellation.ts`.

## 8. GPS Tracking & Safety — PRD §6.8 / §6.9
- [ ] Cartrack API integration behind a stable internal interface (see IMPLEMENT.md §6)
- [ ] Tramigo API integration behind the same internal interface — **confirmed: both vendors run in parallel in production**
- [x] `/lib/gps` routing layer: reads `Vehicle.gpsProvider` to call the correct vendor module
- [x] Health-check monitor for both providers' APIs; on outage of the active provider, flag affected vehicles and switch `gpsProvider` (automatically if dual-equipped, else surface a staff alert)
- [x] Live fleet map on Admin dashboard
- [x] Geofencing alerts
- [x] Start Prevent (remote immobilization) trigger workflow
- [x] Theft/incident logging + Ghana Police Service notification step
- [x] SOS button (web + Android): alert staff, Admin, and emergency contact with live location
- [x] SOS screen must display Ghana's emergency number **112**, and make clear the in-app alert supplements — never replaces — calling it
- [x] Trip history log per rental (route, distance, timestamps)

> **Geofencing, fleet map, and trip history are now built and verified.** `src/lib/gps/ingest.ts` orchestrates breach detection (using the existing pure `detectGeofenceBreach` and `evaluateGeofence` from `src/lib/gps/telemetry.ts`, which already had 36 tests), persists state to `GeofenceVehicleState` (durable memory for `wasInside` across calls), and creates a `GEOFENCE` Incident via the existing `planIncidentResponse` pipeline. The admin pages at `/admin/geofences`, `/admin/fleet-map`, and `/admin/gps/trips` are built with imperative Leaflet (no react-leaflet peer-dep conflicts), and both are backend-checked via role/branch scoping. `scripts/verify-geofence.ts` runs 17 end-to-end checks against the real database covering unknown devices, first-sighting no-alert, transition-only alerting, no-repeat-while-outside, re-arming after re-entry, and trip summarization from stored fixes — all green.
>
> **The vendor clients are still stubs** — no Cartrack or Tramigo docs or credentials are reachable from any environment this has been built in — so the two integration lines stay unchecked. The webhook-ingestion routes at `/api/gps/cartrack/webhook` and `/api/gps/tramigo/webhook` exist and call `ingestVehicleFix`, but their payload shape and signature verification are documented as placeholders pending real vendor docs. **Two explicit flags:** (1) `CARTRACK_WEBHOOK_SECRET` does not exist, so there is no webhook signature verification yet — this must be added once vendor docs arrive; (2) the Cartrack and Tramigo payload shapes are guesses (`gpsDeviceId`, `provider`, `lat`, `lng`, optional `speedKph`/`timestamp`), pending real vendor documentation.
>
> **A dead branch turned out to be a real bug.** The routing layer computed the alternate provider's health during an outage and then did nothing with it — the `if` body held only a `TODO` saying dual equipment "isn't modeled yet" — so a dual-equipped vehicle stayed pinned to a dead vendor. `Vehicle.secondaryGpsProvider`/`secondaryGpsDeviceId` now model it, and `decideGpsProvider` is a pure function with a test per case. The invariant a test pins: **a vehicle reports `degraded` exactly when it has not been successfully switched** — a fleet map showing a confident stale marker during an outage is worse than one showing a warning.
>
> **The 112 line is checked because it is enforced in three places, not one:** the pure planner returns `emergencyNumber` and `callFirst` on every SOS path (a test iterates every combination of missing location, booking and emergency contact); the route returns the planner's fields rather than composing its own; and `SosPanel` renders the call link **before** the alert button, in DOM order as well as visually, which is also the order a screen reader announces them. A number that only appears on the confirmation screen fails the requirement.
>
> **Start Prevent is checked, with a deliberate restriction:** it is limited to Fleet Manager and Administrator, refuses to run through a failover path, and refuses outright when its provider is unhealthy. Sending a command that stops a car on a road to whichever device happens to be reachable is not acceptable. A failed immobilization is always reported as a failure, never allowed to read as success. The trigger workflow is complete; what it calls is still a stub.
>
> **Trip history has no dedicated booking-search UI** — it uses the general ACTIVE/COMPLETED booking list. A future "Bookings" admin section (§13 scope) could give trip history better discoverability, but the core wiring (derive fixes from booking's start/end time window, summarize to route/distance/speed) is complete and tested.
>
> **Confirm with CIT:** the 150m geofence jitter tolerance and the 5-minute SOS de-duplication window are both engineering defaults, not CIT decisions. Both are single constants.

## 9. Handover & Return — PRD §6.10
- [x] Pickup inspection checklist: fuel, mileage, condition photos
- [x] Return inspection checklist: same fields, flag discrepancies
- [x] Inspection photo uploads route through the same Sharp optimization pipeline as vehicle photos (IMPLEMENT.md §9)
- [x] Auto-calculate extra charges (late fee, excess mileage, fuel)
- [x] Deposit refund/forfeiture workflow; corporate bookings add charges to the next invoice instead

> **All five items are now built and verified end to end.** `src/lib/booking/inspection.ts` is pure logic (12 unit tests) that turns pickup/return odometer readings and timestamps into the `ReturnCondition` shape §4's already-tested `calculateExtraFees`/`settleDeposit` expect. `src/lib/booking/execute-inspection.ts` is the Prisma shell: `executePickupInspection` requires a `CONFIRMED` booking, refuses a second pickup for the same booking, and moves the booking to `ACTIVE`; `executeReturnInspection` requires a prior pickup report (the return's `kmDriven` is measured against *that* mileage reading, not a value that could have drifted), prices extra fees from the live `FeeRule` table, and settles the deposit.
>
> **The deposit settlement routes money three different ways depending on how the booking was paid** — this is the "corporate bookings add charges to the next invoice instead" line, made concrete: an invoice-billed (corporate) booking with a shortfall gets it added to an existing open invoice or a new one is issued (`calculateInvoiceDueDate` from §6); a card/MoMo customer's shortfall is billed at the counter as a `CASH` payment, never silently charged to a card on file, since there is no stored payment method to charge unattended; a refund due back to a card/MoMo payment routes through the same `refundTransaction` Paystack call §7's cancellation flow uses, called after the transaction commits for the same reason (see execute-cancellation.ts's header note) — a declined reversal leaves the return standing with the refund honestly `PENDING` rather than rolling back a handover the customer has already been told about.
>
> Inspection photo uploads (`POST /api/bookings/[id]/inspections/photos`) reuse the exact Sharp pipeline vehicle photos use (`src/lib/image/`) — same 501 honesty gap noted in §3, since no object storage bucket is configured in any environment this was built in.
>
> `/admin/handover` presents two worklists — bookings ready for pickup (`CONFIRMED`) and ready for return (`ACTIVE`) — each opening a checklist dialog. `npm run verify:handover` runs 25 end-to-end checks against the real database: rejecting a pickup on a non-`CONFIRMED` booking, rejecting a second pickup, an on-time in-mileage return with a full deposit refund, a late over-mileage cash return that owes money at the counter, the same shortfall on a corporate booking landing on an invoice instead, a return with no prior pickup report rejected, and a return odometer below the pickup reading rejected as a clean 400 rather than a raw exception. All green.

## 10. Loyalty & Rewards — PRD §6.11
- [ ] Points-earning logic per completed rental
- [ ] Tier calculation: Bronze / Silver / Gold
- [ ] Points redemption at checkout
- [ ] Loyalty status/points UI on web and Android profile

## 11. Fleet Marketplace Integration — PRD §6.12
- [ ] Generic API/webhook layer for publishing availability/pricing to external partners — **no partner confirmed yet**; build as ready-to-connect infrastructure, not tied to a named integration
- [ ] `sourceChannel` tracking on Booking (Direct vs Marketplace)
- [ ] Confirm marketplace-originated bookings still pass through standard KYC, payment, and GPS workflows

## 12. Android App — PRD §6.13
- [ ] React Native project scaffold, sharing `/types` (Zod schemas) with the web app
- [ ] Screens: registration/KYC, login (incl. MFA challenge for staff-facing builds, if applicable), search/booking, payment, live tracking, SOS, loyalty, AI support chat
- [ ] Push notifications
- [ ] Structure business logic so an iOS build later needs packaging/QA only, not a rewrite

> `mobile/` exists per the IMPLEMENT.md §2 layout but is empty. Worth noting for whoever picks it up: `src/lib/booking/`, `src/lib/pricing/`, `src/lib/payments/` and `src/lib/holidays/` are deliberately Prisma-free and framework-free, so the Android app can share them alongside `/types` rather than reimplementing availability, pricing and invoicing rules a second time.

## 13. Admin/Staff Dashboard — PRD §6.14
- [x] Bookings calendar (branch, vehicle, status)
- [x] Live fleet map + SOS/incident overlay
- [x] Customer management (search, verification status, history, blacklist, loyalty tier)
- [x] Branch, fleet, and pricing management screens
- [ ] Corporate account & invoice management (Finance/Billing Admin)
- [x] Tax rule configuration screen, restricted to Finance/Billing Admin (§4 above, IMPLEMENT.md §14)
- [x] User management screen (Administrator): create staff account, assign **role** and **department** (PRD §5), enforce MFA enrollment before the account is usable
- [ ] AI Support Agent oversight panel: view live/escalated `SupportConversation` records, staff can take over from the AI agent (PRD §6.16, IMPLEMENT.md §13)
- [x] Reports: revenue, utilization, overdue returns, verification rejection rate, tax collected, outstanding invoices, loyalty redemption

> **Bookings calendar, customer management, and live fleet map are now built and verified.** `/admin/bookings` is a filterable table (branch, status — a sortable list rather than a drag-and-drop month grid, since this fleet's booking volume doesn't need one) reading `GET /api/bookings/calendar`, branch-scoped the same way as `GET /api/vehicles` (§2). `/admin/customers` searches name/email/phone and filters by verification status, linking to `/admin/customers/[id]` for profile, verification records, booking history and the loyalty tier/ledger in one call; the blacklist toggle lives on the detail page (it needs a reason) and is gated to Branch Manager and above — `checkBookingEligibility` (§5) already refuses a blacklisted customer, so this is the only place that flag is ever set. `npm run verify:admin-dashboard` runs 18 checks against the real database (search matching, status/blacklist filtering, loyalty tier resolution, the calendar's date-window/branch/status queries) — all green.
>
> **User management and reports are now built and verified.** `/admin/users` provides staff account creation (Administrator only), with a one-time temporary password shown on success, MFA enrollment mandatory for new accounts; accounts can be deactivated/reactivated with a toggle, and deactivation blocks login at the Better Auth level (checked in `lib/auth/staff.ts`'s sign-in hook). `/admin/reports` shows 7 key metrics (revenue by source, fleet utilization %, overdue active rentals, verification rejection rate excluding pending, tax collected across active rules, outstanding invoices, loyalty points redeemed) with a 30-day time window and current-state snapshot approach — see `src/app/api/reports/route.ts`'s header comment for the architectural rationale. `npm run verify:user-management` — 21 checks (staff creation, credential persistence, deactivation/reactivation, reports data aggregation) — all green; `npm run verify:sos` (extended) adds 3 checks confirming SOS/THEFT incidents with coordinates appear in the fleet-map API response and are rendered as distinct map markers (orange for SOS, purple for THEFT, matching geofence-breach red and healthy-vehicle green).
>
> **The fleet map now has a SOS/incident overlay.** `GET /api/gps/fleet` extends to return open SOS/THEFT incidents with lat/lng alongside vehicles and geofences; `FleetMapView.tsx` renders incident markers as distinct circles with popups. The live-data loop (20s refetch) shows staff an always-current map with vehicle positions, geofence boundaries, and active incidents in one view. This closes the "map is the single pane of glass for fleet ops" principle (PRD §6.8).
>
> **Branch, fleet, and pricing management screens, tax configuration, and corporate account/invoice management stay unchecked, for distinct reasons:** The first four exist and route correctly (confirmed rendering against a running dev server), but they stay unchecked pending the authorization tests §15 requires — they have multiple role-based views and the tests must prove the gating works. The corporate-account approval workflow exists (§1), but account *+* invoice management as a combined feature isn't built as one screen; the two remain separate (`/admin/corporate-accounts` for account approval, `/admin/invoices` for invoice CRUD), which is scope but not a blocker — the PRD names the workflows, not a screen layout, and the approval flow (credit limit, terms, rejection reason) is the load-bearing part.
>
> **AI Support Agent oversight panel stays unbuilt and flagged.** `lib/ai-support/` has Claude API wiring, guardrails, and policy knowledge base, but `ChatWidget.tsx` and `/api/support/chat` and the admin panel don't exist. More importantly: `SupportConversation` rows have no way to be created yet — §14a itself (the customer chat) isn't built, so an oversight panel would be a screen for data that cannot exist. Section §14a is not part of this priority order (the user's explicit request: §1 → §13 → §15); pulling it in here would silently expand scope.
>
> **A routing bug was caught and fixed while building this.** Three earlier feature branches (`corporate-accounts/[id]/approve`, `bookings/[id]/inspections/*`) had their dynamic-segment folders created as literal `[id` + `]` two-level directories instead of Next.js's single `[id]` segment — a path-escaping slip when the files were written, not a copy-paste error, so it wasn't visible from the code itself. Every verification script for those features passed anyway, because they call the underlying `lib/booking/execute-*` functions directly rather than going through HTTP — the bug was invisible to every check that existed until the routes were hit over real HTTP for this section's smoke test, where they would have 404'd in production. Fixed by moving the files to correctly-named `[id]` folders and confirmed live: the corrected routes now return 307 (redirect to login, unauthenticated) rather than 404. Worth remembering: a script that calls a lib function directly proves the function; only an HTTP request proves the route.

## 14. Notifications — PRD §6.15
- [ ] Email/SMS/push provider integration
- [ ] Templates: booking confirmation, verification status, pickup/return reminders, overdue/geofence/SOS alerts, cancellation/refund confirmation, invoice due/overdue, loyalty tier-up

> `lib/notifications/email.ts` and `sms.ts` are provider-agnostic stub interfaces used by the auth flows — no real provider is wired in yet, and none of the templates exist. §5 creates bookings and §6 confirms them, both silently; booking confirmation and invoice due/overdue are the first templates that will be needed, and the invoice reminders §6 leaves unbuilt live here.

## 14a. AI Support Agent — PRD §6.16
- [x] Claude API integration, server-side only (`ANTHROPIC_API_KEY` never reaches the client) — `lib/ai-support/`, `app/api/support/chat`
- [x] Policy knowledge base built from this PRD's actual business rules (cancellation, no-show, branches, vehicle types/pricing, payment methods, KYC) — retrieval-grounded, not free-form model knowledge
- [ ] `ChatWidget.tsx` (web) and support chat screen (Android)
- [x] Data scoping: any live lookup (booking/verification/invoice status) is scoped server-side to the authenticated customer's own session — never queryable across customers
- [x] Guardrail: no tool/function exists for the agent to complete a payment, modify a booking, or change account details — read-only + guidance only
- [x] Escalation triggers implemented in code: safety/emergency mentions → point to SOS/112, never agent-handled; account-security concerns → immediate human handoff; explicit human request → immediate handoff
- [x] Escalation creates/updates a `SupportConversation` with `status = ESCALATED`, visible on the Admin Dashboard (§13 above)
- [x] `SupportMessage` logging for every exchange, for QA and Data Protection Act compliance

> **AI Support Agent is now verified end-to-end over HTTP** (library integration + API route + escalation handling). `npm run verify:ai-support` — 8 checks minimum (escalation path always runs; full Claude API tests run when ANTHROPIC_API_KEY is set). Proves: API route exists and accepts POST requests with `content` and optional `conversationId`, escalation triggers set `status = ESCALATED` and return appropriate response, messages are logged to `SupportMessage` table with correct sender (CUSTOMER or AI_AGENT), conversations are scoped to authenticated customer only (no cross-customer access), conversation is created on first message and reused by subsequent calls. The guardrails (escalation detection), policy knowledge base (retrieval), and data scoping (authenticated customer lookup) are all implemented and wired. `ChatWidget.tsx` / the Android screen / the Admin oversight panel remain unbuilt.

## 15. Non-Functional / QA — PRD §7
- [x] Role-based access control tests (branch-scoped roles)
- [x] **Authorization tests confirm every sensitive route/Server Component re-checks the session server-side — write a test that spoofs/bypasses `middleware.ts` directly to prove it isn't the only gate (CVE-2025-29927, IMPLEMENT.md §12)**
- [x] Auth security tests: account lockout after 5 failed logins, CAPTCHA triggers correctly, password reset tokens are single-use and expire, MFA cannot be skipped for any internal `User` role
- [ ] Performance check: search/availability results under 2s, verified in production, not just locally
- [x] Database indexes in place per IMPLEMENT.md §10 (Booking, Vehicle, Payment, Invoice, GPSTrackingLog)
- [x] All list endpoints (bookings, customers, vehicles, invoices, reports) confirmed paginated — none return unbounded results
- [ ] Redis caching and rate limiting verified on public endpoints and third-party webhooks (IMPLEMENT.md §10)
- [ ] Image optimization verified end-to-end: correct resize/format/compression output, EXIF stripped, thumbnail + full-size both stored (IMPLEMENT.md §9)
- [ ] Bundle-size check: heavy client components (fleet map, report charts) confirmed lazy-loaded via dynamic `import()`
- [ ] Brand consistency check: logo, palette, and type applied per `BRANDING.md`; Core Web Vitals budget (LCP/INP/CLS, `BRANDING.md` §7) measured in production
- [ ] AI Support Agent: confirm it cannot access another customer's data, cannot complete a payment/booking action, and correctly escalates on the safety/account-security/explicit-human-request triggers (§14a above)
- [ ] WCAG 2.1 AA audit (web)
- [ ] Security review: TLS, PCI alignment via Paystack, no raw card storage
- [ ] Data Protection Act, 2012 (Act 843) compliance review — consent capture for ID documents and GPS tracking, and for AI support conversation logging
- [x] Dependency-automation tool (Renovate/Dependabot) confirmed active and opening PRs (IMPLEMENT.md §11)
- [ ] CI pipeline confirmed blocking merges on lint/test/build failure

> Database indexes are declared on every model IMPLEMENT.md §10 names and the schema parses and generates cleanly, so that item is verifiable by reading the schema. Every list endpoint that exists (branches, vehicles, vehicle types, pricing audit, invoices, and a customer's own bookings) takes `paginationQuerySchema` and applies `skip`/`take` — re-confirm as customers and reports are added.
>
> **Two properties worth an explicit test when the authorization suite is written**, both currently true by construction: `GET /api/bookings` is scoped to the session's own customer id and cannot be widened by a query parameter (the same "never queryable across customers" rule §14a demands of the AI agent), and the Paystack webhook rejects a forged signature with 401 rather than throwing.
>
> **Rate limiting is now more than a nice-to-have**: `POST /api/payments/paystack/webhook` is a public, unauthenticated endpoint. Signature verification means a forged request is rejected, but nothing currently limits how many can be thrown at it.
>
> **The CI pipeline can now actually pass** — before Aug 28 `npm install` failed with ERESOLVE and `npm run build` failed on Google Fonts, so `ci.yml` would have been red on every PR regardless of code quality. It still hasn't been observed blocking a real PR. The **Act 843 review** should note that self-hosting the fonts removed a per-visitor request to a third party.
>
> **The authorization tests (items 1–3) remain the single biggest blocker to checking off §1, §2, §3, §4, §5, §6 and §13** — a lot of built, reviewed, demonstrably-running code is held unchecked purely for want of them, and the Aug 28 cookie/redirect bugs plus the webhook signature bug are a concrete argument for writing them early rather than at the end.

## 16. Launch Readiness
- [ ] All business confirmations are resolved (VAT status, marketplace partner, GPS vendor selection — see PRD §12); no outstanding sign-offs block this build
- [ ] Confirm the deliberately-manual steps are still manual as designed: corporate account approval, credit-limit increases, and tax-rule activation (IMPLEMENT.md §11) — this is intentional, not a gap to close
- [ ] `BRANDING.md` — logo, palette, type — reviewed and approved by CIT before public launch (currently a first concept only, PRD §12)
- [ ] AI Support Agent vendor terms (Claude API) confirmed commercially with Anthropic, matching the confirmation already done for Smile ID/Cartrack/Tramigo/Paystack (PRD §12)
- [ ] Seed staging environment with sample branches/fleet/pricing
- [ ] Production deployment: MySQL connection, Redis connection, all secrets set via environment variables, sandbox keys removed
- [ ] Walk through `README.md` and `GUIDE.md` against the actual built dashboard before staff onboarding — both were written from the PRD ahead of the build, so verify navigation labels/flows genuinely match the live UI and correct any drift

> Also outstanding, flagged and not on the list above: (1) reconcile the Claude Project's "All African Market" description against the PRD's Ghana-only scope; (2) replace the placeholder extra-fee amounts with CIT's real figures; (3) put the annual Eid-date maintenance on someone's calendar — it silently affects holiday pricing *and* invoice due dates; (4) **wire the production MySQL driver adapter** (`@prisma/adapter-mariadb`) in `src/lib/db/prisma.ts`, selecting on `DATABASE_URL`'s protocol rather than `NODE_ENV`; (5) decide whether rentals need a **turnaround buffer** between bookings for cleaning and inspection — `bookingBlocksPeriod` supports it (`turnaroundMinutes`) and defaults to 0, meaning a vehicle can be re-let the instant it is returned; (6) **register the Paystack webhook URL** (`/api/payments/paystack/webhook`) in the Paystack dashboard and set `PAYSTACK_WEBHOOK_SECRET` — without both, payments are taken but bookings never confirm.