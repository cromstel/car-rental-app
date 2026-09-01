# Setup & Deployment Guide — CIT Car Rentals

> **Status**: Development build with all features implemented. This guide covers local setup and production deployment.

---

## Quick Start (Development)

### 1. Clone and install

```bash
git clone https://github.com/cromstel/car-rental-app.git
cd car-rental-app
npm install
```

### 2. Set up the database

```bash
# Generate Prisma client and create dev database
npm run db:generate
npm run db:seed

# Optional: open Prisma Studio to inspect data
npm run db:studio
```

### 3. Configure environment variables

```bash
# Copy the example template
cp .env.example .env.local

# Edit .env.local with your values (see "Environment Variables" section below)
nano .env.local
```

**Required for local development:**
- `BETTER_AUTH_SECRET` — generate with `openssl rand -base64 32`
- `SEED_ADMIN_PASSWORD` — at least 12 characters (used by `npm run db:seed`)

### 4. Start the dev server

```bash
npm run dev
```

Visit http://localhost:3000. First admin account:
- **Email**: `admin@cit-car-rentals.example` (or your SEED_ADMIN_EMAIL)
- **Password**: your SEED_ADMIN_PASSWORD

---

## Environment Variables

Every variable is defined in `src/lib/env/registry.ts`. Run `npm run check:env` to audit what's missing.

### Core (Must Set)

| Variable | Purpose | Example |
|----------|---------|---------|
| `DATABASE_URL` | SQLite (dev) or MySQL (prod) | `file:./dev.db` or `mysql://user:pass@host:3306/db` |
| `BETTER_AUTH_SECRET` | Session cookie signing key | `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | App canonical URL | `http://localhost:3000` or `https://booking.example.com` |
| `SEED_ADMIN_PASSWORD` | First admin password (dev only) | `MySecurePassword123!` (min 12 chars) |

### Authentication (CAPTCHA)

To enable registration/login protection, set up **Cloudflare Turnstile**:

1. Go to https://dash.cloudflare.com/
2. Account Home > Turnstile > Create Site
3. Set:
   - **Domain**: `localhost:3000` (dev) or your domain (prod)
   - **Mode**: Managed (invisible by default)
4. Copy the **Site Key** and **Secret Key**

Environment variables:
```bash
TURNSTILE_SITE_KEY=xxxxx
NEXT_PUBLIC_TURNSTILE_SITE_KEY=xxxxx  # Same as above
TURNSTILE_SECRET_KEY=xxxxx
```

### Payments (Paystack)

**For development/testing:**

1. Create a free account at https://dashboard.paystack.co/signup
2. Go to Settings > API Keys & Webhooks
3. Copy **Test** keys (not Live)

Environment variables:
```bash
PAYSTACK_SECRET_KEY=sk_test_XXXXXXXXXXXXXXXXXXXXXXXX
PAYSTACK_PUBLIC_KEY=pk_test_XXXXXXXXXXXXXXXXXXXXXXXX
PAYSTACK_WEBHOOK_SECRET=whsec_XXXXXXXXXXXXXXXXXXXXXXXX
```

**To receive webhook confirmations locally:**
- Install Paystack webhook proxy: https://github.com/PaystackOps/paystack-cli
- Or use ngrok: `ngrok http 3000` and configure the public URL in Paystack dashboard > Webhooks

### Identity Verification (Smile ID)

Smile ID verifies customer identity via document + selfie + liveness (Document Verification product, v3 API). The browser captures images and submits directly to Smile ID; results arrive asynchronously via webhook.

**For development:** Skip or use sandbox mode. Install `@smileid/web-sdk` (already in package.json).

**For production (real integration):**

1. Register at https://www.smileid.com/
2. Get Partner ID and API Key from your dashboard
3. Set environment variables:

```bash
SMILE_ID_PARTNER_ID=your-partner-id
SMILE_ID_API_KEY=your-api-key
SMILE_ID_ENV=sandbox  # or 'production' when ready
```

