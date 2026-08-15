# System-Wide Citizen Access & Walk-In Processing Rule

## Barangay Management System

## 1. Purpose

This document defines a **general system-wide rule** for how citizen-facing actions should work across the Barangay Management System.

The goal is to ensure that residents are **not required to own a smartphone, maintain reliable internet access, or create an application account** in order to receive barangay services.

Whenever a citizen-facing feature can reasonably be performed through a physical visit to the barangay, the system should support both:

- **Citizen self-service through the application**
- **Walk-in or staff-assisted processing at the barangay**

Both channels should create the **same underlying system record**, follow the **same processing workflow**, and produce the **same status updates**.

> **Digital access should provide convenience, not exclusive access.**

---

# 2. Core Rule

For most citizen-facing transactional features:

```text
Citizen Action
     │
     ├── App / Web Self-Service
     │
     └── Walk-In / Staff-Assisted
              │
              ▼
        Same Domain Record
              │
              ▼
        Same Processing Flow
              │
              ▼
        Same Status Updates
              │
              ▼
    Linked Citizen Account Updated
```

The intake method may differ, but the resulting barangay transaction should not become a separate process simply because staff entered it on behalf of the resident.

---

# 3. Resident Record Is the Primary Identity

The system must distinguish between:

- The **resident**
- The **application account**

These are not the same thing.

A resident may exist in People Records without ever creating an application account.

The resident's transaction history should belong to the **People Record**, not to the login account.

Recommended conceptual model:

```text
PEOPLE RECORD
│
├── Citizen Account (optional)
│
├── Document Requests
├── Financial Assistance
├── Community Program Registrations
├── Complaints
├── Blotter Involvement
├── Other Public-Service Transactions
└── Future Citizen Service Records
```

This prevents the application account from becoming a prerequisite for public service access.

---

# 4. Citizen Account Is an Interaction Channel

The citizen account should mainly provide:

- Self-service submission
- Status tracking
- Notifications
- Access to personal transaction history
- Community participation features
- Convenience

It should not define whether the resident exists in the system or whether the resident can receive barangay services.

Conceptually:

```text
Resident
   │
   ├── Can interact physically
   │
   └── Can optionally create account
                ↓
          Digital access
```

---

# 5. Two Main Intake Paths

## 5.1 Citizen Self-Service

The resident uses the application.

Example:

```text
Resident logs in
      ↓
Requests Barangay Clearance
      ↓
System identifies resident
      ↓
Document Request created
      ↓
Status appears in account
```

## 5.2 Walk-In / Staff-Assisted

The resident physically visits the barangay.

Example:

```text
Resident visits Barangay Hall
      ↓
Staff searches People Records
      ↓
Staff selects resident
      ↓
Staff creates request on resident's behalf
      ↓
Same Document Request record created
      ↓
Resident account is updated if linked
```

From that point onward, the system should treat both requests through the same processing workflow.

---

# 6. Same Record, Different Actor

A critical system-design rule is to separate:

- **Who owns the transaction**
- **Who performed the data-entry action**

Conceptually:

```text
createdForResidentId
createdByUserId
submissionChannel
```

Example walk-in record:

```text
createdForResidentId: RES-2041
createdByUserId: STAFF-018
submissionChannel: WALK_IN
```

Example app-submitted record:

```text
createdForResidentId: RES-2041
createdByUserId: USER-2041
submissionChannel: APP
```

Both records belong to the same resident, but the audit trail correctly identifies who entered the request.

---

# 7. Suggested Intake Channels

The system may support a standardized intake-channel field.

Recommended values:

```text
APP
WALK_IN
STAFF_ASSISTED
PHONE
OTHER
```

Not every channel needs to be implemented immediately.

The important principle is that the data model should be able to distinguish how the transaction entered the system.

---

# 8. Status Synchronization

If barangay staff creates a transaction for a resident who already has a linked account, the transaction should appear automatically on the citizen side.

Example:

```text
Resident Walks In
      ↓
Staff Creates Document Request
      ↓
Request Linked to People Record
      ↓
People Record Linked to Citizen Account
      ↓
Request Appears in Citizen Account
```

Citizen view:

```text
Barangay Clearance

Submission:
Walk-In

Status:
PROCESSING
```

The resident should not need to create another duplicate request online.

---

# 9. Historical Record Linking

A resident may receive barangay services before creating an application account.

Example:

```text
2025
Resident receives financial assistance

2026
Resident registers for basketball league

2027
Resident creates Barangay App account
```

After identity verification:

```text
Citizen Account
      ↓
Linked to Existing People Record
      ↓
Eligible Historical Records Found
      ↓
Records Become Visible
```

This may include:

- Previous document requests
- Financial assistance history
- Program registrations
- Complaints
- Other eligible resident-facing transactions

Sensitive records should still follow their own privacy rules.

---

# 10. Module Examples

## 10.1 Document Requests

### App

```text
Resident selects document
      ↓
Request submitted
      ↓
Processing
      ↓
Ready for pickup
```

### Walk-In

```text
Resident visits barangay
      ↓
Staff finds resident
      ↓
Staff creates document request
      ↓
Processing
      ↓
Ready for pickup
```

Both paths should result in the same document-request object.

---

## 10.2 Financial Assistance

Financial Assistance may be primarily walk-in.

```text
Resident visits barangay
      ↓
Staff registers beneficiary
      ↓
Eligibility reviewed
      ↓
Approved
      ↓
Scheduled for release
      ↓
Released
```

If the resident has an account:

```text
Staff status update
      ↓
Citizen account automatically reflects status
```

The citizen account provides transparency, not priority.

---

## 10.3 Community Programs & Events

Residents may register online or through staff.

### Online

```text
Resident opens program
      ↓
Registers
      ↓
Participant record created
```

### Walk-In

```text
Resident asks barangay staff
      ↓
Staff searches resident
      ↓
Staff registers participant
      ↓
Same participant record created
```

If linked to an account, the program appears under the resident's registrations.

---

## 10.4 Complaints

Residents may file complaints through either channel when appropriate.

### App

```text
Resident submits complaint
      ↓
Complaint record created
```

### Walk-In

```text
Resident reports concern at barangay
      ↓
Staff encodes complaint
      ↓
Complaint record created
```

The resident may later track the complaint digitally if their account is linked.

---

# 11. Exceptions: Personal Expression Actions

Not every citizen-side action should support staff acting on behalf of the resident.

The main distinction is:

```text
Transactional Action
→ Usually supports staff-assisted intake

Personal Expression Action
→ Usually must be performed by the resident directly
```

Examples of personal-expression actions:

- Community poll vote
- Candidate sentiment response
- Upvote
- Reaction
- Opinion rating
- Similar personal-choice actions

Barangay staff should generally not be allowed to submit these responses on behalf of a resident.

Why:

- It weakens trust in the result.
- It creates impersonation risk.
- It makes poll integrity difficult to defend.
- Staff may unintentionally or intentionally influence public sentiment.

---

# 12. Community Poll Exception

Community Polls should normally be citizen-driven.

Example:

```text
Which problem should the barangay prioritize?

○ Flooding
○ Street Lighting
○ Waste Collection
○ Public Safety
```

The resident should submit their own response.

Staff should not have:

```text
[ Cast Vote for Resident ]
```

The system may help residents understand how to participate, but the actual opinion should come from the resident.

---

# 13. Upvote / Reaction Exception

Community issue upvotes should also normally remain citizen-controlled.

Example:

```text
Flooding at Purok 4
▲ 127
```

Staff should not be able to artificially increase the support count by applying upvotes on behalf of residents.

If a resident reports the same issue physically, staff may create a new community-issue report or link the report to an existing issue depending on the workflow.

However, staff should not convert that interaction into an assumed upvote unless the system has a separate, carefully designed assisted-confirmation mechanism.

---

# 14. Emergency Reporting Special Case

Emergency Reporting is a special case.

A walk-in emergency report may exist:

```text
Resident reaches barangay
      ↓
Reports urgent incident
      ↓
Staff creates emergency incident
```

However, this is not equivalent to the citizen-side emergency trigger.

The citizen-side emergency feature may include:

- Live incident location
- Device-based location
- Immediate responder notification
- Emergency identity verification
- Real-time status
- Rapid response workflow

Therefore:

```text
Citizen Emergency Trigger
≠
Normal Walk-In Transaction
```

Both may create emergency incident records, but the intake behavior and urgency are different.

---

# 15. Decision Rule for New Features

Whenever a new citizen-facing capability is introduced, the design team should ask:

> **Can this service reasonably be performed for a resident through a physical barangay visit?**

If **yes**, staff-assisted processing should normally be supported.

