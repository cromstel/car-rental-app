---
title: System Overview Architecture
description: High-level architecture of the CIT Car Rental platform
audience: [developers, architects, stakeholders]
lastUpdated: 2026-12-22
---

# CIT Car Rental Platform — System Overview

## High-Level Architecture

```mermaid
flowchart TB
    subgraph Client["Client Layer"]
        Web[Web App - Next.js 16]
        Mobile[Mobile App - Expo/React Native]
        Marketplace[Marketplace Partners]
    end

    subgraph API["API Layer"]
        NextAPI[Next.js API Routes]
        ServerActions[Server Actions]
        Webhooks[Webhook Endpoints]
    end

    subgraph Auth["Authentication & Authorization"]
        CustomerAuth[Customer Realm - Better Auth]
        StaffAuth[Staff/Admin Realm - Better Auth]
        MFA[MFA/TOTP]
    end

    subgraph Core["Core Business Logic"]
        Booking[Booking Engine]
        Pricing[Pricing Engine]
        Loyalty[Loyalty System]
        KYC[KYC Verification]
    end

    subgraph External["External Integrations"]
        Paystack[Paystack - Payments]
        SmileID[Smile ID - KYC]
        Didit[Didit - KYC]
        Cartrack[Cartrack - GPS]
        Tramigo[Tramigo - GPS]
        Turnstile[Cloudflare Turnstile]
        AI[Claude API - AI Support]
    end

    subgraph Data["Data Layer"]
        Prisma[Prisma ORM]
        SQLite[(SQLite - Dev)]
        MySQL[(MySQL - Prod)]
        Redis[(Redis - Cache)]
    end

    subgraph Background["Background Services"]
        GPSIngest[GPS Ingest]
        Geofence[Geofence Detection]
        Scheduler[Cron Jobs]
    end

    Web --> NextAPI
    Mobile --> NextAPI
    Marketplace --> NextAPI

    NextAPI --> CustomerAuth
    NextAPI --> StaffAuth
    NextAPI --> Booking
    NextAPI --> Pricing
    NextAPI --> Loyalty
    NextAPI --> KYC

    ServerActions --> Booking
    ServerActions --> Pricing

    Webhooks --> Paystack
    Webhooks --> SmileID
    Webhooks --> Didit
    Webhooks --> Cartrack
    Webhooks --> Tramigo

    Booking --> Prisma
    Pricing --> Prisma
    Loyalty --> Prisma
    KYC --> Prisma
    GPSIngest --> Prisma
    Geofence --> Prisma

    Prisma --> SQLite
    Prisma --> MySQL

    Paystack --> Booking
    SmileID --> KYC
    Didit --> KYC
    Cartrack --> GPSIngest
    Tramigo --> GPSIngest
    Turnstile --> CustomerAuth
    AI --> KYC
    AI --> Booking
```

## System Components

### Client Layer

| Component       | Technology                           | Purpose                                             |
| --------------- | ------------------------------------ | --------------------------------------------------- |
| **Web App**     | Next.js 16, React 19, Tailwind CSS 4 | Customer portal, admin dashboard, POS booking       |
| **Mobile App**  | Expo SDK 57, React Native            | Customer booking, tracking, SOS, loyalty, chat      |
| **Marketplace** | REST API                             | Partner availability/pricing feed, booking webhooks |

### API Layer

- **Next.js API Routes** (`src/app/api/*`): RESTful endpoints for all external integrations, webhooks, and server-rendered data
- **Server Actions**: Preferred for mutations (booking, payment, profile updates) — auto-CSRF, direct DB access
- **Webhook Endpoints**: Paystack, Smile ID, Didit, Cartrack, Tramigo — HMAC verified

### Authentication & Authorization

```
┌─────────────────────────────────────────────────────────────┐
│                    DUAL-REALM AUTH ARCHITECTURE             │
├─────────────────────────────────────────────────────────────┤
│  CUSTOMER REALM (/api/auth/customer/*)                      │
│  ├── Maps to: Customer table                                │
│  ├── Tables: CustomerSession, CustomerAccount,              │
│  │          CustomerVerificationToken, CustomerTwoFactor    │
│  ├── Passwordless OTP (email) — optional                    │
│  ├── MFA (TOTP) — optional                                  │
│  └── Cookie prefix: `cit-cust`                              │
├─────────────────────────────────────────────────────────────┤
│  STAFF/ADMIN REALM (/api/auth/staff/*)                      │
│  ├── Maps to: User table                                    │
│  ├── Tables: StaffSession, StaffAccount,                    │
│  │          StaffVerificationToken, StaffTwoFactor          │
│  ├── Credential-only (no passwordless, no OAuth)            │
│  ├── MFA (TOTP) — MANDATORY (enforced at app layer)        │
│  └── Cookie prefix: `cit-staff`                             │
└─────────────────────────────────────────────────────────────┘
```