4. **Register the callback URL in Smile ID partner portal** — jobs will fail silently otherwise:
   - URL: `https://<your-domain>/api/verifications/smile-id/webhook`
   - Ensure this endpoint is publicly reachable (HTTPS only, no IP restrictions from Smile ID)

5. **Sandbox vs Production URLs:**
   - Sandbox: `https://testapi.smileidentity.com` (set `SMILE_ID_ENV=sandbox`)
   - Production: `https://api.smileidentity.com` (set `SMILE_ID_ENV=production`)

6. **Allowlist Smile ID callback IP addresses** if your hosting uses inbound firewall rules — Smile ID publishes IP ranges in their partner portal.

7. **Test with sandbox credentials and Smile ID test identities** before go-live. Verify the webhook is actually received and the customer's verificationStatus is updated.

### GPS Tracking (Cartrack & Tramigo)

Configure both vendors for dual-provider failover:

**Cartrack:**
```bash
CARTRACK_API_KEY=your-cartrack-key
CARTRACK_ACCOUNT_ID=your-cartrack-account-id
```

**Tramigo:**
```bash
TRAMIGO_API_KEY=your-tramigo-key
TRAMIGO_ACCOUNT_ID=your-tramigo-account-id
```

### AI Support Agent (Claude API)

1. Create account at https://console.anthropic.com
2. Generate API key in Settings > API Keys
3. Set:

```bash
ANTHROPIC_API_KEY=sk_live_XXXXXXXXXXXXXXXXXXXXXXXX
AI_SUPPORT_MODEL=claude-sonnet-4-5  # or latest stable model
```

### Media (Object Storage)

For image uploads (vehicles, inspections, documents):

```bash
IMAGE_STORAGE_BUCKET_URL=https://s3.example.com/bucket-name
IMAGE_MAX_UPLOAD_MB=15
```

If unset, uploads are validated and optimized locally but return 501 ("not implemented").

### Notifications (Email, SMS, Push)

```bash
NOTIFICATION_EMAIL_PROVIDER_KEY=your-email-provider-key
NOTIFICATION_SMS_PROVIDER_KEY=your-sms-provider-key
PUSH_NOTIFICATION_KEY=your-push-provider-key
```

### Caching & Rate Limiting (Redis)

Optional; falls back to in-memory caching if unset:

```bash
REDIS_URL=redis://localhost:6379  # dev
REDIS_URL=rediss://user:pass@prod-host:6379  # prod (SSL)
```

---

## Production Deployment

### Database Setup (MySQL)

1. Create a MySQL 8.0+ instance (AWS RDS, DigitalOcean, etc.)
2. Create database:

```sql
CREATE DATABASE cit_car_rentals CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'cit_user'@'%' IDENTIFIED BY 'secure_password';
GRANT ALL PRIVILEGES ON cit_car_rentals.* TO 'cit_user'@'%';
FLUSH PRIVILEGES;
```

3. Set environment variable:

```bash
DATABASE_URL=mysql://cit_user:secure_password@prod-mysql.example.com:3306/cit_car_rentals
```

4. Run migrations:

```bash
npm run db:migrate:deploy
```

### Redis Setup

Deploy Redis 6.0+ (AWS ElastiCache, Heroku Redis, etc.):

```bash
REDIS_URL=rediss://username:password@prod-redis.example.com:6379
```

### Environment Variables (Production)

Copy `.env.production.example` and fill in all production values:

```bash
cp .env.production.example .env.production

# Edit with real values for:
# - DATABASE_URL (MySQL)
# - REDIS_URL (Redis)
# - BETTER_AUTH_SECRET (new generated value)
# - BETTER_AUTH_URL (your domain)
# - All payment, SMS, email, GPS, and third-party credentials
```

**Critical:** Never commit `.env` or `.env.production` to git. Use CI/CD secrets instead.

### Build and Deploy

```bash
# Build
npm run build

# Test build locally
npm start

# Deploy to your hosting (Vercel, AWS, Railway, etc.)
# Environment variables should be injected via CI/CD secrets
```

### Post-Deployment Checklist

