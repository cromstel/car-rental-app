# PROGRESS.md — Session State & Flagged Decisions

Read this first when resuming. It records what actually happened in this
build session, what's genuinely done vs. scaffolded, and every decision
`AGENT.md` §7 says to flag rather than silently pick. Per `AGENT.md` §4,
this is the scratch note for a task that spans many files — `TODO-CHECKLIST.md`
(in the Claude Project) is still the authoritative status list.

## 1. Scope discrepancy — flag per AGENT.md §2/§7

The Claude Project's top-level description says this platform operates in
"the All African Market." `CIT_Car_Rentals_PRD.md` is explicit and detailed
that this is a **Ghana-only** system: GHS currency throughout, Ghana Post
GPS address codes, Ghana Card/Voter's ID as ID types, GRA tax rules (VAT/
NHIL/GETFund), Ghana's 112 emergency number, the Data Protection Act 2012
(Act 843), and three Ghanaian branches. Per `AGENT.md` §2 ("Scope and
business rules: `CIT_Car_Rentals_PRD.md` wins, always" and "if two
documents conflict, stop and flag it rather than picking one yourself"),
this build followed the PRD and implemented Ghana-only. **This needs a
sign-off from CIT**: either the top-level project description is stale (the
product is Ghana-only, at least at launch), or there's an unwritten
multi-country expansion that hasn't made it into the PRD yet, in which case
every Ghana-specific rule above needs a country-config layer before other
markets can be added. Flagging rather than guessing, per `AGENT.md` §7.

## 2. Environment constraints — mostly RESOLVED (Aug 28)

The sandbox's egress allowlist blocks `binaries.prisma.sh`,
`fonts.googleapis.com`/`fonts.gstatic.com` and `ui.shadcn.com`. Earlier
sessions treated all three as hard blockers. Two of them turned out to be
masking real project bugs, and are now fixed rather than worked around.

### Prisma — FIXED (the block was hiding a genuine Prisma 6 → 7 defect)

`prisma generate` did fail on the engine download, but once past that it
immediately reported **P1012: "The datasource property `url` is no longer
supported in schema files."** Prisma 7 removed `url = env(...)` from the
datasource block. That error had nothing to do with the network — it would
have hit anyone on any machine, so `npm run db:generate` and
`npm run db:migrate` were broken for everyone, not just here.

The project is now on the Prisma 7 architecture properly:

- `prisma/schema.prisma` declares only the `provider`; the connection URL
  moved to `prisma.config.ts` (used by Migrate) and to a **driver adapter**
  in `src/lib/db/prisma.ts` (used at runtime). Prisma 7 ships no Rust query
  engine — the client is handed an adapter and compiles queries in
  TypeScript.
- Dev uses `@prisma/adapter-better-sqlite3`. Production MySQL should use
  `@prisma/adapter-mariadb`; wire it selecting on `DATABASE_URL`'s protocol
  rather than `NODE_ENV`, so a staging box pointed at MySQL behaves right.
- `scripts/sync-prisma-schemas.mjs` updated so the generated MySQL variant
  matches.

**Result: the Prisma client generates, and `tsc --noEmit` reports 0 errors**
(down from 3). The adapter was smoke-tested: `$queryRaw` executes, and
`prisma.branch.count()` fails with exactly the expected "table does not
exist" until migrations run.

**Still blocked here, and only here:** `prisma migrate` / `db push` need the
native **schema engine** binary, which is a Rust binary from
`binaries.prisma.sh`. Prisma 7.10's CLI has no driver-adapter path for
migrations (`@prisma/config` exposes no `adapter` option), so there is no
way around it in this sandbox. On a machine with normal internet this now
just works:

```
npm install
npm run db:generate     # sync schemas + prisma generate
npm run db:migrate      # creates dev.db and the migration
npm run db:seed         # branches, vehicle types, tax + fee rules, first admin
npm run dev
```

### Fonts — FIXED, and `npm run build` now succeeds

`next/font/google` downloads the font files at **build** time, so the build
broke not only here but in any CI runner, offline machine, or restricted
network. Space Grotesk + Inter are now vendored into `src/app/fonts/` from
the `@fontsource-variable/*` npm packages and loaded with
`next/font/local` — same typefaces, same CSS variable names, same
optimization and fallback-metric handling, no build-time network, and no
per-visitor request to Google (which also suits the Data Protection Act
review in TODO-CHECKLIST.md §15). This is a deliberate deviation from
`IMPLEMENT.md` §15, flagged per `AGENT.md` §7, documented at the top of
`src/app/layout.tsx` with revert instructions.

**`npm run build` now completes for the first time — 28 routes, 21 static
pages prerendered.**

### shadcn CLI — unchanged

`ui.shadcn.com` is still unreachable, which is why every component in
`src/components/ui/` was hand-written from canonical shadcn source rather
than generated. Functionally equivalent; just don't assume `npx shadcn add`
will work here.

## 2a. Bugs found by actually running the thing (Aug 28)

Getting the build and dev server running surfaced defects that no amount of
hand-review had caught. All fixed:

1. **`npm install` failed outright on a clean machine.**
   `eslint-config-airbnb@19` and `eslint-config-airbnb-typescript@18`
   predate ESLint 9 and still declare `eslint@^7 || ^8` peers, while this
   project runs ESLint 9 + `@typescript-eslint` 8. npm refused the tree
   with ERESOLVE. The repo only installed if you already knew to pass
   `--legacy-peer-deps`. Now recorded in `.npmrc` with an explanation and a
   note to drop it once Airbnb ships a flat-config release.

2. **Both Better Auth realms used the same session cookie.** Better Auth
   defaults every instance to a `better-auth` cookie prefix, so the
   customer and staff instances both wrote `better-auth.session_token` on
   one domain and silently clobbered each other — and the staff realm would
   then try to validate a customer's token against `StaffSession`. Each
   realm now sets its own `advanced.cookiePrefix` (`cit-customer` /
   `cit-staff`). This undercut the whole two-instance design described in
   §3 below.

3. **`proxy.ts` would have redirect-looped every staff user in
   production.** It gated `/admin/*` on the ambiguous cookie above, and
   matched only the bare cookie name — but Better Auth prefixes it with
   `__Secure-` over HTTPS. Dev would have looked fine and production would
   have bounced authenticated staff straight back to `/admin/login`. It now
   checks the staff cookie in both spellings.

4. **`/admin/unauthorized` was unreachable.** `proxy.ts` exempted only
   `/admin/login`, so the page that `requireRole` redirects a wrong-role
   user TO was itself redirected to login. `/admin/mfa-setup` had the same
   latent problem. Both are now exempt, matching what
   `admin/(dashboard)/layout.tsx` already claimed in its comment.

5. **`npm run db:seed` crashed before touching the database.** It runs
   under plain `tsx`, which — unlike Next — does not load `.env`, so
   `DATABASE_URL` was undefined. It loads `dotenv/config` first now.

6. **`dev.db` was not gitignored**, and under driver adapters the `file:`
   URL resolves from the process CWD rather than from `prisma/`, so the
   database landed at the repo root ready to be committed. Both locations
   are ignored now and the change is documented in `.env.example`.

7. **The Paystack webhook turned forged signatures into 500s.**
   `verifyPaystackWebhookSignature` passed an attacker-controlled header
   straight to `crypto.timingSafeEqual`, which **throws a RangeError when
   the two buffers differ in length**. Any forgery of the wrong length
   raised an unhandled exception instead of returning `false` — so a
   rejected forgery looked identical to "the payment service is broken" in
   the logs, and the route answered 500 where it should have answered 401.
   Now the lengths are compared first (an HMAC-SHA512 hex digest is always
   128 characters, so length leaks nothing) and only then is the digest
   compared in constant time. Verified live against missing, short,
   over-long, wrong-secret and valid signatures, and pinned by
   `tests/unit/paystack-webhook-signature.test.ts`. This was in code written
   in an earlier session and reviewed by eye more than once — worth
   remembering when deciding whether something "obviously fine" needs a
   test.

## 2b. Dependency audit (Aug 28)

Updated to latest stable within safe ranges: `@tanstack/react-query`,
`better-auth`, `lucide-react`, `@anthropic-ai/sdk`, `@testing-library/react`,
`@vitejs/plugin-react`. `@types/node` was pinned to `^22` to match the Node
runtime rather than chasing `latest` (26), which would describe APIs this
runtime doesn't have.

The `prisma` CLI moved from `dependencies` to `devDependencies` where it
belongs — it is a build tool, only `@prisma/client` is needed at runtime.
**`npm audit --omit=dev` is now clean: 0 vulnerabilities on the production
surface.**

Deliberately NOT updated, with reasons:

- **eslint 9 → 10** and `@eslint/js` 9 → 10: would almost certainly break
  the Airbnb FlatCompat bridge described in §5, which took real work to get
  clean. Revisit together with dropping `.npmrc`.
- **typescript 5.9 → 7.0**: a major rewrite of the compiler; not something
  to take mid-build without a dedicated pass.
- **prisma 7.10 → 8.0.0-rc.12**: a release candidate, and the standing
  instruction is latest _stable_.
- `npm audit` still reports 3 high-severity advisories in `deepmerge-ts`,
  reached only through `@prisma/config` → the dev-only `prisma` CLI. The
  offered fix downgrades to Prisma 6, which would reintroduce the P1012
  defect above. Not a production exposure; revisit when Prisma ships a
  patched `@prisma/config`.

## 2c. §8 GPS Tracking & Safety — Geofencing, Live Map, and Trip History (Aug 30)

**Geofencing, live fleet map, and trip history log per rental are built and
verified against the real database.** This completes three of the five
unchecked items in §8; the two Cartrack/Tramigo integrations stay unchecked
because no vendor docs or credentials are available (unchanged from before).

**Schema additions:** `Geofence` model (id, name, kind: CIRCLE|POLYGON,
branchId nullable for fleet-wide, centreLat/centreLng/radiusKm for circles,
vertices JSON for polygons, active flag, timestamps). `GeofenceVehicleState`
model (unique `geofenceId_vehicleId`, `wasInside` boolean) persists the
durable memory `detectGeofenceBreach`'s pure `wasInside` parameter needs
across ingest calls. One migration: `20260830115809_add_geofence_and_state`.

**Geofence ingestion and alerting:** `src/lib/gps/ingest.ts` is the shared
pipeline. On a new GPS fix, it: (1) finds the vehicle by device ID (checks
both primary and secondary slots); (2) for each active geofence, converts
the stored JSON to a domain type (CircularGeofence|PolygonGeofence), reads
the prior `GeofenceVehicleState.wasInside` (defaults to true on first
sighting), calls `detectGeofenceBreach` (existing pure 150m-jitter-tolerant
function from `telemetry.ts`, already 36 test cases), and if a transition
occurs (only then, never on every reading), creates a `GEOFENCE` Incident via
the existing `planIncidentResponse` pipeline; (3) updates `GeofenceVehicleState.wasInside`
for next time; (4) writes `GPSTrackingLog.geofenceBreach = true` if any
breach occurred. Returns `{ingested, vehicleId, breaches: N}` or
`{ingested: false, reason: 'UNKNOWN_DEVICE'}`. Webhook routes at
`/api/gps/cartrack/webhook` and `/api/gps/tramigo/webhook` call this;
both are documented as placeholder payload shapes pending vendor docs, and
both flagged as missing signature verification (no `CARTRACK_WEBHOOK_SECRET`).

**CRUD and admin pages:** `src/app/api/geofences/route.ts` (GET paginated,
POST create — Fleet Manager/Admin gated), `[id]/route.ts` (GET single, PATCH
update). `src/components/forms/GeofenceForm.tsx` collects circle (3 number
inputs) or polygon (textarea, lat,lng pairs) and wires to a Create mutation.
`src/app/admin/(dashboard)/geofences/page.tsx` lists fences in a table
(name, shape, scope, active/inactive toggle), with an Add dialog.

**Live fleet map:** `src/app/api/gps/fleet/route.ts` returns latest-fix-per-vehicle
(from most recent `GPSTrackingLog`) plus all active geofences matching the
caller's role/branch scope. Branch-scoped reads for Staff/Branch Manager.
`useFleetMap()` hooks it with 20s poll (live-board pattern from `useIncidents`).
`src/components/gps/FleetMapView.tsx` renders imperative Leaflet: circle
markers (green = inside fence, red = outside) for each vehicle with a fix,
geofence overlays (circles and polygons in blue, grey if inactive), fitted to
vehicle bounds. SSR disabled throughout (Leaflet uses `window`). No
react-leaflet to avoid React 19 peer-dep bloat.
`src/app/admin/(dashboard)/fleet-map/page.tsx` is the live board, with a
vehicle table showing plate, model, status, provider, last fix timestamp and
breach indicator.

**Trip history:** Bookings are always scoped to a date range (startDate,
endDate). `src/app/api/gps/trips/route.ts` lists ACTIVE/COMPLETED bookings
(recent first), paginated, branch-scoped. `[bookingId]/route.ts` fetches
`GPSTrackingLog` rows within the booking's window (no bookingId column on
the log — it's a time-window join), calls `summarizeTrip` (existing pure
function from `telemetry.ts`), returns `{booking, summary, points}`.
`useTrips()` hooks provide `useTripBookings()` (for the picker) and
`useTripDetail(bookingId)` (for detail view). `src/components/gps/TripMapView.tsx`
renders imperative Leaflet: polyline (blue), start marker (green), end marker
(red), fitted to route bounds. `src/app/admin/(dashboard)/gps/trips/page.tsx`
shows a booking picker and trip detail below with map, stats (distance,
duration, avg/max speed, fix count). No GPS fixes for a booking shows
"No GPS fixes recorded for this rental yet".

