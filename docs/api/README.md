---
title: API Reference Index
description: Complete index of all API routes and Server Actions for the CIT Car Rental platform
audience: [developers, integrators, QA]
lastUpdated: 2026-12-22
---

# API Reference Index

> **Base URL**: `http://localhost:3030/api` (development) | `https://booking.your-domain.com/api` (production)
>
> **Authentication**: Dual-realm Better Auth — Customer realm (`/api/auth/customer/*`) and Staff realm (`/api/auth/staff/*`)
>
> **Content-Type**: `application/json` for requests/responses (except file uploads: `multipart/form-data`)
>
> **Versioning**: No explicit versioning in URL — breaking changes require migration. See [Changelog](../CHANGELOG.md).

---

## Route Map by Domain

### Authentication & Sessions

| Method | Route                         | Realm    | Description                                                                         |
| ------ | ----------------------------- | -------- | ----------------------------------------------------------------------------------- |
| `ALL`  | `/api/auth/customer/[...all]` | Customer | Better Auth handler: sign-up, sign-in, email OTP, password reset, session, MFA      |
| `ALL`  | `/api/auth/staff/[...all]`    | Staff    | Better Auth handler: sign-in (credential-only), MFA enrollment (mandatory), session |

### Customer Portal

| Method  | Route                                | Auth     | Description                                      |
| ------- | ------------------------------------ | -------- | ------------------------------------------------ |
| `GET`   | `/api/customers/me`                  | Customer | Current customer profile                         |
| `POST`  | `/api/customers/register`            | Public   | Customer registration (email + optional phone)   |
| `PATCH` | `/api/customers/me/complete-profile` | Customer | Complete deferred profile (address, ID, license) |
| `GET`   | `/api/customers/me/loyalty`          | Customer | Loyalty account (points, tier, history)          |
| `POST`  | `/api/customers/me/phone/send-otp`   | Customer | Send phone verification OTP                      |
| `POST`  | `/api/customers/me/phone/verify-otp` | Customer | Verify phone OTP                                 |
| `POST`  | `/api/customers/me/documents`        | Customer | Upload KYC documents (ID + selfie)               |
| `POST`  | `/api/customers/me/push-token`       | Customer | Register Expo push token                         |
| `GET`   | `/api/customers/me/invoices`         | Customer | List corporate invoices (if CORPORATE account)   |

### Booking Management

| Method | Route                                   | Auth           | Description                                     |
| ------ | --------------------------------------- | -------------- | ----------------------------------------------- |
| `GET`  | `/api/bookings`                         | Customer       | List customer's bookings                        |
| `POST` | `/api/bookings`                         | Customer       | Create booking (PENDING)                        |
| `GET`  | `/api/bookings/[id]`                    | Customer/Staff | Get booking details                             |
| `POST` | `/api/bookings/[id]/cancel`             | Customer/Staff | Cancel booking (with refund policy)             |
| `POST` | `/api/bookings/[id]/contact`            | Staff          | Mark customer as contacted (no-show prevention) |
| `GET`  | `/api/bookings/[id]/tracking`           | Customer/Staff | GPS tracking for active booking                 |
| `POST` | `/api/bookings/[id]/inspections/pickup` | Staff          | Record pickup inspection                        |
| `POST` | `/api/bookings/[id]/inspections/return` | Staff          | Record return inspection                        |
| `POST` | `/api/bookings/[id]/inspections/photos` | Staff          | Upload inspection photos                        |
| `GET`  | `/api/bookings/calendar`                | Staff          | Calendar view of bookings                       |
| `POST` | `/api/bookings/handover`                | Staff          | Process vehicle handover (pickup/return)        |
| `GET`  | `/api/bookings/no-shows`                | Staff/CRON     | No-show sweep (idempotent)                      |
| `GET`  | `/api/bookings/reminders`               | Staff/CRON     | Booking reminder sweep (idempotent)             |

### Availability & Search

| Method | Route               | Auth   | Description                                      |
| ------ | ------------------- | ------ | ------------------------------------------------ |
| `GET`  | `/api/availability` | Public | Search available vehicles by dates, branch, type |

### Vehicle & Fleet Management

