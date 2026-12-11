import { describe, it, expect } from 'vitest';
import {
  hasPermission,
  requirePermission,
  resolveScope,
  requireBranchScope,
  requireApprovalAuthorization,
  Permissions,
} from '@/lib/auth/rbac';
import { AuthorizationError } from '@/lib/errors/AuthorizationError';
import { ErrorCode } from '@/lib/errors/codes';

describe('RBAC & Authorization Module', () => {
  describe('hasPermission and requirePermission', () => {
    it('correctly evaluates permissions for ADMIN and GLOBAL_SUPER_ADMIN', () => {
      expect(hasPermission('ADMIN', Permissions.BOOKINGS_CANCEL)).toBe(true);
      expect(hasPermission('GLOBAL_SUPER_ADMIN', Permissions.BOOKINGS_CANCEL)).toBe(true);
      expect(hasPermission('GLOBAL_SUPER_ADMIN', Permissions.FINANCE_REFUND_PROCESS)).toBe(true);
    });

    it('correctly evaluates permissions for STAFF', () => {
      expect(hasPermission('STAFF', Permissions.BOOKINGS_VIEW)).toBe(true);
      expect(hasPermission('STAFF', Permissions.BOOKINGS_CANCEL)).toBe(false);
      expect(hasPermission('STAFF', Permissions.FINANCE_REFUND_PROCESS)).toBe(false);
    });

    it('correctly evaluates permissions for FINANCE_ADMIN', () => {
      expect(hasPermission('FINANCE_ADMIN', Permissions.FINANCE_REFUND_PROCESS)).toBe(true);
      expect(hasPermission('FINANCE_ADMIN', Permissions.FLEET_CREATE)).toBe(false);
    });

    it('requirePermission succeeds when permitted', () => {
      expect(() => requirePermission('BRANCH_MANAGER', Permissions.BOOKINGS_CANCEL)).not.toThrow();
    });

    it('requirePermission throws AuthorizationError when denied', () => {
      expect(() => requirePermission('STAFF', Permissions.BOOKINGS_CANCEL)).toThrow(AuthorizationError);
      try {
        requirePermission('STAFF', Permissions.BOOKINGS_CANCEL);
      } catch (err: unknown) {
        expect(err).toBeInstanceOf(AuthorizationError);
        expect((err as AuthorizationError).code).toBe(ErrorCode.FORBIDDEN);
      }
    });
  });

  describe('resolveScope and requireBranchScope', () => {
    it('resolves GLOBAL scope for admin roles', () => {
      const scope1 = resolveScope({ userId: 'u1', role: 'ADMIN', branchId: 'branch-accra-kia' });
      const scope2 = resolveScope({ userId: 'u1-super', role: 'GLOBAL_SUPER_ADMIN', branchId: 'branch-accra-kia' });
      expect(scope1).toEqual({ type: 'GLOBAL' });
      expect(scope2).toEqual({ type: 'GLOBAL' });
    });

    it('resolves BRANCH scope for staff roles with branchId', () => {
      const scope = resolveScope({ userId: 'u2', role: 'STAFF', branchId: 'branch-kumasi' });
      expect(scope).toEqual({ type: 'BRANCH', branchId: 'branch-kumasi' });
    });

    it('allows global roles to access any branch', () => {
      expect(() =>
        requireBranchScope({ userId: 'u1', role: 'ADMIN', branchId: 'branch-accra-kia' }, 'branch-kumasi'),
      ).not.toThrow();
    });

    it('allows staff to access their own branch', () => {
      expect(() =>
        requireBranchScope({ userId: 'u2', role: 'STAFF', branchId: 'branch-kumasi' }, 'branch-kumasi'),
      ).not.toThrow();
    });

    it('throws BRANCH_SCOPE_VIOLATION when staff accesses another branch', () => {
      expect(() =>
        requireBranchScope({ userId: 'u2', role: 'STAFF', branchId: 'branch-kumasi' }, 'branch-accra-kia'),
      ).toThrow(AuthorizationError);

      try {
        requireBranchScope({ userId: 'u2', role: 'STAFF', branchId: 'branch-kumasi' }, 'branch-accra-kia');
      } catch (err: unknown) {
        expect(err).toBeInstanceOf(AuthorizationError);
        expect((err as AuthorizationError).code).toBe(ErrorCode.BRANCH_SCOPE_VIOLATION);
      }
    });
  });

  describe('Approval Threshold & Self-Approval Validation', () => {
    it('prevents self-approval', () => {
      expect(() =>
        requireApprovalAuthorization({
          userId: 'user-123',
          role: 'BRANCH_MANAGER',
          actorId: 'user-123',
          amountGhs: 500,
        }),
      ).toThrow(AuthorizationError);
    });

    it('allows approval when actor is different', () => {
      expect(() =>
        requireApprovalAuthorization({
          userId: 'user-456',
          role: 'BRANCH_MANAGER',
          actorId: 'user-123',
          amountGhs: 500,
        }),
      ).not.toThrow();
    });

    it('enforces high-value approval threshold requiring FINANCE_ADMIN or ADMIN', () => {
      expect(() =>
        requireApprovalAuthorization({
          userId: 'user-456',
          role: 'BRANCH_MANAGER',
          actorId: 'user-123',
          amountGhs: 10000,
        }),
      ).toThrow(AuthorizationError);

      expect(() =>
        requireApprovalAuthorization({
          userId: 'user-789',
          role: 'FINANCE_ADMIN',
          actorId: 'user-123',
          amountGhs: 10000,
        }),
      ).not.toThrow();
    });
  });
});
