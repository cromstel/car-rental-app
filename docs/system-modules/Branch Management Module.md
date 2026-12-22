Instruct the AI development agents to audit the existing system, identify gaps, implement a complete Branch Management module, and enforce the required organizational relationships and business rules rather than simply creating a basic module.

---

Task: Audit, Design, and Implement a Complete Branch Management Module

Conduct a comprehensive audit of the existing system to determine whether it has a properly designed, fully functional, and scalable Branch Management Module.

The objective is to ensure that the system supports centralized management of multiple branches, their departments, employees, and management structures, with clearly defined organizational relationships and enforced business rules.

Do not simply inspect the existing implementation or provide recommendations. Identify deficiencies, implement necessary improvements, and ensure the entire module works correctly and integrates seamlessly with the existing system.

1. Branch Management

Ensure the system supports the complete lifecycle of branch management.

Each branch must have:

- A unique branch identifier and branch name.
- Branch code or reference number.
- Physical address and contact information.
- Operational status (Active, Inactive, Suspended, or Archived).
- An assigned branch manager.
- One or more departments.
- Employees assigned to the branch.
- Creation date, last updated date, and relevant audit information.

Business rules:

- Every branch must have at least one assigned manager.
- Every branch must have at least one department.
- Every branch must have employees assigned to it.
- A branch manager must be an existing employee belonging to that branch.
- Prevent the deletion or deactivation of a branch if doing so would violate organizational integrity.
- Support branch transfers, restructuring, and changes of branch management.

2. Department Management

Implement comprehensive department management within each branch.

Each department must have:

- A unique department identifier.
- Department name and code.
- Department description.
- Parent branch association.
- An assigned department manager.
- Employees assigned to the department.
- Department operational status.
- Creation and modification timestamps.

Business rules:

- Every department must belong to exactly one branch.
- Every department must have at least one assigned manager.
- Every department must have at least one employee.
- A department manager must be an existing employee assigned to that department.
- Employees must not be assigned to departments outside their designated branch.
- Department names and codes should follow appropriate uniqueness rules within their branch.
- Support department creation, modification, restructuring, transfers, and deactivation.

3. Employee and Staff Assignment

Audit and improve the employee management structure to ensure every employee is properly integrated into the organizational hierarchy.

Every employee must:

- Belong to exactly one active branch at a time.
- Belong to exactly one department at a time.
- Have a valid employment status.
- Have a clearly defined job title or position.
- Have an identifiable reporting structure.
- Be associated with the correct branch and department.

Business rules:

- No employee should exist without a branch assignment.
- No employee should exist without a department assignment.
- The employee's department must belong to the same branch to which the employee is assigned.
- Employees assigned as department managers must manage a department to which they belong.
- Employees assigned as branch managers must belong to the branch they manage.
- Employee transfers between branches and departments must update all relevant organizational relationships.
- Historical assignments should be preserved where appropriate for reporting and audit purposes.

4. Management and Reporting Hierarchy

Implement a clear organizational hierarchy:

Organization → Branch → Department → Employee

The management structure must follow these rules:

- Every branch must have one designated primary branch manager.
- Every department must have one designated primary department manager.
- Branch managers must have visibility and management authority over their respective branches.
- Department managers must have visibility and management authority over their respective departments.
- Department managers should report to the branch manager.
- Employees should report to their respective department managers.
- The system must support appropriate delegation and authorized management replacements.

Ensure that management assignments are validated against employee, branch, and department records.

5. Roles and Permissions

Review the existing role-based access control (RBAC) system and integrate Branch Management into it.

At a minimum, support:

- System Administrator: Full access across all branches, departments, and organizational structures.
- Organization Administrator: Manages organization-wide branch structures and configurations.
- Branch Manager: Manages employees, departments, and operations within their assigned branch.
- Department Manager: Manages employees and activities within their assigned department.
- Employee/Staff: Accesses permitted information and functions relevant to their role.

Enforce access restrictions at both the application and backend/API levels.

Users must not be able to access or modify organizational information outside their authorized scope.

6. Database Architecture and Data Integrity

Audit the existing database schema and implement the necessary changes.

Ensure that:

- Branches, departments, employees, and management assignments have properly defined relationships.
- Foreign keys and database constraints enforce referential integrity.
- Required relationships cannot be bypassed through direct API requests.
- Unique identifiers and appropriate indexes are implemented.
- Null or invalid organizational assignments are prevented.
- Duplicate or conflicting management assignments are prevented.
- Database migrations preserve existing data.
- Historical organizational changes can be tracked where necessary.

Avoid unnecessary duplication of existing entities, tables, or functionality. Extend the existing architecture where appropriate.

7. User Interface and Functional Requirements

Ensure the Branch Management module provides a professional, intuitive, and consistent user experience.