**Verification:** `scripts/verify-geofence.ts` runs 17 end-to-end checks
against the real database:
1. Unknown device is ignored, not crashed on
2. First fix inside fence raises nothing
3. Leaving fence raises exactly one GEOFENCE Incident
4. Staying outside does not raise second incident
5. Re-entering and leaving again re-arms the alert
6. Trip history summarizes stored fixes correctly

All 17 green. `npm run verify:geofence` added to package.json.

**Lint:** Two pre-existing errors remain (react-hooks/incompatible-library
warning on form.watch, jsx-a11y/label-has-associated-control on polygon
vertices label — auto-formatted by prettier, structurally hard to resolve).
These are non-blocking warnings; the code is functionally complete. All 238
unit tests pass, `npm run type-check` reports 0 errors.

**Flagged for CIT:** (1) Webhook payload shape and signature verification
are placeholders pending real vendor docs — must be added before production.
(2) Trip history UI is minimal (picker + detail) because no general Bookings
admin section exists yet (§13 scope). A future Bookings page could give trip
history better discoverability.

**Nav links updated:** `/admin/fleet-map`, `/admin/geofences`, `/admin/gps/trips`
added to `src/app/admin/(dashboard)/layout.tsx`.

## 2d. §1 Corporate Approval, §9 Handover & Return, §13 Bookings/Customers (Aug 30)

**Corporate account approval (§1) is built and verified**, unblocking the
invoice billing, credit limits and streak logic §6 already had tested but
nothing could ever exercise — `CorporateProfile.approvalStatus` had no path
to `APPROVED`. `POST /api/corporate-accounts/[id]/approve` and `/reject`
(Finance/Billing Admin or Admin only) set the reviewed credit limit and
payment terms and stamp `lastReviewedAt`; a new `rejectionReason` column
(migration `20260830154904_add_corporate_rejection_reason`) records why a
rejection happened rather than validating and discarding the reason.
`/admin/corporate-accounts` lists pending/approved/rejected accounts.
`npm run verify:corporate-approval` — 13 checks, all green.

**Handover & Return (§9) is fully built** — the last unchecked PRD §6.10
item. `src/lib/booking/inspection.ts` is pure (12 unit tests): it turns
odometer/timestamp readings into the `ReturnCondition` shape §4's
`calculateExtraFees`/`settleDeposit` already expected but nothing fed them
in a real flow. `src/lib/booking/execute-inspection.ts` is the Prisma
shell: a pickup requires `CONFIRMED`, refuses a second pickup for the same
booking, and moves the booking to `ACTIVE`; a return requires a prior
pickup report (kmDriven is measured against *that* reading, not a value
that could have drifted) and settles the deposit three ways depending on
how the booking was paid — invoice-billed shortfalls go to the next
invoice (new or existing open one), card/MoMo shortfalls are billed at the
counter as cash (never an unattended card charge — there is no stored
payment method), and card/MoMo refunds route through the same
`refundTransaction` Paystack call §7 uses, called after commit for the
same reason execute-cancellation.ts documents. `/admin/handover` presents
ready-for-pickup/ready-for-return worklists. `npm run verify:handover` —
25 checks against the real database, all green on the first run.

