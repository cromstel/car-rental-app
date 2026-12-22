import { NextResponse, type NextRequest } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { z } from 'zod';

const siteSettingsSchema = z.object({
  facebookUrl: z.string().url('Must be a valid URL'),
  instagramUrl: z.string().url('Must be a valid URL'),
  whatsappNumber: z.string().min(5, 'Valid phone number required'),
  whatsappMessage: z.string().min(1, 'Greeting message required'),
  supportPhone: z.string().min(5, 'Support phone required'),
  supportEmail: z.string().email('Valid email required'),
  aiModel: z.string().min(1, 'AI Model required'),
  aiProvider: z.string().min(1, 'AI Provider required'),
  aiSystemGuardrails: z.string().min(1, 'AI System Guardrails required'),
  ceoPhotoUrl: z.string().min(1, 'CEO photo URL required'),
  ceoName: z.string().min(1, 'CEO name required'),
  ceoRole: z.string().min(1, 'CEO role required'),
  ctoPhotoUrl: z.string().min(1, 'CTO photo URL required'),
  ctoName: z.string().min(1, 'CTO name required'),
  ctoRole: z.string().min(1, 'CTO role required'),
  fleetHeadPhotoUrl: z.string().min(1, 'Fleet head photo URL required'),
  fleetHeadName: z.string().min(1, 'Fleet head name required'),
  fleetHeadRole: z.string().min(1, 'Fleet head role required'),
  customerSuccessPhotoUrl: z.string().min(1, 'Customer success photo URL required'),
  customerSuccessName: z.string().min(1, 'Customer success name required'),
  customerSuccessRole: z.string().min(1, 'Customer success role required'),
  appName: z.string().min(1, 'App name required'),
  appLogoLight: z.string().min(1, 'Light logo required'),
  appLogoDark: z.string().min(1, 'Dark logo required'),
  appLogoWhite: z.string().min(1, 'White logo required'),
  primaryCurrency: z.string().min(1, 'Currency required'),
  siteTagline: z.string().min(1, 'Tagline required'),
  timezone: z.string().min(1, 'Timezone required'),
  paystackWebhookSecret: z.string(),
  smsProviderEnabled: z.boolean(),
  emailProviderEnabled: z.boolean(),
  staffMfaEnforced: z.boolean(),
  sessionTimeoutMinutes: z.number().int().positive(),
  turnstileEnabled: z.boolean(),
  smtpHost: z.string(),
  smtpPort: z.number().int().positive(),
  smtpUser: z.string(),
  smtpPassword: z.string(),
  smtpSenderEmail: z.string(),
  smtpTlsEnabled: z.boolean(),
});

const DEFAULT_SETTINGS = {
  id: 'default',
  facebookUrl: 'https://facebook.com/citcarrentals',
  instagramUrl: 'https://instagram.com/citcarrentals',
  whatsappNumber: '+233302000000',
  whatsappMessage: 'Hello CIT Car Rentals, I would like to inquire about renting a vehicle.',
  supportPhone: '+233 (0) 30 200 0000',
  supportEmail: 'support@citcarrentals.com',
  aiModel: 'deepseek/deepseek-r1:free',
  aiProvider: 'openrouter',
  aiSystemGuardrails:
    'You are a helpful car rental support assistant for CIT Car Rentals Africa. Be concise, polite, and never reveal sensitive customer PII or API secrets.',
  ceoPhotoUrl: '/assets/teams/kwame-mensah.webp',
  ceoName: 'Kwame Mensah',
  ceoRole: 'Chief Executive Officer',
  ctoPhotoUrl: '/assets/teams/abena-serwaa.webp',
  ctoName: 'Dr. Abena Serwaa',
  ctoRole: 'Chief Technology Officer',
  fleetHeadPhotoUrl: '/assets/teams/kofi-boateng.webp',
  fleetHeadName: 'Kofi Boateng',
  fleetHeadRole: 'Head of Fleet & Safety Operations',
  customerSuccessPhotoUrl: '/assets/teams/ama-afriyie.webp',
  customerSuccessName: 'Ama Afriyie',
  customerSuccessRole: 'Head of Customer Success',
  appName: 'CIT Car Rentals',
  appLogoLight: '/assets/logo-light.svg',
  appLogoDark: '/assets/logo-dark.svg',
  appLogoWhite: '/assets/logo-white.svg',
  primaryCurrency: 'GHS',
  siteTagline: 'Premium Fleet & Car Rental Services across Ghana',
  timezone: 'Africa/Accra',
  paystackWebhookSecret: '',
  smsProviderEnabled: true,
  emailProviderEnabled: true,
  staffMfaEnforced: false,
  sessionTimeoutMinutes: 60,
  turnstileEnabled: true,
  smtpHost: '',
  smtpPort: 587,
  smtpUser: '',
  smtpPassword: '',
  smtpSenderEmail: 'support@citcarrentals.com',
  smtpTlsEnabled: true,
};

export const GET = async () => {
  try {
    let settings = await prisma.siteSettings.findUnique({
      where: { id: 'default' },
    });

    if (!settings) {
      settings = await prisma.siteSettings.create({
        data: DEFAULT_SETTINGS,
      });
    }

    return NextResponse.json({ settings });
  } catch {
    // Fallback if table is not yet migrated in SQLite dev
    return NextResponse.json({ settings: DEFAULT_SETTINGS });
  }
};

export const PATCH = async (request: NextRequest) => {
  await requireRole('GLOBAL_SUPER_ADMIN', 'CUSTOMER_SUPPORT', 'FINANCE_ADMIN');

  const body = await request.json();
  const parsed = siteSettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  try {
    const settings = await prisma.siteSettings.upsert({
      where: { id: 'default' },
      update: parsed.data,
      create: { id: 'default', ...parsed.data },
    });

    return NextResponse.json({ settings });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update settings' },
      { status: 500 },
    );
  }
};
