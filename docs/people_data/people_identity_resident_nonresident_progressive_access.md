# People Records, Identity Verification & Progressive Access

## Barangay Management System

## 1. Module Overview

The **People Records, Identity Verification & Progressive Access** capability is the identity foundation of the Barangay Management System.

Its job is to safely represent:

- Verified residents
- Residents without application accounts
- Residents with linked citizen accounts
- Pending or unverified resident applicants
- Confirmed non-residents
- External persons involved in barangay transactions
- User accounts that have not yet been fully verified

This module must preserve one critical architectural rule:

> **The resident or person record is the source of truth. The user account is only a digital access channel.**

A person may exist in the barangay system without an application account.

An application account may also exist before the system has confirmed that the account holder is a verified resident.

The system should therefore support **progressive access**.

Inspired by systems that allow limited functionality before full verification, an unverified or non-resident account may still access important public or safety-related capabilities where appropriate, while resident-only and identity-sensitive services remain locked until verification is complete.

The goal is:

> **Do not block crucial access simply because a person is not yet fully verified, while still protecting resident-only services and official records.**

---

## 2. Core Identity Principle

The system must separate four different concepts:

```text
PERSON
RESIDENCY
ACCOUNT
SERVICE ACCESS
```

These are related, but they are not the same thing.

For example:

```text
Person: Juan Dela Cruz
Residency: VERIFIED RESIDENT
Account: NONE
Service Access: Walk-in resident services
```

Another:

```text
Person: Maria Santos
Residency: VERIFIED RESIDENT
Account: VERIFIED + LINKED
Service Access: Full resident digital services
```

Another:

```text
Person: Pedro Reyes
Residency: UNVERIFIED / UNKNOWN
Account: CONTACT VERIFIED
Service Access: Limited public/crucial services
```

Another:

```text
Person: Carla Gomez
Residency: NON-RESIDENT
Account: VERIFIED NON-RESIDENT
Service Access: Public and permitted non-resident services
```

This separation prevents the application account from becoming the authority on residency.

---

## 3. Main Identity Types

### 3.1 Verified Resident

A person officially recognized by the barangay as a resident.

```text
Resident Record: YES
Residency Status: ACTIVE
Account: Optional
```

A verified resident may access resident-only services through:

- Walk-in processing
- Staff-assisted processing
- A linked citizen account

### 3.2 Resident Without an Account

A resident can be fully recognized by the barangay even if they never use the application.

Example:

```text
Resident ID: RES-10291
Name: Maria Santos
Residency: ACTIVE
Citizen Account: NONE
```

The resident may still:

- Request documents through walk-in
- Receive financial assistance
- Register for community programs
- File complaints
- Interact with other barangay services

The lack of an account must not reduce their right to service.

### 3.3 Verified Resident With Linked Account

A verified resident may create an account that is securely linked to their existing resident record.

```text
Account ID: ACC-28391
Resident ID: RES-10291
Account Verification: VERIFIED
Residency: ACTIVE
```

The account then provides digital access to eligible resident services and history.

### 3.4 Pending / Unverified Resident Applicant

A person may claim that they currently live in the barangay but has not yet been formally verified.

This person should not immediately become part of official resident population records.

Recommended concept:

```text
ResidentRegistrationRequest
```

Status examples:

```text
PENDING
UNDER REVIEW
APPROVED
REJECTED
```

Until approved:

```text
Official Resident Record: NO
Account: May exist
Service Access: Limited
```

### 3.5 Confirmed Non-Resident

A person who is known to live outside the barangay but may still need to interact with the system.

Examples:

- Non-resident involved in a complaint
- Witness
- Visitor
- Event guest
- Respondent in a dispute
- Business owner operating in the barangay
- Person reporting an emergency
- Relative or representative

A non-resident should not be inserted into the barangay's official resident population simply because they interact with a service.

### 3.6 External Person Record

Some non-residents may need to be referenced by barangay transactions even without creating an account.

Recommended concept:

```text
ExternalPerson
```

Possible fields:

```text
externalPersonId
fullName
birthDate?
contactNumber?
address?
identityReference?
verificationNotes?
createdAt
```

