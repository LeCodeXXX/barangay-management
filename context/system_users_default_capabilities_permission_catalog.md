# System Users, Default Capabilities & Permission Catalog

## Barangay Management System

## 1. Purpose

This document defines two separate concepts:

1. **System user categories and their default capabilities**
2. **Assignable permissions that grant additional operational authority**

The system must not treat `Citizen`, `Official`, or `Admin` as rigid roles containing permanently hard-coded access.

Instead:

```text
USER CATEGORY
Who is interacting with the system?

VERIFICATION / RESIDENCY
What does the system know about them?

OFFICIAL ASSIGNMENT
Under what authority are they acting?

PERMISSIONS
What actions may they perform?

SCOPE
Where or on which records may they perform them?
```

The central rule is:

> **A person's title does not automatically determine everything they can do. Actual privileged access comes from active assignments, permissions, and scope.**

---

# 2. System Participant Categories

```text
SYSTEM PARTICIPANTS
│
├── Public / Guest
│
├── Account Holder
│   ├── Unverified
│   ├── Verified Non-Resident
│   └── Verified Resident
│
├── Barangay Personnel
│   ├── Elected Officials
│   ├── Appointed Officials
│   ├── Staff
│   ├── Responders
│   └── Temporary / Program Personnel
│
└── System Administration Personnel
```

These are **identity/access categories**, not fixed RBAC roles.

---

# 3. Public / Guest

A Public/Guest user has no authenticated account.

## Default Capabilities

May generally:

- View public announcements
- View public program/event information
- View public barangay information
- View public community concerns where allowed
- View public schedules
- View public poll results where configured
- Access public emergency information

## Restrictions

Cannot normally:

- Access personal records
- Track private requests
- Request resident-only documents
- View financial assistance status
- Perform verified-resident actions
- Access staff workspaces
- Access sensitive barangay records

---

# 4. Unverified Account Holder

A person has created an account, but identity/residency has not yet been fully verified.

## Default Capabilities

May generally:

- Use all public capabilities
- Manage basic account/security settings
- Verify phone/email
- Begin identity verification
- Begin resident registration
- Report emergencies where policy allows
- Submit certain complaints/community concerns where allowed
- Receive notifications related to permitted submissions
- Register for programs open to unverified/non-resident participants

## Restrictions

Cannot automatically:

- Request resident-only documents
- Receive resident-only digital benefits
- View official resident history
- Access resident-only financial assistance status
- Participate in resident-restricted polls/upvotes
- Receive official/staff permissions

---

# 5. Verified Non-Resident

A person's identity has been verified, but the person is not currently a verified resident of the barangay.

## Default Capabilities

May generally:

- View public information
- Report emergencies
- Submit complaints/concerns where non-residents are allowed
- Participate in programs open to outsiders
- Track their own permitted transactions
- Be represented in complaints/blotter cases
- Begin resident registration if they later move into the barangay

## Restrictions

Cannot automatically:

- Request resident-only certificates
- Receive resident-only assistance
- Participate in resident-restricted community decisions
- Access resident-only history

---

# 6. Verified Resident

A Verified Resident account is linked to the authoritative People Record.

## Default Resident Capabilities

May generally:

- View public information
- Request eligible barangay documents
- Track document requests
- View own eligible financial assistance status
- Register for eligible programs
- Submit complaints/community concerns
- Track own complaint status where allowed
- Report emergencies
- Participate in eligible community polls
- Upvote community concerns where permitted
- View own service/transaction history
- Receive updates for app and walk-in transactions
- Request updates/corrections to official resident information

## Important Restriction

A resident does **not** receive staff authority simply because they are verified.

```text
VERIFIED RESIDENT
≠
BARANGAY OFFICIAL
```

---

# 7. Barangay Personnel / Officials

Barangay Personnel includes people currently given operational authority.

Examples may include:

```text
Barangay Captain
Barangay Secretary
Barangay Treasurer
Kagawad
Tanod
Barangay Health Worker
Desk Staff
Social Services Staff
Program Coordinator
Emergency Dispatcher
Temporary Event Personnel
Other Authorized Personnel
```

These position names describe organizational context.

They do not permanently hard-code all application permissions.

