# Security Policy

## Supported Versions

| Version | Supported          |
| ------- | ------------------ |
| 1.x.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

We take the security of CIT Car Rentals Africa seriously. If you discover a security vulnerability, please report it responsibly by following the process below.

### How to Report

**Please do NOT report security vulnerabilities through public GitHub issues.**

Instead, send an email to **security@citcarrentals.com** with the following details:

- A description of the vulnerability
- Steps to reproduce the issue
- Potential impact assessment
- Any suggested fixes (if available)

You can also use GitHub's private vulnerability reporting feature:

1. Go to the [Security tab](https://github.com/cromstelit/car-rental-app/security) of this repository
2. Click "Report a vulnerability"
3. Fill in the details and submit

### What to Expect

- **Acknowledgment**: We will acknowledge receipt of your report within 48 hours
- **Initial Assessment**: We will provide an initial assessment within 5 business days
- **Regular Updates**: We will keep you informed of progress at least every 14 days
- **Resolution Timeline**: We aim to resolve critical vulnerabilities within 90 days

### Scope

This security policy applies to the following components:

- **Web Application** (Next.js/React): Customer portal, admin dashboard, public pages
- **API Routes & Server Actions**: Booking, payment, authentication, fleet management
- **Database Layer** (Prisma/MySQL): Data access, migrations, queries
- **Authentication Systems** (Better Auth): Customer and staff realms, 2FA, sessions
- **Third-party Integrations**:
  - Paystack (payments)
  - Smile ID (KYC verification)
  - Cartrack/Tramigo (GPS tracking)
  - Cloudflare Turnstile (CAPTCHA)
  - Anthropic Claude API (AI support agent)

### Out of Scope

- Third-party services (report directly to their security teams)
- Issues requiring physical access to devices
- Social engineering attacks
- Denial of service attacks (report to hosting provider)
- Vulnerabilities in dependencies (report to the respective maintainers)

### Safe Harbor

We support safe harbor for security researchers who:

- Make a good faith effort to avoid privacy violations, destruction of data, and interruption or degradation of our services
- Only interact with accounts you own or with explicit permission of the account holder
- Provide us reasonable time to remediate before any public disclosure
- Do not access, modify, or delete data that does not belong to you

### Recognition

We appreciate responsible disclosure and will acknowledge contributors in our security advisories (with permission).

---

## Security Best Practices for Contributors

### Code Changes

- All code must pass CI checks (linting, type-checking, tests)
- No secrets in code - use environment variables
- Validate all inputs server-side (Zod schemas)
- Use parameterized queries (Prisma handles this)
- Follow principle of least privilege for database access

### Dependencies

- Run `npm audit` regularly
- Update dependencies with `npm update` (test thoroughly)
- Review dependency licenses and maintenance status

### Environment Security

- Never commit `.env` files
- Rotate secrets regularly (API keys, database passwords)
- Use different credentials for dev/staging/production
- Enable 2FA on all service accounts

### Data Protection

- Encrypt sensitive data at rest (PII, payment info)
- Use HTTPS in production (enforced by hosting)
- Implement proper CORS headers
- Sanitize user inputs before rendering
- Log security events without exposing sensitive data

---

## Contact

For security-related questions or concerns:

- **Email**: security@citcarrentals.com
- **PGP Key**: Available on request

For general questions about the project, use [GitHub Discussions](https://github.com/cromstelit/car-rental-app/discussions).
