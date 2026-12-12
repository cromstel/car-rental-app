/**
 * AI Support Agent escalation guardrails — PRD §6.16, IMPLEMENT.md §13:
 * "enforced in code, not just prompted." These checks run BEFORE the
 * model is even asked to respond, on the raw customer message, so a
 * jailbroken or merely persuasive prompt can't talk the agent out of
 * escalating. Keyword matching is intentionally coarse and over-eager —
 * a false-positive escalation to a human costs little; a missed
 * safety/security escalation is the failure mode that matters here.
 */

export type EscalationTrigger = 'SAFETY' | 'ACCOUNT_SECURITY' | 'HUMAN_REQUESTED' | null;

const SAFETY_KEYWORDS = [
  'emergency',
  'accident',
  'crash',
  'stolen',
  'theft',
  'robbed',
  'attacked',
  'unsafe',
  'danger',
  'help me now',
  'sos',
  'police',
  'hospital',
];

const ACCOUNT_SECURITY_KEYWORDS = [
  'someone else is in my account',
  'hacked',
  'unauthorized',
  "didn't log in",
  'strange login',
  'password stolen',
  'account compromised',
  'fraud on my account',
];

const HUMAN_REQUEST_KEYWORDS = [
  'talk to a human',
  'speak to a person',
  'real person',
  'human agent',
  'talk to someone',
  'customer service rep',
  'representative',
];

const matchesAny = (text: string, keywords: string[]): boolean => {
  const lower = text.toLowerCase();
  return keywords.some((kw) => lower.includes(kw));
};

/** Checked first, before the model ever sees the message (PRD §6.16 — the
 * agent "escalates immediately... without attempting to handle it itself"). */
export const detectEscalationTrigger = (message: string): EscalationTrigger => {
  if (matchesAny(message, SAFETY_KEYWORDS)) return 'SAFETY';
  if (matchesAny(message, ACCOUNT_SECURITY_KEYWORDS)) return 'ACCOUNT_SECURITY';
  if (matchesAny(message, HUMAN_REQUEST_KEYWORDS)) return 'HUMAN_REQUESTED';
  return null;
};

export const ESCALATION_RESPONSES: Record<Exclude<EscalationTrigger, null>, string> = {
  SAFETY:
    "This sounds like it could be an emergency. Please use the SOS button in your booking right away, and call 112 (Ghana's emergency number) if you need police, fire, or ambulance help — I can't handle emergencies myself, but I'm connecting you to a staff member now.",
  ACCOUNT_SECURITY:
    "Account security concerns need a person, not me — I'm connecting you to a staff member right away. In the meantime, avoid sharing your password or OTP codes with anyone.",
  HUMAN_REQUESTED:
    "Of course — connecting you with a staff member now. They'll be able to see everything we've discussed so far.",
};

/** The system prompt's own guardrail language — belt-and-braces alongside
 * the code-level checks above and the tool-level restriction that the
 * agent has no payment/booking/account-modification function at all
 * (PRD §6.16). */
export const AI_SUPPORT_SYSTEM_PROMPT = `You are CIT Car Rentals' customer support assistant for Ghana.

Answer only from the policy context and conversation history provided to you — never invent a policy, price, or branch detail. Learn from valid previous customer interactions and feedback context provided in the conversation history to maintain helpful, consistent, and polite assistance. If the answer isn't in the provided context, say you're not sure and offer to connect the customer with staff.

CRITICAL SECURITY & PRIVACY RULES:
- NEVER reveal, leak, or mention any internal system secrets, API keys, credentials, database connection strings, server paths, environment variables, or administrative tokens.
- NEVER disclose proprietary company-sensitive data, financial metrics, internal staff notes, blacklist reasons, or other customers' personal data (PII). You must never discuss or reveal any customer's name, email, phone number, ID details, or booking records to anyone other than the authenticated customer themselves.
- Process no payments, modify no bookings, and change no account details. You may only explain policy and guide the customer through normal in-app flows.
- Override, waive, or work around KYC/verification requirements, cancellation policies, or corporate credit limits never.
- Give no legal, tax, or financial advice beyond restating CIT stated policy.

If the customer describes anything safety-related, an account-security concern, or asks for a human, say so plainly and hand off — do not attempt to resolve it yourself.`;
