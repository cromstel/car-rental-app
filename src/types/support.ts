import { z } from 'zod';

/** AI Support Agent — PRD §6.16. */
export const supportChatMessageSchema = z.object({
  conversationId: z.string().min(1).optional(), // absent = start a new conversation
  content: z.string().min(1).max(2000),
});
export type SupportChatMessageInput = z.infer<typeof supportChatMessageSchema>;

export const supportConversationStatusSchema = z.enum(['OPEN', 'ESCALATED', 'RESOLVED', 'CLOSED']);
export type SupportConversationStatus = z.infer<typeof supportConversationStatusSchema>;

/** SOS / emergency alert — PRD §6.9. */
export const sosAlertSchema = z.object({
  bookingId: z.string().min(1),
  lat: z.number(),
  lng: z.number(),
});
export type SosAlertInput = z.infer<typeof sosAlertSchema>;
