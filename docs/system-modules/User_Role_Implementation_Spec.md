# CIT Car Rental Service Platform --- Upgrade Specification

**Purpose:** Update the existing CIT car rental service platform's user
roles, permissions, authorization settings, and related documentation to
the recommended RBAC model.\
**Status:** Implementation instructions; inspect the existing project
before changing anything.

---

## 1. Agent mission

You are the implementation agent responsible for updating the current
CIT car rental service platform to a secure, maintainable, global-ready
Role-Based Access Control (RBAC) model.

Your task is to inspect the existing repository, configuration, database
schema, authentication and authorization code, admin UI, tests, and
project documentation. Then implement the RBAC recommendations in this
document **in the existing architecture**, preserving working
functionality and avoiding unnecessary rewrites.

The project's existing documentation, architecture decisions, and
established 00--14 roadmap remain the source of truth for project-wide
decisions. Read them before implementation. Prioritize foundational
dependencies before dependent features.

### Required working practices

1.  Inspect the repository and current RBAC implementation before
    editing.
2.  Identify the framework, ORM, database, authentication provider,
    tenant model, branch model, and existing role/permission
    conventions.
3.  Do not assume the system is single-tenant or multi-tenant. Determine
    this from code and documentation; if unclear, document the ambiguity
    and ask before making an architectural change.
4.  Maintain `memory.md` and `TODO-CHECKLIST.md` if these are established project
    artifacts. Update them with verified decisions, progress, blockers,
    and next steps.
5.  Use latest stable packages only when a dependency change is
    genuinely required. Avoid unnecessary dependency additions.
6.  Never expose secrets, credentials, personal data, or sensitive
    configuration in code, logs, examples, tests, or documentation.
7.  Do not remove existing roles, permissions, or access behavior
    without a migration and compatibility plan.
8.  Do not claim completion without tests or other verifiable evidence.
9.  Keep documentation aligned with the actual implementation.
10. Follow existing code style, directory conventions, linting,
    formatting, testing, and CI practices.

---

## 2. Target role catalog

Implement these predefined roles where they fit the existing product
scope. Use stable role identifiers (machine-readable slugs) and
human-readable, localizable display names.

### Public and customer roles

---

Role ID Display name Intended authority

---

`guest` Guest Public browsing,
vehicle search,
availability inquiry,
and reservation
initiation where
supported. Prefer
public policy over
creating a persistent
authenticated role.

`customer` Customer Access and manage only
the authenticated
customer's own profile,
reservations, rental
records, permitted
documents, invoices,
and payment-related
views.

`corporate_customer` Corporate Customer Access authorized
corporate account
functions, company
bookings, permitted
billing information,
and company-authorized
drivers. Must be
constrained to the
relevant corporate
account.
-----------------------------------------------------------------------

Corporate accounts may need separate permission profiles such as company
booking administrator and employee-booker. Do not create additional
roles unless supported by the current product requirements; prefer
granular permissions and scoped assignments.

### Rental operations

---

Role ID Display name Intended authority

---

`reservation_agent` Reservation Agent Create, update,
confirm, assign, and
cancel reservations
within assigned scope
and policy.

`rental_agent` Rental Agent Process pickup and
return, check required
documents, complete
condition checklists,
record
mileage/fuel/battery,
and handle rental
contracts within
policy.

`fleet_manager` Fleet Manager Manage fleet records,
assignments,
availability,
operational status, and
permitted transfers.

`branch_manager` Branch Manager Oversee assigned branch
operations, staff
within delegated
authority,
reservations, fleet
allocation, and branch
reporting.

`operations_manager` Operations Manager Oversee assigned
branches, inter-branch
operations,
escalations, and
operational policies.

`customer_service_agent` Customer Service Agent Handle customer
inquiries, support
cases, complaints, and
permitted booking
adjustments.
--------------------------------------------------------------------------

### Fleet maintenance

---

Role ID Display name Intended authority

---

`fleet_technician` Fleet Technician Record inspections,
maintenance, repairs,
mileage, and vehicle
condition.

