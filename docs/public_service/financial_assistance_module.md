# Financial Assistance Module

## Barangay Management System

## 1. Module Overview

The **Financial Assistance Module** manages financial-assistance
programs provided by the barangay while keeping access fair for
residents regardless of their access to smartphones, internet
connections, or the Barangay Management application.

The application is primarily a **management, transparency, and
status-tracking system** for financial assistance. It must not become
the only way for residents to register for or receive assistance.

A resident must still be able to participate in an assistance program by
physically visiting the barangay hall. Using the application provides
convenience and information, but it must **not provide priority over
residents who do not use the application**.

### Core Principle

> **Digital access provides convenience and transparency, not
> preferential access to public assistance.**

The system should therefore support both:

-   **Physical/onsite processing** for residents who visit the barangay.
-   **Digital status and information access** for residents who have
    verified application accounts.

A resident should not need to own a good smartphone, maintain a reliable
internet connection, or register for the application simply to become
eligible for barangay financial assistance.

------------------------------------------------------------------------

## 2. Main Objectives

The Financial Assistance Module should:

1.  Allow the barangay to create and manage different assistance
    programs.
2.  Allow staff to register residents physically at the barangay hall.
3.  Use existing People Records to verify residents and basic
    eligibility.
4.  Track every beneficiary from registration through release.
5.  Allow residents with application accounts to view their assistance
    status.
6.  Notify connected residents when important status changes occur.
7.  Maintain equal access for residents who do not use the application.
8.  Prevent duplicate or improper claims.
9.  Track limited beneficiary slots fairly.
10. Maintain an auditable history of approvals and releases.
11. Allow officials to see program progress and distribution statistics.
12. Maintain appropriate privacy and role-based access to financial
    records.

------------------------------------------------------------------------

# 3. Types of Financial Assistance

The module should support configurable assistance programs rather than
hard-coding individual assistance types.

## 3.1 Program-Based Assistance

These are organized assistance programs created by the barangay for a
defined group of residents.

Examples:

-   Senior Citizen Assistance
-   PWD Assistance
-   Educational Assistance
-   Medical Assistance Program
-   Disaster Assistance
-   Livelihood Assistance
-   Christmas or Seasonal Assistance
-   Other barangay assistance programs

Example:

``` text
Senior Citizen Assistance 2026

Target Beneficiaries: 500
Assistance Amount: ₱2,000
Registration Period: August 20–25
Release Period: August 28–30

Eligibility:
- Resident of the barangay
- 60 years old or above
- Other program-specific requirements
```

## 3.2 Special / Individual Assistance

The barangay may also provide assistance that is not part of a large
scheduled program.

Examples:

-   Emergency medical assistance
-   Burial assistance
-   Disaster recovery assistance
-   Emergency transportation assistance
-   Special financial assistance
-   Other exceptional cases

These requests may be processed individually by authorized barangay
personnel.

------------------------------------------------------------------------

# 4. Fair Access Design

## 4.1 The Application Must Not Be the Gatekeeper

Financial assistance should never operate using a model such as:

``` text
Program opens
    ↓
First residents to click Apply
    ↓
Slots filled
    ↓
Everyone else loses access
```

This would unfairly favor residents who have:

-   Smartphones
-   Reliable internet
-   Better devices
-   Higher digital literacy
-   More free time
-   Faster access to announcements

Instead:

``` text
Assistance Program Opens
        ↓
Registration Period
        ↓
Residents may register physically
        ↓
Staff verifies resident information
        ↓
Eligibility is determined
        ↓
Selection rules are applied if necessary
        ↓
Beneficiaries are selected
        ↓
Assistance is released
```

The application may show program information, but it should not give an
app user an earlier or higher-priority position simply because they were
able to access the system online.

------------------------------------------------------------------------

# 5. Primary Assistance Flow