Implement the necessary interfaces for:

- Branch listing and branch details.
- Creating, editing, viewing, and deactivating branches.
- Assigning and changing branch managers.
- Creating and managing departments within branches.
- Assigning department managers.
- Viewing employees within each branch and department.
- Assigning and transferring employees.
- Viewing organizational hierarchies.
- Monitoring branch and department staffing levels.
- Searching, filtering, and sorting organizational records.

Provide clear validation messages and prevent users from submitting incomplete or invalid organizational configurations.

The interface should make it easy to understand which employees, departments, and managers belong to each branch.

8. Validation and Business Rule Enforcement

Implement validation at all relevant layers:

- Frontend forms and interactions.
- Backend services and business logic.
- API endpoints.
- Database constraints.

The system must not permit:

- A branch without a manager.
- A branch without departments.
- A branch without employees.
- A department without a manager.
- A department without employees.
- An employee without a branch.
- An employee without a department.
- An employee assigned to a department belonging to another branch.
- A manager assigned to a branch or department they do not belong to.
- Invalid, duplicate, or conflicting organizational assignments.

Where an operation would temporarily violate a required relationship, implement a controlled workflow or transactional process to ensure that the system remains consistent.

9. Reporting and Organizational Visibility

Provide the ability to view and monitor:

- Total number of branches.
- Total departments per branch.
- Total employees per branch.
- Total employees per department.
- Branch managers and department managers.
- Vacant or incomplete management assignments.
- Active and inactive branches and departments.
- Employee distribution across branches and departments.

Provide a consolidated organizational overview for authorized administrators.

10. Testing and Quality Assurance

After implementation, perform comprehensive testing.

Include tests for:

- Branch creation and management.
- Department creation and management.
- Employee assignment and transfers.
- Branch manager assignment and replacement.
- Department manager assignment and replacement.
- Organizational hierarchy validation.
- Role-based access restrictions.
- Database integrity.
- API-level validation.
- Edge cases involving deletion, deactivation, and restructuring.
- Existing system functionality and regression testing.

Verify that all business rules are enforced, including when requests are made directly through APIs rather than through the user interface.

11. Implementation Instructions

Follow this implementation approach:

1. Audit: Examine the existing codebase, database schema, modules, APIs, permissions, and user interfaces.
2. Gap Analysis: Identify missing functionality, broken relationships, weak validations, and architectural inconsistencies.
3. Architecture: Define the necessary data relationships and business rules based on the existing system architecture.
4. Implementation: Build or enhance the Branch Management module and all supporting components.
5. Integration: Ensure the module integrates with existing employee management, authentication, authorization, reporting, and other relevant modules.
6. Migration: Apply safe database migrations without losing existing organizational or employee data.
7. Testing: Run the necessary automated and manual tests.
8. Verification: Confirm that all requirements are implemented and working correctly.

9. Final Acceptance Criteria

The implementation will only be considered complete when the following conditions are satisfied:

- Every branch has a designated manager.
- Every branch has at least one department.
- Every branch has employees.
- Every department belongs to a branch.
- Every department has a designated manager.
- Every department has employees.
- Every employee belongs to exactly one branch and one department at a time.
- Every employee's department belongs to their assigned branch.
- Every manager is a valid employee within the organizational unit they manage.
- All organizational relationships are enforced by backend validation and database integrity controls.
- Access permissions respect the organizational hierarchy.
- All management and employee assignment workflows function correctly.
- Existing system functionality remains operational.

Important: Do not create a standalone module that duplicates existing functionality. First understand the current architecture and reuse existing components, services, entities, and conventions wherever possible.

Do not introduce mock data, hardcoded organizational relationships, or superficial UI implementations as substitutes for actual functionality.

Take ownership of the complete implementation. Make the necessary code, database, API, validation, permission, and UI changes. Do not stop after producing an audit report or implementation plan.

At the end, provide a concise implementation report documenting:

1. What was found during the audit.
2. What was missing or defective.
3. What was implemented or modified.
4. Database changes and migrations performed.
5. Tests executed and their results.
6. Any remaining limitations or outstanding issues.

The ultimate objective is a fully functional, production-ready Branch Management system with a reliable organizational hierarchy and strict data integrity.
---

Important architectural consideration

One particularly important improvement is the distinction between organizational relationships and management assignments.

For example:

- A branch manager is an employee of the branch.
- A department manager is an employee of the department.
- A department belongs to a branch.
- An employee belongs to a department, which determines their branch.

This avoids inconsistent records, such as an employee being assigned to Department A while simultaneously belonging to a different branch.

**Note : I would also strongly recommend that the AI agent implement these relationships transactionally, so that operations such as transferring a department manager or deactivating a branch cannot leave the organization in an invalid state.**
