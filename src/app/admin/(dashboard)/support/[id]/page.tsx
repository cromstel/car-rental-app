import { notFound } from 'next/navigation';
import { requireRole, getStaffSession } from '@/lib/auth/require-staff-session';
import { prisma } from '@/lib/db/prisma';
import SupportConversationDetailPageClient from './page.client';

export const dynamic = 'force-dynamic';

export const generateMetadata = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return { title: `Support Conversation ${id.slice(-8)}` };
};

export default async function SupportConversationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const staffSession = await getStaffSession();
  if (!staffSession) {
    notFound();
  }
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'FINANCE_ADMIN', 'ADMIN');
  const { id } = await params;

  const conversation = await prisma.supportConversation.findUnique({
    where: { id },
    include: {
      customer: {
        select: { id: true, fullName: true, email: true, phone: true },
      },
      assignedStaff: {
        select: { id: true, fullName: true },
      },
      messages: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          sender: true,
          content: true,
          createdAt: true,
        },
      },
    },
  });

  if (!conversation) notFound();

  return <SupportConversationDetailPageClient conversation={conversation} staffSessionId={staffSession.id} />;
}
