# Changelog — CIT Car Rental Service

All notable changes to this project will be documented in this file.

## [1.0.0] - 2026-12-08

### Added

- **Dual Authentication Realms**: Fully isolated Better Auth 1.7 customer and staff instances with separate database models, cookie prefixes, and mandatory MFA enforcement for internal staff.
- **Vehicle & Fleet Management**: Complete vehicle CRUD, multi-branch support, photo optimization pipeline (Sharp WebP conversion + EXIF stripping), and real-time status tracking.
- **Comprehensive Fuel Tracking**: Digital fuel level recording at pickup and return, tank capacity mapping, automated consumption and shortfall calculation, and branch refuelling audit logs.
- **Pricing, Tax & Corporate Invoicing**: Dynamic daily rates, holiday multipliers, multi-day discount tiers, configurable tax rules (VAT, NHIL, GETFund with audit logs), and corporate credit limit management with 5-working-day invoice payment terms.
- **Search & Booking Engine**: Branch/vehicle/date search, real-time availability calendar, double-booking prevention via Serializable database transactions, and customer verification gating.
- **Payments & Reversals**: Paystack card and Mobile Money (MoMo) integration, HMAC-SHA512 webhook verification with constant-time comparison, cash-on-pickup, and automated refund reversals.
- **Cancellation & Handover Inspections**: 24-hour free cancellation policy, 5% late fee tier, 2-hour no-show auto-release sweep, and pickup/return digital inspection checklists.
- **GPS Tracking & Safety**: Dual Cartrack and Tramigo GPS telemetry integration with automatic failover, real-time geofence breach detection, start-immobilization triggers, trip history, and SOS emergency panic button with priority 112 dispatch.
- **Loyalty & Rewards**: Points-earning per completed rental, Bronze/Silver/Gold tier progression, and secure checkout redemption (1 point = GHS 0.05, capped at 50%).
- **AI Support Agent**: Claude API integration via OpenAI-compatible endpoints with retrieval-grounded policy knowledge base, safety/account-security guardrails, and admin oversight escalation queue.
- **Expo Mobile App**: React Native mobile client mirroring core customer flows (registration, search, booking, payment, tracking, SOS, loyalty, and support chat) with Expo push notifications.
- **Admin & Reporting Dashboard**: Comprehensive staff dashboard with bookings calendar, live fleet map, customer verification queue, corporate accounts review, user management, and operational reports.
- **Multi-Language Support**: i18n context supporting English, French, Spanish, and Arabic with persistent selection and RTL/LTR direction switching.
- **FAQ & UI Refinements**: Fully expanded FAQ page with 3-column grid, topic-matched Lucide icons above headings, and smooth hover interactions.
- **Robust Quality & Test Suite**: 612+ passing unit and integration tests, strict TypeScript mode, Airbnb ESLint configuration, CI/CD GitHub Actions pipelines, and automated security dependency hardening.