---

# 8. Default Personnel Capability

A person with an active official/staff assignment receives:

```text
Official Workspace Access
        +
Permissions From Active Assignment
        +
Applicable Scope
```

The system should **not** assume:

```text
KAGAWAD
→ access everything Kagawads might ever need
```

Instead:

```text
Position: KAGAWAD
Assignment: Community Programs

Permissions:
PROGRAM_VIEW
PROGRAM_CREATE
PROGRAM_MANAGE
PROGRAM_RECORD_RESULT

Scope:
Sports Programs
```

Another Kagawad may have:

```text
Position: KAGAWAD
Assignment: Social Services

Permissions:
ASSISTANCE_VIEW
ASSISTANCE_REVIEW
COMPLAINT_ASSIGN

Scope:
Assigned Social-Service Programs
```

Same position.

Different authority.

---

# 9. Citizen and Official Contexts Can Coexist

An official who is also a resident does not need two accounts.

```text
PERSON
  ↓
ACCOUNT
  │
  ├── Citizen Context
  │
  │   ├── Request own documents
  │   ├── Join programs
  │   └── View own transactions
  │
  └── Official Context
      ├── Active Assignment
      ├── Permissions
      └── Scope
```

The interface may provide:

```text
Citizen Workspace
Official Workspace
```

Privileged actions should clearly occur under the official context so they are auditable.

---

# 10. System Administration Personnel

System Administration Personnel maintain technical or security aspects of the application.

Possible responsibilities:

- Account administration
- System configuration
- Security configuration
- Role/permission configuration
- Assignment administration where authorized
- Integration management
- Technical monitoring

However:

> **System administration authority must not automatically grant unrestricted operational access.**

A technical administrator should not automatically receive:

```text
BLOTTER_VIEW_SENSITIVE
ASSISTANCE_APPROVE
PEOPLE_RECORD_VIEW_SENSITIVE
COMPLAINT_INVESTIGATE
```

Those require separate operational authorization.

---

# 11. Default Capability vs Assigned Permission

A **default capability** comes from the person's basic relationship with the system.

Example:

```text
Verified Resident
→ Request own eligible document
```

An **assigned permission** grants authority over records or actions beyond normal self-service.

Example:

```text
DOCUMENT_REQUEST_PROCESS
→ Process other residents' document requests
```

This distinction is essential.

---

# 12. Permission Structure

Recommended permission model:

```text
PERMISSION
    +
SCOPE
    +
ACTIVE ASSIGNMENT
    +
POLICY CHECKS
    =
AUTHORIZED ACTION
```

A permission alone does not necessarily mean unrestricted access.

---

# 13. Permission Naming Convention

Permissions should describe explicit actions.

Good:

```text
PEOPLE_RECORD_VIEW_BASIC
DOCUMENT_REQUEST_PROCESS
ASSISTANCE_APPROVE
EMERGENCY_ASSIGN_RESPONDER
PROGRAM_RECORD_RESULT
```

Avoid vague permissions:

```text
ADMIN
SUPERUSER
OFFICIAL_ACCESS
CAN_MANAGE_STUFF
```

---

# 14. Permission Effects

Permissions may conceptually have:

```text
ALLOW
DENY
```

An explicit scoped denial should generally override a broad grant.

Example:

```text
Role:
PROGRAM_MANAGER

ALLOW:
PROGRAM_EDIT

Assignment Override:
DENY PROGRAM_EDIT

Scope:
PRG-2026-018
```

The user may edit other permitted programs but not the restricted program.

---

# 15. Permission Scopes

Permissions may be limited by scope.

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
RECORD
```

Example:

```text
Permission:
PROGRAM_MANAGE

