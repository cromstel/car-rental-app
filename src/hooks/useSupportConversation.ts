import { useMutation } from '@tanstack/react-query';

/**
 * Staff-side actions on a support conversation — PRD §6.16, TODO-CHECKLIST
 * §13. Every call goes to the staff-scoped route
 * (/api/admin/support/[id]); the acting staff member is derived from the
 * server-side session, so nothing here sends a staff id.
 */

export type SupportStaffMember = { id: string; fullName: string };

export type SupportConversationSummary = {
  id: string;
  status: string;
  assignedStaffId: string | null;
  assignedStaff: SupportStaffMember | null;
};

export type SupportMessage = {
  id: string;
  sender: string;
  content: string;
  createdAt: string;
};

export type SupportConversationAction =
  | { action: 'takeover' }
  | { action: 'reply'; content: string }
  | { action: 'status'; status: 'OPEN' | 'ESCALATED' | 'RESOLVED' | 'CLOSED' };

const readError = async (response: Response, fallback: string): Promise<never> => {
  const body = (await response.json().catch(() => ({}))) as { error?: unknown };
  let detail: string = fallback;
  if (typeof body.error === 'string') {
    detail = body.error;
  } else if (body.error && typeof body.error === 'object') {
    // Zod's flattened error shape: { formErrors: string[], fieldErrors: Record<string, string[]> }
    detail =
      Object.values(body.error as Record<string, unknown>)
        .flatMap((v) => (Array.isArray(v) ? v : [v]))
        .filter((v): v is string => typeof v === 'string')
        .join(' ') || fallback;
  }
  throw new Error(detail);
};

export const useSupportConversationAction = (
  conversationId: string,
  onDone?: (result: { conversation: SupportConversationSummary; message?: SupportMessage }) => void,
) =>
  useMutation({
    mutationFn: async (action: SupportConversationAction) => {
      const response = await fetch(`/api/admin/support/${conversationId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action),
      });
      if (!response.ok) await readError(response, 'Could not update the conversation');
      return response.json() as Promise<{
        conversation: SupportConversationSummary;
        message?: SupportMessage;
      }>;
    },
    onSuccess: (result) => onDone?.(result),
  });