- [ ] Database migration ran successfully (`npm run db:migrate:deploy`)
- [ ] All required secrets are set via CI/CD or environment
- [ ] Paystack webhook URL registered in dashboard
- [ ] Turnstile domain configured for your domain
- [ ] Redis connection working (check logs for connection errors)
- [ ] First admin account created (or import from staging)
- [ ] HTTPS enforced (all production traffic should be encrypted)
- [ ] Monitoring/logging set up (CloudWatch, Sentry, DataDog, etc.)
- [ ] Backups configured for MySQL database

---

## Common Tasks

### Seed production with sample data (staging only)

```bash
DATABASE_URL=mysql://... npm run db:seed
```

### Reset local database

```bash
rm dev.db
npm run db:seed
```

### Check environment audit

```bash
npm run check:env

# Generate new .env.example from registry
npm run check:env -- --write
```

### Run verification scripts

After `npm run dev` is running:

```bash
# Branch management CRUD
npm run verify:branch-crud

# Vehicle & fleet management CRUD
npm run verify:vehicle-crud

# Tax rules configuration
npm run verify:tax-rules

# Search & availability
npm run verify:search-availability

# AI support agent (requires ANTHROPIC_API_KEY)
npm run verify:ai-support

# Authentication & authorization
npm run verify:auth
npm run verify:authorization
```

---

## Troubleshooting

### "MISSING_OR_NULL_ORIGIN" from Better Auth

**Cause**: `BETTER_AUTH_URL` doesn't match your browser's origin.

**Fix**: Check that `BETTER_AUTH_URL` includes protocol, domain, and port (if non-standard):
```bash
# ✓ Correct
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_URL=https://booking.example.com

# ✗ Wrong
BETTER_AUTH_URL=localhost:3000     # Missing http://
BETTER_AUTH_URL=http://localhost   # Missing :3000
```

### No admin account created by seed

**Cause**: `SEED_ADMIN_PASSWORD` not set or too short.

**Fix**:
```bash
SEED_ADMIN_PASSWORD=MySecurePassword123!  # Min 12 characters
npm run db:seed
```

### Paystack webhook not confirming payment

**Cause**: `PAYSTACK_WEBHOOK_SECRET` not set or webhook URL not registered.

**Fix**:
1. Set `PAYSTACK_WEBHOOK_SECRET` from Paystack dashboard
2. Register webhook URL in Paystack > Settings > Webhooks:
   - URL: `https://your-domain.com/api/payments/paystack/webhook`
   - Events: Charge Success

### MySQL connection fails in production

**Cause**: Wrong connection string or network access not allowed.

**Fix**:
1. Verify `DATABASE_URL` format: `mysql://USER:PASSWORD@HOST:PORT/DATABASE`
2. Check that app server's IP is whitelisted in MySQL (VPC/security group)
3. Test connection locally: `mysql -h HOST -u USER -p` (enter PASSWORD at prompt)

### Redis connection times out

**Cause**: Redis instance not running or network unreachable.

**Fix**:
1. Verify `REDIS_URL` format: `redis://HOST:PORT` or `rediss://USER:PASS@HOST:PORT`
2. Check network access (security group, firewall)
3. Fall back to in-memory caching (unset `REDIS_URL`) if Redis unavailable

---

## Next Steps

1. **Local development**: Follow "Quick Start" above
2. **Feature implementation**: See `IMPLEMENT.md` for detailed technical specs
3. **Verification**: Run `npm run verify:*` scripts to confirm features work
4. **Staging deployment**: Follow "Production Deployment" on a staging MySQL/Redis
5. **Production go-live**: Complete post-deployment checklist above

---

## References

- **Paystack API**: https://paystack.com/docs/api
- **Smile ID Docs**: https://docs.smileid.com
- **Cloudflare Turnstile**: https://developers.cloudflare.com/turnstile/
- **Prisma 7**: https://www.prisma.io/docs/getting-started
- **Better Auth**: https://www.better-auth.com
- **Claude API**: https://docs.anthropic.com

For detailed product requirements, see `CIT_Car_Rentals_PRD.md`.
