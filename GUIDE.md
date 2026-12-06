# Staff Onboarding Guide — CIT Car Rentals

> **Who this is for**: a new staff member or branch manager who needs to use
> the admin dashboard at `http://localhost:3030/admin`.
>
> **How this was written**: every navigation label, route, heading and role
> restriction below was read out of the running codebase — the `NAV_LINKS`
> array in `src/app/admin/(dashboard)/layout.tsx`, the page components under
> `src/app/admin/(dashboard)/`, and the `requireRole(...)` guards in
> `src/lib/auth/require-staff-session.ts` and the API routes behind each
> page. Where the code and the PRD disagree, the code wins here.

---

## 1. Signing in

| Step                    | Where                   |
| ----------------------- | ----------------------- |
| Staff sign-in           | `/admin/auth/login`     |
| MFA enrollment          | `/admin/auth/mfa-setup` |
| Wrong-role landing page | `/admin/unauthorized`   |
| Dashboard landing page  | `/admin`                |

`/admin` is a real dashboard, not a redirect — it shows the counts that
answer "what needs me today". If you land on `/admin` without a session you
are redirected to `/admin/auth/login`.

**MFA is mandatory for staff.** `requireStaffSession()` sends any staff
session without `twoFactorEnabled` to `/admin/auth/mfa-setup`, and that page
sends you back to `/admin` once enrollment completes. There is no way to skip
it. Customers have a separate realm at `/auth/login` where MFA is optional —
the two do not share sessions.

Your first administrator is created by the seed script. It signs in as
`SEED_ADMIN_EMAIL` (default `admin@cit-car-rentals.example`) with
`SEED_ADMIN_PASSWORD`.

## 2. What you see in the shell

The header shows your full name and role (underscores replaced by spaces,
e.g. `BRANCH MANAGER`). The nav bar under it is **flat and identical for
every role** — it is deliberately not filtered. A link you cannot use is
harmless, not a security gap: each page and its API routes re-check your
role and branch scope server-side, and you are redirected to
`/admin/unauthorized` if you are not allowed.

Your role is one of `STAFF`, `BRANCH_MANAGER`, `FLEET_MANAGER`,
`FINANCE_ADMIN`, `CUSTOMER_SUPPORT`, `ADMIN`. Your _department_
(`OPERATIONS`, `FLEET_MAINTENANCE`, `FINANCE_BILLING`, `CUSTOMER_SUPPORT`,
`IT_ENGINEERING`, `EXECUTIVE`) is organizational only and is never used for
access control.

**Branch scoping.** `STAFF` and `BRANCH_MANAGER` sessions are pinned to
their own branch — the API ignores any branch filter the client sends and
substitutes your `branchId`. `FLEET_MANAGER`, `FINANCE_ADMIN` and `ADMIN`
can filter by any branch or see all of them.

## 3. The navigation bar, in order

These are the exact labels and order you will see. Every one of them is a
working page.

| Label              | URL                         | Page heading              | Who can use it                                                                                                         |
| ------------------ | --------------------------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Bookings           | `/admin/bookings`           | Bookings                  | STAFF, BRANCH_MANAGER, FLEET_MANAGER, FINANCE_ADMIN, ADMIN                                                             |
| Customers          | `/admin/customers`          | Customers                 | STAFF, BRANCH_MANAGER, FLEET_MANAGER, FINANCE_ADMIN, ADMIN                                                             |
| Verifications      | `/admin/verifications`      | Identity Verification     | read: STAFF, BRANCH_MANAGER, FLEET_MANAGER, FINANCE_ADMIN, ADMIN · decide: STAFF, BRANCH_MANAGER, FLEET_MANAGER, ADMIN |
| Staff              | `/admin/users`              | Staff Accounts            | ADMIN only                                                                                                             |
| Reports            | `/admin/reports`            | Reports                   | FINANCE_ADMIN, ADMIN                                                                                                   |
| Branches           | `/admin/branches`           | Branches                  | ADMIN only                                                                                                             |
| Fleet              | `/admin/fleet`              | Fleet                     | read: STAFF, BRANCH_MANAGER, FLEET_MANAGER, FINANCE_ADMIN, ADMIN · add/edit vehicle: FLEET_MANAGER, ADMIN              |
| Vehicle Types      | `/admin/fleet/types`        | Vehicle Types             | FLEET_MANAGER, ADMIN                                                                                                   |
| Fleet Map          | `/admin/fleet-map`          | Live fleet map            | STAFF, BRANCH_MANAGER, FLEET_MANAGER, FINANCE_ADMIN, ADMIN                                                             |
| Geofences          | `/admin/geofences`          | Geofences                 | read: STAFF, BRANCH_MANAGER, FLEET_MANAGER, ADMIN · add/edit: FLEET_MANAGER, ADMIN                                     |
| Trip History       | `/admin/gps/trips`          | Trip history              | STAFF, BRANCH_MANAGER, FLEET_MANAGER, FINANCE_ADMIN, ADMIN                                                             |
| Pricing            | `/admin/pricing`            | Pricing                   | FINANCE_ADMIN, ADMIN                                                                                                   |
| Audit Trail        | `/admin/pricing-audit`      | Pricing Audit Trail       | FINANCE_ADMIN, ADMIN                                                                                                   |
| Invoices           | `/admin/invoices`           | Invoices                  | FINANCE_ADMIN, ADMIN                                                                                                   |
| Corporate Accounts | `/admin/corporate-accounts` | Corporate Accounts        | FINANCE_ADMIN, ADMIN                                                                                                   |
| Handover           | `/admin/handover`           | Handover                  | STAFF, BRANCH_MANAGER, FLEET_MANAGER, ADMIN                                                                            |
| No-shows           | `/admin/no-shows`           | No-shows                  | STAFF, BRANCH_MANAGER, FLEET_MANAGER, ADMIN                                                                            |
| Incidents          | `/admin/incidents`          | Incidents                 | read: STAFF, BRANCH_MANAGER, FLEET_MANAGER, ADMIN · report theft: BRANCH_MANAGER, FLEET_MANAGER, ADMIN                 |
| Support            | `/admin/support`            | Support Conversations     | STAFF, BRANCH_MANAGER, FLEET_MANAGER, FINANCE_ADMIN, ADMIN                                                             |
| Tax                | `/admin/tax`                | Tax                       | FINANCE_ADMIN, ADMIN                                                                                                   |
| Site Settings      | `/admin/settings`           | Social & Contact Settings | ADMIN, CUSTOMER_SUPPORT, FINANCE_ADMIN                                                                                 |