Only collect information necessary for the actual transaction.

---

## 4. Account Is Not the Source of Truth

The account should store digital access and authentication information.

Example:

```text
Account
├── accountId
├── linkedResidentId?
├── linkedExternalPersonId?
├── phone/email
├── passwordHash / auth method
├── verificationState
├── accountStatus
└── security settings
```

Official resident information belongs elsewhere:

```text
Resident
├── residentId
├── legalName
├── birthDate
├── household
├── address
├── residencyStatus
├── classifications
└── official metadata
```

The system should avoid duplicating authoritative fields into the account.

Bad:

```text
Account.address
Resident.address
```

Better:

```text
Account
   ↓
residentId
   ↓
Resident.address
```

---

## 5. Progressive Access Model

The system should use access levels based on identity and residency verification.

A useful conceptual model is:

```text
LEVEL 0
Public / Anonymous

LEVEL 1
Account Created

LEVEL 2
Contact Verified

LEVEL 3
Identity Verified / Non-Resident Confirmed

LEVEL 4
Verified Barangay Resident
```

These levels are conceptual and can be implemented differently.

The key goal is gradual access.

---

## 6. Suggested Access Tiers

### Tier 0 — Public / No Account

Possible access:

- Public announcements
- Public program information
- Public emergency contact information
- Public barangay information
- Public community issue feed where appropriate
- Public schedules

No personal transaction history is shown.

### Tier 1 — Unverified Account

Possible access:

- Public announcements
- Public program information
- General community information
- Begin verification process
- Begin resident registration request

Restricted:

- Resident-only document requests
- Financial assistance resident status
- Resident history
- Resident-only polls
- Sensitive complaints tracking

### Tier 2 — Contact Verified

This proves control of a contact channel, not barangay residency.

Possible access:

- Public features
- Emergency reporting
- Certain complaint or concern submissions
- Program registration when the program allows non-residents
- Resident-verification request
- Contact-based notifications

Restricted resident-only services remain locked.

### Tier 3 — Identity Verified / Confirmed Non-Resident

Possible access:

- Emergency reporting
- Complaints where non-residents are allowed
- Blotter involvement as a complainant/respondent where appropriate
- Programs that permit non-residents
- Public announcements
- Public program information
- Certain barangay communications
- Request resident registration if they move into the barangay

Restricted:

- Resident-only certificates
- Resident-only financial assistance
- Resident-only community polls when residency is required
- Resident-specific assistance history

### Tier 4 — Verified Resident

Possible access:

- Resident-only document requests
- Personal financial assistance status
- Resident program registrations
- Complaints tracking
- Resident-specific community participation
- Resident-only polls where configured
- Personal service history
- Notifications for walk-in and app transactions
- Other verified-resident digital services

---

## 7. Example Capability Matrix

| Capability | Public | Contact Verified | Verified Non-Resident | Verified Resident |
|---|---|---|---|---|
| View announcements | Yes | Yes | Yes | Yes |
| View public programs | Yes | Yes | Yes | Yes |
| Emergency reporting | Limited/Policy | Yes | Yes | Yes |
| File community concern | Limited/Policy | Yes | Yes | Yes |
| Register for open public event | No/Optional | Yes | Yes | Yes |
| Resident-only document request | No | No | No | Yes |
| Financial assistance status | No | No | No | Yes |
| Resident-only program | No | No | No | Yes |
| View personal resident history | No | No | No | Yes |
| Resident-only community poll | No | No | Usually No | Yes |
| Candidate sentiment poll | Policy-defined | Policy-defined | Policy-defined | Policy-defined |
| Resident-only upvote | No | No/Policy | No/Policy | Yes |

Exact access should remain configurable by module and barangay policy.

---

## 8. Account Registration Flow

```text
Person
   ↓
Create Account
   ↓
Enter Phone / Email
   ↓
Create Authentication Method
   ↓
Account Created
   ↓
CONTACT VERIFICATION
```

The account should not automatically create a resident record.

---

## 9. Contact Verification

```text
Phone Number / Email
    ↓
OTP or verification challenge
    ↓
Verified
    ↓
CONTACT VERIFIED
```