| Method   | Route                            | Auth  | Description                |
| -------- | -------------------------------- | ----- | -------------------------- |
| `GET`    | `/api/vehicles`                  | Staff | List vehicles (filterable) |
| `POST`   | `/api/vehicles`                  | Staff | Create vehicle             |
| `GET`    | `/api/vehicles/[id]`             | Staff | Get vehicle details        |
| `PATCH`  | `/api/vehicles/[id]`             | Staff | Update vehicle             |
| `DELETE` | `/api/vehicles/[id]`             | Staff | Delete vehicle             |
| `POST`   | `/api/vehicles/[id]/photos`      | Staff | Upload vehicle photos      |
| `POST`   | `/api/vehicles/[id]/maintenance` | Staff | Log maintenance            |

### Vehicle Types & Pricing

| Method   | Route                     | Auth  | Description                        |
| -------- | ------------------------- | ----- | ---------------------------------- |
| `GET`    | `/api/vehicle-types`      | Staff | List vehicle types with rates      |
| `POST`   | `/api/vehicle-types`      | Staff | Create vehicle type                |
| `GET`    | `/api/vehicle-types/[id]` | Staff | Get vehicle type                   |
| `PATCH`  | `/api/vehicle-types/[id]` | Staff | Update vehicle type (auto-audited) |
| `DELETE` | `/api/vehicle-types/[id]` | Staff | Delete vehicle type                |

### Branches

| Method   | Route                | Auth         | Description          |
| -------- | -------------------- | ------------ | -------------------- |
| `GET`    | `/api/branches`      | Staff/Public | List active branches |
| `POST`   | `/api/branches`      | Staff        | Create branch        |
| `GET`    | `/api/branches/[id]` | Staff        | Get branch details   |
| `PATCH`  | `/api/branches/[id]` | Staff        | Update branch        |
| `DELETE` | `/api/branches/[id]` | Staff        | Delete branch        |

### Discount Tiers

| Method   | Route                      | Auth  | Description          |
| -------- | -------------------------- | ----- | -------------------- |
| `GET`    | `/api/discount-tiers`      | Staff | List discount tiers  |
| `POST`   | `/api/discount-tiers`      | Staff | Create discount tier |
| `GET`    | `/api/discount-tiers/[id]` | Staff | Get discount tier    |
| `PATCH`  | `/api/discount-tiers/[id]` | Staff | Update discount tier |
| `DELETE` | `/api/discount-tiers/[id]` | Staff | Delete discount tier |

### Tax Rules

| Method   | Route                 | Auth  | Description                    |
| -------- | --------------------- | ----- | ------------------------------ |
| `GET`    | `/api/tax-rules`      | Staff | List tax rules                 |
| `POST`   | `/api/tax-rules`      | Staff | Create tax rule                |
| `GET`    | `/api/tax-rules/[id]` | Staff | Get tax rule                   |
| `PATCH`  | `/api/tax-rules/[id]` | Staff | Update tax rule (auto-audited) |
| `DELETE` | `/api/tax-rules/[id]` | Staff | Delete tax rule                |

### Fee Rules

| Method   | Route                 | Auth  | Description                    |
| -------- | --------------------- | ----- | ------------------------------ |
| `GET`    | `/api/fee-rules`      | Staff | List fee rules                 |
| `POST`   | `/api/fee-rules`      | Staff | Create fee rule                |
| `GET`    | `/api/fee-rules/[id]` | Staff | Get fee rule                   |
| `PATCH`  | `/api/fee-rules/[id]` | Staff | Update fee rule (auto-audited) |
| `DELETE` | `/api/fee-rules/[id]` | Staff | Delete fee rule                |

### Pricing Audit

| Method | Route                | Auth  | Description              |
| ------ | -------------------- | ----- | ------------------------ |
| `GET`  | `/api/pricing-audit` | Staff | Pricing change audit log |

### Payments

| Method | Route                            | Auth           | Description                                              |
| ------ | -------------------------------- | -------------- | -------------------------------------------------------- |
| `GET`  | `/api/payments`                  | Customer/Staff | List payments (filtered by role)                         |
| `POST` | `/api/payments`                  | Customer       | Initialize payment (redirect to Paystack)                |
| `POST` | `/api/payments/cash`             | Staff          | Record cash payment                                      |
| `POST` | `/api/payments/paystack/webhook` | Public (HMAC)  | **Paystack webhook** — confirms payment, updates booking |

