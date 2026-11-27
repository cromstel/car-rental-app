import { prisma } from '@/lib/db/prisma';

export type PricingAuditEntity =
  | 'TAX_RULE'
  | 'FEE_RULE'
  | 'VEHICLE_TYPE'
  | 'VEHICLE'
  | 'DISCOUNT_TIER';

export type PricingFieldChange = {
  field: string;
  oldValue: string;
  newValue: string;
};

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

export type PrismaTransactionClient = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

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

export const recordPricingChange = async (
  tx: PrismaTransactionClient,
  args: {
    entity: PricingAuditEntity;
    entityId: string;
    entityLabel: string;
    changedById: string;
    field: string;
    oldValue: string;
    newValue: string;
  },
): Promise<void> => {
  await tx.pricingAuditLog.create({
    data: {
      entity: args.entity,
      entityId: args.entityId,
      entityLabel: args.entityLabel,
      field: args.field,
      oldValue: args.oldValue,
      newValue: args.newValue,
      changedById: args.changedById,
    },
  });
};