This allows limited services and notifications.

---

## 10. Privacy-Safe Resident Matching

When a user claims to already be a resident, the system may request enough information to locate a possible resident record.

Possible matching fields:

```text
Legal Name
Birth Date
Purok / Address
Optional Resident Number
Other approved identifying information
```

The signup process must not expose matching resident details.

Bad:

```text
"We found Maria Santos, age 68,
living at Purok 4."
```

Better:

```text
"Your information has been submitted
for identity verification."
```

---

## 11. Existing Resident Account-Linking Flow

```text
User Creates Account
        ↓
Contact Verified
        ↓
Claims Existing Residency
        ↓
Provides Matching Information
        ↓
Possible Resident Match
        ↓
Identity Verification
        ↓
Approved
        ↓
Account linked to Resident ID
        ↓
Resident Digital Access Enabled
```

After linking:

```text
Account
   ↓
Resident ID
   ↓
Existing Resident History
```

Eligible historical records may become visible automatically.

---

## 12. No Exact Match Found

```text
No safe automatic match
        ↓
Do not create resident automatically
        ↓
Offer Resident Registration Request
        ↓
Barangay Verification
```

---

## 13. New Resident Registration

### Digital Flow

```text
Account Created
      ↓
Contact Verified
      ↓
Resident Registration Request
      ↓
Preliminary Information Submitted
      ↓
PENDING VERIFICATION
      ↓
Barangay Review
      ↓
Physical / Administrative Verification
      ↓
Approved?
   /         \
 YES          NO
  │            │
Resident       Request
Record         Rejected
Created
  │
Account Linked
```

The digital request begins the process but does not establish official residency by itself.

---

## 14. Walk-In New Resident Registration

```text
Person Visits Barangay
        ↓
Staff Records Registration Request
        ↓
Identity / Residency Verification
        ↓
Approved
        ↓
Resident Record Created
        ↓
Resident ID Assigned
```

If an account already exists, it may then be linked.

If no account exists, the resident record remains valid.

---

## 15. Pending Resident vs Non-Resident

```text
PENDING RESIDENT
Claims residency but verification
is incomplete.

NON-RESIDENT
Known to live outside the barangay.
```

These should not share one status.

---

## 16. Non-Resident Account Flow

```text
Create Account
      ↓
Verify Contact
      ↓
Identity Verification where needed
      ↓
Residency:
NON-RESIDENT
      ↓
Limited Service Access
```

A non-resident does not need to recreate the account if they later become a resident.

---

## 17. Transition From Non-Resident to Resident

```text
Verified Non-Resident Account
        ↓
Moves into Barangay
        ↓
Resident Registration Request
        ↓
Barangay Verification
        ↓
Resident Record Created
        ↓
Same Account Linked to Resident
        ↓
Resident Access Unlocked
```

---

## 18. Moved-Out Resident

Do not delete the person.

```text
ACTIVE
  ↓
MOVED_OUT
```

A moved-out resident may retain an active account with resident-only capabilities removed while keeping public/non-resident access as policy allows.

Historical transactions stay intact.

---

## 19. Resident Data Updates

Citizens should not directly rewrite official People Records.

```text
Resident requests change
        ↓
ResidentUpdateRequest
        ↓
Barangay Review
        ↓
Approved
        ↓
Official Resident Record Updated
```

This can apply to:

- Name
- Address
- Household
- Residency information
- Civil information
- Resident classifications

---

## 20. Account-Controlled Data

Users may generally manage:

- Password
- Phone number after verification
- Email
- Notification preferences
- Security settings
- Recovery methods

---

## 21. Barangay-Controlled Resident Data

Examples:

- Legal name
- Official address
- Birth date
- Household membership
- Residency status
- Senior citizen classification
- PWD classification
- Other official resident classifications

---

## 22. Households

Households should be first-class entities.

```text
Household HH-0192
│
├── Maria Santos — Head
├── Juan Santos — Spouse
├── Carla Santos — Child
└── Pedro Santos — Child
```

Useful for:

- Population statistics
- Residency verification
- Financial assistance
- Disaster response
- Community planning
- Household-based programs