`maintenance_manager` Maintenance Manager Approve maintenance
work, manage service
schedules and downtime,
and authorize return to
service.
-----------------------------------------------------------------------

### Finance and commercial

---

Role ID Display name Intended authority

---

`finance_officer` Finance Officer Manage permitted
invoices, payment
records, deposits,
refunds, and
reconciliation within
limits.

`finance_manager` Finance Manager Approve refunds,
adjustments,
write-offs, and
financial reporting
within assigned scope.

`pricing_manager` Pricing Manager Manage rates,
discounts, surcharges,
extras, taxes, and
pricing rules within
authorized scope.
-----------------------------------------------------------------------

### Governance and administration

---

Role ID Display name Intended authority

---

`compliance_officer` Compliance Officer Review
identity/document
verification,
compliance checks, and
authorized evidence.

`auditor` Auditor / Read-Only Read authorized
operational, financial,
and audit records; no
mutation permissions.

`system_administrator` System Administrator Manage technical
configuration,
integrations, and
platform operations.
Does not automatically
receive business-data
access.

`security_administrator` Security Administrator Manage users, role
assignments,
permissions, access
policies, and security
monitoring, subject to
separation-of-duties
controls.
--------------------------------------------------------------------------

Do not create a generic all-powerful `admin` role. If an existing
`admin` role exists, inspect its assignments and permissions, define a
migration path, and preserve access safely while reducing excessive
privileges.

---

## 3. Authorization model

Implement **RBAC plus explicit scope constraints**. Roles grant
capabilities; scope determines which records those capabilities apply
to. Enforce authorization on the server for every protected operation.
UI hiding is not authorization.

### Scope types

Use the existing project model where possible. Support the applicable
scope types:

- `own`: records belonging to the authenticated user.
- `branch`: records belonging to an assigned branch.
- `branch_set`: records belonging to an explicitly assigned set of
  branches.
- `company`: records within the user's authorized rental company.
- `tenant`: records within the user's tenant, where the platform is
  multi-tenant.
- `platform`: explicitly approved platform-level operations only.

Do not infer scope from client-supplied IDs. Derive and validate scope
from authenticated identity and trusted server-side assignments. Deny
access when scope is missing, ambiguous, or invalid.

### Tenant isolation

If the application is multi-tenant: - Enforce tenant ownership for all
tenant-owned records and relationships. - Ensure users cannot read,
create, update, delete, export, or infer another tenant's data. - Apply
tenant constraints to list, detail, search, reporting, background jobs,
exports, file access, and API endpoints. - Validate tenant consistency
across related objects (for example, reservation, customer, vehicle,
branch, contract, invoice). - Add negative tests proving cross-tenant
access is denied.

If single-company: - Preserve company-wide ownership while still
enforcing branch and own-record scope. - Do not introduce multi-tenancy
merely because it appears in this specification.

---

## 4. Permission design

Use atomic, namespaced permission identifiers. Avoid broad permissions
such as `manage_everything` or a single unrestricted `manage_bookings`.

Implement only permissions relevant to existing modules; document
deferred permissions. Suggested permission catalog:

### Reservations

- `reservation.view`
- `reservation.create`
- `reservation.update`
- `reservation.cancel`
- `reservation.confirm`
- `reservation.assign_vehicle`
- `reservation.override_availability`

### Rental lifecycle

- `rental.view`
- `rental.pickup.process`
- `rental.return.process`
- `rental.extend`
- `rental.close`
- `rental.contract.view`
- `rental.contract.sign`
- `rental.contract.amend`

### Customers and verification

- `customer.view`
- `customer.update`
- `customer.document.view`
- `customer.document.review`
- `customer.verification.review`
- `customer.export`

### Fleet

- `vehicle.view`
- `vehicle.create`
- `vehicle.update`
- `vehicle.status.update`
- `vehicle.assign`
- `vehicle.transfer`
- `vehicle.retire`
- `vehicle.maintenance.view`
- `vehicle.maintenance.record`
- `vehicle.maintenance.approve`
- `vehicle.return_to_service`

### Finance

