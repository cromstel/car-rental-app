# CIT Car Rentals Africa — Documentation Index

> **Central hub for all project documentation.** Start here to find what you need.

---

## 📚 Core Documentation

### 1. **[CLAUDE.md](./CLAUDE.md)** — Architecture & Implementation Guide
**Size**: 3,500+ lines | **Purpose**: Architecture decisions, tech stack, conventions  
**For**: AI agents, engineers building features, code reviewers  
**Read**: Before implementing any feature or modifying architecture

**Key Sections**:
- Project overview + tech stack
- Architecture decisions (dual auth realms, dual GPS vendors, Prisma schemas)
- Database schema breakdown (30+ models)
- Authentication & authorization flows
- Environment configuration
- Common workflows (booking, payment, GPS, support)
- Code conventions (TypeScript, forms, components, APIs)
- Debugging guide

**Quick Jump**:
- 🔐 **Auth**: §Authentication & Authorization
- 💳 **Payments**: §Key Workflows & Business Logic → Payment Processing
- 🚗 **Bookings**: §Key Workflows & Business Logic → Booking & Pricing
- 📍 **GPS**: §Key Workflows & Business Logic → GPS Tracking & Geofence Alerts
- 💬 **Support**: §Key Workflows & Business Logic → Customer Support & AI Agent
- 🔍 **Debugging**: §Debugging & Troubleshooting

---

### 2. **[MEMORY.md](./MEMORY.md)** — Project State & Context
**Size**: 2,200+ lines | **Purpose**: Current state, decisions, known issues, in-progress work  
**For**: AI agents, developers resuming work, debugging  
**Read**: After CLAUDE.md, before starting work on a task

**Key Sections**:
- Project status snapshot
- 8 major architecture decisions (with "why")
- Known limitations & workarounds
- In-progress work from IMPLEMENT.md
- Database snapshot (high-cardinality vs. stable tables)
- Performance baselines
- Pre-deployment checklist (15 steps)
- Quick links to important files

**Quick Jump**:
- 🏗️ **Architecture**: §Architecture Decisions & Why (8 decisions)
- ⚠️ **Limitations**: §Known Limitations & Workarounds
- 📊 **Status**: §Project Status at a Glance
- 🧪 **Testing**: §Testing Reminders
- 🚀 **Deploy**: §Deployment Checklist
- 🐛 **Debug**: §Debugging Reminders

---

### 3. **[IMPLEMENT.md](./IMPLEMENT.md)** — Product Specification
**Size**: Variable | **Purpose**: Feature requirements, acceptance criteria, PRD  
**For**: Product managers, requirement clarification, acceptance testing  
**Read**: When implementing a specific feature or understanding requirements

> **Note**: This file may exist in your project. Check the repo root.  
> If not found, refer to [CLAUDE.md](./CLAUDE.md) §Key Workflows for functional overview.

---

### 4. **[README.md](./README.md)** — Getting Started
**Size**: 200+ lines (typically) | **Purpose**: Local setup, running dev server, basics  
**For**: First-time contributors, new team members  
**Read**: First (before CLAUDE.md)

**Typical Sections**:
- Project setup
- Running `npm run dev`
- Folder structure
- First steps

---

## 🎯 Reading Paths by Role

### 👤 New Team Member
```
1. README.md              ← How to set up locally
2. CLAUDE.md §Overview    ← What is this project?
3. CLAUDE.md §Tech Stack  ← What tech are we using?
4. MEMORY.md §Status      ← What's the current state?
5. Clone repo + npm run dev
6. CLAUDE.md §[Your Domain] ← Deep dive into your area
```
**Typical time**: 30 min reading + 15 min setup = 45 min to "hello world"

---

### 🤖 AI Agent Resuming Work
```
1. CLAUDE.md §Quick Facts
2. CLAUDE.md §Tech Stack & Patterns
3. MEMORY.md §Project Status
4. MEMORY.md §Architecture Decisions
5. MEMORY.md §Known Limitations
6. [Jump to relevant section in both docs]
7. Read code
```
**Typical time**: 10 min reading before coding

---

### 🏗️ Implementing a Feature
```
1. CLAUDE.md §Project Structure
2. IMPLEMENT.md [Feature section]      ← Or check CLAUDE.md §Key Workflows
3. CLAUDE.md §Key Conventions
4. CLAUDE.md §Common Tasks [Your task]
5. MEMORY.md §Quick Links [Your task]
6. Code + test + validate
7. Update CLAUDE.md or MEMORY.md if you changed architecture
```
**Typical time**: 5 min planning + build time

---

### 🐛 Debugging an Issue
```
1. CLAUDE.md §Debugging & Troubleshooting
2. MEMORY.md §Known Limitations & Workarounds
3. MEMORY.md §Quick Links
4. Search CLAUDE.md or MEMORY.md for keywords
5. Check npm run check:env for config issues
6. Trace code + logs
```
**Typical time**: 5-15 min research + debug time

---

