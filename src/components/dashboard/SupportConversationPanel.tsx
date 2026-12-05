'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  useSupportConversationAction,
  type SupportConversationSummary,
  type SupportMessage,
} from '@/hooks/useSupportConversation';

/**
 * Staff takeover + reply controls for one support conversation —
 * PRD §6.16, TODO-CHECKLIST §13.
 *
 * The thread itself is rendered by the Server Component page (server-first
 * is the house style); this panel owns only the parts that need a browser:
 * claiming the thread, replying as a human, and moving the status. Every
 * write goes to /api/admin/support/[id], which derives the acting staff
 * member from the server-side session — this component never sends a staff
 * id, so a member can only ever take a thread as themselves.
 *
 * Replying on an unassigned thread claims it (the API does that), which is
 * what suppresses the AI: lib/ai-support/index.ts checks
 * `assignedStaffId` before generating any reply, so a thread with a human
 * on it never gets a second, competing AI answer.
 */
export const SupportConversationPanel = ({
  conversationId,
  initialConversation,
  currentStaffId,
}: {
  conversationId: string;
  initialConversation: SupportConversationSummary;
  /** The signed-in staff member's id, so the panel can say "assigned to
   * you" rather than making the member read their own name to check. */
  currentStaffId: string;
}) => {
  const router = useRouter();
  const [conversation, setConversation] = useState<SupportConversationSummary>(initialConversation);
  const [reply, setReply] = useState('');
  const [lastMessage, setLastMessage] = useState<SupportMessage | null>(null);

  const applyResult = (result: {
    conversation: SupportConversationSummary;
    message?: SupportMessage;
  }) => {
    setConversation(result.conversation);
    if (result.message) setLastMessage(result.message);
    // The thread itself is server-rendered, so refresh it to pick up the
    // new message and any status the AI/other staff changed.
    router.refresh();
  };

  const action = useSupportConversationAction(conversationId, applyResult);

  const fail = (error: unknown) =>
    toast.error(error instanceof Error ? error.message : 'Could not update the conversation');

  const takeOver = () =>
    action.mutate(
      { action: 'takeover' },
      {
        onError: fail,
        onSuccess: () => toast.success('You have taken over this conversation.'),
      },
    );

  const sendReply = () => {
    const content = reply.trim();
    if (!content) return;
    action.mutate(
      { action: 'reply', content },
      {
        onError: fail,
        onSuccess: () => {
          setReply('');
          toast.success('Reply sent to the customer.');
        },
      },
    );
  };

  const setStatus = (status: 'OPEN' | 'ESCALATED' | 'RESOLVED' | 'CLOSED') =>
    action.mutate(
      { action: 'status', status },
      {
        onError: fail,
        onSuccess: () => toast.success(`Conversation marked as ${status.toLowerCase()}.`),
      },
    );

  const assignedToMe = conversation.assignedStaffId === currentStaffId;
  const assignedToOther = conversation.assignedStaffId !== null && !assignedToMe;

  return (
    <div className="space-y-4">
      {/* Assignment */}
      <section className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-semibold">Assignment</h3>
            {conversation.assignedStaff ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Assigned to{' '}
                <span className="font-medium text-foreground">
                  {conversation.assignedStaff.fullName}
                </span>
                {assignedToMe ? ' (you)' : ''}
              </p>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">
                Unassigned — the AI assistant is still answering this thread.
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {assignedToMe && <Badge variant="success">With you</Badge>}
            {!assignedToMe && conversation.assignedStaff && (
              <Badge variant="warning">With another staff member</Badge>
            )}
            {!conversation.assignedStaff && <Badge variant="outline">AI-handled</Badge>}
            <Button
              variant="outline"
              size="sm"
              disabled={action.isPending || assignedToMe}
              onClick={takeOver}
            >
              {assignedToMe ? 'Taken over' : 'Take over'}
            </Button>
          </div>
        </div>
        {assignedToOther && (
          <p className="mt-2 text-xs text-muted-foreground">
            Taking over hands the thread to you. The colleague who had it can still see the history.
          </p>
        )}
      </section>

      {/* Reply composer */}
      <section className="rounded-xl border border-border bg-card p-4">
        <h3 className="font-display font-semibold">Reply as staff</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Your reply appears in the thread under &ldquo;Staff&rdquo;. Replying on an unassigned
          thread takes it over automatically.
        </p>
        <Textarea
          className="mt-3"
          value={reply}
          onChange={(event) => setReply(event.target.value)}
          placeholder="Write a reply to the customer…"
          maxLength={4000}
          disabled={action.isPending}
          aria-label="Reply to customer"
        />
        <div className="mt-2 flex items-center justify-between">
          <span className="text-xs text-muted-foreground">{reply.length} / 4000</span>
          <Button size="sm" disabled={action.isPending || !reply.trim()} onClick={sendReply}>
            {action.isPending ? 'Sending…' : 'Send reply'}
          </Button>
        </div>
      </section>

      {/* Status */}
      <section className="rounded-xl border border-border bg-card p-4">
        <h3 className="font-display font-semibold">Status</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Currently <span className="font-medium text-foreground">{conversation.status}</span>.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={action.isPending}
            onClick={() => setStatus('RESOLVED')}
          >
            Resolve
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={action.isPending}
            onClick={() => setStatus('CLOSED')}
          >
            Close
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={action.isPending}
            onClick={() => setStatus('OPEN')}
          >
            Reopen
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={action.isPending}
            onClick={() => setStatus('ESCALATED')}
          >
            Escalate
          </Button>
        </div>
      </section>

      {/* The staff reply, echoed back so the member sees exactly what was
          stored even before the server-rendered thread refreshes. */}
      {lastMessage && (
        <p className="text-xs text-muted-foreground">
          Last reply sent at {new Date(lastMessage.createdAt).toLocaleTimeString()}.
        </p>
      )}
    </div>
  );
};
