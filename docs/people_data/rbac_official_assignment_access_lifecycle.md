# RBAC, Official Assignment & Access Lifecycle

## Barangay Management System

## 1. Module Overview

The **RBAC, Official Assignment & Access Lifecycle** capability defines how barangay officials, staff, organizers, responders, and technical administrators are granted authority inside the Barangay Management System.

This capability must preserve a critical architectural rule:

> **Authority belongs to an active assignment, not permanently to a person or account.**

A person may be a resident.

A resident may have an application account.

That account may later receive an official or staff assignment.

The assignment grants temporary, scoped authority.

When that assignment ends, expires, is suspended, or is revoked, the official privileges disappear while the person's normal citizen account may continue to exist.

The system should therefore avoid permanent flags such as:

```text
isOfficial = true
isAdmin = true
```

as the main authorization model.

Instead, authority should be represented explicitly through:

```text
PERSON / RESIDENT
      ↓
ACCOUNT
      ↓
OFFICIAL / STAFF ASSIGNMENT
      ↓
POSITION
      ↓
ROLE
      ↓
PERMISSIONS
      ↓
OPTIONAL SCOPE
```

---

# 2. Core Authorization Principle

The system must separate:

```text
WHO THE PERSON IS
WHO THEY ARE AUTHENTICATED AS
WHAT OFFICIAL POSITION THEY CURRENTLY HOLD
WHAT ROLE THEY ARE PERFORMING
WHAT PERMISSIONS THAT ROLE GRANTS
WHAT RECORDS OR MODULES THAT AUTHORITY APPLIES TO
```

These concepts are related but must not be collapsed into one field.

Example:

```text
Person:
Juan Dela Cruz

Resident:
RES-1028

Account:
ACC-3901

Official Assignment:
Barangay Kagawad

Assignment Status:
ACTIVE

Valid:
August 1, 2026
to
July 31, 2029

Role:
PROGRAM_OVERSIGHT

Scope:
Community Programs

Extra Permission:
PROGRAM_MANAGE
```

The account is not permanently a Kagawad account.

The account currently has an active assignment that grants Kagawad-related authority.

---

# 3. Why a Permanent `official = true` Flag Is Not Enough

A simple flag causes several problems.

Example:

```text
Account
isOfficial = true
```

Questions immediately appear:

- Which position does the person hold?
- When did the term begin?
- When does it end?
- What if the official is suspended?
- What if the official changes position?
- What if the person only manages one program?
- What if the person is a temporary dispatcher?
- What if the person is no longer an official?
- What permissions did the person have when a historical action occurred?
- What if a former official becomes an official again later?

A proper assignment model solves these problems.

---

# 4. Core Model

Recommended conceptual relationship:

```text
Person / Resident
      ↓
Account
      ↓
OfficialAssignment
      ↓
Position
      ↓
Role
      ↓
Permissions
```

With optional:

```text
Permission Overrides
Assignment Scopes
Temporary Duties
Delegated Responsibilities
```

---

# 5. Person and Account Remain Separate From Authority

An account can exist without official authority.

Example:

```text
Account:
ACC-1028

Citizen Access:
ACTIVE

Official Assignment:
NONE
```

The same account may later receive:

```text
Official Assignment:
Barangay Treasurer

Status:
ACTIVE
```

When the assignment ends:

```text
Citizen Access:
ACTIVE

Official Access:
ENDED
```

The resident can continue using normal citizen services.

---

# 6. Official Assignment

The **OfficialAssignment** represents the authority granted to a person/account for a period of time.

Possible fields:

```text
assignmentId
personId
accountId
positionId
roleId
status
startDate
endDate
createdBy
approvedBy?
createdAt
endedAt?
revokedAt?
revocationReason?
```

Optional fields may include:

```text
department / committee
dutyType
notes
temporaryAssignment
sourceOfAuthority
```

The exact schema can evolve, but the key idea is that authority is time-bounded and auditable.

---

