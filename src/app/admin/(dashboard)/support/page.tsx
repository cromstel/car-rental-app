import { requireRole } from '@/lib/auth/require-staff-session';
import { prisma } from '@/lib/db/prisma';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MessageSquare, AlertCircle, Clock } from 'lucide-react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';

export const metadata = {
  title: 'Support Conversations',
  description: 'View and manage customer support conversations',
};

const SupportConversationsPage = async () => {
  await requireRole(
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );

  const conversations = await prisma.supportConversation.findMany({
    include: {
      customer: {
        select: { id: true, fullName: true, email: true },
      },
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
      assignedStaff: {
        select: { id: true, fullName: true },
      },
    },
    orderBy: { updatedAt: 'desc' },
    take: 50,
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'OPEN':
        return <Badge className="bg-blue-100 text-blue-800">Open</Badge>;
      case 'ESCALATED':
        return <Badge className="bg-amber-100 text-amber-800">Escalated</Badge>;
      case 'RESOLVED':
        return <Badge className="bg-green-100 text-green-800">Resolved</Badge>;
      case 'CLOSED':
        return <Badge className="bg-gray-100 text-gray-800">Closed</Badge>;
      default:
        return <Badge>{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-gray-900">Support Conversations</h1>
        <p className="mt-2 text-gray-600">
          View and manage customer support conversations and escalations
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Open conversations</p>
                <p className="text-2xl font-bold">
                  {conversations.filter((c) => c.status === 'OPEN').length}
                </p>
              </div>
              <MessageSquare className="w-8 h-8 text-gray-400" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Escalated</p>
                <p className="text-2xl font-bold">
                  {conversations.filter((c) => c.status === 'ESCALATED').length}
                </p>
              </div>
              <AlertCircle className="w-8 h-8 text-amber-400" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Resolved</p>
                <p className="text-2xl font-bold">
                  {conversations.filter((c) => c.status === 'RESOLVED').length}
                </p>
              </div>
              <MessageSquare className="w-8 h-8 text-green-400" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total</p>
                <p className="text-2xl font-bold">{conversations.length}</p>
              </div>
              <Clock className="w-8 h-8 text-blue-400" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Conversations List */}
      <Card>
        <CardHeader>
          <CardTitle>Recent conversations</CardTitle>
          <CardDescription>Latest customer support conversations and their status</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {conversations.length === 0 ? (
              <p className="text-center text-gray-500 py-8">No conversations yet</p>
            ) : (
              <div className="space-y-2">
                {conversations.map((conv) => (
                  <div
                    key={conv.id}
                    className="flex items-start justify-between p-4 border border-gray-200 rounded-lg hover:bg-gray-50"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1">
                        <p className="font-semibold text-gray-900 truncate">
                          {conv.customer.fullName}
                        </p>
                        {getStatusBadge(conv.status)}
                      </div>
                      <p className="text-sm text-gray-600 truncate">{conv.customer.email}</p>
                      {conv.messages[0] && (
                        <p className="text-sm text-gray-500 mt-2 line-clamp-2">
                          {conv.messages[0].content}
                        </p>
                      )}
                      <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                        <span>
                          Created{' '}
                          {formatDistanceToNow(new Date(conv.createdAt), { addSuffix: true })}
                        </span>
                        {conv.assignedStaff && (
                          <span>Assigned to {conv.assignedStaff.fullName}</span>
                        )}
                      </div>
                    </div>
                    <Link href={`/admin/support/${conv.id}`}>
                      <Button variant="outline" size="sm">
                        View
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default SupportConversationsPage;