### Invoicing (Corporate)

| Method  | Route                     | Auth           | Description                         |
| ------- | ------------------------- | -------------- | ----------------------------------- |
| `GET`   | `/api/invoices`           | Staff          | List all invoices                   |
| `POST`  | `/api/invoices`           | Staff          | Create invoice                      |
| `GET`   | `/api/invoices/[id]`      | Staff/Customer | Get invoice details                 |
| `PATCH` | `/api/invoices/[id]`      | Staff          | Update invoice                      |
| `GET`   | `/api/invoices/reminders` | Staff/CRON     | Invoice reminder sweep (idempotent) |

### Corporate Accounts

| Method | Route                                  | Auth  | Description               |
| ------ | -------------------------------------- | ----- | ------------------------- |
| `GET`  | `/api/corporate-accounts`              | Staff | List corporate profiles   |
| `POST` | `/api/corporate-accounts`              | Staff | Create corporate profile  |
| `GET`  | `/api/corporate-accounts/[id]`         | Staff | Get corporate profile     |
| `POST` | `/api/corporate-accounts/[id]/approve` | Staff | Approve corporate account |
| `POST` | `/api/corporate-accounts/[id]/reject`  | Staff | Reject corporate account  |
| `GET`  | `/api/corporate-accounts/review`       | Staff | Quarterly review queue    |

### GPS Tracking & Geofencing

| Method | Route                        | Auth          | Description                              |
| ------ | ---------------------------- | ------------- | ---------------------------------------- |
| `GET`  | `/api/gps/fleet`             | Staff         | Fleet overview with latest GPS positions |
| `GET`  | `/api/gps/trips`             | Staff         | List all GPS trips                       |
| `GET`  | `/api/gps/trips/[bookingId]` | Staff         | GPS trip for specific booking            |
| `POST` | `/api/gps/cartrack/webhook`  | Public (HMAC) | **Cartrack push webhook** — GPS fixes    |
| `POST` | `/api/gps/tramigo/webhook`   | Public (HMAC) | **Tramigo push webhook** — GPS fixes     |

### Geofences

| Method   | Route                 | Auth  | Description                         |
| -------- | --------------------- | ----- | ----------------------------------- |
| `GET`    | `/api/geofences`      | Staff | List geofences                      |
| `POST`   | `/api/geofences`      | Staff | Create geofence (CIRCLE or POLYGON) |
| `GET`    | `/api/geofences/[id]` | Staff | Get geofence                        |
| `PATCH`  | `/api/geofences/[id]` | Staff | Update geofence                     |
| `DELETE` | `/api/geofences/[id]` | Staff | Delete geofence                     |

### Incidents & Safety

| Method  | Route                 | Auth           | Description                     |
| ------- | --------------------- | -------------- | ------------------------------- |
| `GET`   | `/api/incidents`      | Staff          | List incidents                  |
| `POST`  | `/api/incidents`      | Staff          | Create incident                 |
| `GET`   | `/api/incidents/[id]` | Staff          | Get incident                    |
| `PATCH` | `/api/incidents/[id]` | Staff          | Update incident (resolve)       |
| `POST`  | `/api/incidents/sos`  | Customer/Staff | SOS alert from vehicle/customer |

### Verification (KYC)

| Method | Route                                 | Auth          | Description                                |
| ------ | ------------------------------------- | ------------- | ------------------------------------------ |
| `GET`  | `/api/verifications`                  | Staff         | List verification records                  |
| `GET`  | `/api/verifications/[id]`             | Staff         | Get verification record                    |
| `POST` | `/api/verifications/[id]/decide`      | Staff         | Manual review decision (approve/reject)    |
| `POST` | `/api/verifications/smile-id/token`   | Customer      | Create Smile ID verification session       |
| `POST` | `/api/verifications/smile-id/webhook` | Public (HMAC) | **Smile ID webhook** — verification result |
| `GET`  | `/api/verifications/expiry-sweep`     | Staff/CRON    | Expire pending verifications (idempotent)  |

