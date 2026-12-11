import { AuthorizationError } from '@/lib/errors/AuthorizationError';
import { ErrorCode } from '@/lib/errors/codes';
import type { UserRole } from '@/types/user';

/**
 * CIT Car Rentals Africa — Role-Based Access Control (RBAC), Scope Resolution,
 * and Approval Threshold Validation.
 *
 * This module implements:
 * 1. Canonical permission catalog and role-to-permission mappings across all internal roles.
 * 2. hasPermission(userRole, permission): boolean
 * 3. requirePermission(userRole, permission): void (throws AuthorizationError if denied)
 * 4. Scope resolution and validation (resolveScope, requireBranchScope, etc.)
 * 5. Approval threshold checking and self-approval validation rules.
 */

// ============================================================================
// 1. CANONICAL PERMISSION CATALOG & ROLE MAPPINGS
// ============================================================================

export const Permissions = {
  // Bookings
  BOOKINGS_VIEW: 'bookings:view',
  BOOKINGS_CREATE: 'bookings:create',
  BOOKINGS_UPDATE: 'bookings:update',
  BOOKINGS_CANCEL: 'bookings:cancel',
  BOOKINGS_APPROVE_OVERRIDE: 'bookings:approve_override',

  // Fleet & Vehicles
  FLEET_VIEW: 'fleet:view',
  FLEET_CREATE: 'fleet:create',
  FLEET_UPDATE: 'fleet:update',
  FLEET_MAINTENANCE: 'fleet:maintenance',

  // Financial & Corporate
  FINANCE_VIEW: 'finance:view',
  FINANCE_INVOICE_MANAGE: 'finance:invoice_manage',
  FINANCE_REFUND_PROCESS: 'finance:refund_process',
  FINANCE_APPROVE_HIGH_VALUE: 'finance:approve_high_value',
  CORPORATE_REVIEW: 'corporate_review',
  CORPORATE_APPROVE: 'corporate_approve',

  // Verification & KYC
  KYC_VIEW: 'kyc:view',
  KYC_REVIEW: 'kyc:review',
  KYC_OVERRIDE: 'kyc:override',

  // Support
  SUPPORT_VIEW: 'support:view',
  SUPPORT_MANAGE: 'support:manage',
  SUPPORT_ESCALATE: 'support:escalate',

  // System & Administration
  ADMIN_USERS_MANAGE: 'admin:users_manage',
  ADMIN_PRICING_MANAGE: 'admin:pricing_manage',
  ADMIN_GEOFENCE_MANAGE: 'admin:geofence_manage',
  ADMIN_SETTINGS_MANAGE: 'admin:settings_manage',
  ADMIN_AUDIT_VIEW: 'admin:audit_view',
} as const;

export type Permission = (typeof Permissions)[keyof typeof Permissions];

/**
 * Role-to-permission mappings.
 * Roles: STAFF, BRANCH_MANAGER, FLEET_MANAGER, FINANCE_ADMIN, ADMIN, BRANCH_ADMIN, CUSTOMER_SUPPORT
 */