Scope:
Basketball League 2026
```

This does not grant authority over every program.

---

# 16. PEOPLE RECORDS & IDENTITY PERMISSIONS

## `PEOPLE_RECORD_VIEW_BASIC`

Allows viewing basic resident identity information required for authorized work.

May include:

- Name
- Resident ID
- Basic address/purok
- Residency status

Does not automatically allow sensitive fields.

Possible assignees:

- Desk staff
- Document processors
- Authorized responders

---

## `PEOPLE_RECORD_VIEW_SENSITIVE`

Allows access to specifically designated sensitive People Record fields.

This should be highly restricted and audited.

Possible assignees:

- Secretary
- Authorized People Records personnel

---

## `PEOPLE_RECORD_CREATE`

Allows creation of official resident records through approved workflows.

Should not bypass residency verification requirements.

---

## `PEOPLE_RECORD_UPDATE`

Allows modification of approved resident information.

Important changes should require reason/audit records.

---

## `PEOPLE_RECORD_CHANGE_RESIDENCY`

Allows changing residency lifecycle status such as:

```text
ACTIVE
MOVED_OUT
TRANSFERRED
```

Higher risk than normal profile editing.

---

## `PEOPLE_RECORD_ARCHIVE`

Allows authorized archival actions.

Does not imply unrestricted deletion.

---

## `PEOPLE_RECORD_MERGE`

Allows merging confirmed duplicate resident records.

High-risk permission.

Should require:

- Review
- Reason
- Audit log
- Possibly second approval

---

## `HOUSEHOLD_VIEW`

Allows viewing household relationships required for authorized work.

---

## `HOUSEHOLD_MANAGE`

Allows creation and modification of household membership/structure.

---

# 17. ACCOUNT & VERIFICATION PERMISSIONS

## `ACCOUNT_VIEW`

Allows authorized lookup of account state.

Does not expose authentication secrets.

---

## `ACCOUNT_SUSPEND`

Allows temporary suspension of an account.

Reason should be recorded.

---

## `ACCOUNT_DISABLE`

Allows disabling account access.

Does not delete the person's Resident record.

---

## `IDENTITY_VERIFICATION_REVIEW`

Allows reviewing identity-verification requests.

---

## `IDENTITY_VERIFICATION_APPROVE`

Allows approving an identity verification after required checks.

---

## `RESIDENT_REGISTRATION_REVIEW`

Allows reviewing new resident registration requests.

---

## `RESIDENT_REGISTRATION_APPROVE`

Allows approving residency and creation/linking of an official Resident record.

This should be tightly controlled.

---

## `ACCOUNT_LINK_RESIDENT`

Allows linking a verified account to a Resident record.

---

## `ACCOUNT_UNLINK_RESIDENT`

Allows removing an incorrect/compromised account-to-resident link without deleting the Resident.

---

# 18. OFFICIAL ASSIGNMENT & RBAC PERMISSIONS

## `RBAC_VIEW_ASSIGNMENTS`

Allows viewing official/staff assignments.

---

## `RBAC_CREATE_ASSIGNMENT`

Allows creation of a pending official/staff assignment.

Does not necessarily allow approval.

---

## `RBAC_APPROVE_ASSIGNMENT`

Allows activation/approval of eligible assignments.

High-privilege assignments may require separate approval policy.

---

## `RBAC_SUSPEND_ASSIGNMENT`

Temporarily removes authority from an assignment.

---

## `RBAC_REVOKE_ASSIGNMENT`

Immediately revokes official authority.

Reason should be mandatory.

---

## `RBAC_END_ASSIGNMENT`

Marks an assignment as normally ended.

---

## `RBAC_MANAGE_ROLES`

Allows management of role definitions.

Very high privilege.

---

## `RBAC_MANAGE_PERMISSIONS`

Allows management of permission definitions/role mappings.

One of the most sensitive system permissions.

---

## `RBAC_MANAGE_SCOPES`

Allows changing assignment scopes.

Changing scope can effectively increase authority and should be audited.

---

# 19. DOCUMENT REQUEST PERMISSIONS

## `DOCUMENT_REQUEST_VIEW`

Allows viewing document requests within assigned scope.

---

## `DOCUMENT_REQUEST_CREATE_FOR_RESIDENT`

Allows staff to create walk-in/staff-assisted requests on behalf of residents.

---

## `DOCUMENT_REQUEST_PROCESS`

Allows processing requests and changing operational status.

---

## `DOCUMENT_REQUEST_APPROVE`

Allows approval where a document workflow requires approval.

---

## `DOCUMENT_REQUEST_MARK_READY`

Allows marking a completed document as ready for pickup/release.

---

## `DOCUMENT_REQUEST_RELEASE`

Allows recording actual document release.

---

## `DOCUMENT_TYPE_CONFIGURE`

Allows configuration of available document types and their requirements.

Administrative permission.

---

# 20. FINANCIAL ASSISTANCE PERMISSIONS

## `ASSISTANCE_PROGRAM_VIEW`

Allows viewing assistance programs.

---

## `ASSISTANCE_PROGRAM_CREATE`

Allows creation/configuration of assistance programs.

---

## `ASSISTANCE_REGISTER_BENEFICIARY`

Allows staff to register a resident through walk-in/assisted processing.

---

## `ASSISTANCE_VERIFY_ELIGIBILITY`

Allows recording eligibility verification.

---

## `ASSISTANCE_REVIEW`

Allows reviewing beneficiary records.

---

## `ASSISTANCE_APPROVE`

Allows approval of eligible beneficiaries.

Should potentially be separated from release authority.

---

## `ASSISTANCE_REJECT`

Allows rejection with a documented reason.

---

## `ASSISTANCE_SCHEDULE_RELEASE`

Allows setting distribution/release schedules.

---

## `ASSISTANCE_VIEW_AMOUNT`

Allows viewing sensitive assistance amount/value information.

May be more restricted than general assistance viewing.

---

## `ASSISTANCE_RECORD_RELEASE`

Allows recording that assistance was actually claimed/released.

---

## `ASSISTANCE_VIEW_AUDIT`

Allows viewing assistance audit history.

---

# 21. COMMUNITY PROGRAM PERMISSIONS

## `PROGRAM_VIEW_MANAGEMENT`

Allows access to program management information.

---

## `PROGRAM_CREATE`

Allows creating new programs/events.

---

## `PROGRAM_EDIT`

Allows editing program details.

---

## `PROGRAM_PUBLISH`

Allows making a program publicly visible.

---

## `PROGRAM_REGISTER_PARTICIPANT`

Allows staff-assisted participant registration.

---

## `PROGRAM_MANAGE_PARTICIPANTS`

Allows management of participant lists.

---

## `PROGRAM_MANAGE_TEAM`

Allows team/roster management for leagues.

---

## `PROGRAM_MANAGE_SCHEDULE`

Allows creation/update of schedules.

---

## `PROGRAM_RECORD_RESULT`

Allows recording game/event results.

---

## `PROGRAM_PUBLISH_RESULT`

Allows publishing verified results publicly.

---

## `PROGRAM_CANCEL`

Allows cancellation of programs/events.

---

## `PROGRAM_VIEW_ANALYTICS`

Allows viewing participation/program analytics.

---

# 22. COMPLAINTS & COMMUNITY CONCERNS PERMISSIONS

## `COMPLAINT_VIEW_ASSIGNED`

Allows viewing complaints assigned to the user/team.

---

## `COMPLAINT_VIEW_ALL`

Allows broader complaint viewing.

Should be more restricted.

---

## `COMPLAINT_CREATE_FOR_PERSON`

Allows staff-assisted complaint creation.

---

## `COMPLAINT_ASSIGN`

Allows assigning complaints to responsible personnel.

---

## `COMPLAINT_UPDATE_STATUS`

Allows operational status updates.

---

## `COMPLAINT_MODERATE_PUBLIC`

Allows moderation of public community concerns.

Possible actions may include:

- Remove prohibited content
- Mark duplicates
- Hide inappropriate content
- Restore moderated content

Moderation actions should be audited.

---

## `COMPLAINT_RESOLVE`

Allows marking a complaint/concern resolved following workflow requirements.

---

# 23. BLOTTER PERMISSIONS

## `BLOTTER_VIEW`

Allows viewing blotter records within authorized scope.

---

## `BLOTTER_VIEW_SENSITIVE`

Allows viewing especially sensitive fields or attachments.

Highly restricted.

---

## `BLOTTER_CREATE`

Allows creation of blotter entries.

---

## `BLOTTER_UPDATE`

Allows updates to active blotter records.

---

## `BLOTTER_MANAGE_PARTIES`

Allows management of resident/non-resident parties involved in a record.

---

## `BLOTTER_MANAGE_MEDIATION`

Allows recording mediation schedules/outcomes.

---

## `BLOTTER_CLOSE`

Allows authorized closure of a blotter case.

---

# 24. EMERGENCY REPORTING PERMISSIONS

## `EMERGENCY_VIEW_ASSIGNED`

Allows viewing emergencies assigned to the user.

---

## `EMERGENCY_VIEW_ALL`

Allows dispatcher/oversight view of active emergencies.

---

## `EMERGENCY_VIEW_LOCATION`

Allows access to emergency location information.

Should be granted only where operationally necessary.

---

## `EMERGENCY_ACCEPT`

Allows responder acceptance of an assigned incident.

---

## `EMERGENCY_ASSIGN_RESPONDER`

Allows selecting responders for an incident.

---

## `EMERGENCY_SET_RESPONDER_COUNT`

Allows defining how many responders should be assigned.

---

## `EMERGENCY_UPDATE_STATUS`

Allows updates such as:

```text
ACCEPTED
EN_ROUTE
ON_SCENE
RESOLVED
```

---

## `EMERGENCY_CLOSE`

Allows authorized closure of an incident.

---

## `EMERGENCY_CONFIGURE_ROUTING`

Allows configuration of emergency routing/notification policies.

Very restricted.

---

# 25. ANNOUNCEMENT PERMISSIONS

## `ANNOUNCEMENT_CREATE`

Allows drafting announcements.

---

## `ANNOUNCEMENT_EDIT`

Allows editing permitted announcements.

---

## `ANNOUNCEMENT_PUBLISH`

Allows publication to residents/public.

Publishing may be separated from drafting.

---

## `ANNOUNCEMENT_TARGET_AUDIENCE`

Allows targeting announcements to defined groups.

---

## `ANNOUNCEMENT_ARCHIVE`

Allows removing old announcements from active/public feeds while preserving history where required.

---

# 26. COMMUNITY POLL PERMISSIONS

## `POLL_CREATE`

Allows creation of a poll.

---

## `POLL_EDIT`

Allows editing unpublished/eligible polls.

---

## `POLL_PUBLISH`

Allows publishing polls.

---

## `POLL_CLOSE`

Allows ending participation.

---

## `POLL_VIEW_AGGREGATE_RESULTS`

Allows viewing aggregated poll results.

This does not imply access to individual voter choices where those should remain private.

---

# 27. Personal Voting and Upvotes Are Not Staff Permissions

The system should **not** define:

```text
POLL_VOTE_FOR_RESIDENT
UPVOTE_FOR_RESIDENT
```

Staff should not perform personal-expression actions on behalf of residents.

These remain citizen-controlled actions.

---

# 28. ANALYTICS PERMISSIONS

## `ANALYTICS_VIEW_PUBLIC`

Allows viewing non-sensitive aggregate statistics.

---

## `ANALYTICS_VIEW_OPERATIONAL`

Allows internal operational dashboards.

---

## `ANALYTICS_VIEW_FINANCIAL`

Allows financial/assistance-related analytics.

Restricted.

---

## `ANALYTICS_VIEW_SENSITIVE`

Allows analytics involving sensitive datasets.

Highly restricted and ideally aggregated where possible.

---

# 29. AUDIT PERMISSIONS

## `AUDIT_VIEW_OWN_CONTEXT`

Allows authorized viewing of audit events related to a user's operational context.

---

## `AUDIT_VIEW_MODULE`

Allows viewing audit history for a specific module.

---

## `AUDIT_VIEW_SECURITY`

Allows viewing security and authorization audit events.

---

## `AUDIT_VIEW_GLOBAL`

Allows broad audit access.

Extremely privileged.

Audit viewers should not automatically be allowed to modify the underlying records.

---

# 30. SYSTEM CONFIGURATION PERMISSIONS

## `SYSTEM_CONFIG_VIEW`

Allows viewing configuration.

---

## `SYSTEM_CONFIG_MANAGE`

Allows modification of permitted system configuration.

---

## `INTEGRATION_MANAGE`

Allows configuration of external integrations.

---

## `SECURITY_POLICY_MANAGE`

Allows changes to selected security policies.

Very high privilege.

---

## `NOTIFICATION_POLICY_MANAGE`

Allows configuration of system notification behavior.

This is distinct from emergency routing where possible.

---

# 31. Example: Same Position, Different Permissions

## Kagawad A — Sports

```text
Position:
KAGAWAD