If **no**, determine whether the capability is a direct personal-expression or device-dependent action.

Decision flow:

```text
New Citizen Capability
        ↓
Can staff reasonably perform it
on behalf of the resident?
        │
     ┌──┴──┐
    YES    NO
     │      │
Support    Is it personal opinion,
walk-in    reaction, vote, or
channel    device-dependent action?
             │
          ┌──┴──┐
         YES    NO
          │      │
Citizen-  Review special
only      workflow
```

---

# 16. Walk-In Capability Checklist

For every new transactional module, confirm:

- [ ] Can staff search and select a resident?
- [ ] Can staff create the transaction for that resident?
- [ ] Is the resident ownership stored separately from the acting staff user?
- [ ] Is the intake channel recorded?
- [ ] Does the transaction follow the same main processing workflow as app submissions?
- [ ] Does the linked citizen account receive status updates?
- [ ] Can residents without accounts still complete the service?
- [ ] Can historical records be linked if the resident creates an account later?
- [ ] Are notifications sent only when the resident has a usable linked contact/account?
- [ ] Are audit logs created for staff-assisted actions?
- [ ] Are sensitive actions protected by RBAC?
- [ ] Is staff prevented from submitting personal-expression actions on behalf of residents?

---

# 17. RBAC Requirements

Staff-assisted transactions should only be available to authorized personnel.

Possible permissions:

```text
SEARCH_RESIDENTS
CREATE_TRANSACTION_FOR_RESIDENT
REGISTER_RESIDENT_FOR_PROGRAM
FILE_COMPLAINT_FOR_RESIDENT
CREATE_DOCUMENT_REQUEST_FOR_RESIDENT
REGISTER_FINANCIAL_ASSISTANCE
VIEW_RESIDENT_TRANSACTION_STATUS
EDIT_ASSISTED_TRANSACTION
```

Permissions should be module-specific where necessary.

Example:

```text
Document Staff
✓ Create document request for resident
✗ Register financial assistance

Social Services Staff
✓ Register financial assistance
✗ Edit blotter records
```

---

# 18. Anti-Impersonation Rule

Staff-assisted processing must not pretend that the resident personally performed an online action.

The UI and audit trail should distinguish:

```text
Submitted by Resident
```

from:

```text
Encoded by Barangay Staff
on behalf of Resident
```

Example:

```text
Document Request DR-1024

Resident:
Maria Santos

Submission Channel:
Walk-In

Encoded By:
Staff Juan Reyes

Created:
August 15, 2026
```

This improves accountability.

---

# 19. Audit Logging

Important assisted actions should create audit records.

Example:

```text
Aug 15, 09:14

Document Request DR-1024 created

Resident:
Maria Santos

Created By:
Staff Juan Reyes

Channel:
WALK_IN
```

Later:

```text
Aug 15, 13:45

Status changed

PROCESSING
→ READY FOR PICKUP

Changed By:
Staff Carla Lim
```

Audit logs should record both resident ownership and acting system user.

---

# 20. Notifications

Citizen accounts should reflect staff-assisted transactions automatically.

Where notifications are available:

```text
Staff changes status
      ↓
Transaction updated
      ↓
Notification service checks linked account/contact
      ↓
Resident notified
```

Example:

```text
Barangay Clearance Update

Your Barangay Clearance requested
at the Barangay Hall is now:

READY FOR PICKUP
```

The wording may indicate that the request originated through a walk-in visit.

---

# 21. Residents Without Accounts

Residents without accounts should remain fully supported.

Example:

```text
People Record
    ↓
No Citizen Account
    ↓
Walk-In Request Created
    ↓
Normal Barangay Processing
    ↓
Service Completed
```

The absence of an app account must not prevent normal workflow processing.

Offline communication may continue through:

- Physical follow-up
- Printed claim slips
- Phone/SMS where available
- Barangay announcements
- Other official barangay processes

---

# 22. Residents Who Create Accounts Later

When a resident later creates an account:

```text
Account Registration
      ↓
Identity Verification
      ↓
Match to People Record
      ↓
Link Account
      ↓
Load Eligible Historical Records
```

The account should not create a new duplicate resident identity.

The People Record remains the central source of resident identity.

---

# 23. Data Model Concept

A reusable pattern for citizen transactions may include:

```text
id
residentId
createdByUserId
submissionChannel
status
createdAt
updatedAt
```