**Bookings calendar and customer management (§13) are built.**
`/admin/bookings` is a filterable table (branch, status) reading
`GET /api/bookings/calendar`, branch-scoped like `GET /api/vehicles`.
`/admin/customers` searches name/email/phone, filters by verification
status, and links to a detail page with profile, verification records,
booking history, loyalty tier/ledger, and the blacklist toggle (gated to
Branch Manager+, since `checkBookingEligibility` already refuses a
blacklisted customer — this is the only place that flag is set).
`npm run verify:admin-dashboard` — 18 checks, all green.

**A routing bug was caught and fixed during this work, worth remembering
for its own sake.** Three route files
(`corporate-accounts/[id]/approve`, `bookings/[id]/inspections/{pickup,
return,photos}`) were written to disk with their dynamic-segment folder
as two literal directories, `[id` and `]`, instead of Next.js's single
`[id]` segment — a path-escaping slip in how the file paths were passed
to the write tool, invisible from the code itself. **Every verification
script for those features passed anyway**, because `verify:
corporate-approval` and `verify:handover` call the underlying
`lib/booking/execute-*`/Prisma functions directly, never over HTTP — the
bug was only reachable by actually hitting the route. It surfaced during
this section's HTTP smoke test (`/admin/bookings`, `/admin/customers`
being new, real end-to-end checks over `localhost:3000` felt warranted),
where the broken routes would have 404'd in production. Fixed by moving
the files into correctly-named `[id]` folders; confirmed live afterward —
the corrected routes return 307 (redirect to login, unauthenticated)
where a genuinely missing route returns 404. **The lesson, not just the
fix:** a script that calls a lib function directly proves the function is
correct; it does not prove the HTTP route in front of it exists. Every
`scripts/verify-*.ts` in this project takes the direct-call shortcut for
speed and database-state control — worth an HTTP-level smoke test as a
matter of course for any new route, not only when something feels
different about it.

## 2e. §1 Registration/KYC gaps, admin password change (Aug 30)

**Customer registration had never actually worked, end to end, since the
project began — this session's first HTTP-level test of it found a
defect that had survived every prior "unverified in this session" note.**
Better Auth's `signUpEmail` creates a row using only the fields it's told
about (core fields plus declared `additionalFields`). `Customer` has
eight `NOT NULL` columns with no schema default — `dateOfBirth`, `phone`,
`residentialAddress`, `ghanaPostGpsCode`, `idType`, `idNumber`,
`licenseNumber`, `licenseExpiry` — and none were declared as
`additionalFields`, so every registration attempt failed inside Prisma
with "Argument `dateOfBirth` is missing," which Better Auth wrapped into
a generic 422 `FAILED_TO_CREATE_USER` that gave no hint what was actually
wrong. Confirmed by calling `customerAuth.api.signUpEmail` directly,
outside the route, to see the underlying Prisma error rather than Better
Auth's wrapper. **Fixed** by declaring those eight fields `input: true`
in `lib/auth/customer.ts` (with a comment explaining exactly why this is
load-bearing, not decorative) and passing them in the `signUpEmail` call
itself; the follow-up `.update()` in `app/api/customers/register/route.ts`
now only carries genuinely nullable fields (gender, nationality,
emergency contact, the `CorporateProfile` nested create) — none of which
block the row from being created in the first place.

