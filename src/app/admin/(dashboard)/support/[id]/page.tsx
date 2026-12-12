import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { ArrowLeft, Bot, MessageSquare, User } from 'lucide-react';

import { requireRole } from '@/lib/auth/require-staff-session';
import { prisma } from '@/lib/db/prisma';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SupportConversationPanel } from '@/components/dashboard/SupportConversationPanel';

export const dynamic = 'force-dynamic';

export const generateMetadata = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  return { title: `Support Conversation ${id.slice(-8)}` };
};

const STATUS_BADGES: Record<string, { label: string; className: string }> = {
  OPEN: { label: 'Open', className: 'bg-blue-100 text-blue-800' },
  ESCALATED: { label: 'Escalated', className: 'bg-amber-100 text-amber-800' },
  RESOLVED: { label: 'Resolved', className: 'bg-green-100 text-green-800' },
  CLOSED: { label: 'Closed', className: 'bg-gray-100 text-gray-800' },
};

const SENDER_META: Record<
  string,
  { label: string; icon: typeof User; align: string; className: string }
> = {
  CUSTOMER: {
    label: 'Customer',
    icon: User,
    align: 'self-start',
    className: 'bg-blue-100 text-blue-900',
  },
  AI_AGENT: {
    label: 'AI Agent',
    icon: Bot,
    align: 'self-start',
    className: 'bg-gray-100 text-gray-800',
  },
  STAFF: {
    label: 'Staff',
    icon: MessageSquare,
    align: 'self-end',
    className: 'bg-green-100 text-green-900',
  },
};

const SupportConversationDetailPage = async ({ params }: { params: Promise<{ id: string }> }) => {
  const staff = await requireRole(
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );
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

  const status = STATUS_BADGES[conversation.status] ?? {
    label: conversation.status,
    className: 'bg-gray-100 text-gray-800',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">Support conversation</h1>
          <p className="mt-2 text-gray-600">
            {conversation.customer.fullName} · {conversation.customer.email}
          </p>
        </div>
        <Link href="/admin/support">
          <Button variant="outline">
            <ArrowLeft className="w-4 h-4 mr-2" />
            All conversations
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                Thread
                <Badge className={status.className}>{status.label}</Badge>
              </CardTitle>
              <CardDescription>
                Opened {formatDistanceToNow(new Date(conversation.createdAt), { addSuffix: true })}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {conversation.messages.length === 0 ? (
                <p className="text-center text-gray-500 py-8">No messages yet</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {conversation.messages.map((message) => {
                    const meta = SENDER_META[message.sender] ?? SENDER_META.AI_AGENT;
                    const SenderIcon = meta.icon;
                    return (
                      <div key={message.id} className={`flex flex-col max-w-[85%] ${meta.align}`}>
                        <p className="flex items-center gap-1.5 text-xs text-gray-500 mb-1">
                          <SenderIcon className="w-3.5 h-3.5" />
                          {meta.label}
                        </p>
                        <div className={`rounded-lg px-3 py-2 text-sm ${meta.className}`}>
                          {message.content}
                        </div>
                        <p className="text-xs text-gray-400 mt-1">
                          {formatDistanceToNow(new Date(message.createdAt), { addSuffix: true })}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Customer</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-gray-600">
              <p>
                <span className="font-semibold text-gray-900">
                  {conversation.customer.fullName}
                </span>
              </p>
              <p>{conversation.customer.email}</p>
              {conversation.customer.phone && <p>{conversation.customer.phone}</p>}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assignment</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-gray-600">
              {conversation.assignedStaff ? (
                <p>Assigned to {conversation.assignedStaff.fullName}</p>
              ) : (
                <p>Unassigned — still AI-handled</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Staff controls — takeover, reply, status (PRD §6.16). */}
      <SupportConversationPanel
        conversationId={conversation.id}
        currentStaffId={staff.id}
        initialConversation={{
          id: conversation.id,
          status: conversation.status,
          assignedStaffId: conversation.assignedStaffId,
          assignedStaff: conversation.assignedStaff,
        }}
      />
    </div>
  );
};

export default SupportConversationDetailPage;