- `payment.view`
- `payment.capture`
- `deposit.view`
- `deposit.release`
- `refund.view`
- `refund.create`
- `refund.approve`
- `invoice.view`
- `invoice.create`
- `invoice.adjust`
- `financial_adjustment.approve`
- `reconciliation.view`
- `reconciliation.perform`
- `financial_report.view`
- `financial_report.export`

### Pricing and commercial

- `pricing.view`
- `pricing.create`
- `pricing.update`
- `pricing.publish`
- `discount.override`
- `tax_rule.manage`
- `extra.manage`

### Customer support

- `support.case.view`
- `support.case.create`
- `support.case.update`
- `support.booking_adjust`

### Administration and governance

- `user.view`
- `user.create`
- `user.update`
- `user.suspend`
- `role.view`
- `role.create`
- `role.update`
- `role.assign`
- `permission.assign`
- `access_policy.manage`
- `system.configure`
- `integration.configure`
- `audit.view`
- `audit.export`

Permission names are proposals, not a mandate to duplicate existing
identifiers. Map existing permissions to this catalog, preserve
compatibility where needed, and document the canonical mapping.

---

## 5. Initial role-permission mapping

Use this as the baseline, then reconcile it with the existing
application modules. All permissions remain subject to scope,
field-level restrictions, policy checks, and approval workflows.

---

Role Baseline permissions

---

Guest Public catalog/search/availability and permitted
reservation-start actions only.

Customer Own
customer/profile/reservation/rental/invoice/document
views and permitted own-booking actions.

Corporate Customer Corporate account and authorized company booking
permissions, constrained to that account and its
policies.

Reservation Agent Reservation view/create/update/confirm/cancel/assign,
within assigned scope; no unrestricted financial or
pricing administration.

Rental Agent Rental view, pickup/return processing, permitted
contract actions, and necessary customer/document
access.

Fleet Manager Fleet view/create/update/status/assignment/transfer
and relevant reservation visibility; no customer
financial data by default.

Branch Manager Branch-scoped operational permissions and delegated
staff/reporting permissions; sensitive financial
actions require separate permission/approval.

Operations Manager Assigned multi-branch operational permissions and
escalations; no automatic security administration.

Customer Service Agent Support case permissions and narrowly defined booking
adjustments; no unrestricted refunds or
identity-document access.

Fleet Technician Vehicle and maintenance views, maintenance recording;
no approval to return vehicles to service unless
separately authorized.

Maintenance Manager Maintenance approval, schedules, downtime, and
return-to-service permissions within scope.

Finance Officer Finance views,
invoice/payment/deposit/refund/reconciliation
operations within limits; refund approval only if
explicitly granted.

Finance Manager Finance approval, financial adjustments, write-offs,
and authorized reporting.

Pricing Manager Pricing management and publication within assigned
company/branch/currency policy.

Compliance Officer Verification and compliance review; only necessary
personal data and evidence.

Auditor Read-only access to explicitly assigned records and
audit evidence; no mutation or approval permissions.

System Administrator Technical configuration and integrations; no implicit
access to business records, payment data, or role
assignment.

Security Administrator User/role/access administration; cannot grant
permissions beyond their delegated authority and must
not approve their own privileged elevation.
------------------------------------------------------------------------------------------

Do not treat this table as a replacement for a machine-readable
permission matrix. Produce and test the actual mapping in the project's
established format.

---

## 6. Sensitive actions and approval workflows

Create or update policy-driven approval workflows for applicable
actions:

- Refunds above a configurable threshold.
- Discounts or price overrides above the user's permitted limit.
- Damage-charge waivers.
- Financial write-offs and adjustments.
- Vehicle availability overrides.
- Return-to-service decisions after designated maintenance events.
- Signed contract amendments.
- Privileged role assignment or elevation.
- Changes to payment, security, or access configuration.