### Didit KYC (Alternative)

| Method | Route                | Auth          | Description                             |
| ------ | -------------------- | ------------- | --------------------------------------- |
| `POST` | `/api/didit/session` | Customer      | Create Didit verification session       |
| `GET`  | `/api/didit/status`  | Customer      | Check Didit verification status         |
| `POST` | `/api/didit/webhook` | Public (HMAC) | **Didit webhook** — verification result |

### Support & AI Agent

| Method | Route                             | Auth           | Description                               |
| ------ | --------------------------------- | -------------- | ----------------------------------------- |
| `GET`  | `/api/support/conversations`      | Customer/Staff | List support conversations                |
| `POST` | `/api/support/conversations`      | Customer       | Create support conversation               |
| `GET`  | `/api/support/conversations/[id]` | Customer/Staff | Get conversation with messages            |
| `POST` | `/api/support/chat`               | Customer       | Send message to AI agent (async response) |
| `GET`  | `/api/admin/support/[id]`         | Staff          | Admin view of conversation                |
| `GET`  | `/api/admin/staff-ai`             | Staff          | AI-assisted staff responses               |
| `GET`  | `/api/admin/staff-chat`           | Staff          | Internal staff chat                       |
| `POST` | `/api/admin/staff-chat/[id]`      | Staff          | Staff chat actions                        |

### Admin — Staff Management

| Method  | Route                           | Auth          | Description                 |
| ------- | ------------------------------- | ------------- | --------------------------- |
| `GET`   | `/api/admin/staff-members`      | Staff (ADMIN) | List all staff              |
| `POST`  | `/api/admin/staff-members`      | Staff (ADMIN) | Provision new staff account |
| `GET`   | `/api/users`                    | Staff         | List users (with filters)   |
| `POST`  | `/api/users`                    | Staff (ADMIN) | Create user                 |
| `GET`   | `/api/users/[id]`               | Staff         | Get user                    |
| `PATCH` | `/api/users/[id]`               | Staff         | Update user                 |
| `PATCH` | `/api/users/[id]/toggle-active` | Staff (ADMIN) | Activate/deactivate user    |
| `GET`   | `/api/users/me`                 | Staff         | Current staff profile       |

### Admin — RBAC & Departments

| Method   | Route                       | Auth          | Description              |
| -------- | --------------------------- | ------------- | ------------------------ |
| `GET`    | `/api/departments`          | Staff         | List departments         |
| `POST`   | `/api/departments`          | Staff         | Create department        |
| `GET`    | `/api/departments/[id]`     | Staff         | Get department           |
| `PATCH`  | `/api/departments/[id]`     | Staff         | Update department        |
| `DELETE` | `/api/departments/[id]`     | Staff         | Delete department        |
| `GET`    | `/api/admin/rbac-analytics` | Staff (ADMIN) | RBAC analytics dashboard |

### Admin — POS Booking

| Method | Route                     | Auth               | Description            |
| ------ | ------------------------- | ------------------ | ---------------------- |
| `GET`  | `/api/admin/pos/bookings` | Staff (OPERATIONS) | POS booking interface  |
| `POST` | `/api/admin/pos/bookings` | Staff (OPERATIONS) | Create booking via POS |

### Admin — Backups

| Method | Route                         | Auth          | Description     |
| ------ | ----------------------------- | ------------- | --------------- |
| `GET`  | `/api/admin/backups`          | Staff (ADMIN) | List backups    |
| `POST` | `/api/admin/backup`           | Staff (ADMIN) | Trigger backup  |
| `GET`  | `/api/admin/backups/download` | Staff (ADMIN) | Download backup |

### Marketplace (Partner Integration)

| Method | Route                           | Auth                     | Description               |
| ------ | ------------------------------- | ------------------------ | ------------------------- |
| `GET`  | `/api/marketplace/availability` | Partner (API Key)        | Availability/pricing feed |
| `POST` | `/api/marketplace/bookings`     | Partner (API Key + HMAC) | Partner booking webhook   |

### Customer Management (Admin)