---

## 23. Non-Residents in Service Records

Service modules must be able to reference non-residents.

Example:

```text
Complaint

Complainant:
RES-1028

Respondent:
EXT-0192
```

This avoids creating fake resident records.

---

## 24. Document Requests

Resident-only documents should require verified residency.

```text
Barangay Residency Certificate
→ VERIFIED RESIDENT REQUIRED
```

Non-residents may view service information but should not obtain resident-only documents.

Walk-in remains available for verified residents without accounts.

---

## 25. Financial Assistance

```text
Unverified Account
→ May view public assistance information

Verified Non-Resident
→ Usually not eligible for resident-only assistance

Verified Resident
→ Can view own status/history where allowed
```

Physical registration remains supported.

---

## 26. Community Programs

Programs decide eligibility individually.

Examples:

```text
Basketball League
Residents only
```

```text
Community Fun Run
Residents + Guests
```

---

## 27. Complaints

Possible parties:

- Resident complainant
- Non-resident complainant
- Resident respondent
- Non-resident respondent

The system should support both Resident and External Person references.

---

## 28. Blotter

Blotter and dispute records must also support resident and non-resident parties.

Access remains restricted to authorized roles.

A non-resident account does not gain broad access to blotter records simply because that person is named in one.

---

## 29. Emergency Reporting

Emergency Reporting should be one of the most broadly accessible crucial services.

A person should not need verified residency before being allowed to report urgent danger.

Possible reporters:

- Verified resident
- Verified non-resident
- Contact-verified account
- Guest/unverified person depending on emergency policy
- Staff-assisted reporter

Abuse prevention should use trust and risk signals rather than residency alone.

---

## 30. Announcements

Public announcements should generally be accessible to:

```text
No Account
Unverified Account
Non-Resident
Resident
```

unless a particular notice is restricted.

---

## 31. Community Polls

Community Poll access should be configurable.

Resident-governance polls may require:

```text
VERIFIED RESIDENT
```

Broader public opinion polls may allow wider participation.

Staff should not cast poll responses on behalf of residents.

---

## 32. Upvotes and Community Reactions

Community issue upvotes intended to represent barangay resident support may require verified residency.

Example:

```text
Community Issue Upvote
→ Verified Resident
→ One upvote per resident
```

Public viewing can remain open.

---

## 33. Walk-In Processing

The system-wide walk-in rule still applies.

Staff-assisted transactions should:

- Link to the correct resident/person
- Record who performed the action
- Record intake channel
- Follow the same main workflow
- Synchronize to a linked account later

Example:

```text
createdForResidentId: RES-10291
createdByUserId: STAFF-019
submissionChannel: WALK_IN
```

---

## 34. Historical Account Linking

If a resident creates an account later:

```text
Account
   ↓
Identity Verification
   ↓
Resident Match
   ↓
Link
   ↓
Eligible Historical Transactions Loaded
```

Sensitive modules still enforce their own access rules.

---

## 35. Duplicate Resident Prevention

Possible matching signals:

```text
Normalized Legal Name
Birth Date
Address
Household
Previous identifiers
```

The system should warn staff about possible duplicates but should not automatically merge them.

---

## 36. Record Merge

If duplicates are confirmed, merging should require:

- Elevated permission
- A recorded reason
- Review of affected service records
- Audit logging
- Preservation of old identifiers
- Recovery/rollback strategy

---

## 37. Minors

A child can be a valid resident without any application account.

```text
Resident:
Age 4
Account:
NONE
Household:
HH-1928
```

Account policies for minors can be decided separately.

---

## 38. Account Statuses

Possible account statuses:

```text
ACTIVE
PENDING_VERIFICATION
SUSPENDED
DISABLED
CLOSED
```

Linkage state may be:

```text
UNLINKED
LINKED_RESIDENT
LINKED_EXTERNAL_PERSON
```

---

## 39. Residency Statuses

Possible resident statuses:

```text
ACTIVE
INACTIVE
MOVED_OUT
DECEASED
TRANSFERRED
ARCHIVED
```

Residency status and account status should remain independent.

---