`/admin/account` (Your Account) is reachable from your name in the header —
it is where you change your own password.

> **Note on the role column.** The "Who can use it" column is the union of
> the page-level guard and the guards on the API routes behind it. Where a
> page has no guard of its own, the API guard decides. Where a page and its
> APIs allow different roles, both are listed — reading is often wider than
> writing. Branch scoping (above) narrows what you can _see_ but does not
> change which links load.

## 4. What each page does

### Bookings — `/admin/bookings`

A calendar of bookings, filterable by branch ("All branches") and by status
("All statuses"). This is where you see today's pickups and returns across
the branches you are allowed to see.

### Customers — `/admin/customers`

Search by name, email or phone; filter by verification status. The customer
detail view is where KYC state, bookings, and invoices for one customer live.

### Verifications — `/admin/verifications`

KYC queue. It lists customers whose `verificationStatus` is `PENDING` and
whose phone is verified with both documents uploaded. Your decision is
recorded as a `MANUAL_REVIEW` verification against `provider: 'STAFF'`:
**Approve** sets the customer `VERIFIED`, **Reject** sets `REJECTED` and
records the reason. A customer can then resubmit.

### Staff — `/admin/users`

**ADMIN only.** "Add staff account" creates a staff user with a role
(`STAFF`, `ADMIN`, …), a department (`OPERATIONS`, `EXECUTIVE`, …) and a
branch. New staff accounts are created with MFA off, so they are redirected
to enrollment on their first sign-in.

### Reports — `/admin/reports`

Revenue, utilization, overdue returns, verification rejection rate, tax
collected, outstanding invoices and loyalty redemption. Figures are
windowed — the default range is not "all time".

### Branches — `/admin/branches`

**ADMIN only.** "Add branch" creates a branch; existing branches can be
deactivated and reactivated (Active / Inactive).

### Fleet — `/admin/fleet`

The vehicle list with its status — Available, Booked, In Maintenance, Out of
Service — plus "Add vehicle" and a maintenance log form. Photo upload runs
the Sharp pipeline, but returns **501** until `IMAGE_STORAGE_BUCKET_URL` is
configured.

### Vehicle Types — `/admin/fleet/types`

**FLEET_MANAGER / ADMIN.** "Add vehicle type" — the base daily rate, deposit,
and the weekend/holiday multipliers that pricing reads.

### Fleet Map — `/admin/fleet-map`

A live Leaflet map of vehicle positions, with the GPS provider shown per
vehicle.

### Geofences — `/admin/geofences`

"Add geofence". Two types: **CIRCLE** (centre + radius) and **Polygon**.
Geofences can be scoped to a branch or left fleet-wide, and deactivated /
reactivated.

### Trip History — `/admin/gps/trips`

Past trips from the GPS providers, with per-booking trip detail.

### Pricing — `/admin/pricing`

**FINANCE_ADMIN / ADMIN.** Three panels: **Multi-day discount tiers**
(minimum days → discount %), **Price history**, and the fee rules. Every
change here is written to the audit trail.