``` text
Barangay Creates Assistance Program
                ↓
Program Information Published
                ↓
Registration Period Opens
                ↓
Resident Goes to Barangay Hall
                ↓
Staff Searches People Records
                ↓
Resident Identity Confirmed
                ↓
Staff Registers Resident as Applicant/Beneficiary
                ↓
Basic Eligibility Checked
                ↓
UNDER REVIEW
                ↓
Authorized Staff / Official Assessment
                ↓
        ┌───────┴────────┐
        ↓                ↓
     APPROVED         NOT ELIGIBLE /
        ↓              REJECTED
Release Scheduled
        ↓
READY FOR CLAIM
        ↓
Resident Claims Assistance
        ↓
Treasurer / Authorized Staff Records Release
        ↓
RELEASED
        ↓
Assistance Added to Resident History
```

------------------------------------------------------------------------

# 6. Resident-Side Experience

The resident-facing portion should remain simple.

Residents with application accounts can use the system to:

-   View available assistance programs.
-   View program descriptions.
-   View registration periods.
-   View basic eligibility requirements.
-   View assistance amounts when publicly available.
-   View release schedules.
-   View their personal assistance status.
-   Receive notifications.
-   View previous assistance history where appropriate.

Residents should **not need an application account to participate in the
assistance program**.

## Example Resident View

``` text
Senior Citizen Assistance 2026

Amount: ₱2,000

Registration:
August 20–25

Registration Location:
Barangay Hall

Your Status:
APPROVED

Expected Release:
August 28

Please wait until your status becomes
READY FOR CLAIM before visiting for release.
```

------------------------------------------------------------------------

# 7. Assistance Statuses

Recommended primary statuses:

``` text
REGISTERED
    ↓
UNDER REVIEW
    ↓
APPROVED
    ↓
SCHEDULED FOR RELEASE
    ↓
READY FOR CLAIM
    ↓
RELEASED
```

Alternative statuses:

-   **NOT ELIGIBLE** --- Resident does not meet the program
    requirements.
-   **REJECTED** --- Application was reviewed but not approved.
-   **ON HOLD** --- Processing is temporarily paused and requires
    further action or review.
-   **CANCELLED** --- Assistance record was cancelled for a documented
    reason.

## Status Meaning

### REGISTERED

The resident has been entered into the assistance program by barangay
staff.

### UNDER REVIEW

The barangay is verifying eligibility or assessing the application.

### APPROVED

The resident has been approved to receive assistance.

Approval does **not** necessarily mean the resident should immediately
visit the barangay.

### SCHEDULED FOR RELEASE

A release date or distribution batch has been assigned.

### READY FOR CLAIM

The resident may now claim the assistance according to the specified
schedule and location.

### RELEASED

The assistance has already been given and the transaction has been
recorded.

------------------------------------------------------------------------

# 8. Onsite Registration

Physical registration is the primary accessibility mechanism.

Example:

``` text
Resident arrives at Barangay Hall
        ↓
Staff asks for resident identity
        ↓
Staff searches People Records
        ↓
Resident found
        ↓
Staff selects assistance program
        ↓
System checks available resident information
        ↓
Staff verifies required conditions physically
        ↓
Resident registered
```

The system does not require the resident to personally upload documents.

Where physical documents or IDs need to be checked, staff may simply
record verification when appropriate.

Example:

``` text
Senior Citizen ID verified: Yes
Resident identity verified: Yes
Program-specific requirement verified: Yes
```

The purpose is to support the real barangay process rather than forcing
residents to digitize everything themselves.

------------------------------------------------------------------------

# 9. Eligibility

Eligibility rules should be configurable for each assistance program.

Possible eligibility information may include:

-   Barangay residency
-   Age
-   Senior citizen status
-   PWD status
-   Household classification
-   Previous assistance
-   Program-specific conditions
-   Other barangay-defined requirements

The system may use People Records to assist staff.

Example:

``` text
Resident: Maria Santos

Age: 68
Barangay Resident: Yes
Senior Citizen Record: Yes

Potential Eligibility:
✓ Meets basic system-checkable conditions
```

However:

> **System eligibility should assist human processing, not automatically
> guarantee approval unless the program explicitly allows automatic
> qualification.**