Assignment:
Sports Programs

Permissions:
PROGRAM_CREATE
PROGRAM_EDIT
PROGRAM_MANAGE_PARTICIPANTS
PROGRAM_MANAGE_TEAM
PROGRAM_MANAGE_SCHEDULE
PROGRAM_RECORD_RESULT
PROGRAM_PUBLISH_RESULT

Scope:
Sports Programs
```

## Kagawad B — Social Services

```text
Position:
KAGAWAD

Assignment:
Social Services

Permissions:
ASSISTANCE_PROGRAM_VIEW
ASSISTANCE_VERIFY_ELIGIBILITY
ASSISTANCE_REVIEW
COMPLAINT_VIEW_ASSIGNED
COMPLAINT_UPDATE_STATUS

Scope:
Assigned Social-Service Programs
```

Neither automatically inherits the other's authority.

---

# 32. Example: Tanod and Emergency Dispatcher

## Tanod

```text
EMERGENCY_VIEW_ASSIGNED
EMERGENCY_ACCEPT
EMERGENCY_UPDATE_STATUS
PEOPLE_RECORD_VIEW_BASIC
```

Scope:

```text
Assigned Incidents
```

## Dispatcher

```text
EMERGENCY_VIEW_ALL
EMERGENCY_VIEW_LOCATION
EMERGENCY_ASSIGN_RESPONDER
EMERGENCY_SET_RESPONDER_COUNT
```

The dispatcher coordinates incidents but may not have authority to edit People Records or approve assistance.

---

# 33. Example: Secretary

A Secretary might reasonably receive:

```text
PEOPLE_RECORD_VIEW_BASIC
PEOPLE_RECORD_CREATE
PEOPLE_RECORD_UPDATE
HOUSEHOLD_MANAGE

