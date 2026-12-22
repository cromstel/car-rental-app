/**
 * The one list of every environment variable this app reads — IMPLEMENT.md §4.
 *
 * It exists because `.env`, `.env.local`, `.env.example` and the docs had
 * already drifted apart: `.env` was missing `SEED_ADMIN_EMAIL` and
 * `SEED_ADMIN_PASSWORD`, which is why `npm run db:seed` quietly skipped
 * creating the first administrator and nobody could log in;
 * `NEXT_PUBLIC_TURNSTILE_SITE_KEY` was in the example but not in `.env`,
 * so the CAPTCHA widget would have rendered blank; and `.env.local` — the
 * file `.env.example`'s own header tells you to create — did not exist at
 * all. A checklist kept in four places is a checklist that is wrong in at
 * least three.
 *
 * `scripts/check-env.ts` (`npm run check:env`) reads this and reports what
 * is missing, grouped by what will actually break. Add a variable here the
 * moment you add a `process.env.X` anywhere, and the checker will start
 * demanding it.
 *
 * **Requirement levels** describe when the absence bites, which is not the
 * same as how important the variable is:
 *
 *  - `boot`     — the app cannot start or serve a page without it.
 *  - `feature`  — everything else works; one capability fails, usually at
 *                 the worst possible moment (a customer pressing Pay).
 *  - `dev-only` — tooling and bootstrap. Must NOT be set in production.
 *  - `optional` — has a working default in code; set it to override.
 */

export type EnvRequirement = 'boot' | 'feature' | 'dev-only' | 'optional';

export type EnvVariable = {
  name: string;
  group: string;
  requirement: EnvRequirement;
  /** What breaks, in the terms someone debugging at 2am would want. */
  description: string;
  /** A safe non-secret value for local development, where one exists. */
  devDefault?: string;
  /**
   * Placeholder shape for production, where it differs from dev. Without
   * this the production template inherits `file:./dev.db` and
   * `http://localhost:3030`, which is worse than no template at all:
   * plausible-looking values that are silently wrong.
   */
  prodPlaceholder?: string;
  /** True for values deliberately exposed to the browser. */
  publicToBrowser?: boolean;
  /** True when the value is a credential — never commit, never log. */
  secret?: boolean;
};