Note the asymmetry the code enforces: the **fee rule** rows are created by
the seed script (the fee types PRD §6.4 names are fixed), and only their
rates can be edited. **Discount tiers** can be added outright.

### Audit Trail — `/admin/pricing-audit`

**FINANCE_ADMIN / ADMIN.** Read-only: who changed which pricing entity,
when. Historical fact, so it is read-only on purpose.

### Invoices — `/admin/invoices`

**FINANCE_ADMIN / ADMIN.** Corporate invoices and their lifecycle.

### Corporate Accounts — `/admin/corporate-accounts`

**FINANCE_ADMIN / ADMIN.** Approve or reject a `PENDING` corporate account.
Rejection asks for a reason ("Explain why this corporate account is being
rejected..."), which the customer sees.

### Handover — `/admin/handover`

**Pickup checklist** and **Return checklist**, each capturing fuel level
(FULL, 3/4, 1/2, 1/4, EMPTY) and condition notes ("Scratches, dents,
interior condition..." for pickup; "New scratches, dents, missing items..."
for return). **Confirm pickup** records the pickup; **Confirm return** records
the return. This is also where a completed rental awards loyalty points.

### No-shows — `/admin/no-shows`

Bookings whose 2-hour grace window has lapsed with no arrival and no
contact. Marking one applies the same 5% fee tier as a late cancellation and
releases the vehicle back to `AVAILABLE` so the branch can rebook it.

The underlying endpoint (`/api/bookings/no-shows`) also accepts a
`CRON_SECRET` bearer credential, so it can be driven by a scheduled job as
well as by a person pressing the button.

### Incidents — `/admin/incidents`

One queue for SOS alerts, geofence breaches and theft reports.

### Support — `/admin/support`

**Support Conversations.** Threads are `OPEN`, `ESCALATED`, `RESOLVED` or
`CLOSED`. The AI agent replies asynchronously; a thread it cannot resolve is
escalated for a human to take over.

### Tax — `/admin/tax`

**FINANCE_ADMIN / ADMIN.** The tax rules panel plus **Declaration history**.

### Site Settings — `/admin/settings`

**ADMIN / CUSTOMER_SUPPORT / FINANCE_ADMIN.** Facebook, Instagram,
WhatsApp click-to-chat numbers, and the support contact details shown in the
floating widget and site footer.

## 5. Tax and pricing (referenced by `src/app/admin/(dashboard)/tax/page.tsx`)

Tax rules are configurable per the PRD, and every rule change is audited.

- **Reading** the rule list is open to any staff session.
- **Creating** a brand-new tax rule or levy is `ADMIN` only.
- **Editing or deleting** an existing rule is `FINANCE_ADMIN` only.

The audit trail at `/admin/pricing-audit` records the before/after value, the
actor and the timestamp for each change.

## 6. Your first day, in order

1. Get your credentials from an administrator (they create your account under
   **Staff**).
2. Sign in at `/admin/auth/login`.
3. Enroll MFA when redirected to `/admin/auth/mfa-setup` — mandatory.
4. Land on `/admin` and check the counts: **Vehicles available**, **Rentals
   out**, **No-shows to review** and **Overdue invoices**.
5. **Handover** — if a vehicle is going out or coming back today, start here.
6. **Bookings** — find your booking; **Customers** — confirm the customer's
   KYC state before you release a vehicle.
7. **Verifications** — clear any customer in the `PENDING` queue.
8. **Incidents** and **Support** — pick up anything already open.

## 7. Things that will surprise you

- **The nav bar is not filtered by your role.** Seeing a link you cannot
  open is normal. You get `/admin/unauthorized` when you click one.
- **Nothing runs on a timer.** The no-show sweep, booking reminders, invoice
  reminders and the verification expiry sweep are HTTP endpoints that a cron,
  a queue worker, or a person must call. Nothing fires them automatically.
- **Photo uploads return 501.** The Sharp pipeline runs and validates the
  file, then fails because no object storage bucket is configured.
- **`BETTER_AUTH_URL` must match your browser's origin exactly.** If it does
  not, state-changing requests fail with `MISSING_OR_NULL_ORIGIN`.
- **Customer sessions and staff sessions are separate realms.** Being signed
  in as a customer does nothing for `/admin`, and a staff cookie does not
  open the customer portal.

## 8. Where the code lives

| Thing                               | Path                                    |
| ----------------------------------- | --------------------------------------- |
| The nav bar and its labels          | `src/app/admin/(dashboard)/layout.tsx`  |
| The staff session / role / MFA gate | `src/lib/auth/require-staff-session.ts` |
| Request filter and rate limiting    | `src/proxy.ts`                          |
| Customer-facing portal              | `src/app/(customer)/`                   |
| Public site                         | `src/app/(public)/`                     |
| Staff APIs                          | `src/app/api/`                          |
| Setup and deployment                | `README.md`, `SETUP.md`                 |