# 7. Example Positions

The system may define positions such as:

```text
BARANGAY_CAPTAIN
BARANGAY_SECRETARY
BARANGAY_TREASURER
KAGAWAD
TANOD
HEALTH_WORKER
BARANGAY_STAFF
SOCIAL_SERVICES_STAFF
EVENT_COORDINATOR
EMERGENCY_DISPATCHER
SYSTEM_ADMINISTRATOR
```

These are examples.

The actual set should be configurable and should reflect the barangay's real operating structure rather than being permanently hard-coded into business logic.

---

# 8. Position vs Role

A **Position** describes the person's organizational position.

A **Role** describes the functional authority they perform in the system.

Example:

```text
Position:
KAGAWAD

Role:
PROGRAM_MANAGER
```

Another:

```text
Position:
KAGAWAD

Role:
SOCIAL_SERVICES_REVIEWER
```

Another:

```text
Position:
TANOD

Role:
EMERGENCY_RESPONDER
```

This separation is useful because two people holding the same position may perform different responsibilities.

---

# 9. Default Permissions by Position or Role

Positions or roles may define default permission sets.

Example:

```text
Role: BARANGAY_SECRETARY

Defaults:
PEOPLE_RECORD_VIEW
PEOPLE_RECORD_CREATE
PEOPLE_RECORD_UPDATE
DOCUMENT_PROCESS
BLOTTER_MANAGE
PROGRAM_MANAGE
```

Example:

```text
Role: TREASURER

Defaults:
FINANCIAL_ASSISTANCE_VIEW_RELEASE
FINANCIAL_ASSISTANCE_RECORD_RELEASE
PROGRAM_FINANCIAL_SUMMARY_VIEW
```

Example:

```text
Role: TANOD_RESPONDER

Defaults:
EMERGENCY_VIEW_ASSIGNED
EMERGENCY_ACCEPT
EMERGENCY_UPDATE_STATUS
PEOPLE_RECORD_VIEW_LIMITED
```

---

# 10. Permission Overrides

Default roles should not require every person with the same position to have exactly identical access.

The system may support:

```text
Base Role Permissions
        +
Additional Permission
        -
Removed Permission
```

Example:

```text
Kagawad Reyes

Base Role:
KAGAWAD

Additional:
PROGRAM_MANAGE
PROGRAM_RESULTS_UPDATE

Removed:
FINANCIAL_ASSISTANCE_VIEW
```

Another:

```text
Kagawad Santos

Base Role:
KAGAWAD

Additional:
FINANCIAL_ASSISTANCE_REVIEW
SOCIAL_SERVICES_VIEW
```

This allows operational flexibility without creating dozens of nearly identical roles.

---

# 11. Assignment Scope

Permissions may be limited to a specific module, program, district, incident, or period.

Example:

```text
Role:
EVENT_ORGANIZER

Scope:
Program ID = PRG-2026-018
```

This user may manage one basketball league without gaining access to every Community Program.

Another:

```text
Role:
EMERGENCY_DISPATCHER

Scope:
Duty Shift
August 16, 2026
6:00 PM–6:00 AM
```

Another:

```text
Role:
PROGRAM_MANAGER

Scope:
Sports Programs Only
```

Scoped authority should be preferred whenever full-module access is unnecessary.

---

# 12. Example Scope Types

Possible scope types:

```text
GLOBAL
MODULE
PROGRAM
INCIDENT
ASSISTANCE_PROGRAM
DOCUMENT_TYPE
PUROK
COMMITTEE
SHIFT
DATE_RANGE
RECORD_SET
```

Not all need to be implemented immediately.

The model should allow future expansion.

---

# 13. Official Assignment Statuses

Recommended assignment statuses:

```text
PENDING
ACTIVE
SUSPENDED
ENDED
REVOKED
EXPIRED
```

## PENDING

Assignment has been created but has not yet become active.

Possible reasons:

- Awaiting approval
- Start date is in the future
- MFA is not yet configured
- Identity verification incomplete

