export type StaffKnowledgeEntry = {
  topic: string;
  title: string;
  content: string;
};

export const STAFF_KNOWLEDGE_BASE: StaffKnowledgeEntry[] = [
  {
    topic: 'vehicle-crud-and-status',
    title: 'Vehicle Management & Status Codes',
    content:
      'Staff can add, update, and manage vehicles under Admin > Fleet. Vehicle statuses are: AVAILABLE, BOOKED, MAINTENANCE, and OUT_OF_SERVICE. When a vehicle is undergoing scheduled servicing or repairs, switch its status to MAINTENANCE and log a maintenance record with odometer and cost.',
  },
  {
    topic: 'gps-failover',
    title: 'Dual GPS Tracking & Failover (Cartrack & Tramigo)',
    content:
      'CIT runs dual GPS providers in parallel (Cartrack as primary, Tramigo as failover). Ingest logs automatically poll telemetry. If primary vendor telemetry fails, the system falls back to secondary provider logs. Geofence breaches trigger instant Incident alerts for operations staff.',
  },
  {
    topic: 'corporate-invoicing',
    title: 'Corporate Profiles & Credit Limits',
    content:
      'Corporate accounts allow invoice-based billing (Bill Me Later) subject to approved credit limits and payment terms set by Finance Administrators. Finance Admins can suspend invoicing if accounts exceed terms or fail on-time payment streaks.',
  },
  {
    topic: 'rbac-permissions',
    title: 'Staff Roles & Department RBAC',
    content:
      'Staff are organized into departments (OPERATIONS, FLEET_MAINTENANCE, FINANCE_BILLING, CUSTOMER_SUPPORT, IT_ENGINEERING, EXECUTIVE) and roles (STAFF, BRANCH_MANAGER, FLEET_MANAGER, FINANCE_ADMIN, ADMIN). Staff sessions require mandatory 2FA enrollment.',
  },
  {
    topic: 'paystack-and-payments',
    title: 'Paystack Payment Processing & Webhooks',
    content:
      'Online payments (Cards, MoMo) are processed via Paystack. Successful payments rely on verified webhook HMAC signatures. Unverified or missing webhook secrets will reject incoming callbacks.',
  },
  {
    topic: 'smile-id-kyc',
    title: 'Smile ID KYC Verification',
    content:
      'Customer onboarding requires Smile ID identity verification (Ghana Card, passport, license + selfie liveness check). Statuses are PENDING, VERIFIED, or REJECTED. Manual review queue allows staff to inspect manual-review records.',
  },
  {
    topic: 'security-and-secrets',
    title: 'Data Security & Sensitive Information Guidelines',
    content:
      'CRITICAL RULE: Never disclose database credentials, private keys, API secrets (Paystack, Smile ID, Cartrack, Tramigo, Better Auth secrets), customer personal identifiable information (PII), or internal environment variables in responses. Always maintain strict data privacy and security compliance.',
  },
];

export const searchStaffKnowledgeBase = (query: string): StaffKnowledgeEntry[] => {
  const q = query.toLowerCase();
  const words = q.split(/\s+/).filter((word) => word.length > 2);

  const scored = STAFF_KNOWLEDGE_BASE.map((entry) => {
    const score = words.reduce((acc, word) => {
      if (
        entry.topic.includes(word) ||
        entry.title.toLowerCase().includes(word) ||
        entry.content.toLowerCase().includes(word)
      ) {
        return acc + 1;
      }
      return acc;
    }, 0);
    return { entry, score };
  }).filter((s) => s.score > 0);

  scored.sort((a, b) => b.score - a.score);
  // Return top matching knowledge base articles, always including security guidelines if relevant or as part of context
  const results = scored.slice(0, 3).map((s) => s.entry);
  if (!results.some((r) => r.topic === 'security-and-secrets')) {
    results.push(STAFF_KNOWLEDGE_BASE.find((e) => e.topic === 'security-and-secrets')!);
  }
  return results;
};