DOCUMENT_REQUEST_VIEW
DOCUMENT_REQUEST_PROCESS
DOCUMENT_REQUEST_MARK_READY

BLOTTER_VIEW
BLOTTER_CREATE
```

But these are **suggested assignment defaults**, not immutable permissions.

An administrator can narrow them according to actual responsibility.

---

# 34. Example: Barangay Captain

A Captain may receive broad oversight permissions, but the system should still avoid automatic unrestricted access.

Possible assignment:

```text
COMPLAINT_VIEW_ALL
ASSISTANCE_REVIEW
ASSISTANCE_APPROVE
PROGRAM_VIEW_MANAGEMENT
EMERGENCY_VIEW_ALL
ANALYTICS_VIEW_OPERATIONAL
```

Sensitive permissions should still be explicitly assigned.

---

# 35. Example: Technical Administrator

```text
ACCOUNT_VIEW
ACCOUNT_SUSPEND

RBAC_VIEW_ASSIGNMENTS
SYSTEM_CONFIG_VIEW
SYSTEM_CONFIG_MANAGE
INTEGRATION_MANAGE
AUDIT_VIEW_SECURITY
```

This does not automatically grant:

```text
BLOTTER_VIEW_SENSITIVE
ASSISTANCE_APPROVE
PEOPLE_RECORD_VIEW_SENSITIVE
```

---

# 36. Temporary Permission Assignment

Permissions should be grantable through temporary assignments.

Example:

```text
Person:
Staff Reyes