Requirements: 1. Store approval thresholds and rules in configuration or
database policy, not hardcoded logic. 2. Support currency-aware
thresholds. Never compare raw amounts across currencies. 3. Define
initiator, approver, eligible approver scope, status, reason,
timestamps, and audit history. 4. Prevent self-approval for designated
actions. 5. Prevent an approver from approving an action outside their
scope. 6. Ensure approval is bound to the exact action and relevant
values; material changes require reapproval. 7. Record denied, expired,
cancelled, and approved requests. 8. Fail closed if policy evaluation
cannot be completed.

Use existing approval infrastructure if present. Do not introduce a
second competing workflow engine.

---

## 7. Data model and migration requirements

Inspect the current schema before proposing migrations. Prefer adapting
existing tables over creating duplicates.

Expected conceptual entities, if not already represented: - Users -
Roles - Permissions - Role-permission assignments - User-role
assignments - Scope assignments (branch/company/tenant) - Approval
policies - Approval requests - Audit events

### Migration safety

- Inventory current roles, permissions, user assignments, and implicit
  administrator access.
- Map legacy roles to the new catalog.
- Preserve legitimate access during migration while removing excessive
  access through a documented, reviewable process.
- Avoid assigning privileged roles to all existing users as a
  shortcut.
- Provide reversible or compensating migration steps where practical.
- Use transactions and appropriate constraints/indexes.
- Make migrations safe for existing production data.
- Document any manual review needed for ambiguous legacy assignments.
- Never delete user accounts or historical audit records as part of
  RBAC migration.

---

## 8. Admin interface requirements

Update the existing admin UI to support authorized administration of: -
Role catalog and descriptions. - Permission assignments. - User role
assignments. - Branch/company/tenant scopes. - Approval policies and
pending requests. - Access review and audit history.

UI requirements: - Show only actions the current user is authorized to
perform, while enforcing the same rules server-side. - Clearly display
the scope of each role assignment. - Warn before granting privileged
roles or broad scopes. - Prevent self-escalation and unauthorized
role/permission assignment. - Provide understandable denial messages
without revealing sensitive system details. - Support localization using
the project's language system; do not hardcode user-facing role labels
in one language. - Keep role identifiers stable and separate from
translated display names. - Ensure accessibility and responsive behavior
consistent with project standards.

---

## 9. Security, privacy, and audit

Implement or verify: - Default-deny authorization. - Server-side
authorization on routes, APIs, server actions, background jobs, exports,
and file/document access. - Least privilege and data minimization. -
Tenant/branch/own-record constraints. - Separation of duties for
financial and privileged actions. - MFA enforcement for privileged users
if supported by the authentication architecture. - Session invalidation
or privilege refresh when roles are changed or accounts suspended. -
Audit events for role changes, permission changes, scope changes,
approvals, denials, sensitive data access where appropriate, and
privileged configuration changes. - No secrets or sensitive
personal/payment data in audit logs. - Secure handling of identity
documents and payment information. - GDPR-aligned purpose limitation,
access limitation, retention, and export controls appropriate to the
existing system.

Audit records should include, where applicable: actor, action, target
type and identifier, timestamp, outcome, scope, reason/correlation ID,
and a safe before/after summary. Do not log full payment credentials,
authentication secrets, or unnecessary identity-document contents.

---

## 10. Testing and acceptance criteria

Add tests using the existing test stack. Include unit, integration, and
end-to-end coverage where appropriate.

### Required authorization tests

1.  Each role receives only its intended permissions.
2.  A user without a permission is denied, even if the UI action is
    manually invoked.
3.  Customer A cannot access Customer B's records.
4.  Branch A staff cannot access Branch B records unless explicitly
    assigned.
5.  Tenant A users cannot access Tenant B records in a multi-tenant
    deployment.
6.  Client-supplied tenant, branch, customer, or owner IDs cannot bypass
    scope checks.
7.  A read-only auditor cannot mutate records or approve actions.
8.  System Administrator does not automatically access protected
    business data.
9.  Security Administrator cannot grant permissions beyond delegated
    authority or self-approve elevation.
10. Refund, discount, write-off, damage-waiver, and other configured
    approval thresholds are enforced.
11. Approval cannot be reused for a materially changed action.
12. Suspended users and revoked sessions lose access as required.
13. Background jobs, exports, document downloads, and API endpoints
    enforce the same authorization rules.
