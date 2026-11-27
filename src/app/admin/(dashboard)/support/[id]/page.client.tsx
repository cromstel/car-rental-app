'use client';

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatDistanceToNow } from 'date-fns';
import { useState } from 'react';
import { ArrowLeft, Bot, MessageSquare, User, Send, Loader2, CheckCircle, XCircle } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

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

export default function SupportConversationDetailPageClient({
  conversation,
  staffSessionId,
}: {
  conversation: any;
  staffSessionId: string;
}) {
  const id = conversation.id;
  const status = STATUS_BADGES[conversation.status] ?? {
    label: conversation.status,
    className: 'bg-gray-100 text-gray-800',
  };

  const canTakeOver = !conversation.assignedStaff || conversation.assignedStaff.id === staffSessionId;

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
                <div className="flex flex-col gap-3" id="messages-container">
                  {conversation.messages.map((message: any) => {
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

              {/* Staff Reply Form */}
              {conversation.status === 'OPEN' || conversation.status === 'ESCALATED' ? (
                <StaffReplyForm conversationId={id} assignedStaffId={conversation.assignedStaff?.id} />
              ) : (
                <p className="text-center text-gray-500 py-4">
                  This conversation is {conversation.status.toLowerCase()} and cannot receive new messages.
                </p>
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
              <CardTitle>Assignment & Status</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <label className="text-sm font-medium text-gray-700">Assigned to</label>
                {conversation.assignedStaff ? (
                  <div className="flex items-center gap-2 mt-1">
                    <p className="font-medium">{conversation.assignedStaff.fullName}</p>
                    {canTakeOver && (
                      <form action={`/api/admin/support/${id}/unassign`} method="POST">
                        <Button type="submit" variant="ghost" size="sm" className="text-destructive">
                          Unassign
                        </Button>
                      </form>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 mt-1">
                    <p className="text-gray-500">Unassigned</p>
                    <form action={`/api/admin/support/${id}/assign`} method="POST">
                      <input type="hidden" name="staffId" value={staffSessionId} />
                      <Button type="submit" size="sm">
                        Take over
                      </Button>
                    </form>
                  </div>
                )}
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700">Status</label>
                <select
                  defaultValue={conversation.status}
                  onChange={(e) => {
                    const form = document.createElement('form');
                    form.method = 'POST';
                    form.action = `/api/admin/support/${id}/status`;
                    const input = document.createElement('input');
                    input.type = 'hidden';
                    input.name = 'status';
                    input.value = e.target.value;
                    form.appendChild(input);
                    document.body.appendChild(form);
                    form.submit();
                  }}
                  className="mt-1 w-full rounded-md border-gray-300 shadow-sm focus:border-primary focus:ring-primary sm:text-sm p-2"
                >
                  <option value="OPEN">Open</option>
                  <option value="ESCALATED">Escalated</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

// Client component for staff reply form
const StaffReplyForm = ({ conversationId, assignedStaffId }: { conversationId: string; assignedStaffId?: string }) => {
  const [content, setContent] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    setIsSending(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin/support/${conversationId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: content.trim() }),
      });

      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || 'Failed to send reply');
      }

      setContent('');
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send reply');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="border-t border-gray-200 pt-4 mt-4">
      <h3 className="text-sm font-medium text-gray-900 mb-2">Reply as Staff</h3>
      <div className="flex gap-2">
        <Input
          type="text"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Type your reply..."
          className="flex-1"
          disabled={isSending}
        />
        <Button type="submit" disabled={isSending || !content.trim()}>
          {isSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </Button>
      </div>
      {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
    </form>
  );
};