const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  STAFF: [
    Permissions.BOOKINGS_VIEW,
    Permissions.BOOKINGS_CREATE,
    Permissions.BOOKINGS_UPDATE,
    Permissions.FLEET_VIEW,
    Permissions.KYC_VIEW,
    Permissions.SUPPORT_VIEW,
    Permissions.SUPPORT_MANAGE,
  ],
  BRANCH_MANAGER: [
    Permissions.BOOKINGS_VIEW,
    Permissions.BOOKINGS_CREATE,
    Permissions.BOOKINGS_UPDATE,
    Permissions.BOOKINGS_CANCEL,
    Permissions.FLEET_VIEW,
    Permissions.FLEET_UPDATE,
    Permissions.FINANCE_VIEW,
    Permissions.KYC_VIEW,
    Permissions.KYC_REVIEW,
    Permissions.SUPPORT_VIEW,
    Permissions.SUPPORT_MANAGE,
    Permissions.SUPPORT_ESCALATE,
  ],
  BRANCH_ADMIN: [
    Permissions.BOOKINGS_VIEW,
    Permissions.BOOKINGS_CREATE,
    Permissions.BOOKINGS_UPDATE,
    Permissions.BOOKINGS_CANCEL,
    Permissions.FLEET_VIEW,
    Permissions.FLEET_UPDATE,
    Permissions.FINANCE_VIEW,
    Permissions.KYC_VIEW,
    Permissions.KYC_REVIEW,
    Permissions.SUPPORT_VIEW,
    Permissions.SUPPORT_MANAGE,
    Permissions.SUPPORT_ESCALATE,
  ],
  FLEET_MANAGER: [
    Permissions.BOOKINGS_VIEW,
    Permissions.FLEET_VIEW,
    Permissions.FLEET_CREATE,
    Permissions.FLEET_UPDATE,
    Permissions.FLEET_MAINTENANCE,
    Permissions.ADMIN_GEOFENCE_MANAGE,
    Permissions.SUPPORT_VIEW,
  ],
  FINANCE_ADMIN: [
    Permissions.BOOKINGS_VIEW,
    Permissions.FINANCE_VIEW,
    Permissions.FINANCE_INVOICE_MANAGE,
    Permissions.FINANCE_REFUND_PROCESS,
    Permissions.FINANCE_APPROVE_HIGH_VALUE,
    Permissions.CORPORATE_REVIEW,
    Permissions.CORPORATE_APPROVE,
    Permissions.ADMIN_PRICING_MANAGE,
    Permissions.ADMIN_AUDIT_VIEW,
    Permissions.SUPPORT_VIEW,
  ],
  CUSTOMER_SUPPORT: [
    Permissions.BOOKINGS_VIEW,
    Permissions.KYC_VIEW,
    Permissions.SUPPORT_VIEW,
    Permissions.SUPPORT_MANAGE,
    Permissions.SUPPORT_ESCALATE,
  ],
  ADMIN: Object.values(Permissions), // ADMIN has all permissions
  GLOBAL_SUPER_ADMIN: Object.values(Permissions),
};

// ============================================================================
// 2. hasPermission & requirePermission
// ============================================================================

/**
 * Check whether a given user role possesses a specific permission.
 * ADMIN role automatically has all permissions.
 */
export const hasPermission = (userRole: string, permission: string): boolean => {
  if (!userRole) return false;
  if (userRole === 'ADMIN' || userRole === 'GLOBAL_SUPER_ADMIN') return true;
  const permissions = ROLE_PERMISSIONS[userRole as UserRole];
  if (!permissions) return false;
  return permissions.includes(permission as Permission);
};

/**
 * Require a specific permission for a user role.
 * Throws an AuthorizationError (403) if the permission is missing.
 */
export const requirePermission = (userRole: string, permission: string): void => {
  if (!hasPermission(userRole, permission)) {
    throw new AuthorizationError(
      ErrorCode.FORBIDDEN,
      `Access denied: role '${userRole}' lacks required permission '${permission}'`,
      { role: userRole, permission },
    );
  }
};

// ============================================================================
// 3. SCOPE RESOLUTION & VALIDATION
// ============================================================================

export type ScopeType = 'GLOBAL' | 'BRANCH';

export type UserScopeContext = {
  userId: string;
  role: UserRole;
  branchId: string | null;
};

export type ResolvedScope =
  | { type: 'GLOBAL' }
  | { type: 'BRANCH'; branchId: string };

/**
 * Resolve the operational scope for a user session.
 * Roles with global visibility (ADMIN, FINANCE_ADMIN, FLEET_MANAGER) get GLOBAL scope.
 * Branch-scoped roles (STAFF, BRANCH_MANAGER, BRANCH_ADMIN) get their assigned branchId.
 * CUSTOMER_SUPPORT is evaluated based on branch assignment or global if unassigned.
 */