14. Legacy role migration produces the documented mappings and preserves
    required access.
15. Audit records are generated for required security-sensitive events
    without leaking secrets.

### Definition of done

- [ ] Existing implementation and docs inspected; findings recorded.
- [ ] Tenant model determined and documented.
- [ ] Canonical role and permission catalog implemented or mapped.
- [ ] Role assignments support the required scopes.
- [ ] Server-side authorization covers all applicable entry points.
- [ ] Approval policies are configurable and enforced for applicable
      actions.
- [ ] Migration is tested against representative existing data.
- [ ] Admin UI and localization updated where applicable.
- [ ] Audit and security requirements implemented.
- [ ] Automated tests pass.
- [ ] Lint, type checks, build, and CI checks pass where configured.
- [ ] Documentation, `memory.md`, and `TODO-CHECKLIST.md` updated.
- [ ] No unsupported completion claims; evidence included in final
      report.

---

## 11. Implementation sequence

Follow the repository's existing roadmap and dependencies. A suggested
sequence is:

1.  **Discovery and gap analysis:** inventory current auth/RBAC, data
    model, routes, role assignments, tenant/branch model, tests, and
    docs.
2.  **Authorization foundation:** define canonical permission
    identifiers, role IDs, scope semantics, and policy evaluation
    approach.
3.  **Schema and migration:** implement or adapt tables and safe
    migration/backfill.
4.  **Server enforcement:** centralize authorization and apply it to all
    protected operations.
5.  **Role mapping:** seed/update predefined roles and reconcile legacy
    roles.
6.  **Scope enforcement:** apply own/branch/company/tenant constraints
    consistently.
7.  **Approval workflows:** implement configured high-risk action
    controls.
8.  **Admin UI:** role, permission, scope, and approval management.
9.  **Audit and security hardening:** logs, session behavior, access
    reviews, and privacy controls.
10. **Verification and documentation:** tests, CI, migration validation,
    updated docs, and evidence-based report.

Do not implement dependent UI features before the authorization
foundation is sound.

---

## 12. Required agent deliverables

At completion, provide:

1.  A concise summary of the existing RBAC implementation and gaps
    discovered.
2.  The final role catalog and permission matrix, including scope
    constraints.
3.  Files changed and a short explanation of each material change.
4.  Database migrations and legacy-role mapping details.
5.  Approval policies implemented and any deferred policies.
6.  Security controls and authorization entry points covered.
7.  Tests run, exact commands, and verified results.
8.  Build/lint/type-check/CI results where available.
9.  Known limitations, unresolved decisions, and risks.
10. Updated documentation references, including `memory.md` and
    `TODO-CHECKLIST.md` if used.
11. Recommended next steps aligned with the existing 00--14 roadmap.

Clearly distinguish **implemented**, **tested**, **partially
implemented**, **deferred**, and **blocked** items. If project artifacts
are inaccessible, state that explicitly and do not invent findings.

---

## 13. Decisions requiring confirmation

Do not silently make these architectural decisions if the repository
does not answer them:

- Is CIT single-company or multi-tenant SaaS?
- What is the authoritative organizational hierarchy: tenant → company
  → region → branch, or another structure?
- Are corporate customers managed as accounts with multiple users and
  delegated permissions?
- What refund/discount/waiver thresholds and approval chains are
  required?
- Which roles may view identity documents, payment metadata, and
  financial reports?
- Which legacy roles must be preserved, renamed, merged, or retired?
- Is MFA already available and enforceable for privileged roles?

Proceed with non-destructive discovery and implementation that does not
depend on unresolved decisions. Ask focused questions only when a
decision blocks safe implementation.

---

## 14. Final instruction to the agent

Read the project's documentation and current implementation first. Treat
this document as the target RBAC recommendation, not permission to
replace existing architecture blindly. Make the smallest safe, complete
set of changes that brings the platform toward this model, preserve
compatibility, enforce authorization server-side, test negative access
cases, and report only verified outcomes.