## ACTIVE

Assignment currently grants authority.

## SUSPENDED

Authority is temporarily disabled.

The assignment still exists but does not grant access.

## ENDED

The assignment ended normally.

Example:

```text
Term completed.
```

## REVOKED

Authority was removed before its expected end.

A reason should be recorded.

## EXPIRED

The assignment automatically became inactive because its end date passed.

---

# 14. Granting Official Access

Official access should only be granted through a privileged workflow.

Recommended flow:

```text
Authorized Administrator
        ↓
Search Verified Person / Account
        ↓
Confirm Identity
        ↓
Create Official Assignment
        ↓
Select Position
        ↓
Select Role
        ↓
Set Start / End Dates
        ↓
Configure Scope
        ↓
Review Permission Profile
        ↓
High Privilege?
     /        \
   YES         NO
    │           │
Second Approval? │
    │           │
    └─────┬─────┘
          ↓
MFA Requirement Checked
          ↓
Assignment Activated
```

---

# 15. Identity Requirement

An unverified account should not receive official authority.

Bad:

```text
Random Account
      ↓
Grant Barangay Captain
```

Required:

```text
Verified Person
      ↓
Verified Account
      ↓
Official Assignment
```

For staff without resident status, the system may still support identity-verified non-resident personnel if the barangay legitimately employs them.

The important requirement is verified identity, not necessarily verified barangay residency for every staff role.

---

# 16. MFA for Privileged Roles

Privileged access should require stronger authentication.

Recommended for roles such as:

```text
Barangay Captain
Secretary
Treasurer
System Administrator
People Records Administrator
High-Privilege Assistance Approver
RBAC Administrator
```

Possible requirement:

```text
Account Verified: YES
MFA Enabled: YES
Assignment Status: ACTIVE
Role: TREASURER
```

If MFA is disabled or compromised, privileged access may be blocked until restored.

---

# 17. System Administrator vs Barangay Official

Technical system authority should be separate from operational barangay authority.

Recommended distinction:

```text
SYSTEM_ADMINISTRATOR
→ technical/platform administration

BARANGAY_OFFICIAL
→ barangay operational authority
```

A System Administrator may manage:

- Application configuration
- Infrastructure-related settings
- Account lifecycle
- Role definitions where permitted
- Integration settings
- System monitoring

But should not automatically gain:

- Full blotter access
- Full financial assistance access
- Full resident sensitive-data access
- Complaint investigation authority
- Official approval authority

This prevents IT access from becoming unlimited government/business access.

---

# 18. Separation of Duties

Some workflows should require different permissions.

Example:

```text
Financial Assistance

Person A:
Reviews eligibility

Person B:
Approves assistance

Person C:
Records release
```

The system may prevent one user from performing incompatible actions where stricter separation is needed.

Another example:

```text
RBAC Administrator
Creates high-privilege assignment

Different authorized approver
Approves assignment
```

This helps reduce self-escalation and abuse.

---

# 19. Self-Escalation Prevention

A user should not normally be able to grant themselves additional authority.

Example:

```text
Current User:
PROGRAM_MANAGER

Attempts:
Grant self PEOPLE_RECORD_ADMIN
```

Result:

```text
DENIED
```

High-privilege assignment changes should require an actor with explicitly delegated RBAC authority.

The system should also prevent users from:

- Increasing their own role
- Extending their own term
- Removing their own scope restrictions
- Granting themselves MFA bypass
- Approving their own privileged assignment

---

# 20. Who Can Grant Official Access?

This should be configurable.

Possible permissions:

```text
RBAC_ASSIGN_BASIC_ROLE
RBAC_ASSIGN_OFFICIAL_ROLE
RBAC_ASSIGN_HIGH_PRIVILEGE_ROLE
RBAC_APPROVE_HIGH_PRIVILEGE_ROLE
RBAC_REVOKE_ROLE
RBAC_SUSPEND_ROLE
```