## 40. Identity Verification vs Residency Verification

```text
Identity Verification
"Are you really this person?"

Residency Verification
"Are you currently a verified resident
of this barangay?"
```

A person can be identity-verified while remaining a non-resident.

---

## 41. Account Unlinking and Recovery

If an account is compromised or incorrectly linked:

```text
Account
   ↓
UNLINK
   ↓
Resident record remains unchanged
```

A future securely verified account can be linked to the same resident.

---

## 42. Security Principles

Recommended controls include:

- Strong authentication
- Secure password hashing
- MFA for privileged staff
- Least-privilege RBAC
- Encryption in transit
- Appropriate encryption at rest
- Session controls
- Rate limiting
- Secure OTP handling
- Audit logs
- Backup protection
- Database access restrictions
- Monitoring
- Incident response
- Secure secrets management

---

## 43. Least Privilege

Possible permissions:

```text
PEOPLE_RECORD_VIEW_BASIC
PEOPLE_RECORD_VIEW_SENSITIVE
PEOPLE_RECORD_CREATE
PEOPLE_RECORD_UPDATE
PEOPLE_RECORD_ARCHIVE

RESIDENT_REGISTRATION_REVIEW
RESIDENT_REGISTRATION_APPROVE

ACCOUNT_LINK
ACCOUNT_UNLINK

EXTERNAL_PERSON_CREATE
EXTERNAL_PERSON_VIEW

HOUSEHOLD_MANAGE
```

Example:

```text
Desk Staff
✓ Basic resident lookup
✓ Create walk-in transaction
✗ Change residency status

Secretary
✓ Manage official resident records

Tanod
✓ Limited lookup where required
✗ Browse financial assistance history

Treasurer
✓ Required beneficiary identity
✗ Edit resident identity
```

---

## 44. Audit Logging

Sensitive access and changes should be traceable.

Example:

```text
User:
Staff Juan Reyes

Action:
VIEW RESIDENT

Resident:
RES-21938

Context:
Document Request DR-1928
```

Changes should record old/new values and the reason where appropriate.

---

## 45. Data Minimization

For every personal-data field, ask:

> **Does the barangay actually need this information for a legitimate operational purpose?**

Avoid collecting data simply because it may become useful someday.

This matters especially for non-residents and external persons.

---

## 46. Sensitive Module Separation

Do not turn the People Record into one giant object containing everything.

Avoid:

```text
Resident
├── politicalPreference
├── blotterRecords
├── financialHistory
├── emergencyHistory
└── complaints
```

Instead:

```text
People Records
└── Resident identity

Financial Assistance
└── residentId

Blotter
└── person reference

Complaints
└── person reference

Emergency
└── reporter/person reference
```

Each module controls its own authorization.

---

## 47. Retention and Deletion

Important ideas:

- Do not casually hard-delete residents with historical transactions.
- Use lifecycle status where appropriate.
- Retain data only as long as required by legitimate/legal purposes.
- External-person data may have different retention rules.
- Account closure does not automatically delete the official resident record.
- Sensitive service records may have separate retention requirements.

---

## 48. Suggested Data Model

### Resident

```text
Resident
├── residentId
├── legalName
├── birthDate
├── address
├── purok
├── householdId
├── residencyStatus
├── residentSince
├── classifications
├── createdAt
└── updatedAt
```

### ExternalPerson

```text
ExternalPerson
├── externalPersonId
├── fullName
├── birthDate?
├── contact?
├── address?
├── identityReference?
├── verificationNotes?
└── createdAt
```

### Account

```text
Account
├── accountId
├── linkedResidentId?
├── linkedExternalPersonId?
├── phone?
├── email?
├── verificationState
├── accountStatus
├── createdAt
└── lastLoginAt
```

### ResidentRegistrationRequest

```text
ResidentRegistrationRequest
├── requestId
├── accountId?
├── proposedIdentityData
├── proposedAddress
├── submittedAt
├── status
├── reviewedBy?
└── reviewNotes?
```

### ResidentUpdateRequest

```text
ResidentUpdateRequest
├── requestId
├── residentId
├── requestedChanges
├── reason
├── status
├── reviewedBy?
└── reviewedAt?
```