### 🚀 Production Deployment
```
1. CLAUDE.md §Deployment & Environments
2. MEMORY.md §Deployment Checklist (read all 15 items)
3. CLAUDE.md §Common Tasks → Deploying Database Changes
4. Run MEMORY.md §Before Production Deploy checklist
5. Run MEMORY.md §After Deploy checklist
6. Verify all systems operational
```
**Typical time**: 30 min planning + deploy time

---

## 🔍 Find Info By Topic

### Authentication
- [CLAUDE.md → Authentication & Authorization](./CLAUDE.md#authentication--authorization)
- [CLAUDE.md → Common Tasks → Adding a New Booking Field](./CLAUDE.md#adding-a-new-booking-field)
- [MEMORY.md → Architecture Decision #2 (Dual Realms)](./MEMORY.md#2-dual-better-auth-realms-customer-vs-staff)
- **Code**: `src/lib/auth/customer.ts`, `src/lib/auth/staff.ts`

### Database & Migrations
- [CLAUDE.md → Database Schema](./CLAUDE.md#database-schema--domain-model)
- [CLAUDE.md → Common Tasks → Adding a New Booking Field](./CLAUDE.md#adding-a-new-booking-field)
- [CLAUDE.md → Common Tasks → Deploying Database Changes](./CLAUDE.md#deploying-database-changes)
- [MEMORY.md → Database Snapshot](./MEMORY.md#database-snapshot-key-entities)
- **Code**: `prisma/schema.prisma`, `scripts/sync-prisma-schemas.mjs`

### Payments & Invoicing
- [CLAUDE.md → Payment Processing](./CLAUDE.md#payment-processing)
- [CLAUDE.md → Cancellation & Refunds](./CLAUDE.md#cancellation--refunds)
- [MEMORY.md → Known Limitation: Paystack Webhook Critical Path](./MEMORY.md#2-paystack-webhook-critical-path)
- **Code**: `src/lib/payment/paystack.ts`, `src/app/api/webhooks/paystack`

### GPS Tracking & Geofencing
- [CLAUDE.md → GPS Tracking](./CLAUDE.md#gps-tracking)
- [CLAUDE.md → GPS Tracking & Geofence Alerts](./CLAUDE.md#gps-tracking--geofence-alerts)
- [MEMORY.md → Architecture Decision #4 (Dual GPS Vendors)](./MEMORY.md#4-dual-gps-vendors-with-failover)
- [MEMORY.md → Architecture Decision #5 (Geofence Stateful Tracking)](./MEMORY.md#5-geofence-state-durable-tracking-geofencevehiclestate)
- **Code**: `src/lib/gps/`, `prisma/schema.prisma` (Geofence, GPSTrackingLog, GeofenceVehicleState)

### Bookings & Pricing
- [CLAUDE.md → Booking & Pricing](./CLAUDE.md#booking--pricing)
- [CLAUDE.md → Pricing & Audit](./CLAUDE.md#pricing--audit)
- [MEMORY.md → Architecture Decision #3 (PricingAuditLog)](./MEMORY.md#3-pricingrounditlog-for-all-pricing-changes)
- **Code**: `src/lib/pricing/`, `prisma/schema.prisma` (Booking, VehicleType, TaxRule, FeeRule, PricingAuditLog)

### Customer Support & AI Agent
- [CLAUDE.md → Support & AI](./CLAUDE.md#support--ai)
- [CLAUDE.md → Customer Support & AI Agent](./CLAUDE.md#customer-support--ai-agent)
- [MEMORY.md → Architecture Decision #6 (Async Support)](./MEMORY.md#6-support-conversations--ai-agent-asynchronous)
- **Code**: `src/lib/support/agent.ts`, `src/app/(customer)/support`

### KYC & Verification
- [CLAUDE.md → Incidents & Verification](./CLAUDE.md#incidents--verification)
- [CLAUDE.md → KYC & Verification](./CLAUDE.md#kyc--verification)
- **Code**: `src/lib/verification/smile.ts`, `src/app/(auth)/verify`

### Image Optimization
- [CLAUDE.md → Image Optimization](./CLAUDE.md#image-optimization)
- [MEMORY.md → Architecture Decision #7 (JSON Image Arrays)](./MEMORY.md#7-image-storage-as-json-arrays)
- **Code**: `src/lib/image/`, `src/app/api/upload`

### Environment Variables
- [CLAUDE.md → Environment & Configuration](./CLAUDE.md#environment--configuration)
- [MEMORY.md → Environment Validation](./MEMORY.md#environment-validation)
- **Config**: `.env.example`, `src/lib/env/registry.ts`, `prisma.config.ts`

### Performance & Caching
- [CLAUDE.md → Caching Strategy](./CLAUDE.md#caching-strategy)
- [MEMORY.md → Performance Baselines](./MEMORY.md#performance-baselines-targets)
- **Concepts**: TanStack Query, Redis (optional), HTTP caching, image lazy-load

### Deployment
- [CLAUDE.md → Deployment & Environments](./CLAUDE.md#deployment--environments)
- [MEMORY.md → Deployment Checklist](./MEMORY.md#deployment-checklist)
- [MEMORY.md → Before Production Deploy](./MEMORY.md#before-production-deploy)
- [MEMORY.md → After Deploy](./MEMORY.md#after-deploy)

### Testing
- [CLAUDE.md → Testing](./CLAUDE.md#testing)
- [MEMORY.md → Testing Reminders](./MEMORY.md#testing-reminders)
- **Framework**: Vitest, @testing-library/react

### Debugging
- [CLAUDE.md → Debugging & Troubleshooting](./CLAUDE.md#debugging--troubleshooting)
- [MEMORY.md → Debugging Reminders](./MEMORY.md#debugging-an-issue) (via escalation path)
- **Scripts**: `npm run check:env`, `prisma studio`, `npm run verify:*`

---

## 📋 Quick Reference Tables

### npm Scripts (by category)

**Development**
```bash
npm run dev              # Start dev server (localhost:3000)
npm run build           # Production build
npm run start           # Start production server
npm run type-check      # TypeScript validation
npm run lint            # Run ESLint
npm run format          # Format with Prettier
```

**Database**
```bash
npm run db:migrate      # Create + apply migration (dev)
npm run db:generate     # Regenerate Prisma client + sync schemas
npm run db:seed         # Seed initial data
npm run db:studio       # Open Prisma Studio UI
npm run db:sync-schemas # Sync SQLite → MySQL schema
```

**Testing**
```bash
npm run test            # Run tests once
npm run test:watch      # Watch mode
```

**Verification**
```bash
npm run check:env               # Validate env vars
npm run verify:auth             # Test auth flows
npm run verify:cancellation     # Test cancellation logic
npm run verify:geofence         # Test geofence logic
npm run verify:corporate-approval  # Test corporate approval
```

See [CLAUDE.md → package.json](./CLAUDE.md#project-structure) for full list.

---

## 🔗 External Resources

- **Next.js Docs**: https://nextjs.org/docs/app
- **Prisma Docs**: https://www.prisma.io/docs
- **Better Auth Docs**: https://www.better-auth.com
- **React Docs**: https://react.dev
- **TypeScript Docs**: https://www.typescriptlang.org/docs
- **Tailwind CSS**: https://tailwindcss.com/docs
- **shadcn/ui**: https://ui.shadcn.com
- **Zod Docs**: https://zod.dev
- **TanStack Query**: https://tanstack.com/query/latest
- **Paystack API**: https://paystack.com/docs/api
- **Smile ID Docs**: https://docs.smileid.com
- **Anthropic Claude API**: https://docs.anthropic.com

---

## 🤝 Contributing Guidelines

When making changes to the project:

1. **New Feature**: Update both [CLAUDE.md](./CLAUDE.md) and [MEMORY.md](./MEMORY.md) in the same PR if architecture changed
2. **Bug Fix**: No documentation change needed (unless it's a common gotcha)
3. **Architecture Change**: Update [CLAUDE.md](./CLAUDE.md) §Architecture Decisions section + [MEMORY.md](./MEMORY.md) §In-Progress Work
4. **Deployment Issue**: Document workaround in [MEMORY.md](./MEMORY.md) §Known Limitations
5. **Environment Change**: Update [CLAUDE.md](./CLAUDE.md) §Environment & Configuration + `.env.example` + `src/lib/env/registry.ts`

---

## 📅 Documentation Maintenance

| Document | Last Updated | Review Frequency | Owner |
|----------|-------------|------------------|-------|
| [CLAUDE.md](./CLAUDE.md) | 2026-08-30 | Quarterly (on feature release) | Dev team |
| [MEMORY.md](./MEMORY.md) | 2026-08-30 | Monthly (sprint retro) | Dev team |
| [IMPLEMENT.md](./IMPLEMENT.md) | TBD | On spec change | Product/Dev |
| [README.md](./README.md) | TBD | On setup change | Dev team |

**Next Review**: End of Q3 2026 (0.2.0 release)

---

## 🆘 Troubleshooting Documentation

**Can't find what you need?**

1. **Search this file** (DOCS.md) for keywords
2. **Check [CLAUDE.md](./CLAUDE.md) index** — searchable by topic
3. **Check [MEMORY.md](./MEMORY.md) index** — searchable by feature area
4. **Use Ctrl+F** in CLAUDE.md or MEMORY.md to search for exact terms
5. **Check code comments** in `src/` for inline documentation
6. **File a GitHub issue** if something is missing or unclear

---

## 📞 Ask Questions

- **"How do I...?"** → Check the relevant reading path above
- **"Why is...?"** → Check [MEMORY.md](./MEMORY.md) §Architecture Decisions
- **"What's broken?"** → Check [CLAUDE.md](./CLAUDE.md) §Debugging or [MEMORY.md](./MEMORY.md) §Known Limitations
- **"Is this safe to change?"** → Check [CLAUDE.md](./CLAUDE.md) first, then ask in code review

---

**Last Reviewed**: 2026-08-30  
**Maintainer**: Development team  
**Questions?** Open an issue or check the docs above.
