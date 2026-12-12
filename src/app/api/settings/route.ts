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
  ceoPhotoUrl: z.string().min(1, 'CEO photo URL required'),
  ctoPhotoUrl: z.string().min(1, 'CTO photo URL required'),
  fleetHeadPhotoUrl: z.string().min(1, 'Fleet head photo URL required'),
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
  ceoPhotoUrl: '/assets/teams/kwame-mensah.webp',
  ctoPhotoUrl: '/assets/teams/abena-serwaa.webp',
  fleetHeadPhotoUrl: '/assets/teams/kofi-boateng.webp',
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