### Core Business Logic

| Domain      | Key Files               | Responsibilities                                                   |
| ----------- | ----------------------- | ------------------------------------------------------------------ |
| **Booking** | `src/lib/booking/`      | Availability, creation, lifecycle, cancellation, no-show detection |
| **Pricing** | `src/lib/pricing/`      | Base rates, discount tiers, tax/fee rules, audit trail             |
| **Loyalty** | `src/lib/loyalty/`      | Points earning/redemption, tier progression (BRONZE/SILVER/GOLD)   |
| **KYC**     | `src/lib/verification/` | Smile ID/Didit integration, document+selfie verification           |
| **GPS**     | `src/lib/gps/`          | Dual-vendor ingest, failover, geofence breach detection            |

### External Integrations

```mermaid
flowchart LR
    subgraph Payments
        Paystack[Paystack]
        direction TB
        Paystack --> Card["Card"]
        Paystack --> MoMo["Mobile Money"]
        Paystack --> Refund["Refunds"]
        Paystack --> Webhook1["Webhook (HMAC-SHA512)"]
    end

    subgraph KYC
        SmileID[Smile ID]
        Didit[Didit]
        direction TB
        SmileID --> Doc["Document Check"]
        SmileID --> Selfie["Selfie Match"]
        SmileID --> Webhook2["Webhook (HMAC-SHA256)"]
        Didit --> Session["Verification Session"]
        Didit --> Webhook3["Webhook (HMAC)"]
    end

    subgraph GPS
        Cartrack[Cartrack]
        Tramigo[Tramigo]
        direction TB
        Cartrack --> Poll["Polling / Webhook"]
        Tramigo --> Poll
        Cartrack --> Immobilize["Remote Immobilize"]
        Tramigo --> Immobilize
        Cartrack --> Webhook4["Webhook (HMAC-SHA256)"]
        Tramigo --> Webhook5["Webhook (HMAC-SHA256)"]
    end

    subgraph AI
        Anthropic[Anthropic SDK]
        direction TB
        Anthropic --> OpenAI["OpenAI-Compatible Endpoint"]
        OpenAI --> FreeLLM["FreeLLMAPI Proxy"]
        OpenAI --> OpenRouter["OpenRouter"]
    end
```

### Data Layer

- **Prisma 7** with driver adapters (no `url` in schema)
- **Dual schema files**: `schema.prisma` (SQLite, source of truth) → `schema.mysql.prisma` (generated)
- **Sync script**: `scripts/sync-prisma-schemas.mjs` runs via `npm run db:generate`
- **Migration commands**: `npm run db:migrate` (dev), `npm run db:migrate:deploy:mysql` (prod)
- **Redis** (optional): caching, rate limiting, GPS health state — fails open

### Background Services

| Service                 | Trigger                                           | Purpose                                                    |
| ----------------------- | ------------------------------------------------- | ---------------------------------------------------------- |
| **GPS Ingest**          | Scheduled / Webhook                               | Poll Cartrack/Tramigo, upsert `GPSTrackingLog`             |
| **Geofence Detection**  | Every GPS fix                                     | Check `GeofenceVehicleState`, create `Incident` on breach  |
| **No-Show Sweep**       | HTTP endpoint (`/api/bookings/no-shows`)          | Mark bookings as NO_SHOW if customer didn't arrive/contact |
| **Booking Reminders**   | HTTP endpoint (`/api/bookings/reminders`)         | Send pickup/return reminders                               |
| **Invoice Reminders**   | HTTP endpoint (`/api/invoices/reminders`)         | Send due/overdue invoice notices                           |
| **Verification Expiry** | HTTP endpoint (`/api/verifications/expiry-sweep`) | Expire pending KYC after timeout                           |

> **Note**: No scheduler runs in this stack. These are idempotent HTTP endpoints that must be called by external cron, queue worker, or staff manually.

## Data Flow: Key Workflows

### Booking Creation Flow