------------------------------------------------------------------------

# 10. Limited Beneficiary Slots

Some assistance programs may only support a limited number of
beneficiaries.

Example:

``` text
Target Beneficiaries: 500
Registered Residents: 642
Eligible Residents: 581
Available Slots: 500
```

The system should not simply select the first 500 residents who
registered unless that is explicitly the authorized policy for the
program.

Instead, the program should have defined selection rules.

Possible approaches depend on the actual assistance program and barangay
policy, such as:

-   Defined priority categories
-   Assessed level of need
-   Program-specific criteria
-   Predefined beneficiary groups
-   Other formally authorized selection methods

The software should record the applicable selection method and the
reason/status associated with beneficiary selection.

This provides a more even playing field and avoids turning financial
assistance into an internet-speed competition.

------------------------------------------------------------------------

# 11. Program Capacity and Transparency

Residents may be shown non-sensitive program-level information such as:

``` text
Senior Citizen Assistance 2026

Target Beneficiaries: 500
Registration Period: August 20–25

Registered: 642
Eligible: 581
Selected: 500
Released: 317

Distribution Status:
ONGOING
```

Public statistics must not expose the identities or private financial
information of other beneficiaries.

------------------------------------------------------------------------

# 12. Budget and Distribution Tracking

Where appropriate, assistance programs can contain financial allocation
information.

Recommended concepts:

-   **Allocated Budget** --- Total amount assigned to the program.
-   **Committed Amount** --- Amount already approved for beneficiaries.
-   **Released Amount** --- Amount actually distributed.
-   **Remaining Amount** --- Available balance.

Example:

``` text
Program Budget:      ₱1,000,000
Committed:             ₱900,000
Released:              ₱634,000
Remaining Uncommitted: ₱100,000
```

The exact accounting implementation should remain separate from formal
government accounting systems unless the project is intentionally
expanded to support those requirements.

------------------------------------------------------------------------

# 13. Assistance History

Each resident may have an assistance history linked to their People
Record.

Example:

``` text
ASSISTANCE HISTORY

2026
Senior Citizen Assistance
₱2,000
Released — August 28

2025
Senior Citizen Assistance
₱1,500
Released — December 15

Medical Assistance
₱3,000
Released — March 7
```

This helps:

-   Residents understand what assistance they previously received.
-   Authorized staff detect possible duplicate claims.
-   Officials evaluate program distribution.
-   Auditors trace assistance transactions.

Financial-assistance history should only be accessible to roles that
legitimately require it.

------------------------------------------------------------------------

# 14. Duplicate Claim Prevention

Before approving or releasing assistance, the system should check
existing records.

Example:

``` text
WARNING: Previous Assistance Found

Resident: Juan Dela Cruz

Medical Assistance
January 12, 2026 — ₱5,000

Medical Assistance
April 23, 2026 — ₱3,000

Current Request
August 15, 2026 — ₱5,000
```

A previous record should not automatically mean rejection.

Instead, the system should:

1.  Display the previous assistance history to authorized staff.
2.  Check program-specific frequency rules.
3.  Flag possible duplicates.
4.  Allow an authorized official to review legitimate exceptional cases.
5.  Record the decision.

Programs may optionally define rules such as:

``` text
Maximum claims:
1 per resident every 6 months
```

------------------------------------------------------------------------

# 15. Notifications

Financial Assistance connects to the shared **Notifications
Module/Capability**.

Residents with connected accounts may receive notifications for
important changes.

Examples:

### Registration Confirmation

``` text
Financial Assistance Registration

You have been registered for the
Senior Citizen Assistance Program.

Status: UNDER REVIEW
```

### Approval

``` text
Financial Assistance Approved

Your Senior Citizen Assistance has
been approved.

Please wait for your release schedule.
```

### Ready for Claim

``` text
Assistance Ready for Claim

Your ₱2,000 Senior Citizen Assistance
is ready for release.

Date: August 28
Location: Barangay Hall
```