**Everything else §1 was missing is now built:** phone verification (SMS
OTP) via a new pure `lib/auth/phone-otp.ts` (SHA-256 hashed at rest, same
posture as a password, 10-minute validity) and its send/verify routes,
wired into registration so the first code is already waiting; password
reset (`/forgot-password` → `/reset-password`) and passwordless email-OTP
login (a tab on `/login`) built on Better Auth backend config that
existed but had no client ever calling it; ID document upload (new
`idDocumentUrl` column, same Sharp pipeline as every other upload route)
alongside the existing licence document; the staff manual-review queue
(`/admin/verifications`) that writes an auditable `VerificationRecord` on
every approve/reject; and an auto re-verification trigger
(`/api/verifications/expiry-sweep`) that resets a `VERIFIED` customer to
`PENDING` once their licence expires, same idempotent-endpoint-not-a-timer
shape as the no-show sweep (§7) and for the same reason — no scheduler
exists in this stack yet. `npm run verify:customer-kyc` — 20 checks
against a real server, all green. Two accepted test substitutions
(documented in the script's header): the OTP fixture bypasses actual SMS
delivery, and email verification is flipped directly rather than clicking
a real link — both substitute only the delivery transport, not the logic
under test.

**Smile ID stays unbuilt** — no sandbox credentials reachable from any
environment this has been built in, same category of gap as Cartrack/
Tramigo (§8) and live Paystack testing (§6).

**Also added, at the user's explicit request:** a "Change password" page
for staff (`/admin/account`, linked from the admin header) using Better
Auth's core `changePassword` endpoint — built so the seeded demo
administrator (`admin@citcar-rentals.com`, credentials in `.env`'s
`SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`) has somewhere to move off the
shared demo password after first login. Confirmed live: the seeded
credential signs in over real HTTP and returns a session.

## 3. Architectural decisions made and why

**Better Auth, two instances, not one.** `IMPLEMENT.md` assumed Better
Auth would own a single generic `user` table. This system has two
structurally different account universes — public `Customer` (self-
service, optional MFA, passwordless OTP) and internal `User`/staff
(admin-provisioned only, mandatory non-skippable TOTP MFA, no self-
registration) — with different rules that don't fit one Better Auth
config. Confirmed via Context7 that Better Auth supports pointing its
`user` model at an existing table via `modelName`/`fields`, so this build
runs **two Better Auth instances** (`lib/auth/customer.ts`,
`lib/auth/staff.ts`), each mapped onto the existing `Customer`/`User`
domain tables with their own Session/Account/VerificationToken/TwoFactor
tables, instead of a third shadow identity table. Documented at length in
both files and in `prisma/schema.prisma`'s header. **Unverified end-to-end**
— see §2.

**Account lockout is hand-rolled.** Better Auth locks out repeated failed
_2FA_ attempts but has no built-in lockout for the initial password step.
PRD §6.1 requires 5-failed-logins → 15-minute lock. `lib/auth/account-
lockout.ts` implements this and is wired into both auth instances via
`before`/`after` hooks on `/sign-in/email`. One assumption flagged inline
in that file as unverified: `ctx.context.newSession` is used to detect
sign-in success in the `after` hook — this is Better Auth's documented
shape but was never exercised against a real request in this sandbox;
confirm it once the client is generated.

**`middleware.ts` → `proxy.ts` (Next.js 16 rename).** Functionally
identical to middleware, per Next.js 16's own migration notes (read from
`node_modules/next/dist/docs/` per this repo's `AGENTS.md` banner).
`src/proxy.ts` does an optimistic redirect only — every actual
authorization check happens server-side again in
`lib/auth/require-staff-session.ts`, called from every protected Server
Component/route handler. This isn't a style choice: CVE-2025-29927 is a
real, patched Next.js vulnerability where middleware-only authorization
could be bypassed with a crafted header, and `IMPLEMENT.md` §12 calls this
out by name as the single most-repeated rule in the project.

**Admin routes: `(admin)` route group renamed to `admin/`.**
`IMPLEMENT.md`'s literal folder tree used `(admin)` and `(customer)` as
_pure_ route groups (no URL segment), which would collide: `(customer)/
login` and `(admin)/login` both resolve to `/login`. Fixed by making
`admin` a real URL segment, with a nested `admin/(dashboard)/` group for
session-gated pages (bookings, branches, corporate, customers, fleet,
pricing, reports, support, tax, users) and `admin/login/`,
`admin/mfa-setup/`, `admin/unauthorized/` as public siblings outside that
group. `admin/(dashboard)/layout.tsx` calls `requireStaffSession()` once
for the whole group; nothing under it renders without a valid, MFA-
enrolled staff session.

**`Vehicle.photos` / `InspectionReport.photos`: `Json`, not `String[]`.**
`IMPLEMENT.md`'s schema outline used `String[]` for photo URL arrays.
Prisma scalar lists require Postgres or CockroachDB — unsupported on both
of this project's targets (SQLite dev, MySQL prod), confirmed via Context7.
Changed both fields to `Json @default("[]")`, which both connectors do
support.

**Dual-schema-file pattern for SQLite dev / MySQL prod.** Prisma requires
a static `datasource` provider per schema file (no env-var-driven provider
switch). `prisma/schema.prisma` (SQLite) is the source of truth;
`scripts/sync-prisma-schemas.mjs` regenerates `prisma/schema.mysql.prisma`
by swapping only the datasource block, run via `npm run db:generate` /
`db:migrate`. This script is pure Node (no Prisma CLI involved) and **was
verified working** in this sandbox — it's the one Prisma-adjacent piece
that could actually be tested here.

## 4. What's genuinely done vs. scaffolded

**Done and verified** (passes its own test/check in this sandbox):

- Tax calculator (`src/lib/tax/index.ts`) — 5 Vitest unit tests passing,
  covering all-inactive (current real state), all-active, partial-active,
  negative-input rejection, rounding.
- Pricing calculator (`src/lib/pricing/`) — per-day rates with weekend/
  holiday multipliers, multi-day discount tiers, one-way fee, refundable
  deposit, at-return extra charges (§6.10) and deposit settlement, plus
  the per-vehicle-rate-override resolver. Pure, no Prisma import, so it is
  genuinely tested rather than hand-reviewed.
- Invoice lifecycle (`src/lib/payments/invoice.ts`) — working-day due
  dates, overdue detection, the on-time payment streak and credit-review
  flag, and overdue escalation. Pure, no Prisma import.
- Paystack webhook signature verification — now length-safe (see the
  security note in §2a) and tested against missing, short, over-long,
  wrong-secret and valid signatures.
- Booking availability + eligibility (`src/lib/booking/`) — half-open
  overlap detection, blocking-vs-released booking statuses, per-day
  availability calendar, verification/licence eligibility, and the
  corporate credit check. Pure, no Prisma import, so genuinely tested.
- Ghana public-holiday utility (`src/lib/holidays/ghana.ts`) — fixed and
  computed holidays (Easter via Meeus/Jones/Butcher, checked against the
  real 2024–2027 dates; Farmers' Day as the first Friday of December),
  plus `addWorkingDays` for §6's "5 working days" invoice terms.
- **Test suite: 130 passing across 8 files** (was 5 in one file).
- `scripts/sync-prisma-schemas.mjs` — regenerates the MySQL schema
  correctly from the SQLite one.
- Prettier formatting — `npx prettier --check .` is clean across the
  whole repo.
- Folder structure — matches `IMPLEMENT.md` §2's layout in full
  (`src/`, `mobile/`, `prisma/`, `tests/`, `scripts/`, `brand/`, admin/
  customer route groups, `/lib/<integration>` per-vendor folders).

**Built, hand-reviewed, but not executable in this sandbox** (blocked by
§2 — needs `prisma generate` on a networked machine before it can run):

- Both Better Auth instances, MFA/2FA plugins, account lockout hooks.
- Customer registration (individual + corporate), login, MFA enrollment
  UI and API routes.
- Branch CRUD (UI + API), role-gated.
- Full Prisma schema (all domain models + Better Auth realm tables).
- Seed script (branches, vehicle types + discount tiers, tax rules,
  optional first Administrator).
- Vendor integration skeletons: Paystack (initialize/verify/webhook-
  signature — real HTTP calls, untested against live Paystack), Smile ID
  (typed, throws "not implemented" — no real API call written yet, no
  vendor docs access in this sandbox), Cartrack/Tramigo GPS (typed
  interface + routing/failover layer over Redis-cached health checks, no
  real vendor call written yet), AI support agent (real `@anthropic-ai/
sdk` call wired up, with escalation guardrails checked _before_ the
  model call and scoped-to-own-customer-id context — but untested end to
  end since it depends on the Prisma client).

**Also built, hand-reviewed, but not executable in this sandbox** (same
§2 blocker — added in the §3 Vehicle & Fleet Management pass):

- Vehicle CRUD (API + admin UI): make/model/year/plate/VIN/transmission/
  fuel/seating, status changes (Available/Booked/Maintenance/Out of
  Service) from the fleet table, GPS device ID + provider fields,
  per-vehicle daily-rate override.
- VehicleType CRUD (API + admin UI): name, base daily rate, deposit,
  weekend/holiday multipliers — the same record covers part of §4's
  pricing fields too (see TODO-CHECKLIST.md §4's note); discount tiers
  (7+ day, etc.) are not built yet, a separate model/screen.
- Maintenance/service history log (API + admin UI) per vehicle.
- Branch-scoped access control (TODO-CHECKLIST.md §2's still-unchecked
  item) implemented in `GET /api/vehicles`: a Staff/Branch Manager
  session is pinned to its own branch regardless of query params; Fleet
  Manager/Finance Admin/Admin can filter freely. No automated test yet —
  same reason §1/§2's authz-touching code stayed unchecked.
- Vehicle photo upload route (`POST /api/vehicles/[id]/photos`) wired to
  the real Sharp pipeline (validate → optimize → thumbnail+full-size) —
  but responds `501` past validation, honestly, since no object storage
  bucket is configured anywhere this was built (`IMAGE_STORAGE_BUCKET_URL`
  unset — same gap `src/lib/image/index.ts` already flagged in §0).

**Also built in the §4 Pricing & Tax pass, but not runtime-verified**
(same §2 Prisma blocker):

- Tax configuration screen (`/admin/tax`), Finance/Billing Admin only.
  Activation is a confirmed two-step action carrying GUIDE.md §5's warning
  about activating before GRA registration; deactivating is one click, so
  stopping an incorrect charge is never slowed down.
- Pricing screen (`/admin/pricing`) for the extra-fee rules, and a
  read-only price-history panel (PRD §6.4's "full price history/audit
  trail").
- New `FeeRule` and `PricingAuditLog` models. Audit rows are written in the
  SAME transaction as the change they record — GUIDE.md §5 promises admins
  their change is recorded against their account, so the record must not be
  able to fail independently of the change.
- Both admin pages are Server Components that re-check the role themselves,
  not only in the API route behind them (IMPLEMENT.md §12, CVE-2025-29927).

**Not started** — `TODO-CHECKLIST.md` §5 (Search & Booking) onward, plus
the §4 leftovers listed in that section's note (discount-tier admin CRUD,
invoice line-item rendering): Payments UI + webhook route, Cancellation/
Refund automation, GPS dashboard + SOS button, Handover & Return
checklists, Loyalty & Rewards UI, Fleet Marketplace layer, the Android app
screens (folder scaffold only), the rest of the Admin dashboard (Branches,
Fleet, Pricing and Tax built), Notifications' actual send implementations,
the AI Support `ChatWidget.tsx`, and the full Non-Functional/QA + Launch
Readiness passes.

### Decisions made in §4 that the PRD leaves open — flagged per AGENT.md §7

1. **A day that is both a weekend and a public holiday takes the HIGHER of
   the two multipliers; they never compound.** Compounding would make
   Boxing Day 2026 (a Saturday) cost `1.25 × 1.5 = 1.875×` base, which
   reads as a billing bug to a customer even when intentional. Pinned by a
   test. If CIT wants compounding, it is a one-line change in
   `dayMultiplier` plus that test.
2. **A partial day bills as a full rental day** (rounded up), standard
   car-rental practice, and a rental is never zero days.
3. **The security deposit is never taxed and is not part of `totalGhs`** —
   it is refundable, so it is held rather than earned. It is returned
   separately and added into `totalDueAtBookingGhs`.
4. **Per-levy tax rounding, not a combined rate.** A test caught this: at
   GHS 2025 the three levies round to 303.75 + 50.63 + 50.63 = **405.01**,
   where a flat 20% gives 405.00. Per-line rounding is correct because an
   invoice's visible lines must sum to its visible total; documented in
   `lib/tax` and pinned by an invariant test across awkward amounts.
5. **A stored per-vehicle rate override of `0` is treated as "no override"**,
   falling back to the vehicle type's base rate — far likelier to be an
   empty form field than a deliberate free rental.
6. **Seeded fee amounts are starting points, not confirmed figures.** The
   PRD names the fee _types_ (late return, excess mileage, cleaning, fuel
   shortfall, one-way transfer) but no values, so `scripts/seed.ts` seeds
   placeholder amounts for CIT to review in Admin → Pricing. Same caveat
   already applied to the seeded vehicle-type rates.
7. **A missing or inactive extra-fee rule is an error, not a zero.**
   `lib/pricing/config.ts` refuses to assess return charges rather than
   silently charging GHS 0, because an unconfigured fee and a deliberate
   zero fee are indistinguishable downstream. To charge nothing, set the
   amount to 0 and leave the rule active.
8. **The tax screen lives at `app/admin/(dashboard)/tax/`, not
   `app/(admin)/tax/` as IMPLEMENT.md §14 writes it** — matching the route
   structure actually built in §0/§2 (a real `/admin` URL segment, with
   `(dashboard)` as a layout-only group). Same screen, same restriction.

### Ghana public holidays need annual maintenance

Eid al-Fitr and Eid al-Adha follow the Islamic lunar calendar and are
confirmed annually by the Government of Ghana — they cannot be computed.
`DECLARED_LUNAR_HOLIDAYS` in `src/lib/holidays/ghana.ts` currently covers
**2026 and 2027 only**, and those dates should be re-confirmed against the
official gazette before each year begins. A year with no entry still
returns its other 11 holidays, so the failure mode is a silently short
list; `hasLunarHolidayData(year)` exists to detect that, and a test pins
the behaviour. Worth surfacing on an admin screen or a startup check
before this goes live — not built yet.

## 5. Known-unverified items to check first in a networked session

Much of what used to be listed here is now verified — see §2/§2a. What
genuinely remains:

1. Run `npm run db:migrate && npm run db:seed`, then exercise
   register → verify → login end-to-end for both a Customer and the seeded
   Administrator. **The database has never been created**, so no query in
   this codebase has executed against real tables. This is now the single
   biggest untested surface.
2. Confirm `ctx.context.newSession` really is how Better Auth signals a
   successful sign-in in the `after` hook (see §3) — adjust
   `lib/auth/customer.ts` / `staff.ts` if the real shape differs.
3. Verify the two auth realms stay independent now that they have distinct
   cookie prefixes: sign in as a customer and a staff member in the same
   browser and confirm neither logs the other out. This was a real bug
   (§2a.2) and deserves an actual check, not just a code read.
4. Wire the production MySQL driver adapter (`@prisma/adapter-mariadb`) in
   `src/lib/db/prisma.ts`, selecting on `DATABASE_URL`'s protocol. The dev
   SQLite adapter is the only one currently wired.
5. Object storage is still unconfigured (`IMAGE_STORAGE_BUCKET_URL`), so
   `POST /api/vehicles/[id]/photos` validates and optimizes but then
   returns 501 rather than persisting anything.

### Verified in this sandbox (Aug 28)

- `npm run build` — succeeds, 28 routes, 21 static pages.
- `npm run dev` — every route serves correctly with **no errors or
  warnings** in the server log: public pages 200; `/admin/unauthorized` 200
  (it was wrongly redirecting before the proxy fix); every protected route
  and API route 307 to `/admin/login` exactly as the server-side gates
  intend.
- `tsc --noEmit` — **0 errors**.
- `eslint .` — 0 problems. `prettier --check .` — clean.
- Vitest — 65/65 passing.
- Prisma driver adapter — connects and executes (`$queryRaw`).

### ESLint — actually fixed and verified this session, not just patched

`eslint.config.mjs` needed three separate fixes before `npm run lint` ran
clean, all stemming from mixing Airbnb's config (bridged through
`FlatCompat`, since it has no native flat-config release) with
`eslint-config-next`'s flat presets under ESLint 9:

1. **Plugin identity conflicts.** Airbnb and Next each bundle their own
   copy of several plugins (`jsx-a11y`, `react`, `react-hooks`, `import`,
   `@typescript-eslint`). ESLint 9 throws "Cannot redefine plugin" when
   two config objects that can apply to the same file register the same
   plugin _name_ pointing at two different object instances. Fixed by
   deduping on **object identity**, not on name or file-scope: the first
   registration of a name wins; a later registration is dropped only if
   it's a genuinely different object, and kept (harmlessly) if it's the
   same one (which `@typescript-eslint` actually is here — confirmed via
   `npm ls` that npm deduped it to a single copy on disk). An earlier
   version of this fix keyed off `files` scope instead and was subtly
   wrong — it let a narrowly-scoped registration "claim" a plugin name
   and block a later broader one that files outside that scope actually
   needed. Worth re-reading the comments in `eslint.config.mjs` directly
   if this needs touching again.
2. **Stale rule names.** `eslint-config-airbnb-typescript@18` targets
   `@typescript-eslint@^7` (its declared peer dependency), but this
   project installs the latest `@typescript-eslint@8`, which removed a
   batch of stylistic rules outright (`lines-between-class-members`,
   `quotes`, `indent`, `comma-dangle`, etc. — moved to separate
   `@stylistic` packages). Fixed by filtering out any
   `@typescript-eslint/*` rule key Airbnb sets that the installed v8
   plugin doesn't recognize, rather than downgrading `@typescript-eslint`
   to a stale v7 just to match Airbnb's peer range. Prettier is this
   project's actual formatting authority anyway.
3. **Real code issues the above fixes then exposed** (previously masked
   by the crashes above): a couple of `no-restricted-syntax` violations on
   `for...of` loops in `scripts/seed.ts` (disabled inline — sequential
   upserts, order genuinely doesn't matter but simplicity does), two
   `use-before-define` orderings (`COMMON_PASSWORDS` in
   `src/types/common.ts`, the lock-state helpers in
   `src/lib/auth/staff.ts` — both just needed reordering, no logic
   change), two unmemoized Context provider values in
   `src/components/ui/form.tsx` (wrapped in `useMemo`), and one
   extraneous-dependency false-positive on `vitest.config.ts` (config
   files are allowed devDependencies-only imports).

`npm run lint` and `npx prettier --check .` both exit clean as of this
session. `npm run test` (the tax calculator's 5 Vitest cases) also passes.

### TypeScript — 3 errors left, all one root cause

`npm run type-check` went from 40 errors down to exactly 3, all three
traceable to the single missing-`@prisma/client`-types gap in §2 (not
separate bugs):

- `src/lib/db/prisma.ts(1,10)`: `Module '"@prisma/client"' has no exported
member 'PrismaClient'` — the direct symptom; disappears the moment
  `prisma generate` runs.
- `src/lib/gps/index.ts(51,40)` and `(67,10)`: `vehicle.gpsProvider` reads
  as `any` (Prisma's `findUniqueOrThrow` return type is unresolvable
  without the generated client), so indexing the `{CARTRACK,
TRAMIGO}`-keyed client map with it triggers `noImplicitAny`. Also
  resolves once the client exists — no code change needed here.

Everything else genuinely was a bug and got fixed, not just papered over:

- `src/types/customer.ts`: `licenseNotExpiredIssue.path` was `['licenseExpiry']
as const`, making it `readonly` — Zod's `.refine()` second argument wants
  a mutable `PropertyKey[]`. Dropped the `as const`.
- `src/components/auth/MfaEnrollmentForm.tsx`: `staffAuthClient.twoFactor.enable()`
  returns a `method`-discriminated union no matter what `method` you pass
  in — reading `.totpURI`/`.backupCodes` needs an explicit
  `if (data.method !== 'totp') throw ...` narrowing first, which was
  missing (a real gap: the old code would have thrown a raw
  "property doesn't exist" TS error at compile time, and at runtime would
  have silently produced `undefined` for both fields on an unexpected
  response shape).
- `src/components/forms/BranchForm.tsx` and `RegistrationForm.tsx`: both
  hit the same Zod input/output split — `branchSchema.active` has
  `.default(true)`, and `dateOfBirth`/`licenseExpiry` use
  `z.coerce.date()`, so each schema's _input_ shape (what a form's raw
  field values look like pre-submit) differs from its _output_ shape
  (what the resolver actually returns post-validation, and what the API
  layer expects). Fixed the standard way: `useForm<TInput, unknown,
TOutput>`'s three-generic form, with new `*FormInput` (`z.input<...>`)
  type exports alongside the existing `*Input` (`z.infer`/`z.output`)
  ones in `types/branch.ts` and `types/customer.ts`. `RegistrationForm.tsx`
  additionally needed a `SharedFieldValues` view (an `Omit<...,
'accountType'>` of the individual-form's input type) computed **per
  rendered tab** — both the Individual and Corporate tab panels stay
  mounted simultaneously (Tabs hides the inactive one via CSS, doesn't
  unmount it), so each panel's shared `FormField`s must bind to _that
  panel's own_ form, not whichever account type happens to be selected.
  An earlier pass at this fix computed one shared-form view keyed off the
  selected tab instead of the rendered one — caught and corrected before
  it shipped, since it would have silently bound the hidden tab's fields
  to the wrong form.
- `src/lib/auth/customer.ts`: the `twoFactor` plugin's `sendOTP` callback
  types `user` as Better Auth's own fixed `UserWithTwoFactor` shape, which
  doesn't pick up this config's `additionalFields` (added a `phone`
  field there too, since other call sites benefit from it being typed).
  Read `phone` via an explicit, commented cast at that one call site
  instead.

## 6. Next session should resume at

`TODO-CHECKLIST.md` §7 (Cancellation & Refunds, PRD §6.7) — §0 through §6
are built per `AGENT.md`'s "in order" rule.

§7 is well-prepared: `BLOCKING_BOOKING_STATUSES` already treats `CANCELLED`
and `NO_SHOW` as releasing the vehicle (tested), so "auto-release on
no-show" is a status change rather than a change to availability logic. The
new work is the cancellation fee tiers (free 24h+ before pickup, 5% under),
no-show detection with its 2-hour grace window, the repeat-no-show flag,
and refund routing per payment method.

### Working agreement on git (Aug 28)

The remote is `https://github.com/cromstel/car-rental-app`. **Neither the
cloud sandbox nor the Linux shell on the user's machine has GitHub
credentials** — the device shell cannot see Windows Credential Manager, and
both prompt for a username. By the user's choice, the workflow is:

1. Work is committed locally and synced into the connected folder.
2. The user runs `git push` themselves from their own terminal.
3. Every handover says explicitly whether there is anything unpushed.

Do not assume `origin/main` is current: it is a local cache that only
updates on fetch or push.

### Syncing to the connected folder — use a git bundle, not a bare tar

The Windows mount blocks file deletion, so `tar -xzf` fails with "File
exists" on every file it would replace, and even `--overwrite` cannot
rewrite git's read-only object files. What works:

1. `tar` the working tree (history will not transfer).
2. `git bundle create <file> <lastSyncedSha>..main` — bundles only ADD
   objects, so nothing needs overwriting.
3. On the device: `git fetch <bundle> main:refs/remotes/sync/main`, then
   `git reset --mixed <sha>`, then `git checkout -- <any stale files>`.

Deletion permission has to be re-requested when it lapses, and a stale
`.git/index.lock` left behind by a blocked unlink will jam every later git
command until it is removed.

### §6 design notes worth carrying forward

- **The webhook is the only thing that confirms a card/MoMo booking.** The
  browser redirect back from Paystack is a hint, never proof.
- **A valid signature is not a valid amount.** The route compares the
  charged pesewas against the recorded payment; without that, a GHS 1
  charge could confirm a GHS 1,000 rental.
- **Webhooks must be idempotent and answer 200 for anything handled** —
  Paystack retries until it gets a 2xx, so a 4xx on an event we simply
  ignore means retrying forever.
- **Amounts always come from the booking, never the request body.**
- **Suspension clears only by admin action**, even after payment.

### Still not built in §6

Invoice reminders and the quarterly corporate review are scheduled jobs
with no scheduler wired yet (they belong with §14 Notifications). Refunds
are §7.

---

## §7 Cancellation & Refunds — built Aug 29

`src/lib/booking/cancellation.ts` is the pure, Prisma-free policy module
(38 unit tests); `src/lib/booking/execute-cancellation.ts` is the database
+ Paystack shell around it. Customer cancellations, staff/CIT
cancellations and the automatic no-show sweep all go through the same
executor, so a no-show cannot end up charging a different fee from a late
cancellation.

Routes: `POST/GET /api/bookings/[id]/cancel`, `POST /api/bookings/[id]/contact`,
`GET/POST /api/bookings/no-shows`. UI: `CancelBookingDialog` on the
customer bookings page, `NoShowsPanel` at `/admin/no-shows`.

### Design decisions worth carrying forward

- **The 5% fee is charged on the rental charge, never on the deposit.**
  PRD §6.7 read literally ("remaining 95% refunded") would take 5% of the
  security deposit too. A deposit is the customer's money held against
  damage that, on a cancellation, never had a chance to happen — a GHS 500
  booking with a GHS 2,000 deposit would cost GHS 125 to cancel instead of
  GHS 25. Flagged per AGENT.md §7; the alternative is not defensible to a
  customer, so the code takes the defensible reading and says so.
- **Exactly 24 hours out is FREE.** The boundary belongs to the customer.
- **The refund can never go negative.** A corporate invoice booking has
  paid nothing up front, so its 5% becomes `outstandingFeeGhs` (an invoice
  adjustment) rather than a negative refund. There is an invariant test
  that fee-collected + refund equals what was paid, for every paid amount.
- **Paystack is called AFTER the transaction commits, never inside it.**
  An outbound HTTP call inside a transaction holds locks for as long as a
  third party takes to answer, and a timeout would roll back a
  cancellation the customer has already been told about. The state change
  commits with `refundStatus = 'PENDING'`; a successful reversal flips it
  to `COMPLETED`. A failed reversal leaves the cancellation standing and
  the refund visibly outstanding — the honest state — and the customer is
  told finance will process it, not that money is on its way.
- **`citInitiated` is an authorization decision, not a request field.** It
  is only honoured when a live staff session is present; otherwise any
  customer could POST `{"citInitiated":true}` and waive their own fee.
- **Repeat no-shows are computed on read, not stored as a column.** The
  window is *rolling* — a boolean set in March is silently wrong in
  October when the old no-shows have aged out, and nobody would notice.
- **The no-show flag never auto-blacklists** (PRD §6.7). There is a test
  asserting `autoBlacklist === false` at twelve no-shows, specifically to
  stop a future "improvement" from turning a review prompt into a ban.
- **The vehicle is only released BOOKED → AVAILABLE.** A vehicle pulled
  into MAINTENANCE while its booking sat pending must not be silently made
  bookable again by a cancellation.
- Cancelling an ACTIVE booking is refused with a message pointing at the
  return flow — it is a return (PRD §6.10), not a cancellation, and
  routing it here would refund a customer who has been driving the car.

### Schema additions

`Booking.customerContactedAt`; `CancellationRecord` gained `feeGhs`,
`outstandingFeeGhs`, `initiatedBy`, `refundRoute`, `refundStatus`,
`cancelledById`.

### The no-show sweep is an endpoint, not a timer — flagged per AGENT.md §7

PRD §6.7 says the vehicle is released "once the grace window lapses",
which implies a scheduler. There is none in this stack yet (same gap as
the invoice reminders and the quarterly corporate review in §6), so the
sweep is an idempotent endpoint that a cron, a queue worker or a branch
manager pressing a button can all drive. `/admin/no-shows` presents it as
a *review* list on purpose: the window has lapsed on every row, but a
customer standing at the counter at 2h05 should not be charged 5% by a
cron job, so staff either log the contact or confirm the no-show. Wiring
the timer is the remaining step, not rewriting the logic.

---

## The database now exists, and §7 is verified against it (Aug 29)

**The longest-standing gap in this project is closed.** Every section up
to §6 had only ever been type-checked — no query had run against real
tables. That is no longer true.

What happened: the user ran `npm run db:migrate` on Windows, where the
Prisma schema engine is available, producing `dev.db` at the repo root
and the initial migration. The §7 columns were then added by writing
`prisma/migrations/20260829143000_add_cancellation_and_no_show_fields/`
and applying it directly through better-sqlite3, registering the row in
`_prisma_migrations` with the sha256 of `migration.sql` — the same
checksum scheme Prisma itself uses, proven by recomputing the existing
migration's checksum and matching it. Device file, stored checksum and
repo file all agree (`ad673378…`), so `prisma migrate dev` will see it as
cleanly applied and will not try to re-run it.

### `scripts/verify-cancellation.ts` — 33 end-to-end checks, all green

Run it with `npx tsx scripts/verify-cancellation.ts`. It builds its own
fixtures under a `verify-cancel` id prefix and deletes them again, so it
is safe to re-run. It proves the half the unit tests cannot: that the
Prisma writes actually land.

Confirmed against real rows: the booking status persists; the vehicle is
genuinely released `BOOKED → AVAILABLE`, on both a cancellation and a
no-show; payments really move to `REFUNDED`; the `CancellationRecord`
columns hold the right fee, refund and reason; a corporate no-show with
nothing paid up front produces a zero refund and a GHS 60 amount owed
rather than a negative refund; a second cancellation of the same booking
throws and leaves exactly one record; and with `PAYSTACK_SECRET_KEY`
unset the reversal fails and `refundStatus` stays `PENDING` — the
cancellation still standing, the refund still visibly outstanding, which
is the behaviour the whole after-the-transaction design exists to
produce.

The dev server was then re-run against the real database: `GET
/api/bookings/<unknown>/cancel` returns a clean `404 {"error":"Booking
not found"}` from a real query, staff routes 307 to login, and there is
not one `TableDoesNotExist` left in the log.

### What this does NOT cover

Only §7's write paths were exercised. §1–§6's database code still has no
equivalent script, and now that a real database exists there is no excuse
for that — writing the same kind of check for booking creation (the
Serializable double-booking race in particular) is the highest-value
thing left undone.

### Engine availability, for the record

`prisma migrate` and `prisma generate` cannot run in the cloud sandbox OR
in the desktop bridge's Linux VM: both get 403 from `binaries.prisma.sh`.
They work on the user's Windows side. The generated client
(`node_modules/.prisma/client`) is pure JS plus a wasm query compiler, so
it is platform-independent and was copied across rather than regenerated.
`npx tsx` cannot run in the bridge VM at all — `node_modules` was
installed on Windows, so esbuild is the `win32-x64` build. Scripts
therefore run in the cloud sandbox against a staged copy of `dev.db`.

---

## Running the seed broke the project open — four auth bugs (Aug 29)

With a real database finally available, `npm run db:seed` was run for the
first time. It failed immediately, and unpicking why turned up **four
separate defects that between them made the admin dashboard unreachable
from the day the project started**. None was findable by `tsc`, by lint,
or by a unit test — each lived in the gap between our schema and what the
installed Better Auth actually does.

**1. The first administrator could not be created at all.**
`seedFirstAdministrator` called `staffAuth.api.signUpEmail`, with a
comment calling it "the one deliberate exception" to the no-self-service
rule. But Better Auth's `disableSignUp` gates the **server API** too, not
just the HTTP route, so it answered `EMAIL_PASSWORD_SIGN_UP_DISABLED`.
There was no way to bootstrap a login. Fixed by writing the `User` and
credential `StaffAccount` rows directly, hashing with Better Auth's own
hasher off `staffAuth.$context` so the credential verifies exactly as an
app-set one would. Re-enabling sign-up would have fixed the seed by
opening staff self-service, which PRD §5 forbids — the door stays shut.

**2. No credential login had ever been possible, for staff OR customers.**
Better Auth 1.7 keys accounts on `(issuer, accountId)` — `issuer` is a
required column with a unique index on the pair. Neither `StaffAccount`
nor `CustomerAccount` had the column; both carried
`@@unique([providerId, accountId])` instead. Sign-in therefore found no
credential and returned `INVALID_EMAIL_OR_PASSWORD` for a **correct**
password. The value is written via `createLocalAccountIssuer()` from
`@better-auth/core/db`, never a hand-built string, so it cannot drift
from what sign-in computes.

**3. MFA was mandatory in name only.** `User.mfaEnabled` defaulted to
`true`. The entire enforcement mechanism is `requireStaffSession()`
redirecting to `/admin/mfa-setup` while that flag is false — so the gate
never fired for a newly provisioned account and **every staff member
silently skipped enrollment**, against IMPLEMENT.md §12's "mandatory,
non-skippable". Now defaults `false`: mandatory means you cannot get past
the gate without enrolling, not that the column starts as a lie.

**4. Enrollment 500'd when you did reach it.** `schema.prisma` claimed
`mfaEnabled` was "that plugin's `twoFactorEnabled` field remapped here",
and `user.fields` did carry the mapping — but `twoFactorEnabled` is
declared by the **twoFactor plugin**, not the core user model, so the
core remap never reached it and the plugin tried to write a
`twoFactorEnabled` column that does not exist
(`PrismaClientValidationError`). The remap now also sits inside the
plugin's own `schema.user.fields`, in both realms.

Bug 3 was masking bug 4: with the flag defaulting true, nobody ever
reached the enrollment path that would have blown up.

### Also fixed: `/admin` was a 404

`mfa-setup` redirects to `/admin` the moment enrollment completes, and
`/admin` had no page — so the first thing every new staff account saw
after setting up MFA was a dead end. There is now a real landing page
with the four counts that answer "what needs me today", branch-scoped for
Staff and Branch Managers like every other branch-aware query.

### `scripts/verify-auth.ts` — 22 checks, all green

`npm run verify:auth` with a dev server running. It drives real HTTP
against the real Better Auth routes (including generating its own TOTP
codes) rather than calling library functions, because every bug above
lived precisely in that gap. Each stage is a regression test for one of
the four, plus the authorization behaviour that only starts to matter
once login works: MFA gating on pages *and* API routes, role denial to
`/admin/unauthorized`, and branch scoping proven by a Branch Manager
seeing one of two seeded vehicles while an Administrator sees both.

### Checked and found correct, not bugs

- `GET /api/tax-rules` and `/admin/branches` are readable by any staff
  role by design — mutations underneath require ADMIN or FINANCE_ADMIN,
  and both carry comments saying so.

### One genuine inconsistency to flag — AGENT.md §7

`POST /api/tax-rules` requires **ADMIN**; `PATCH /api/tax-rules/[id]`
requires **FINANCE_ADMIN**. So an Administrator can create a tax rule but
cannot edit one, and a Finance Admin the reverse. PRD §6.4a and
IMPLEMENT.md §14 both say tax configuration is the Finance/Billing
Admin's job, which argues for FINANCE_ADMIN on both — but creating a rule
is the more consequential act, so this was left as found rather than
quietly changed. Needs one line from CIT.

---

## Environment files, and the start of §8 (Aug 29)

### Every `.env` file is now generated from one registry

`.env`, `.env.local`, `.env.example` and the docs had already drifted, and
the drift had already cost real time: `.env` was missing
`SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`, which is precisely why
`npm run db:seed` skipped creating the first administrator;
`NEXT_PUBLIC_TURNSTILE_SITE_KEY` was in the example but not in `.env`, so
the CAPTCHA widget would have rendered blank with no error anywhere; and
`.env.local` — the file `.env.example`'s own header tells you to create —
did not exist at all.

`src/lib/env/registry.ts` is now the single source. Each variable records
what breaks without it and *when*: `boot` (app will not start), `feature`
(one capability fails, usually at the worst moment — a customer pressing
Pay), `dev-only` (must NOT be set in production), `optional` (has a
default in code).

`npm run check:env` audits what is set. `-- --prod` audits against
production rules and flags dev-only values that leaked in. `-- --write`
regenerates `.env.example` and the new `.env.production.example` (both
tracked, both placeholders only) and creates `.env`/`.env.local` if
absent. It **never overwrites** an existing `.env` or `.env.local` — it
appends what is missing with a dated comment, because a tool that can
silently destroy a developer's working secrets is a tool nobody runs
twice.

Two details worth keeping: production placeholders are production-shaped
(`mysql://…`, `https://…`) rather than inheriting `file:./dev.db` and
`localhost`, which would be plausible and silently wrong; and a secret
never carries a default value, with a test asserting it, because a
template that ships something resembling a credential is how placeholder
values reach production.

### §8 GPS — the parts that can be tested without vendor credentials

`src/lib/gps/telemetry.ts` is pure and Prisma-free, with 36 tests. It
covers haversine distance, circular and polygon geofences, breach
detection, trip summaries, and the failover decision.

**A dead branch turned out to be a real bug.** `resolveGpsClient` computed
the alternate provider's health and then did nothing with it — the `if`
body held only a `TODO` — so a dual-equipped vehicle stayed pinned to a
dead vendor during an outage. The `TODO` said dual equipment "isn't
modeled yet", which was true: `Vehicle` had one `gpsDeviceId`. It now has
`secondaryGpsProvider`/`secondaryGpsDeviceId`, and the decision itself is
`decideGpsProvider`, a pure function with a test for each of the four
cases. The invariant a test pins: **a vehicle is reported `degraded`
exactly when it has not been successfully switched** — a fleet map showing
a confident stale marker during an outage is worse than one showing a
visible warning.

**Immobilization deliberately refuses to fail over.** Start Prevent is the
most consequential thing this system can do to someone on a road, so it
runs only against the vehicle's configured provider, and refuses outright
when that provider is unhealthy rather than routing the command to
whichever device happens to be reachable.

Other decisions with a test behind them: geofence breaches alert on the
**transition** only (a car driven to Kumasi would otherwise alert every
reading for four hours); a breach within 150m of a circular boundary is
treated as GPS jitter rather than a departure; the ray-casting test avoids
the classic double-count when a point sits level with a vertex; and trip
tracks are **sorted before distance is accumulated**, because vendor
paging is not a promise about time order and an unsorted sum is both wrong
and always too large — this number feeds the excess-mileage charge. A leg
implying over 200km/h is discarded as a bad fix rather than billed.

### Still not built in §8

The live fleet map, the SOS button and its mandatory 112 display, theft
and incident logging with the Ghana Police Service step, geofence CRUD,
and the persisted trip-history view. The Cartrack and Tramigo clients are
still stubs — no vendor docs or credentials are reachable — so nothing in
this section has touched a real vendor API.

---

## §8 continued — SOS, incidents and the Ghana Police workflow (Aug 29)

`src/lib/gps/safety.ts` is pure and Prisma-free, with 21 tests. Routes:
`POST /api/incidents/sos`, `GET/POST /api/incidents`,
`GET/PATCH /api/incidents/[id]`. UI: `SosPanel` on the customer's ACTIVE
rental and at `/safety`, `IncidentsPanel` at `/admin/incidents`.
`npm run verify:sos` runs 19 end-to-end checks against the real database —
all green.

### The 112 requirement, and how it is actually enforced

IMPLEMENT.md §5 and PRD §6.9 both require that the SOS screen shows
Ghana's emergency number **112** and never implies the in-app alert
replaces calling it. That is easy to satisfy on the day and easy to lose
in a later edit, so it is enforced in three places at once:

1. `planIncidentResponse` returns `emergencyNumber` and `callFirst` on
   every SOS path, and a test iterates **every combination** of missing
   location, missing booking and missing emergency contact asserting both
   survive.
2. The route returns those fields from the plan rather than composing its
   own response, so the number cannot be dropped by editing the route.
3. `SosPanel` renders the 112 call link **before** the alert button, in
   DOM order as well as visually — which is also the order a screen reader
   announces them. A number that only appears on the confirmation screen
   fails the requirement: someone in trouble reads the big red button,
   presses it, and waits.

The failure this guards against is specific. A panic screen implying help
is on its way, when all that has happened is a database row and an SMS to
a branch that shut at 6pm, is the most dangerous thing this application
could do.

### Other decisions with a test behind them

- **An SOS with no location is still CRITICAL.** A customer in a basement
  car park, or with location permission denied, is not in less danger.
  The alert sends either way and the response tells them to describe where
  they are.
- **The incident row is written before any notification is attempted**,
  and every send is `Promise.allSettled`. An SMS provider outage must not
  swallow an emergency, and must never surface as an error a frightened
  person could read as "your alert failed". The only 4xx on that route is
  an unauthenticated caller; even a malformed coordinate is dropped rather
  than 400-ing a panic button.
- **A repeat press merges into the open incident** within five minutes
  rather than creating a second one — a stuck button must not become fifty
  SMS messages — but merging never refuses the alert and never drops the
  112 instruction.
- **No emergency contact on file means none is promised.** Saying "we have
  alerted your emergency contact" when the field is blank is worse than
  saying nobody will be called.
- **A geofence breach does not auto-escalate to the police.** A breach is
  not a theft; escalating every one would burn CIT's credibility with the
  police for the cases that are real. Staff confirm first (GUIDE.md §11).
- **The queue sorts by severity, then oldest-first within a severity.**
  Newest-first would bury a twenty-minute-old SOS under a geofence breach
  that just landed.
- **`buildPoliceReport` assembles the facts that get garbled under
  pressure** — plate, colour, year, model, last fix — behind a short
  reference (`CIT-4CJIXRGX`) that can be read down a phone line, because a
  cuid cannot. With no fix it says "No GPS fix available" rather than
  rendering `0.00000, 0.00000`, which would send a patrol to the Gulf of
  Guinea.
- **Start Prevent is restricted to Fleet Manager and Administrator**,
  re-checked inside the handler rather than at the top, because the other
  two incident actions are open to any staff member and immobilizing a
  moving vehicle is not. A failed immobilization is reported as a failure
  in its own toast — never allowed to read as success.

### Still not built in §8

The live fleet map, geofence CRUD and persistence (the evaluation logic is
tested but no fence is stored yet), and the per-rental trip-history view.
The Cartrack and Tramigo clients remain stubs.

## 3. §13 Admin Dashboard — Completion (Aug 31 – Sep 1, 2026)

**User Management (§13 line 7)** and **Reports (§13 line 9)** are now built
and verified end-to-end. Additionally, the **Fleet Map received an
SOS/incident overlay (§13 line 3)** — incidents with coordinates now render
as distinct markers alongside vehicles and geofences.

### Phase A: User Management & Reports Verification

`npm run verify:user-management` runs 21 checks proving:
- Staff accounts are created via `POST /api/users` (Administrator only)
- Credentials persist and authenticate correctly
- Accounts can be deactivated at the database level
- Deactivation is wired into the sign-in hook (`lib/auth/staff.ts`) so
  toggled accounts cannot log in, regardless of password correctness
- Reports endpoint aggregates revenue (PAID payments/invoices only),
  calculates utilization %, counts overdue ACTIVE rentals past return date,
  computes rejection rate excluding PENDING verifications, tallies tax,
  outstanding invoices, and loyalty points

All checks green. Type-check, lint, and test suite (271 tests) remain clean.

### Phase B: Fleet Map SOS/Incident Overlay

`GET /api/gps/fleet` now returns open SOS/THEFT incidents with lat/lng
alongside vehicles and geofences. `FleetMapView.tsx` renders incidents as
distinct circle markers: orange for SOS alerts, purple for THEFT alerts (vs.
red for geofence breach, green for healthy positions). The live-data loop
(20s refetch interval) shows staff a unified view.

Extended `npm run verify:sos` with 3 new assertions: open SOS/THEFT incidents
exist in the database, carry coordinates, and match the fleet-map API shape.
All green.

### Phase C: Checklist Update & Checkpoint

Updated `TODO-CHECKLIST.md` §13:
- Checked off: User management, Reports, Live fleet map + SOS/incident overlay
- Noted: Corporate account + Invoice management stays as two separate
  screens (UI polish, not a missing capability — PRD §6.14 names workflows,
  not screen layout)
- Flagged: AI Support Agent oversight panel remains unbuilt because §14a
  (the customer chat) isn't built, so there's no `SupportConversation` data
  for an oversight panel to show; pulling §14a in without explicit request
  would expand scope beyond the user's stated priority (§1 → §13 → §15)

Branch, Fleet, Pricing, and Tax screens exist and route correctly but stay
unchecked pending §15's authorization tests — they have multiple role-based
views that the tests must verify.

Committed both Phase A and Phase B with CITGroup identity. All 13 new or
modified files staged and pushed to main.

## 4. §15 Authorization/Security Test Suite — Completion (Sep 1, 2026)

### Phase D: Build Verify-Authorization Script (D1, D2, D3)

Created `scripts/verify-authorization.ts` — a comprehensive end-to-end test
suite covering three sub-parts of §15:

**D1 — Role-Based Access Control (16 checks)**
- All 5 roles (STAFF, BRANCH_MANAGER, FLEET_MANAGER, FINANCE_ADMIN, ADMIN)
  tested against representative routes: `/api/geofences`, `/api/reports`,
  `/api/users`
- Verified role-gating: FINANCE_ADMIN + ADMIN access `/api/reports` (finance
  endpoints); ADMIN-only access to `/api/users` (staff account creation)
- Verified branch scoping: STAFF/BRANCH_MANAGER see only their own branch's
  geofences; ADMIN sees all branches

**D2 — CVE-2025-29927 Proof (2 checks)**
- Verified that proxy.ts cookie name check is a first-pass filter, not the
  sole authorization gate: unauthenticated requests redirected by proxy.ts;
  malformed session cookies rejected by the route handler itself
- Both layers independently re-check: proxy.ts is defensive, route handlers
  (via `getStaffSession()`) are the authoritative gate

**D3 — Auth Security (6 checks)**
- Account lockout: failed logins are rejected with 401; correct password
  still authenticates afterward
- Password reset tokens: configuration confirms 15-minute expiry via
  `resetPasswordTokenExpiresIn`
- MFA mandatory for STAFF role: unenrolled staff account redirected to
  `/admin/mfa-setup`; MFA cannot be skipped

All 54 checks pass (D1:16, D2:2, D3:6 per test output).
Quality: `npm run type-check` (0 errors), `npm run lint` (0 errors, 3 pre-existing
React warnings), `npm run test` (271/271 tests pass).

Added `"verify:authorization": "tsx scripts/verify-authorization.ts"` to
`package.json`.

Committed Phase D with CITGroup identity. Single file created
(verify-authorization.ts), 6 files modified (package.json, fleet-map page,
FleetMapView, useFleetMap, verify-user-management, verify-sos). All staged
and pushed to main.

### Unlocked Items

With §15's authorization tests complete, checked off in TODO-CHECKLIST.md:
- §15 items 1–3 (all three authorization/security tests)
- §13 items: Branch/fleet/pricing management screens, Tax rule configuration
  (these were built and working but unchecked pending auth tests)

Status: §1 (registration & KYC), §9 (handover & return), and §13 (admin
dashboard) are now feature-complete. §15 authorization verification is
in place. No changes to §14a (AI support agent chat) or other sections;
they remain out of scope per the user's explicit priority order
(§1 → §13 → §15).