```mermaid
sequenceDiagram
    participant C as Customer
    participant W as Web App
    participant API as API/Server Action
    participant P as Pricing Engine
    participant Pay as Paystack
    participant DB as Database

    C->>W: Select vehicle, dates, branch
    W->>API: Check availability
    API->>DB: Query vehicle + bookings
    DB-->>API: Available slots
    API-->>W: Availability + pricing
    W->>P: Calculate price (base + discount + taxes + fees)
    P-->>W: Price breakdown
    C->>W: Confirm booking
    W->>API: Create booking (PENDING)
    API->>DB: Insert Booking record
    API->>Pay: Initialize payment
    Pay-->>API: Redirect URL
    API-->>W: Redirect to Paystack
    C->>Pay: Pay (Card/MoMo)
    Pay->>Webhook: POST /api/payments/paystack/webhook
    Webhook->>DB: Verify HMAC, create Payment, update Booking→CONFIRMED
```

### GPS Tracking & Geofence Flow

```mermaid
sequenceDiagram
    participant V as Vehicle GPS Device
    participant C as Cartrack/Tramigo API
    participant I as GPS Ingest (lib/gps/ingest.ts)
    participant G as Geofence Detection
    participant DB as Database
    participant N as Notifications

    V->>C: Send location fix
    loop Polling (or Webhook)
        I->>C: Fetch latest fixes
        C-->>I: GPS data (lat, lng, speed, timestamp)
        I->>DB: Upsert GPSTrackingLog
        I->>G: detectGeofenceBreach(vehicle, fix)
        G->>DB: Query active Geofences + GeofenceVehicleState
        alt Breach detected
            G->>DB: Create Incident (type=GEOFENCE)
            G->>DB: Update GeofenceVehicleState.wasInside = false
            G->>N: Alert staff (email/SMS/push)
        else No breach
            G->>DB: Update GeofenceVehicleState.wasInside = true/false
        end
    end
```

### KYC Verification Flow

```mermaid
sequenceDiagram
    participant C as Customer
    participant W as Web App
    participant S as Smile ID / Didit
    participant API as API Routes
    participant DB as Database
    participant Staff as Staff Review

    C->>W: Submit ID document + selfie
    W->>API: Create verification session
    API->>S: Submit for verification
    S-->>API: Session token / redirect
    API-->>W: Return session / redirect URL
    C->>S: Complete verification (on provider UI)
    S->>Webhook: POST result (APPROVED/REJECTED/MANUAL_REVIEW)
    Webhook->>DB: Create VerificationRecord, update Customer.verificationStatus
    alt MANUAL_REVIEW
        Staff->>Admin: Review in dashboard
        Staff->>API: Approve/Reject
        API->>DB: Update VerificationRecord + Customer.verificationStatus
    end
```

## Deployment Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                      DEVELOPMENT                                │
├─────────────────────────────────────────────────────────────────┤
│  Next.js Dev Server (port 3030)                                 │
│  ├── DATABASE_URL=file:./dev.db (SQLite)                       │
│  ├── BETTER_AUTH_URL=http://localhost:3030                     │
│  ├── Redis: optional (localhost:6379)                          │
│  └── All external services: sandbox/test credentials           │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                        STAGING                                  │
├─────────────────────────────────────────────────────────────────┤
│  Next.js Production Build                                       │
│  ├── DATABASE_URL=mysql://... (MySQL)                          │
│  ├── BETTER_AUTH_URL=https://staging.citcarrentals.com         │
│  ├── Redis: available                                          │
│  ├── External services: sandbox credentials                    │
│  └── `npm run db:generate:mysql` before build                  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                       PRODUCTION                                │
├─────────────────────────────────────────────────────────────────┤
│  Next.js Production Build (load balanced)                       │
│  ├── DATABASE_URL=mysql://... (MySQL, replicated, backups)     │
│  ├── BETTER_AUTH_URL=https://booking.citcarrentals.com         │
│  ├── Redis: available (clustered)                              │
│  ├── External services: live credentials                       │
│  ├── `npm run db:generate:mysql` → `npm run build`             │
│  └── `npm run db:migrate:deploy:mysql` on deploy               │
└─────────────────────────────────────────────────────────────────┘
```

## Related Documentation

- [API Reference Index](../api/README.md)
- [Local Development Guide](../guides/local-development.md)
- [Environment Variables Reference](../reference/environment-variables.md)
- [Database Schema](prisma/schema.prisma) — Source of truth
- [Authentication Implementation](src/lib/auth/) — Customer & Staff realms

## Revision History

| Date       | Author                   | Changes         |
| ---------- | ------------------------ | --------------- |
| 2026-12-22 | Documentation Specialist | Initial version |