A normal staff member should not automatically receive these permissions.

---

# 21. Authorization Check

Authorization should be evaluated on every privileged operation.

Do not rely only on:

```text
User logged in successfully.
```

Recommended flow:

```text
Request Received
      ↓
Account Active?
      ↓
Authentication Valid?
      ↓
MFA Requirement Satisfied?
      ↓
Relevant Assignment Exists?
      ↓
Assignment Status ACTIVE?
      ↓
Current Time Within Assignment Dates?
      ↓
Role Grants Permission?
      ↓
Permission Override Allows?
      ↓
Scope Matches Requested Resource?
      ↓
Additional Policy Checks?
      ↓
ALLOW / DENY
```

---

# 22. Why Authorization Must Be Checked Beyond Login

Suppose an official logs in at:

```text
11:55 PM
```

Their assignment expires:

```text
12:00 AM
```

A request at:

```text
12:05 AM
```

must be denied even though the session began while the assignment was valid.

Therefore:

```text
Session Valid
≠
Official Authority Still Valid
```

---

# 23. Token and Session Behavior

When official authority changes, active sessions should react appropriately.

Possible strategy:

```text
Assignment Revoked
      ↓
Authorization cache invalidated
      ↓
Privileged tokens/session context re-evaluated
      ↓
Sensitive sessions invalidated if required
      ↓
Citizen access remains
```

If access tokens contain roles, use short expiration times or server-side permission/version checks so stale privileges do not survive too long.

---

# 24. Leaving Office

When an official is no longer in office:

```text
Official Assignment
ACTIVE
   ↓
ENDED / EXPIRED / REVOKED
```

The account should lose official capabilities.

Example:

```text
Juan's Account

Citizen Access:
ACTIVE

Official Access:
ENDED
```

The user can still:

- Request documents
- View their own records
- Register for programs
- Participate as a normal resident

assuming they otherwise qualify.

---

# 25. Term Expiry

Assignments with an end date should expire automatically.

Example:

```text
Assignment:
Barangay Kagawad

End Date:
July 31, 2029
```

After expiry:

```text
Status:
EXPIRED

Privileged Access:
DISABLED
```

No administrator should need to remember to manually remove access for every normal term expiry.

---

# 26. Suspension

Temporary suspension:

```text
ACTIVE
  ↓
SUSPENDED
```

During suspension:

- Official privileges are blocked.
- Historical records remain.
- Assignment metadata remains.
- Citizen account may remain active.
- Assignment may later return to ACTIVE if authorized.

All suspension and restoration events should be audited.

---

# 27. Early Revocation

If authority must be removed before the expected end date:

```text
ACTIVE
  ↓
REVOKED
```

Record:

```text
Revoked By
Revoked At
Reason
Previous Role
Previous Scope
```

Revocation should take effect immediately.

---

# 28. Position Change

Do not overwrite a historical assignment.

Bad:

```text
Assignment #1
Position:
KAGAWAD → CAPTAIN
```

Better:

```text
Assignment #1
Position: KAGAWAD
Status: ENDED

Assignment #2
Position: BARANGAY_CAPTAIN
Status: ACTIVE
```

This preserves historical authority.

---

# 29. Returning Official

A former official may later return.

Example:

```text
2026–2029
KAGAWAD
ENDED

2032–2035
KAGAWAD
ACTIVE
```

Create a new assignment rather than reactivating the old historical record.

---

# 30. Temporary Assignments

Not every assignment represents an elected or permanent position.

Examples:

```text
Event Organizer
Basketball League 2026
Valid: Aug 1–Sep 30
```

```text
Emergency Dispatcher
Night Shift
Valid: Aug 16 18:00–Aug 17 06:00
```

```text
Financial Assistance Encoder
Senior Citizen Assistance Program
Valid: Registration Period Only
```

Temporary assignments should naturally expire.

---

# 31. Delegated Responsibilities

A high-level official may delegate a limited task.

Example:

```text
Barangay Captain
      ↓
Delegates
      ↓
Program Approval Authority
      ↓
Specific Program
      ↓
Kagawad Reyes
```

Delegated authority should be:

- Explicit
- Scoped
- Time-bounded
- Audited
- Revocable

Avoid unlimited delegation.

---

# 32. Emergency-Specific Roles

The Emergency Module may require specialized permissions.

Examples:

```text
EMERGENCY_VIEW
EMERGENCY_VIEW_ASSIGNED
EMERGENCY_ACCEPT
EMERGENCY_ASSIGN_RESPONDER
EMERGENCY_CHANGE_REQUIRED_RESPONDER_COUNT
EMERGENCY_UPDATE_STATUS
EMERGENCY_CLOSE
EMERGENCY_CONFIGURE_POLICY
EMERGENCY_VIEW_LOCATION
```

A Tanod may have:

```text
EMERGENCY_VIEW_ASSIGNED
EMERGENCY_ACCEPT
EMERGENCY_UPDATE_STATUS
```

A Dispatcher may have:

```text
EMERGENCY_VIEW
EMERGENCY_ASSIGN_RESPONDER
EMERGENCY_CHANGE_REQUIRED_RESPONDER_COUNT
```

A Captain may have broader oversight.

---

# 33. People Records Permissions

People Records should be tightly restricted.

Possible permissions:

```text
PEOPLE_RECORD_VIEW_BASIC
PEOPLE_RECORD_VIEW_SENSITIVE
PEOPLE_RECORD_CREATE
PEOPLE_RECORD_UPDATE
PEOPLE_RECORD_CHANGE_RESIDENCY
PEOPLE_RECORD_ARCHIVE
PEOPLE_RECORD_MERGE
HOUSEHOLD_MANAGE
```

Example:

```text
Desk Staff
✓ Basic lookup
✗ Change residency

Secretary
✓ Manage resident records

Tanod
✓ Limited incident-related lookup
✗ Browse resident database freely
```

---

# 34. Document Request Permissions

Possible permissions:

```text
DOCUMENT_REQUEST_VIEW
DOCUMENT_REQUEST_CREATE_FOR_RESIDENT
DOCUMENT_REQUEST_PROCESS
DOCUMENT_REQUEST_APPROVE
DOCUMENT_REQUEST_MARK_READY
DOCUMENT_TYPE_CONFIGURE
```

A document-processing staff role may receive these without receiving financial or blotter access.

---

# 35. Financial Assistance Permissions

Possible permissions:

```text
ASSISTANCE_PROGRAM_CREATE
ASSISTANCE_REGISTER_BENEFICIARY
ASSISTANCE_VERIFY_ELIGIBILITY
ASSISTANCE_REVIEW
ASSISTANCE_APPROVE
ASSISTANCE_REJECT
ASSISTANCE_SCHEDULE_RELEASE
ASSISTANCE_VIEW_AMOUNT
ASSISTANCE_RECORD_RELEASE
ASSISTANCE_VIEW_AUDIT
```

Separation of duties may apply between review, approval, and release.

---

# 36. Community Programs Permissions

Possible permissions:

```text
PROGRAM_CREATE
PROGRAM_EDIT
PROGRAM_PUBLISH
PROGRAM_REGISTER_PARTICIPANT
PROGRAM_MANAGE_TEAM
PROGRAM_MANAGE_SCHEDULE
PROGRAM_RECORD_RESULT
PROGRAM_PUBLISH_RESULT
PROGRAM_CANCEL
PROGRAM_VIEW_ANALYTICS
```

Program-specific scopes should be common.

---

# 37. Complaint and Blotter Permissions

Complaints:

```text
COMPLAINT_VIEW
COMPLAINT_ASSIGN
COMPLAINT_UPDATE_STATUS
COMPLAINT_MODERATE_PUBLIC_ISSUE
COMPLAINT_RESOLVE
```

Blotter:

```text
BLOTTER_VIEW
BLOTTER_CREATE
BLOTTER_UPDATE
BLOTTER_MANAGE_MEDIATION
BLOTTER_CLOSE
BLOTTER_VIEW_SENSITIVE
```

Blotter permissions should be more restrictive than public community issue management.

---

# 38. Announcement Permissions

Possible permissions:

```text
ANNOUNCEMENT_CREATE
ANNOUNCEMENT_EDIT
ANNOUNCEMENT_PUBLISH
ANNOUNCEMENT_DELETE
ANNOUNCEMENT_TARGET_AUDIENCE
```

Not every official needs publish access.

---

# 39. Community Poll Permissions

Possible administrative permissions:

```text
POLL_CREATE
POLL_EDIT
POLL_PUBLISH
POLL_CLOSE
POLL_VIEW_AGGREGATE_RESULTS
```

Staff should not receive a permission to vote on behalf of residents.

---

# 40. Analytics Permissions

Analytics can expose sensitive patterns.

Possible permissions:

```text
ANALYTICS_VIEW_PUBLIC
ANALYTICS_VIEW_OPERATIONAL
ANALYTICS_VIEW_FINANCIAL
ANALYTICS_VIEW_SENSITIVE
```

A role may see aggregate program participation while being denied access to individual financial-assistance records.

---

# 41. Official Assignment Administration Permissions

Possible permissions:

```text
RBAC_VIEW_ASSIGNMENTS
RBAC_CREATE_ASSIGNMENT
RBAC_EDIT_PENDING_ASSIGNMENT
RBAC_APPROVE_ASSIGNMENT
RBAC_SUSPEND_ASSIGNMENT
RBAC_REVOKE_ASSIGNMENT
RBAC_END_ASSIGNMENT
RBAC_MANAGE_ROLES
RBAC_MANAGE_PERMISSIONS
RBAC_MANAGE_SCOPES
```

These permissions should be among the most carefully controlled in the system.

---

# 42. Conflicting Assignments

A person may hold multiple valid assignments.

Example:

```text
Assignment 1:
KAGAWAD

Assignment 2:
EVENT_ORGANIZER
Program PRG-2026-018
```

Authorization may combine allowed permissions from active assignments.

However, conflicts must be handled carefully.

Example:

```text
Assignment A:
Allows PROGRAM_EDIT

Assignment B:
Explicitly denies PROGRAM_EDIT for scope X
```

The system should define a deterministic rule.

Recommended principle:

> **Explicit scope restrictions or explicit denies should win over broad grants.**

Avoid ambiguous behavior.

---

# 43. Multiple Barangay Positions

If the system ever supports multiple simultaneous positions, the model should allow it.

However, each position should be represented as its own assignment.

This preserves:

- Dates
- Scope
- Role
- Permission history
- Audit attribution

---

# 44. Audit Log Requirements

Sensitive actions should create audit records.

Recommended conceptual fields:

```text
auditId
actorAccountId
actorPersonId
assignmentId
actingPosition
actingRole
action
targetType
targetId
timestamp
context
oldValue?
newValue?
reason?
```

---

# 45. Role-at-Time Snapshot

Historical audit logs should preserve the actor's authority at the time of action.

Example:

```text
Approved By:
Maria Santos

Acting Role:
Barangay Treasurer

Assignment:
OFF-2026-018

Date:
August 15, 2026
```

Even if Maria is no longer Treasurer in 2029, the historical action remains attributable correctly.

---

# 46. Former Officials in Audit History

Do not delete historical actor identity when an assignment ends.

Example:

```text
2026:
Maria approved assistance as Treasurer.

2029:
Maria's Treasurer assignment ended.
```

The 2026 record should remain:

```text
Approved by Maria Santos
Role at time: Treasurer
```

not:

```text
Approved by deleted user
```

---

# 47. Audit of RBAC Changes

Changes to authorization itself must be logged.

Example:

```text
Aug 15, 2026 09:20

Actor:
Secretary A

Action:
CREATE OFFICIAL ASSIGNMENT

Target:
Juan Dela Cruz

Role:
KAGAWAD

Start:
Aug 15, 2026

End:
Jul 31, 2029
```

Revocation:

```text
Action:
REVOKE OFFICIAL ASSIGNMENT

Reason:
Administrative revocation

Previous Scope:
Community Programs
```

---

# 48. Break-Glass Emergency Access

A future version may support a **break-glass** mechanism for rare emergencies where normal authorization blocks access to information necessary to protect life or respond to a critical incident.

This should not be ordinary admin access.

Possible flow:

```text
Emergency requires exceptional access
        ↓
Authorized user selects BREAK-GLASS
        ↓
Reason required
        ↓
MFA / re-authentication
        ↓
Temporary narrow access
        ↓
High-priority audit event
        ↓
Post-event review
```

Break-glass access should be:

- Rare
- Time-limited
- Narrowly scoped
- Strongly authenticated
- Heavily logged
- Reviewable

It should not become a shortcut around RBAC.

---

# 49. Offboarding Flow

Recommended official offboarding:

```text
Assignment End Triggered
        ↓
Status set to ENDED / EXPIRED / REVOKED
        ↓
Authorization caches invalidated
        ↓
Privileged sessions re-evaluated
        ↓
Sensitive sessions terminated if needed
        ↓
Scoped API permissions removed
        ↓
Citizen account remains
        ↓
Historical audit records preserved
```

---

# 50. Onboarding Flow

```text
Person Identity Verified
        ↓
Account Verified
        ↓
Official Assignment Requested
        ↓
Position / Role / Scope Defined
        ↓
Privilege Review
        ↓
MFA Configured if required
        ↓
Approval
        ↓
Assignment ACTIVE
        ↓
Official Dashboard Access Enabled
```

---

# 51. High-Privilege Assignment Approval

For high-risk roles, consider requiring a second approval.

Example:

```text
Create Treasurer Assignment
        ↓
Created by Authorized Admin
        ↓
Pending Approval
        ↓
Approved by Separate Authorized Actor
        ↓
ACTIVE
```

This can reduce accidental or malicious privilege escalation.

---

# 52. Expiring Temporary Access

Temporary access should have explicit end times.

Example:

```text
Emergency Dispatcher

Start:
Aug 16 18:00

End:
Aug 17 06:00
```

At 06:00:

```text
Status:
EXPIRED
```

No manual removal required.

---

# 53. Permission Naming Convention

Permissions should describe actions rather than vague job titles.

Good:

```text
PEOPLE_RECORD_VIEW_BASIC
ASSISTANCE_APPROVE
EMERGENCY_ASSIGN_RESPONDER
PROGRAM_RECORD_RESULT
```

Avoid:

```text
CAN_DO_ADMIN_STUFF
SUPER_USER
OFFICIAL_ACCESS
```

Action-oriented permission names are easier to review and audit.

---

# 54. Suggested Data Model

## Position

```text
Position
├── positionId
├── code
├── name
├── description
└── active
```

---

## Role

```text
Role
├── roleId
├── code
├── name
├── description
└── active
```

---

## Permission

```text
Permission
├── permissionId
├── code
├── description
├── module
└── riskLevel
```

---

## RolePermission

```text
RolePermission
├── roleId
├── permissionId
└── effect
```

---

## OfficialAssignment

```text
OfficialAssignment
├── assignmentId
├── personId
├── accountId
├── positionId
├── roleId
├── status
├── startDate
├── endDate
├── createdBy
├── approvedBy?
├── createdAt
├── endedAt?
└── revocationReason?
```

---

## AssignmentPermissionOverride

```text
AssignmentPermissionOverride
├── assignmentId
├── permissionId
├── effect
└── reason
```

Possible effect:

```text
ALLOW
DENY
```

---

## AssignmentScope

```text
AssignmentScope
├── scopeId
├── assignmentId
├── scopeType
├── scopeValue
├── startAt?
└── endAt?
```