Assignment:
Senior Citizen Assistance Encoder

Permissions:
ASSISTANCE_REGISTER_BENEFICIARY
ASSISTANCE_PROGRAM_VIEW

Scope:
Senior Citizen Assistance 2026

Start:
September 1

End:
September 7
```

After the end date, access expires automatically.

---

# 37. Least Privilege

Always prefer the smallest authority needed.

Bad:

```text
Role:
ADMIN
Permissions:
EVERYTHING
```

Better:

```text
Assignment:
Document Processing

Permissions:
PEOPLE_RECORD_VIEW_BASIC
DOCUMENT_REQUEST_VIEW
DOCUMENT_REQUEST_PROCESS
DOCUMENT_REQUEST_MARK_READY
```

---

# 38. Separation of Duties

High-risk workflows may separate permissions.

Example:

```text
ASSISTANCE_VERIFY_ELIGIBILITY
        ↓
ASSISTANCE_APPROVE
        ↓
ASSISTANCE_RECORD_RELEASE
```

These can be assigned to different people.

Similarly:

```text
RBAC_CREATE_ASSIGNMENT
        ↓
RBAC_APPROVE_ASSIGNMENT
```

may be separated for high-privilege roles.

---

# 39. Self-Escalation Prevention

Users should not normally be allowed to:

- Grant themselves permissions
- Approve their own privileged assignment
- Extend their own term
- Remove their own scope restrictions
- Give themselves sensitive-data access
- Disable MFA requirements for themselves

Authorization-management actions must themselves require explicit permissions.

---

# 40. Permission Evaluation Flow

```text
USER REQUEST
     ↓