### Household

```text
Household
├── householdId
├── address
├── purok
└── status
```

### HouseholdMember

```text
HouseholdMember
├── householdId
├── residentId
└── relationship
```

---

## 49. Relationship Overview

```text
                         PERSON DOMAIN
                              │
            ┌─────────────────┴──────────────────┐
            │                                    │
         Resident                         External Person
            │                                    │
            │ optional                           │ optional
            ▼                                    ▼
          Account                              Account
            │                                    │
            └────────────────┬───────────────────┘
                             ↓
                     SERVICE AUTHORIZATION
                             │
             ┌───────────────┼──────────────────┐
             ▼               ▼                  ▼
         Public          Non-Resident       Resident-Only
        Services          Services            Services
```

---

## 50. Verification Flow Overview

```text
Create Account
      ↓
Contact Verification
      ↓
What is the person's relationship
to the barangay?
      │
 ┌────┼───────────────┐
 │    │               │
 ▼    ▼               ▼
Existing Resident   New/Pending Resident   Non-Resident
 │                  │                      │
Identity Match      Registration Request   Identity Verification
 │                  │                      │
Verification        Barangay Review        Limited Access
 │                  │
Account Linked      Resident Created
 │                  │
 └──────────────┬───┘
                ↓
        Verified Resident Access
```

---

## 51. Service Authorization Principle

A service should not ask only:

```text
Is user logged in?
```

Instead:

```text
Who is this person?
        ↓
What verification level do they have?
        ↓
What is their residency status?
        ↓
What does this service require?
        ↓
Is this action allowed?
```

Example:

```text
Request Barangay Residency Certificate

Account Logged In: YES
Identity Verified: YES
Residency: NON-RESIDENT

Result:
NOT ELIGIBLE
```

Another:

```text
Report Road Accident

Account Logged In: YES
Contact Verified: YES
Residency: UNKNOWN

Result:
ALLOWED
```

---

## 52. Design Principles

### Resident Is the Source of Truth

The official resident record represents barangay residency.

### Account Is Optional

Residents can receive services without creating accounts.

### Non-Residents Are First-Class Participants

They can interact with appropriate services without becoming fake residents.

### Unverified Users Still Receive Crucial Access

Public information and safety-related services should not unnecessarily depend on full residency verification.

### Verification Unlocks More Access

Higher trust and confirmed residency unlock resident-only capabilities.

### Identity and Residency Are Different

A verified person is not automatically a verified resident.

### Staff-Assisted Access Remains Supported

Walk-in transactions remain available and synchronize with linked accounts.

### Service Rules Decide Access

Each module defines whether it is:

- Public
- Account-based
- Contact-verified
- Identity-verified
- Resident-only

### Minimize Sensitive Data

Collect only what the barangay actually needs.

### Preserve Auditability

Identity links, resident creation, updates, merges, and sensitive access should be auditable.

---

## 53. Final Architecture Summary

```text
                    PEOPLE & IDENTITY
                           │
        ┌──────────────────┼───────────────────┐
        │                  │                   │
        ▼                  ▼                   ▼
    Residents        External Persons       Accounts
        │                  │                   │
        │                  │             Authentication
        │                  │             Verification
        └──────────────────┼───────────────────┘
                           │
                           ▼
                 IDENTITY / RESIDENCY STATE
                           │
                           ▼
                   PROGRESSIVE ACCESS
                           │
       ┌───────────────────┼───────────────────┐
       ▼                   ▼                   ▼
 Public Services     Crucial Services     Resident Services
 Announcements       Emergency Reports    Documents
 Program Info        Certain Complaints   Financial Assistance
 Public Updates      Safety Features      Resident Polls
                                          Resident History
```

A person's digital access can grow over time:

```text
Unverified User
      ↓
Contact Verified
      ↓
Identity Verified
      ↓
Non-Resident Access
      ↓
Resident Registration / Verification
      ↓
Verified Resident Access
```

This creates a system where users are not unnecessarily locked out of crucial features while verified residency remains the authority for services that operationally depend on barangay residence.