| Method  | Route                                  | Auth  | Description                  |
| ------- | -------------------------------------- | ----- | ---------------------------- |
| `GET`   | `/api/customers`                       | Staff | List customers               |
| `GET`   | `/api/customers/[id]`                  | Staff | Get customer details         |
| `PATCH` | `/api/customers/[id]`                  | Staff | Update customer              |
| `POST`  | `/api/customers/[id]/blacklist`        | Staff | Blacklist/whitelist customer |
| `POST`  | `/api/customers/[id]/send-review-link` | Staff | Send review request          |

### Payment Methods

| Method   | Route                       | Auth     | Description                |
| -------- | --------------------------- | -------- | -------------------------- |
| `GET`    | `/api/payment-methods`      | Customer | List saved payment methods |
| `POST`   | `/api/payment-methods`      | Customer | Save payment method        |
| `DELETE` | `/api/payment-methods/[id]` | Customer | Delete payment method      |

### Reviews

| Method  | Route                | Auth   | Description                          |
| ------- | -------------------- | ------ | ------------------------------------ |
| `GET`   | `/api/reviews`       | Public | List approved reviews                |
| `POST`  | `/api/reviews`       | Public | Submit review                        |
| `GET`   | `/api/reviews/admin` | Staff  | List all reviews (including pending) |
| `PATCH` | `/api/reviews/[id]`  | Staff  | Approve/reject review                |

### Settings

| Method  | Route                      | Auth          | Description          |
| ------- | -------------------------- | ------------- | -------------------- |
| `GET`   | `/api/settings`            | Staff         | Get site settings    |
| `PATCH` | `/api/settings`            | Staff (ADMIN) | Update site settings |
| `POST`  | `/api/settings/email-test` | Staff (ADMIN) | Send test email      |

### Reports & Metrics

| Method | Route                     | Auth   | Description                |
| ------ | ------------------------- | ------ | -------------------------- |
| `GET`  | `/api/reports`            | Staff  | Business reports           |
| `GET`  | `/api/metrics`            | Public | Application metrics        |
| `POST` | `/api/metrics/web-vitals` | Public | Core Web Vitals collection |

### Health Check

| Method | Route         | Auth   | Description           |
| ------ | ------------- | ------ | --------------------- |
| `GET`  | `/api/health` | Public | Health check endpoint |

### Newsletter

| Method | Route                       | Auth   | Description             |
| ------ | --------------------------- | ------ | ----------------------- |
| `POST` | `/api/newsletter/subscribe` | Public | Subscribe to newsletter |

---

## Server Actions

> Server Actions are the preferred mutation mechanism (auto-CSRF, direct DB access). They are co-located with components in `src/app/**/actions.ts` files.

### Key Server Actions

| Action           | Location                                      | Description                             |
| ---------------- | --------------------------------------------- | --------------------------------------- |
| `createBooking`  | `src/app/(customer)/booking/actions.ts`       | Create booking with pricing calculation |
| `cancelBooking`  | `src/app/(customer)/bookings/[id]/actions.ts` | Cancel with refund policy               |
| `updateProfile`  | `src/app/(customer)/profile/actions.ts`       | Update customer profile                 |
| `enableMFA`      | `src/app/(customer)/security/actions.ts`      | Enable TOTP MFA                         |
| `disableMFA`     | `src/app/(customer)/security/actions.ts`      | Disable TOTP MFA                        |
| `verifyPhoneOTP` | `src/app/(customer)/phone/actions.ts`         | Verify phone OTP                        |
| `submitKYC`      | `src/app/(customer)/verification/actions.ts`  | Submit KYC documents                    |
| `redeemLoyalty`  | `src/app/(customer)/loyalty/actions.ts`       | Redeem loyalty points                   |

> Run `grep -r "export async function" src/app --include="*actions.ts"` to list all Server Actions.

---

## Webhook Specifications

### Paystack Webhook

```
POST /api/payments/paystack/webhook
Headers:
  x-paystack-signature: <HMAC-SHA512 of raw body with PAYSTACK_WEBHOOK_SECRET>
Content-Type: application/json

Events handled:
  - charge.success → Create Payment, update Booking→CONFIRMED
  - transfer.success → Refund completion
  - refund.processed → Refund completion
```

### Smile ID Webhook