Authenticated?
     ↓
What is user's identity/residency state?
     ↓
Is action a normal self-service capability?
     │
   YES ──→ Check eligibility/ownership → ALLOW/DENY
     │
    NO
     ↓
Active official/staff assignment?
     ↓
Required permission assigned?
     ↓
Explicit deny?
     ↓
Scope matches resource?
     ↓
Assignment date/status valid?
     ↓
MFA/policy requirements satisfied?
     ↓
Business workflow allows action?
     ↓
ALLOW / DENY
```

---

# 41. Authorization Is Not Only RBAC

Some actions require more than a permission.

Example:

```text
User has:
DOCUMENT_REQUEST_PROCESS
```

But if scope is:

```text
Document Type:
Barangay Clearance
```

they cannot process:

```text
Business Clearance
```

Likewise:

```text
ASSISTANCE_APPROVE
```

may only apply to:

```text
Senior Citizen Assistance 2026
```

Therefore:

> **Permission + scope + assignment + business rules determine access.**

---

# 42. Recommended User/Access Summary

| Category | Default Self-Service | Privileged Access |
|---|---|---|
| Public/Guest | Public information | None |
| Unverified Account | Public + limited crucial services | None |
| Verified Non-Resident | Permitted non-resident services | None by default |
| Verified Resident | Full eligible resident self-service | None by default |
| Barangay Personnel | Same personal access they otherwise qualify for | From active assignment |
| System Administrator | Personal access they otherwise qualify for | Technical permissions only as assigned |

---

# 43. Core Design Rules

1. **User category is not the same as role.**
2. **Official position is not the same as permission.**
3. **Admin is authority, not a permanent identity type.**
4. **Residents do not automatically gain staff access.**
5. **Officials do not automatically gain every module.**
6. **System administrators do not automatically gain operational data access.**
7. **Permissions should describe explicit actions.**
8. **Scopes should narrow permissions whenever possible.**
9. **Assignments should be time-bounded and revocable.**
10. **Sensitive permissions should require stronger controls.**
11. **Personal-expression actions cannot be delegated to staff.**
12. **Every privileged action should be attributable to the assignment used.**

---

# 44. Final Architecture

```text
                           PERSON
                              │
                              ▼
                           ACCOUNT
                              │
             ┌────────────────┴────────────────┐
             │                                 │
             ▼                                 ▼
       SELF-SERVICE STATE               OFFICIAL/STAFF STATE
             │                                 │
    Verification/Residency                    Assignment
             │                                 │
    Default Capabilities             Position / Role / Scope
                                               │
                                               ▼
                                           Permissions
                                               │
             ┌─────────────────────────────────┘
             ▼
                     AUTHORIZATION ENGINE
                             │
                             ▼
                       SYSTEM MODULES
```

The system should therefore answer two different questions:

```text
"What can this person normally do for themselves?"
```

using identity, residency, verification, ownership, and service eligibility;

and:

```text
"What may this person do on behalf of the barangay?"
```

using active assignments, permissions, scopes, security requirements, and workflow rules.

Keeping these two concepts separate gives the Barangay Management System a flexible authorization model that can adapt to different officials, administrations, committees, staff structures, temporary duties, and future modules without rewriting the core access-control system.