---

## AuditLog

```text
AuditLog
├── auditId
├── actorAccountId
├── actorPersonId
├── assignmentId?
├── actingRole?
├── actingPosition?
├── action
├── targetType
├── targetId
├── context
├── timestamp
├── oldValue?
├── newValue?
└── reason?
```

---

# 55. Relationship Overview

```text
                      PERSON / RESIDENT
                             │
                             ▼
                           ACCOUNT
                             │
                             ▼
                    OFFICIAL ASSIGNMENT
                             │
                 ┌───────────┼───────────┐
                 ▼           ▼           ▼
              POSITION      ROLE       SCOPE
                             │
                             ▼
                        PERMISSIONS
                             │
                             ▼
                    AUTHORIZATION ENGINE
                             │
                             ▼
                       SYSTEM MODULES
```

---

# 56. Authorization Example

Request:

```text
User wants to approve Financial Assistance
```

System evaluates:

```text
Account active?                  YES
Authentication valid?           YES
MFA required and satisfied?     YES
Active assignment exists?       YES
Current date valid?             YES
Permission ASSISTANCE_APPROVE?  YES
Scope matches program?          YES

RESULT:
ALLOW
```

Another:

```text
Account active?                  YES
Assignment status?              ENDED

RESULT:
DENY
```

Citizen access remains unaffected.

---

# 57. New Role / Permission Checklist

Before adding a new role or permission:

- [ ] What exact business action does this permission allow?
- [ ] Which module owns the action?
- [ ] Does the permission expose sensitive data?
- [ ] Can the scope be narrowed?
- [ ] Which position should receive it by default?
- [ ] Is the permission temporary or permanent?
- [ ] Should MFA be required?
- [ ] Should a second approval be required?
- [ ] Could the permission create self-escalation?
- [ ] Should the action be audit logged?
- [ ] Should the role be able to delegate it?
- [ ] What happens when the assignment expires?
- [ ] Are there separation-of-duty conflicts?
- [ ] Is break-glass access relevant?
- [ ] Can the same result be achieved with a lower-privilege permission?

---

# 58. Design Principles

### Authority Is Temporary

Official authority must have lifecycle and status.

### Accounts Are Not Offices

An account is a login identity, not a permanent government position.

### Least Privilege

Grant only the permissions required for the person's real responsibilities.

### Scope Whenever Possible

Prefer:

```text
Manage one program
```

over:

```text
Manage every program
```

when broad access is unnecessary.

### Separate Technical and Operational Power

System administrators should not automatically become barangay super-users.

### Preserve Historical Authority

Never overwrite old assignments when a person changes position.

### Immediate Offboarding

Expired or revoked authority should stop working promptly.

### Keep Citizen Access

Ending official authority should not normally destroy the person's citizen account.

### Audit Authorization Changes

Role grants and revocations are themselves sensitive actions.

### Strong Authentication for Privileged Users

High-risk roles should use MFA and stricter session controls.

---

# 59. Final Architecture Summary

```text
                         PERSON
                           │
                           ▼
                        ACCOUNT
                           │
             ┌─────────────┴─────────────┐
             │                           │
             ▼                           ▼
       CITIZEN ACCESS            OFFICIAL ASSIGNMENT
                                         │
                               Position / Role / Scope
                                         │
                                     Permissions
                                         │
                                         ▼
                                PRIVILEGED MODULE ACCESS
```

When an official leaves office:

```text
Official Assignment
ACTIVE
   ↓
ENDED / EXPIRED / REVOKED
   ↓
Official Permissions Removed
   ↓
Privileged Sessions Re-Evaluated
   ↓
Historical Audit Records Preserved
   ↓
Citizen Account Remains
```

This model allows the Barangay Management System to safely support changing administrations, temporary staff duties, specialized responsibilities, program-specific organizers, emergency responders, and future role changes without permanently attaching authority to a person's account.
