import { prisma } from '@/lib/db/prisma';

/**
 * Price-history audit trail — PRD §6.4's "Full price history/audit trail"
 * and TODO-CHECKLIST.md §4's "Every rule change writes `declaredById` +
 * `declaredAt` — audit trail, not silent."
 *
 * GUIDE.md §5 promises Finance/Billing Admins that "every change you make
 * here is recorded against your account with a timestamp — this is your
 * declaration, and it's auditable." This is where that promise is kept, so
 * it is written in the SAME transaction as the change it records: a rule
 * edit that succeeds while its audit row fails would leave the system
 * quietly lying to the person who made the change.
 */

export type PricingAuditEntity =
  'TAX_RULE' | 'FEE_RULE' | 'VEHICLE_TYPE' | 'VEHICLE' | 'DISCOUNT_TIER';

export type PricingFieldChange = {
  field: string;
  oldValue: string;
  newValue: string;
};

/**
 * Compare the before/after of a pricing record and return only the fields
 * that actually changed — a no-op save shouldn't write audit noise that
 * makes the real changes harder to find.
 */
export const diffPricingFields = (
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): PricingFieldChange[] =>
  Object.keys(after)
    .filter((field) => after[field] !== undefined)
    .map((field) => ({
      field,
      oldValue: String(before[field] ?? ''),
      newValue: String(after[field]),
    }))
    .filter((change) => change.oldValue !== change.newValue);

/**
 * The interactive-transaction client Prisma hands to `$transaction(fn)`.
 * Exported so call sites can annotate their callback parameter explicitly:
 * this type resolves through the generated `@prisma/client` types, and
 * until `prisma generate` has run in a given environment it widens to
 * `any`, which under `noImplicitAny` turns an unannotated `tx` into a
 * type error that looks like a real defect rather than the known
 * missing-client cascade (see PROGRESS.md).
 */
export type PrismaTransactionClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Write one audit row per changed field. Pass the transaction client so
 * the log and the change it describes commit or fail together. */
export const recordPricingChanges = async (
  tx: PrismaTransactionClient,
  args: {
    entity: PricingAuditEntity;
    entityId: string;
    entityLabel: string;
    changedById: string;
    changes: PricingFieldChange[];
  },
): Promise<void> => {
  if (args.changes.length === 0) return;
  await tx.pricingAuditLog.createMany({
    data: args.changes.map((change) => ({
      entity: args.entity,
      entityId: args.entityId,
      entityLabel: args.entityLabel,
      field: change.field,
      oldValue: change.oldValue,
      newValue: change.newValue,
      changedById: args.changedById,
    })),
  });
};