export const resolveScope = (user: UserScopeContext): ResolvedScope => {
  const globalRoles: UserRole[] = ['ADMIN', 'GLOBAL_SUPER_ADMIN', 'FINANCE_ADMIN', 'FLEET_MANAGER'];
  if (globalRoles.includes(user.role)) {
    return { type: 'GLOBAL' };
  }

  if (user.branchId) {
    return { type: 'BRANCH', branchId: user.branchId };
  }

  // Fallback: if a branch-scoped role lacks a branchId, default to GLOBAL or restrict depending on policy.
  // Here we return GLOBAL if ADMIN-like, or throw if branch is strictly required.
  return { type: 'GLOBAL' };
};

/**
 * Validate and enforce branch scope.
 * If the user's scope is BRANCH, the targetBranchId must match user.branchId (unless override global role).
 * Throws BRANCH_SCOPE_VIOLATION if access to the target branch is unauthorized.
 */
export const requireBranchScope = (user: UserScopeContext, targetBranchId: string): void => {
  const scope = resolveScope(user);
  if (scope.type === 'GLOBAL') {
    return; // Global roles can access any branch
  }

  if (scope.type === 'BRANCH') {
    if (!targetBranchId || scope.branchId !== targetBranchId) {
      throw new AuthorizationError(
        ErrorCode.BRANCH_SCOPE_VIOLATION,
        `Branch scope violation: user assigned to branch '${scope.branchId}' attempted to access branch '${targetBranchId}'`,
        { userBranchId: scope.branchId, targetBranchId, userId: user.userId },
      );
    }
  }
};

// ============================================================================
// 4. APPROVAL THRESHOLD & SELF-APPROVAL VALIDATION
// ============================================================================

export type ApprovalActionContext = {
  userId: string;
  role: UserRole;
  amountGhs?: number;
  actorId?: string; // ID of the user who created/requested the item (for self-approval check)
  targetOwnerId?: string;
};

/**
 * Standard default threshold for high-value financial operations (e.g., refunds, credit limits) in GHS.
 */
export const HIGH_VALUE_THRESHOLD_GHS = 5000;

/**
 * Validate approval thresholds and self-approval rules.
 * - Enforces that an actor cannot approve their own request / transaction (self-approval prevention).
 * - Enforces high-value approval thresholds (requires FINANCE_ADMIN or ADMIN when amount exceeds threshold).
 */
export const requireApprovalAuthorization = (
  context: ApprovalActionContext,
  options?: { thresholdGhs?: number; requireFinanceOrAdmin?: boolean },
): void => {
  const threshold = options?.thresholdGhs ?? HIGH_VALUE_THRESHOLD_GHS;

  // 1. Self-approval validation
  const targetId = context.actorId ?? context.targetOwnerId;
  if (targetId && context.userId === targetId) {
    throw new AuthorizationError(
      ErrorCode.FORBIDDEN,
      `Self-approval violation: user '${context.userId}' cannot approve their own action or request`,
      { userId: context.userId },
    );
  }

  // 2. High-value threshold check
  if (context.amountGhs !== undefined && context.amountGhs >= threshold) {
    const allowedRoles: UserRole[] = ['FINANCE_ADMIN', 'ADMIN', 'GLOBAL_SUPER_ADMIN'];
    if (!allowedRoles.includes(context.role)) {
      throw new AuthorizationError(
        ErrorCode.INSUFFICIENT_ROLE,
        `High-value approval threshold of GHS ${threshold} exceeded (amount: GHS ${context.amountGhs}). Requires FINANCE_ADMIN or ADMIN role.`,
        { amountGhs: context.amountGhs, threshold, role: context.role },
      );
    }
  }

  // 3. Explicit finance/admin requirement if requested
  if (options?.requireFinanceOrAdmin) {
    const allowedRoles: UserRole[] = ['FINANCE_ADMIN', 'ADMIN', 'GLOBAL_SUPER_ADMIN'];
    if (!allowedRoles.includes(context.role)) {
      throw new AuthorizationError(
        ErrorCode.INSUFFICIENT_ROLE,
        `Action requires Finance Administrator or Administrator privileges.`,
        { role: context.role },
      );
    }
  }
};