Notifications are a convenience feature.

Residents without application access must still be accommodated through
existing physical/offline barangay communication processes.

------------------------------------------------------------------------

# 16. User Roles and Capabilities

## 16.1 Citizen / Resident

A resident with an application account can:

-   View available assistance programs.
-   View program schedules.
-   View eligibility information.
-   View public program statistics where allowed.
-   View their own registration status.
-   View their own approval status.
-   View their own release schedule.
-   Receive assistance notifications.
-   View their own assistance history.

A resident does **not** need an application account to:

-   Register onsite.
-   Be assessed.
-   Be selected.
-   Receive financial assistance.

The resident should not be able to:

-   Approve their own assistance.
-   Change assistance amounts.
-   Modify eligibility decisions.
-   Mark assistance as released.
-   View other residents' assistance records.

------------------------------------------------------------------------

## 16.2 Barangay Staff / Admin

Authorized staff can:

-   Search People Records.
-   Register residents into assistance programs.
-   Verify onsite requirements.
-   View pending registrations.
-   Update processing statuses.
-   Record assessment notes where permitted.
-   Identify potential duplicate claims.
-   View relevant assistance history.
-   Schedule approved residents for release.
-   Assist residents who do not use the application.
-   Correct administrative information according to permissions.

Administrative access should be permission-based rather than giving
every staff account unrestricted access.

------------------------------------------------------------------------

## 16.3 Assistance / Social Services Personnel

If the barangay designates personnel responsible for social services or
assistance, they may:

-   Review assistance registrations.
-   Verify eligibility.
-   Perform or record assessments.
-   Recommend approval or rejection.
-   Review previous assistance history.
-   Place cases on hold when additional assessment is required.
-   Manage beneficiary lists.
-   Prepare cases for authorized official approval.

This may be implemented as a permission set rather than a completely
separate account type.

------------------------------------------------------------------------

## 16.4 Barangay Officials

Authorized officials can:

-   Review assistance programs.
-   Review beneficiary recommendations.
-   Approve or reject assistance where their authority permits.
-   Review program capacity.
-   Review distribution progress.
-   Review program analytics.
-   Review exceptional or flagged cases.
-   Approve special assistance according to configured authority.

Different officials should have different permissions.

For example, a Kagawad without financial-assistance responsibilities
should not automatically receive full access simply because they are an
official.

------------------------------------------------------------------------

## 16.5 Barangay Treasurer

The Treasurer or another authorized financial officer can:

-   View approved assistance for release.
-   View authorized assistance amounts.
-   Record actual releases.
-   Record release dates.
-   Confirm that assistance was distributed.
-   View program allocation/release summaries.
-   Review financial distribution history as permitted.

The Treasurer should not necessarily control eligibility assessment
unless separately authorized.

This creates a useful separation:

``` text
Assessment
    ↓
Approval
    ↓
Financial Release
```

rather than allowing one account to perform every action without
oversight.

------------------------------------------------------------------------

# 17. Suggested Permissions

Possible RBAC permissions include:

``` text
VIEW_ASSISTANCE_PROGRAMS
CREATE_ASSISTANCE_PROGRAM
EDIT_ASSISTANCE_PROGRAM
REGISTER_BENEFICIARY
VIEW_BENEFICIARY
VIEW_ASSISTANCE_HISTORY
VERIFY_ELIGIBILITY
ASSESS_ASSISTANCE
RECOMMEND_ASSISTANCE
APPROVE_ASSISTANCE
REJECT_ASSISTANCE
SCHEDULE_ASSISTANCE_RELEASE
VIEW_ASSISTANCE_AMOUNT
RECORD_ASSISTANCE_RELEASE
VIEW_ASSISTANCE_ANALYTICS
VIEW_ASSISTANCE_AUDIT_LOG
```

Roles receive combinations of these permissions instead of relying on a
simple `isAdmin` flag.

------------------------------------------------------------------------

# 18. Audit Trail

Financial assistance involves public resources, so important actions
should be auditable.