```
POST /api/verifications/smile-id/webhook
Headers:
  x-smile-id-signature: <HMAC-SHA256 of raw body with SMILE_ID_API_KEY>
Content-Type: application/json

Events handled:
  - verification.completed → Create VerificationRecord, update Customer.verificationStatus
```

### Didit Webhook

```
POST /api/didit/webhook
Headers:
  x-didit-signature: <HMAC of raw body with DIDIT_WEBHOOK_SECRET>
Content-Type: application/json

Events handled:
  - verification.completed → Create VerificationRecord, update Customer.verificationStatus
```

### Cartrack Webhook

```
POST /api/gps/cartrack/webhook
Headers:
  x-cartrack-signature: <HMAC-SHA256 of raw body with CARTRACK_WEBHOOK_SECRET>
Content-Type: application/json

Payload (placeholder — update when Cartrack docs available):
  - vehicleId, lat, lng, speed, timestamp
```

### Tramigo Webhook

```
POST /api/gps/tramigo/webhook
Headers:
  x-tramigo-signature: <HMAC-SHA256 of raw body with TRAMIGO_WEBHOOK_SECRET>
Content-Type: application/json

Payload (placeholder — update when Tramigo docs available):
  - vehicleId, lat, lng, speed, timestamp
```

### Marketplace Booking Webhook

```
POST /api/marketplace/bookings
Headers:
  x-marketplace-api-key: <partner key from MARKETPLACE_PARTNER_API_KEYS>
  x-marketplace-signature: <HMAC-SHA256 of raw body with MARKETPLACE_WEBHOOK_SECRET>
Content-Type: application/json

Payload:
  - partnerReference (idempotency key)
  - vehicleType, pickupBranch, dropoffBranch, startDate, endDate
  - customer details
```

---

## Error Response Format

All API routes return standardized error responses:

```typescript
// Success
{ "data": T }

// Error
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable description",
    "details?: Record<string, unknown>"
  }
}
```

### Common Error Codes

| Code                          | HTTP Status | Description                   |
| ----------------------------- | ----------- | ----------------------------- |
| `UNAUTHENTICATED`             | 401         | No valid session              |
| `FORBIDDEN`                   | 403         | Insufficient role/permissions |
| `NOT_FOUND`                   | 404         | Resource not found            |
| `VALIDATION_ERROR`            | 400         | Zod validation failed         |
| `CONFLICT`                    | 409         | Unique constraint violation   |
| `PAYMENT_FAILED`              | 402         | Paystack charge failed        |
| `WEBHOOK_VERIFICATION_FAILED` | 400         | HMAC verification failed      |
| `INTERNAL_ERROR`              | 500         | Unexpected server error       |

---

## Rate Limiting

- **Default**: 100 requests/minute per IP (Redis-backed, fails open)
- **Auth endpoints**: 10 requests/minute per IP
- **Payment webhooks**: No rate limit (verified by HMAC)
- **GPS webhooks**: No rate limit (verified by HMAC)
- **Marketplace**: Per-partner limits via API key

---

## Pagination

List endpoints support cursor-based pagination:

```
GET /api/resource?cursor=<opaque-cursor>&limit=20

Response:
{
  "data": [...],
  "nextCursor": "<opaque-cursor>|null",
  "hasMore": boolean
}
```

---

## Filtering & Sorting

Common query parameters:

| Param                 | Description                                   |
| --------------------- | --------------------------------------------- |
| `q`                   | Search query (fuzzy match on relevant fields) |
| `status`              | Filter by status enum                         |
| `branchId`            | Filter by branch                              |
| `dateFrom` / `dateTo` | Date range filter                             |
| `sortBy`              | Field to sort by                              |
| `sortOrder`           | `asc` or `desc`                               |

---

## Related Documentation

- [System Overview Architecture](../architecture/system-overview.md)
- [Local Development Guide](../guides/local-development.md)
- [Environment Variables Reference](../reference/environment-variables.md)
- [Authentication Implementation](src/lib/auth/) — Customer & Staff realms

---

## Revision History

| Date       | Author                   | Changes                                                |
| ---------- | ------------------------ | ------------------------------------------------------ |
| 2026-12-22 | Documentation Specialist | Initial version — indexed all routes from src/app/api/ |
