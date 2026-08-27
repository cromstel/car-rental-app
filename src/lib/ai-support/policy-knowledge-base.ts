/**
 * AI Support Agent policy knowledge base — IMPLEMENT.md §13: "ground it
 * with a retrieval step over a small, maintained knowledge base built from
 * this PRD's own business rules... rather than letting the model
 * improvise policy specifics." This is that knowledge base. When a policy
 * changes (e.g. the cancellation window), update it here as part of that
 * same change — IMPLEMENT.md §13 is explicit that this must never go
 * stale silently.
 */

export type PolicyEntry = { topic: string; content: string };

export const POLICY_KNOWLEDGE_BASE: PolicyEntry[] = [
  {
    topic: 'cancellation-policy',
    content:
      'Cancel 24+ hours before pickup: free, full refund. Cancel under 24 hours before pickup: a 5% fee applies, 95% refunded. If CIT cancels (e.g. vehicle unavailable): full refund or free rebooking. (PRD §6.7)',
  },
  {
    topic: 'no-show-policy',
    content:
      'A booking is marked No-show if the customer has not arrived, and has not contacted the branch, within a 2-hour grace window after the scheduled pickup time. No-shows are treated the same as a late cancellation: 5% fee, remainder refunded (or credited/invoiced for corporate accounts). The vehicle is then automatically released back to Available. (PRD §6.7)',
  },
  {
    topic: 'branches',
    content:
      'Launch branches: Accra – Kotoka International Airport, Accra – City Centre, and Kumasi. Branches can be added at any time by an Administrator — the branch list here may not be exhaustive; check current branch listings in the app rather than assuming this is the complete list. (PRD §6.2)',
  },
  {
    topic: 'vehicle-types-and-pricing',
    content:
      'Vehicle types at launch: Salon Car and SUV, priced per day in GHS, set per vehicle type with possible per-vehicle overrides. Weekend/holiday multipliers and multi-day discount tiers may apply. Exact current rates are set in the app, not fixed here. (PRD §6.4)',
  },
  {
    topic: 'payment-methods',
    content:
      'Card (via Paystack), Cash on Pickup, Mobile Money (MTN MoMo, AirtelTigo Money, Telecel Cash) are available to all customers. Invoice (Bill Me Later) is available ONLY to Corporate accounts that have been approved by a Finance/Billing Admin — it is never an option for Individual accounts. (PRD §6.6)',
  },
  {
    topic: 'kyc-verification',
    content:
      "Every customer must complete identity verification via Smile ID (Ghana Card, Passport, Voter's ID, or Driver's License, plus a selfie/liveness check) before a booking can be paid for. Status is Pending, Verified, or Rejected. Pending can mean the automated check needs a staff manual review — this is normal, not necessarily an error. Minimum age to register or book is 20. (PRD §6.1)",
  },
  {
    topic: 'tax',
    content:
      'CIT is not currently VAT-registered (turnover below the GHS 750,000 threshold), so VAT, NHIL, and GETFund are all currently inactive — invoices show the base rental charge only, with no tax line items. This is expected and correct, not a bug. (PRD §6.4a)',
  },
  {
    topic: 'gps-tracking',
    content:
      "Every rental vehicle is GPS-tracked (Cartrack and Tramigo, running in parallel) for safety and theft-recovery — this tracks the vehicle, not the customer's personal device. Consent is captured as part of the rental agreement. (PRD §6.8)",
  },
  {
    topic: 'loyalty-program',
    content:
      'Individual customers earn points per completed rental and progress through Bronze, Silver, and Gold tiers. Points are redeemable at checkout for a discount on a future booking. Corporate accounts do not participate — they get negotiated rates/credit terms instead. (PRD §6.11)',
  },
];

export const searchPolicyKnowledgeBase = (query: string): PolicyEntry[] => {
  const q = query.toLowerCase();
  const scored = POLICY_KNOWLEDGE_BASE.map((entry) => ({
    entry,
    score: q
      .split(/\s+/)
      .filter((word) => word.length > 2 && entry.content.toLowerCase().includes(word)).length,
  })).filter((s) => s.score > 0);
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 4).map((s) => s.entry);
};