export const ENV_REGISTRY: readonly EnvVariable[] = [
  // --- Core -------------------------------------------------------------
  {
    name: 'DATABASE_URL',
    group: 'Core',
    requirement: 'boot',
    description:
      'SQLite locally, a MySQL connection string in production. Read in exactly two places under Prisma 7 — prisma.config.ts for Migrate and src/lib/db/prisma.ts for the driver adapter. The `file:` path resolves against the process working directory, i.e. the repo root, NOT prisma/.',
    devDefault: 'file:./dev.db',
    prodPlaceholder: 'mysql://USER:PASSWORD@HOST:3306/cit_car_rentals',
  },
  {
    name: 'PORT',
    group: 'Core',
    requirement: 'optional',
    description: 'Exclusive port number for the application server (must be 3030).',
    devDefault: '3030',
    prodPlaceholder: '3030',
  },

  // --- Bookings ---------------------------------------------------------
  {
    name: 'BOOKING_TURNAROUND_MINUTES',
    group: 'Bookings',
    requirement: 'optional',
    description:
      'Turnaround buffer between bookings, in whole minutes, for cleaning and return inspection (PRD §6.10). Each existing booking blocks its vehicle for its own window PLUS this many minutes afterwards. Defaults to 0 in code (src/lib/booking/availability.ts TURNAROUND_MINUTES) — CIT has not decided a duration, so 0 preserves current behaviour: a vehicle can be re-let the instant it is returned. Set e.g. 120 for a 2-hour gap. Both /api/availability and /api/bookings read this, so search and booking can never disagree. Open decision: TODO-CHECKLIST.md §16 "also outstanding" item 5.',
    devDefault: '0',
    prodPlaceholder: '0',
  },

  // --- Authentication ---------------------------------------------------
  {
    name: 'BETTER_AUTH_SECRET',
    group: 'Authentication',
    requirement: 'boot',
    secret: true,
    description:
      'Signs every session cookie for BOTH auth realms. Generate with `openssl rand -base64 32`. Never reuse across environments — sharing it between staging and production means a staging session is a valid production session.',
  },
  {
    name: 'BETTER_AUTH_URL',
    group: 'Authentication',
    requirement: 'boot',
    description:
      'Canonical app URL. Must match the origin the browser actually uses, or Better Auth rejects state-changing calls with MISSING_OR_NULL_ORIGIN.',
    devDefault: 'http://localhost:3030',
    prodPlaceholder: 'https://booking.your-domain.com',
  },
  {
    name: 'TURNSTILE_SITE_KEY',
    group: 'Authentication',
    requirement: 'feature',
    description:
      'Cloudflare Turnstile — CAPTCHA on registration and after repeated failed logins (IMPLEMENT.md §12).',
  },
  {
    name: 'NEXT_PUBLIC_TURNSTILE_SITE_KEY',
    group: 'Authentication',
    requirement: 'feature',
    publicToBrowser: true,
    description:
      'The SAME value as TURNSTILE_SITE_KEY. Next.js only exposes NEXT_PUBLIC_* to the browser, and the widget renders client-side, so both names must be set to the same key. A site key is meant to be public; the secret key below is not.',
  },
  {
    name: 'TURNSTILE_SECRET_KEY',
    group: 'Authentication',
    requirement: 'feature',
    secret: true,
    description: 'Server-side Turnstile verification. Never expose to the browser.',
  },

  // --- Payments ---------------------------------------------------------
  {
    name: 'MARKETPLACE_PARTNER_API_KEYS',
    group: 'Payments',
    requirement: 'feature',
    secret: true,
    description:
      'Comma-separated API keys for the fleet-marketplace partners that may read the availability/pricing feed (TODO-CHECKLIST.md §11, PRD §6.12). Sent as the `x-marketplace-api-key` header and compared in constant time. One key per partner, so a partner is revoked by removing its key and nothing else. Unset means the feed is CLOSED (every request is 401) — the correct steady state while no partner is confirmed.',
    prodPlaceholder: 'partner-key-1,partner-key-2',
  },
  {
    name: 'MARKETPLACE_WEBHOOK_SECRET',
    group: 'Payments',
    requirement: 'feature',
    secret: true,
    description:
      'HMAC-SHA256 secret for inbound marketplace booking webhooks (TODO-CHECKLIST.md §11). The signature is verified over the RAW request body in the `x-marketplace-signature` header, using the same helper as the GPS webhooks. Unset means the webhook cannot be verified at all, so the route returns 500 rather than accepting an unverifiable booking. Generate with `openssl rand -hex 32`.',
    prodPlaceholder: 'replace-with-a-long-random-value',
  },
  {
    name: 'PAYSTACK_SECRET_KEY',
    group: 'Payments',
    requirement: 'feature',
    secret: true,
    description:
      'Card + Mobile Money charges and refunds (PRD §6.6, §6.7). Server-side only. Without it, initializing a payment and reversing a cancellation both throw. Get from Paystack dashboard > API Keys.',
    prodPlaceholder: 'sk_live_XXXXXXXXXXXXXXXXXXXXXXXX',
  },
  {
    name: 'PAYSTACK_PUBLIC_KEY',
    group: 'Payments',
    requirement: 'optional',
    description:
      'Paystack publishable key. Not currently read by any code — the checkout is server-initialized and hosted by Paystack, so card details never reach this app. Kept for a future inline-checkout option. Get from Paystack dashboard > API Keys.',
    prodPlaceholder: 'pk_live_XXXXXXXXXXXXXXXXXXXXXXXX',
  },
  {
    name: 'PAYSTACK_WEBHOOK_SECRET',
    group: 'Payments',
    requirement: 'feature',
    secret: true,
    description:
      'HMAC-SHA512 verification of Paystack webhooks. THE webhook is the only thing that confirms a card/MoMo booking — the browser redirect back from Paystack is a hint, never proof. Unset means every webhook is rejected and no online payment is ever confirmed. Get from Paystack dashboard > Webhooks.',
    prodPlaceholder: 'whsec_XXXXXXXXXXXXXXXXXXXXXXXX',
  },
  {
    name: 'STRIPE_SECRET_KEY',
    group: 'Payments',
    requirement: 'optional',
    secret: true,
    description:
      'OPTIONAL, UNUSED: Stripe is a retained alternative gateway only — src/lib/stripe/index.ts is not imported by any route, action or script, and the stripe npm package is not a dependency (the file hand-rolls the API with fetch). Paystack is the live gateway (PAYSTACK_* above); nothing reads this key on any live code path. Do not set it expecting a Stripe checkout to appear.',
    prodPlaceholder: 'sk_live_XXXXXXXXXXXXXXXXXXXXXXXX',
  },
  {
    name: 'STRIPE_WEBHOOK_SECRET',
    group: 'Payments',
    requirement: 'optional',
    secret: true,
    description:
      'OPTIONAL, UNUSED: same status as STRIPE_SECRET_KEY — only src/lib/stripe/index.ts (unwired, see the header of that file) would read it. Paystack webhooks are verified with PAYSTACK_WEBHOOK_SECRET.',
    prodPlaceholder: 'whsec_XXXXXXXXXXXXXXXXXXXXXXXX',
  },

  // --- Identity verification -------------------------------------------
  {
    name: 'SMILE_ID_PARTNER_ID',
    group: 'Identity verification',
    requirement: 'feature',
    description: 'Smile ID partner identifier — KYC document + selfie checks (PRD §6.1).',
  },
  {
    name: 'SMILE_ID_API_KEY',
    group: 'Identity verification',
    requirement: 'feature',
    secret: true,
    description:
      'Smile ID API key, also used as the HMAC-SHA256 secret for webhook signature verification (dual-purpose). Server-side only — must never reach the client.',
  },
  {
    name: 'SMILE_ID_ENV',
    group: 'Identity verification',
    requirement: 'optional',
    description: 'sandbox | production. Defaults to sandbox in code, which is the safe default.',
    devDefault: 'sandbox',
    prodPlaceholder: 'production',
  },
  {
    name: 'DIDIT_API_KEY',
    group: 'Identity verification',
    requirement: 'feature',
    secret: true,
    description:
      'Didit API key — the alternative KYC provider (src/lib/didit). Required for the Didit verification session and webhook routes to function; the Smile ID variables above cover the primary provider. Server-side only — must never reach the client.',
  },
  {
    name: 'DIDIT_ENV',
    group: 'Identity verification',
    requirement: 'optional',
    description:
      'sandbox | production for Didit. Defaults to sandbox in code (src/lib/didit/index.ts), which is the safe default.',
    devDefault: 'sandbox',
    prodPlaceholder: 'production',
  },
  {
    name: 'DIDIT_WEBHOOK_SECRET',
    group: 'Identity verification',
    requirement: 'feature',
    secret: true,
    description:
      'Didit webhook signing secret. Without it every Didit webhook is rejected — the same fail-loudly rule as PAYSTACK_WEBHOOK_SECRET (CLAUDE.md §12).',
  },

  // --- GPS tracking -----------------------------------------------------
  {
    name: 'CARTRACK_API_KEY',
    group: 'GPS tracking',
    requirement: 'feature',
    secret: true,
    description:
      'Cartrack fleet tracking (PRD §6.8). Both vendors run in parallel in production — a vehicle picks one via Vehicle.gpsProvider — so both sets of credentials are normally set.',
  },
  {
    name: 'CARTRACK_ACCOUNT_ID',
    group: 'GPS tracking',
    requirement: 'feature',
    description: 'Cartrack account identifier.',
  },
  {
    name: 'TRAMIGO_API_KEY',
    group: 'GPS tracking',
    requirement: 'feature',
    secret: true,
    description: 'Tramigo fleet tracking (PRD §6.8).',
  },
  {
    name: 'TRAMIGO_ACCOUNT_ID',
    group: 'GPS tracking',
    requirement: 'feature',
    description: 'Tramigo account identifier.',
  },
  {
    name: 'CARTRACK_WEBHOOK_SECRET',
    group: 'GPS tracking',
    requirement: 'feature',
    secret: true,
    description:
      'HMAC-SHA256 verification of Cartrack push webhooks (lib/gps/webhook-verification.ts). Header name (x-cartrack-signature) is a documented placeholder until Cartrack docs are reachable (TODO-CHECKLIST.md §8) — same caveat as the placeholder payload shape — but the secret is real: unset, every Cartrack webhook 500s as a deployment fault. Get from the Cartrack webhook configuration.',
  },
  {
    name: 'TRAMIGO_WEBHOOK_SECRET',
    group: 'GPS tracking',
    requirement: 'feature',
    secret: true,
    description:
      'Same role as CARTRACK_WEBHOOK_SECRET for the Tramigo push webhook (x-tramigo-signature). Get from the Tramigo webhook configuration.',
  },
  {
    name: 'CARTRACK_API_URL',
    group: 'GPS tracking',
    requirement: 'optional',
    description:
      'The regional API base URL for Cartrack, including the /rest suffix (e.g. https://fleetapi-ng.cartrack.com/rest). Cartrack is regional: a credential from one region is rejected by another, so this must name the region that issued the account. Defaults to fleetapi-za in code.',
    devDefault: 'https://fleetapi-za.cartrack.com/rest',
    prodPlaceholder: 'https://fleetapi-ng.cartrack.com/rest',
  },
  {
    name: 'TRAMIGO_API_URL',
    group: 'GPS tracking',
    requirement: 'optional',
    description:
      'The Tramigo API base URL. Immobilisation commands are sent to a different host (tramigocloud.com, not this one), which TRAMIGO_COMMAND_BASE_URL overrides if Tramigo provisions you on another.',
    devDefault: 'https://api.tracking.tramigocloud.com',
    prodPlaceholder: 'https://api.tracking.tramigocloud.com',
  },
  {
    name: 'TRAMIGO_COMMAND_BASE_URL',
    group: 'GPS tracking',
    requirement: 'optional',
    description:
      "The host Tramigo accepts remote commands on (immobilisation). Differs from TRAMIGO_API_URL in the vendor's own setup, so it is a separate variable rather than an assumption baked into code. Defaults to https://tramigocloud.com.",
    devDefault: 'https://tramigocloud.com',
    prodPlaceholder: 'https://tramigocloud.com',
  },

  // --- AI support agent -------------------------------------------------
  {
    name: 'OPENAI_API_KEY',
    group: 'AI support agent',
    requirement: 'feature',
    secret: true,
    description: 'Unified FreeLLMAPI proxy API key (authenticated via OpenAI-compatible endpoint).',
  },
  {
    name: 'OPENAI_BASE_URL',
    group: 'AI support agent',
    requirement: 'optional',
    description: 'OpenAI-compatible base URL for the local FreeLLMAPI proxy.',
    devDefault: 'http://127.0.0.1:3001/v1',
  },
  {
    name: 'NVIDIA_API_KEY',
    group: 'AI support agent',
    requirement: 'optional',
    secret: true,
    description:
      'NVIDIA NIM API key for accessing state-of-the-art open models (https://build.nvidia.com).',
  },
  {
    name: 'AI_SUPPORT_MODEL',
    group: 'AI support agent',
    requirement: 'optional',
    description:
      'Model identifier supporting 1M+ tokens. Defaults in code; review against current recommendations on each dependency pass (IMPLEMENT.md §11).',
    devDefault: 'particle-ai/particle-1:free',
  },

  // --- Media ------------------------------------------------------------
  {
    name: 'IMAGE_MAX_UPLOAD_MB',
    group: 'Media',
    requirement: 'optional',
    description:
      'Rejects raw uploads above this size before they reach the Sharp pipeline (IMPLEMENT.md §9). Defaults to 15 in code.',
    devDefault: '15',
  },
  {
    name: 'IMAGE_STORAGE_BUCKET_URL',
    group: 'Media',
    requirement: 'feature',
    description:
      'Object storage target for optimized images and thumbnails. Unset is handled honestly: the upload route validates and optimizes, then answers 501 rather than pretending the file was stored.',
  },

  // --- Caching & Rate Limiting --------------------------------------------
  {
    name: 'REDIS_URL',
    group: 'Caching & Rate Limiting',
    requirement: 'optional',
    description:
      'Redis connection string for query caching, API rate limiting, and GPS provider health-check state. Falls back gracefully if unset — functionality degrades rather than crashing.',
    devDefault: 'redis://localhost:6379',
    prodPlaceholder: 'redis://USER:PASSWORD@HOST:6379',
  },

  // --- Notifications ----------------------------------------------------
  {
    name: 'NOTIFICATION_EMAIL_PROVIDER',
    group: 'Notifications',
    requirement: 'optional',
    description:
      'Which transactional email transport to use: "resend" (default), "sendgrid", or "smtp". All are implemented against published API specifications — see src/lib/notifications/providers/.',
    devDefault: 'resend',
    prodPlaceholder: 'resend',
  },
  {
    name: 'SMTP_HOST',
    group: 'Notifications',
    requirement: 'optional',
    description: 'SMTP server hostname for email delivery when NOTIFICATION_EMAIL_PROVIDER=smtp.',
    devDefault: 'localhost',
    prodPlaceholder: 'smtp.your-domain.com',
  },
  {
    name: 'SMTP_PORT',
    group: 'Notifications',
    requirement: 'optional',
    description: 'SMTP server port (e.g. 587 for STARTTLS or 465 for implicit TLS).',
    devDefault: '587',
    prodPlaceholder: '587',
  },
  {
    name: 'SMTP_USER',
    group: 'Notifications',
    requirement: 'optional',
    description: 'SMTP authentication username.',
  },
  {
    name: 'SMTP_PASSWORD',
    group: 'Notifications',
    requirement: 'optional',
    secret: true,
    description: 'SMTP authentication password.',
  },
  {
    name: 'SMTP_SECURE',
    group: 'Notifications',
    requirement: 'optional',
    description: 'Use implicit TLS for SMTP (true/false).',
    devDefault: 'false',
  },
  {
    name: 'NOTIFICATION_EMAIL_PROVIDER_KEY',
    group: 'Notifications',
    requirement: 'feature',
    secret: true,
    description:
      'Transactional email: booking confirmations, verification outcomes, invoice reminders, password resets (PRD §6.15). A Resend API key (re_…) or a SendGrid API key (SG.…).',
  },
  {
    name: 'NOTIFICATION_EMAIL_FROM',
    group: 'Notifications',
    requirement: 'feature',
    description:
      'The sending address for transactional email, e.g. "CIT Car Rentals <bookings@citgroup.com>". The domain must be verified with the provider, or every send is rejected with a 403.',
    devDefault: 'CIT Car Rentals <no-reply@example.com>',
    prodPlaceholder: 'CIT Car Rentals <bookings@YOUR-VERIFIED-DOMAIN>',
  },
  {
    name: 'NOTIFICATION_EMAIL_FROM_NAME',
    group: 'Notifications',
    requirement: 'optional',
    description:
      'Display name used by SendGrid only (Resend takes the name from NOTIFICATION_EMAIL_FROM). Defaults to "CIT Car Rentals".',
    devDefault: 'CIT Car Rentals',
  },
  {
    name: 'NOTIFICATION_SMS_PROVIDER',
    group: 'Notifications',
    requirement: 'optional',
    description:
      'Which SMS transport to use: "africastalking" (default) or "arkesel". Both cover Ghana; Arkesel is Ghana-native and registers sender IDs over its API.',
    devDefault: 'africastalking',
    prodPlaceholder: 'africastalking',
  },
  {
    name: 'NOTIFICATION_SMS_PROVIDER_KEY',
    group: 'Notifications',
    requirement: 'feature',
    secret: true,
    description:
      "Transactional SMS, including phone-verification OTP (PRD §6.1, §6.15). An Africa's Talking apiKey or an Arkesel api-key.",
  },
  {
    name: 'NOTIFICATION_SMS_USERNAME',
    group: 'Notifications',
    requirement: 'feature',
    description:
      'Africa\'s Talking app username (the account that owns the API key). Use "sandbox" to send to the free sandbox environment instead of the live network.',
    devDefault: 'sandbox',
    prodPlaceholder: 'YOUR_AFRICAS_TALKING_USERNAME',
  },
  {
    name: 'NOTIFICATION_SMS_SENDER_ID',
    group: 'Notifications',
    requirement: 'feature',
    description:
      "The registered sender ID shown on the recipient's handset — alphanumeric or shortcode. Ghana REQUIRES a registered sender ID: Africa's Talking's default sender only works in Kenya, and Arkesel caps senders at 11 characters.",
    devDefault: 'CITGROUP',
    prodPlaceholder: 'CITGROUP',
  },
  {
    name: 'NOTIFICATION_SMS_SANDBOX',
    group: 'Notifications',
    requirement: 'optional',
    description:
      'Set to "true" to send Arkesel messages to its sandbox instead of the live network. Ignored by Africa\'s Talking, which selects its sandbox by username instead.',
    devDefault: 'true',
  },
  {
    name: 'PUSH_NOTIFICATION_KEY',
    group: 'Notifications',
    requirement: 'feature',
    secret: true,
    description:
      'Expo push access token for the mobile companion app (PRD §6.15). Sent as "Authorization: Bearer <token>" to the Expo push service; required when enhanced push security is enabled on the Expo project.',
  },

  // --- Scheduler -------------------------------------------------------
  {
    name: 'CRON_SECRET',
    group: 'Scheduler',
    requirement: 'feature',
    secret: true,
    description:
      'Bearer credential the scheduled job presents to the sweep endpoints (booking reminders, invoice reminders, no-shows, licence expiry sweep, quarterly corporate review). Authorises ONLY those allowlisted routes — it is not a general API key. Compared in constant time and never logged, never placed in a URL. Generate with `openssl rand -hex 32`. Unset means the sweeps can only be driven by a staff member pressing the button in the admin UI.',
    prodPlaceholder: 'replace-with-a-long-random-value',
  },

  // --- Tooling ----------------------------------------------------------
  {
    name: 'SEED_ADMIN_EMAIL',
    group: 'Tooling (dev/staging only)',
    requirement: 'dev-only',
    description:
      'Email for the first Administrator created by scripts/seed.ts. Defaults in code, so it is optional — but set it deliberately rather than inheriting an example address.',
    devDefault: 'superadmin@cit-car-rentals.com',
  },
  {
    name: 'SEED_ADMIN_PASSWORD',
    group: 'Tooling (dev/staging only)',
    requirement: 'dev-only',
    secret: true,
    description:
      'Password for that first Administrator. WITHOUT IT THE SEED SILENTLY SKIPS creating any staff account, and there is then no way to log into the admin dashboard at all — this is exactly what happened before this registry existed. Minimum 12 characters. Never set in production.',
  },
  {
    name: 'VERIFY_BASE_URL',
    group: 'Tooling (dev/staging only)',
    requirement: 'optional',
    description:
      'Base URL that scripts/verify-auth.ts drives HTTP against. Defaults to http://localhost:3030.',
    devDefault: 'http://localhost:3030',
  },
] as const;

export const envGroups = (): string[] => [...new Set(ENV_REGISTRY.map((entry) => entry.group))];

export type EnvReport = {
  missing: EnvVariable[];
  present: EnvVariable[];
  /** Set in an environment where it must not be — e.g. a seed password in prod. */
  misplaced: EnvVariable[];
};

/**
 * Compare a set of environment values against the registry.
 *
 * Pure, so it is unit-testable without touching `process.env` — the same
 * reasoning as lib/pricing and lib/booking.
 */
export const reportEnv = (
  values: Record<string, string | undefined>,
  { production = false }: { production?: boolean } = {},
): EnvReport => {
  const isSet = (entry: EnvVariable) => {
    const value = values[entry.name];
    return typeof value === 'string' && value.trim().length > 0;
  };

  const required = ENV_REGISTRY.filter((entry) =>
    production
      ? entry.requirement === 'boot' || entry.requirement === 'feature'
      : entry.requirement === 'boot',
  );

  return {
    missing: required.filter((entry) => !isSet(entry)),
    present: ENV_REGISTRY.filter(isSet),
    misplaced: production
      ? ENV_REGISTRY.filter((entry) => entry.requirement === 'dev-only' && isSet(entry))
      : [],
  };
};