Example:

``` text
Application FA-2026-0182

Aug 12, 09:31
Resident registered
by Staff A

Aug 13, 10:42
Eligibility verified
by Assistance Officer B

Aug 14, 14:03
₱2,000 approved
by Authorized Official C

Aug 20, 08:30
Release scheduled for Aug 28
by Staff A

Aug 28, 11:21
₱2,000 marked as released
by Treasurer D
```

Audit records should capture:

-   Action
-   Date/time
-   Acting user
-   Previous status
-   New status
-   Relevant amount changes
-   Approval/rejection reason where applicable
-   Release confirmation

Audit history should not be casually editable or deletable by normal
users.

------------------------------------------------------------------------

# 19. Connected Modules and Shared Capabilities

## 19.1 People Records / Resident Records

**Connection: Critical**

People Records provides the resident identity used by Financial
Assistance.

Used for:

-   Resident lookup
-   Identity verification
-   Age
-   Residency
-   Resident classifications
-   Linking assistance history
-   Preventing duplicate beneficiary records

Flow:

``` text
People Records
      ↓
Resident Identity
      ↓
Financial Assistance Registration
```

------------------------------------------------------------------------

## 19.2 Identity and Authentication

**Connection: Important**

Authentication allows residents with accounts to securely view their own
assistance information.

However:

``` text
Resident Record ≠ Required App Account
```

A resident can exist in People Records and receive assistance without
ever creating an application login.

------------------------------------------------------------------------

## 19.3 Notifications

**Connection: Important**

Used to notify connected residents about:

-   Registration
-   Status changes
-   Approval
-   On-hold status
-   Release schedule
-   Ready-for-claim status
-   Other program updates

------------------------------------------------------------------------

## 19.4 Announcements

**Connection: Important**

Announcements can inform the community that an assistance program is
available.

Example:

``` text
ANNOUNCEMENT

Senior Citizen Assistance Registration

Registration:
August 20–25

Location:
Barangay Hall

Target Beneficiaries:
500
```

The announcement may link to the public information page for the
assistance program.

------------------------------------------------------------------------

## 19.5 Programs

**Connection: Related but Separate**

Financial Assistance and general Barangay Programs may share concepts
such as:

-   Registration periods
-   Target participants
-   Schedules
-   Announcements
-   Capacity

However, financial assistance should remain its own module because it
involves:

-   Money
-   Eligibility decisions
-   Beneficiary history
-   Financial release
-   Stronger privacy requirements
-   Audit requirements

------------------------------------------------------------------------

## 19.6 RBAC / User Management

**Connection: Critical**

Determines who can:

-   Register beneficiaries
-   View financial information
-   Assess eligibility
-   Approve assistance
-   Record releases
-   View audit records

Financial information must not automatically be available to every
official or staff account.

------------------------------------------------------------------------

## 19.7 Audit Logs

**Connection: Critical**

Records important actions across the entire assistance lifecycle.

This supports accountability and investigation of incorrect or
unauthorized transactions.

------------------------------------------------------------------------

## 19.8 Analytics

**Connection: Useful**

Authorized officials may view statistics such as:

-   Number of registered residents
-   Number eligible
-   Number approved
-   Number rejected
-   Number waiting for release
-   Number released
-   Total allocated amount
-   Total committed amount
-   Total released amount
-   Assistance by category
-   Assistance by demographic group where appropriate
-   Program utilization

Analytics should use aggregated information whenever individual
identities are unnecessary.

------------------------------------------------------------------------

# 20. Module Relationship Overview

``` text
                        PEOPLE RECORDS
                              │
                    Resident Identity/Data
                              │
                              ▼
                    FINANCIAL ASSISTANCE
                              │
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
        ▼                     ▼                     ▼
 ANNOUNCEMENTS          NOTIFICATIONS           ANALYTICS
 Program availability   Resident updates        Program statistics
        │                     │                     │
        └─────────────────────┼─────────────────────┘
                              │
                              ▼
                         AUDIT LOGS
                              │
                              ▼
                         RBAC / SECURITY
```