Possible additional metadata:

```text
assistedByUserId
sourceLocation
notes
linkedAccountAtCreation
```

Exact fields may differ per module.

The important part is maintaining separation between:

```text
WHO THE RECORD IS FOR
and
WHO CREATED / UPDATED IT
```

---

# 24. System-Wide Transaction Concept

A common conceptual interface may be:

```text
Citizen Transaction
│
├── Resident / Subject
├── Intake Channel
├── Created By
├── Status
├── Timeline
├── Notifications
└── Audit Trail
```

Modules can then add their own domain-specific data.

Example:

```text
Document Request
└── Document Type

Financial Assistance
└── Assistance Program

Program Registration
└── Event / Team

Complaint
└── Issue Details
```

---

# 25. Accessibility and Equity Rationale

This rule exists because residents have different levels of digital access.

Some residents may have:

- No smartphone
- Older devices
- Limited mobile data
- Poor internet connectivity
- Low digital literacy
- Disabilities that make app use difficult
- A preference for physical barangay services

A digital barangay system should not unintentionally create a new barrier to public service.

Therefore:

```text
Digital Transformation
        ≠
Digital-Only Government Service
```

The system should modernize barangay operations while preserving accessible physical service channels.

---

# 26. Operational Benefit to the Barangay

Supporting walk-ins inside the same system also improves barangay operations.

Without this rule:

```text
App Requests
→ Digital Records

Walk-In Requests
→ Paper / Separate Spreadsheet
```

This creates fragmented records.

With the rule:

```text
App
   \
    → Central Barangay System
   /
Walk-In
```

Benefits include:

- One source of truth
- Consistent status tracking
- Better analytics
- Reduced duplicate records
- Better resident history
- Easier auditing
- Better continuity between physical and digital services

---

# 27. Connected System Capabilities

## 27.1 People Records

**Connection: Critical**

Provides the resident identity behind all assisted transactions.

---

## 27.2 Citizen Accounts / Authentication

**Connection: Important but Optional for Service Access**

Provides digital self-service and tracking.

---

## 27.3 Notifications

**Connection: Important**

Sends updates for both self-service and assisted transactions.

---

## 27.4 RBAC

**Connection: Critical**

Controls which staff members can create or manage transactions for residents.

---

## 27.5 Audit Logs

**Connection: Critical**

Records who performed each action and through which channel.

---

## 27.6 Analytics

**Connection: Useful**

Allows the barangay to compare service channels.

Example:

```text
Document Requests This Month

App:       380
Walk-In:   241
Assisted:   42
```

This may help the barangay understand adoption without reducing physical-service availability.

---

# 28. Future Module Requirement

Any future citizen-facing module should document its **Supported Intake Channels**.

Example:

```text
Document Requests
APP: Yes
WALK_IN: Yes
STAFF_ASSISTED: Yes

Financial Assistance
APP Registration: No / Program Dependent
WALK_IN: Yes
STATUS TRACKING IN APP: Yes

Community Program Registration
APP: Yes
WALK_IN: Yes

Community Polls
APP: Yes
STAFF-CAST RESPONSE: No

Community Issue Upvote
APP: Yes
STAFF-CAST UPVOTE: No

Emergency Trigger
APP: Yes
WALK_IN INCIDENT REPORT: Yes
Equivalent Workflow: No
```

This makes the rule explicit instead of leaving each development team to interpret it differently.

---

# 29. Final System Principle

The Barangay Management System should be designed around the following model:

```text
                       RESIDENT
                          │
             ┌────────────┴────────────┐
             │                         │
       DIGITAL CHANNEL          PHYSICAL CHANNEL
             │                         │
       Citizen Account          Barangay Staff
             │                         │
             └────────────┬────────────┘
                          ↓
                    PEOPLE RECORD
                          ↓
                 SHARED DOMAIN RECORD
                          ↓
                 SHARED WORKFLOW
                          ↓
              STATUS / NOTIFICATIONS
```

The **People Record is the resident's core identity**.

The **Citizen Account is optional**.

The **staff user is an actor, not the owner of the resident's transaction**.

The **intake channel should not change the resident's right to service**.

Personal-expression actions such as polls, candidate sentiment, upvotes, and reactions remain resident-controlled.

Emergency Reporting remains a special real-time workflow.

This rule should be treated as a **cross-cutting architectural and product requirement** for the entire Barangay Management System.