------------------------------------------------------------------------

# 21. End-to-End Example: Senior Citizen Assistance

## Step 1 --- Program Creation

Authorized personnel creates:

``` text
Senior Citizen Assistance 2026

Target: 500 beneficiaries
Amount: ₱2,000 each
Registration: August 20–25
Release: August 28–30
```

## Step 2 --- Announcement

The program is announced through the barangay's normal communication
channels and optionally through the application.

## Step 3 --- Physical Registration

Maria, age 68, visits the barangay hall.

She does not have the Barangay Management app.

Staff searches People Records and confirms her resident information.

Staff registers Maria for the program.

## Step 4 --- Eligibility

The system identifies that Maria meets basic age and residency
conditions.

Authorized staff verifies any remaining program conditions.

Her status becomes:

``` text
UNDER REVIEW
```

## Step 5 --- Selection

If the program has enough capacity, eligible residents may proceed
according to program rules.

If eligible residents exceed capacity, the barangay applies the
program's defined selection policy.

Maria is selected.

Her status becomes:

``` text
APPROVED
```

## Step 6 --- Release Scheduling

Maria is assigned to the August 28 distribution schedule.

Status:

``` text
SCHEDULED FOR RELEASE
```

Later:

``` text
READY FOR CLAIM
```

If Maria had an application account, she could see this status and
receive a notification.

Because she does not use the app, she still receives assistance through
the barangay's offline process.

## Step 7 --- Release

Maria visits the barangay hall.

Authorized personnel verifies her identity.

The Treasurer or authorized releasing officer records:

``` text
Amount Released: ₱2,000
Date: August 28, 2026
Status: RELEASED
```

The transaction becomes part of her assistance history and the program's
audit trail.

------------------------------------------------------------------------

# 22. Design Principles

The Financial Assistance Module should follow these principles:

### Accessibility

No resident should lose access to assistance because they do not own a
smartphone or have reliable internet.

### Fairness

Application users receive convenience, not priority.

### Transparency

Residents should understand program schedules, their own status, and
when assistance is ready for release.

### Privacy

Residents must not be able to view another person's private assistance
information.

### Accountability

Registrations, approvals, financial amounts, and releases should have
traceable histories.

### Human Oversight

The system may assist with eligibility and duplicate detection, but
authorized barangay personnel remain responsible for decisions that
require human judgment.

### Simple Resident Experience

Complex processing belongs on the administrative side. Residents should
only need to understand:

``` text
What assistance is available?
Am I registered?
What is my status?
Was I selected?
When can I claim it?
Has it already been released?
```

------------------------------------------------------------------------

# 23. Final Module Scope

``` text
FINANCIAL ASSISTANCE
│
├── Assistance Program Management
│   ├── Program creation
│   ├── Program type
│   ├── Registration period
│   ├── Eligibility rules
│   ├── Target beneficiaries
│   ├── Assistance amount
│   └── Release schedule
│
├── Beneficiary Management
│   ├── Onsite registration
│   ├── Resident lookup
│   ├── Eligibility verification
│   ├── Assessment
│   ├── Selection
│   └── Assistance history
│
├── Processing
│   ├── Registered
│   ├── Under Review
│   ├── Approved / Rejected
│   ├── Scheduled
│   ├── Ready for Claim
│   └── Released
│
├── Financial Tracking
│   ├── Allocation
│   ├── Committed amount
│   ├── Released amount
│   └── Remaining amount
│
├── Resident Transparency
│   ├── Program information
│   ├── Personal status
│   ├── Release schedule
│   ├── Notifications
│   └── Assistance history
│
└── Governance
    ├── RBAC
    ├── Duplicate detection
    ├── Audit logs
    ├── Privacy controls
    └── Analytics
```

The module should ultimately function as a **fair beneficiary-management
and assistance-tracking system**, not as an online-first application
system. Physical barangay access remains fully supported, while the
digital system improves organization, transparency, accountability, and
convenience.
