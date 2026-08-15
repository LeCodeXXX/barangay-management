# Barangay Management System — Complaints and Community Concerns

## 1. Overview

Complaints and Community Concerns are handled by **one module**.

When a resident reports a problem, the resident chooses how the report should be handled:

```text
REPORT A CONCERN
      |
      +---- PRIVATE COMPLAINT
      |
      +---- PUBLIC COMMUNITY CONCERN
```

The system should not automatically convert private complaints into public concerns.

The resident intentionally chooses whether the concern is private or public from the beginning.

This keeps the workflow simple and predictable.

---

# 2. The Two Options

## Private Complaint

Choose **Private Complaint** when the concern:

- Involves personal or sensitive information.
- Involves a dispute with another person.
- Should only be seen by authorized barangay personnel.
- Does not need community participation.
- Requires direct barangay assistance rather than public support.

Examples:

```text
"I want to report a private dispute with my neighbor."

"I have a concern involving another resident that I do not want publicly visible."

"I want to complain about how my personal request was handled."

"I need barangay assistance with a sensitive concern."
```

Private complaints do **not** receive:

- Public upvotes
- Public comments
- Public visibility
- Community popularity rankings

---

## Public Community Concern

Choose **Public Community Concern** when the problem affects or may concern the wider community and the resident wants other residents to be able to see and support it.

Examples:

```text
"The streetlights along Mabini Street are broken."

"There is recurring flooding in Purok 4."

"Garbage collection is repeatedly delayed in our area."

"There is a dangerous pothole near the barangay hall."

"The drainage beside the covered court is blocked."
```

Public concerns can receive:

- Resident support/upvotes
- Additional community evidence where allowed
- Public status updates
- Community poll integration
- Public resolution updates

---

# 3. Helping Residents Choose

The application should clearly explain the difference before submission.

Example interface:

```text
What type of concern would you like to report?

┌──────────────────────────────────────┐
│ PRIVATE COMPLAINT                    │
│                                      │
│ Only you and authorized barangay     │
│ personnel can access the complaint.  │
│                                      │
│ Best for personal, sensitive, or     │
│ individual concerns.                 │
│                                      │
│ [SELECT PRIVATE]                     │
└──────────────────────────────────────┘


┌──────────────────────────────────────┐
│ PUBLIC COMMUNITY CONCERN             │
│                                      │
│ Visible to the community so other    │
│ residents can support the issue.     │
│                                      │
│ Best for roads, drainage, flooding,  │
│ streetlights, waste, public safety,  │
│ and other community problems.        │
│                                      │
│ [SELECT PUBLIC]                      │
└──────────────────────────────────────┘
```

The resident should know the visibility **before** entering sensitive details.

---

# 4. Simple Rule

The system follows one straightforward rule:

```text
PRIVATE stays PRIVATE.

PUBLIC stays PUBLIC.
```

The system does not automatically turn a private complaint into a public issue because other residents submitted similar complaints.

This avoids unexpected disclosure and unnecessary backend complexity.

---

# 5. Shared Submission Information

Both types may collect:

```text
Category
Title
Description
Location when relevant
Date Observed
Affected Area
Photo / Video / Document Evidence
Optional Additional Details
```

The system automatically records:

```text
Resident ID
Submission Type
Submission Timestamp
Status
Audit Information
```

The selected type is stored as:

```text
PRIVATE
```

or:

```text
PUBLIC
```

---

# 6. Suggested Categories

Categories should be configurable.

Examples:

```text
INFRASTRUCTURE
DRAINAGE
FLOODING
WASTE_MANAGEMENT
STREET_LIGHTING
ROAD_DAMAGE
PUBLIC_SAFETY
NOISE
SANITATION
WATER
TRAFFIC
PUBLIC_SERVICE
ENVIRONMENT
NEIGHBOR_CONCERN
OTHER
```

Some categories may naturally be more suitable for public concerns, while others may usually be private.

The UI can provide suggestions without forcing the resident's choice.

---

# 7. Private Complaint Workflow

```text
Resident
   |
   v
Select PRIVATE COMPLAINT
   |
   v
Submit Complaint
   |
   v
Barangay Review
   |
   v
Assignment
   |
   v
Action / Follow-Up
   |
   v
Resolution
```

Only authorized personnel and the resident should have access according to their permissions.

---

# 8. Private Complaint Status

Suggested statuses:

```text
SUBMITTED
UNDER_REVIEW
ASSIGNED
ACTION_PLANNED
IN_PROGRESS
RESOLVED
REJECTED
REFERRED
CLOSED
```

The resident should be able to see appropriate status updates.

---

# 9. Private Complaint Example

```text
PRIVATE COMPLAINT

Reference:
CMP-2026-00124

Category:
Neighbor Concern

Status:
UNDER REVIEW

Submitted:
August 15, 2026

Latest Update:
Your complaint has been assigned to an authorized barangay official.
```

There is no public support count because the complaint is private.

---

# 10. Private Complaint Evidence

Private evidence may include:

- Photos
- Videos
- Documents
- Additional written information

Evidence should only be accessible to authorized users.

The public community feed must never expose attachments from private complaints.

---

# 11. Private Internal Notes

Officials may maintain internal notes.

```text
INTERNAL NOTE:
Resident contacted.
Additional information requested.
```

Internal notes must remain separate from resident-visible updates.

---

# 12. Private Complaint Resolution

Officials should record:

```text
Action Taken
Resolution Summary
Resolution Date
Responsible Official / Unit
Optional Supporting Documents
```

The resident may receive a final update.

---

# 13. Private Complaint Referral to Blotter

A private complaint may involve a dispute or incident requiring a formal barangay blotter record.

Example:

```text
Private Complaint
       |
       v
Official Review
       |
Formal Incident Record Needed
       |
       v
Blotter Record
```

The complaint remains a separate record.

The system simply links the complaint to the blotter record.

---

# 14. Private Complaint Escalation to Emergency

If the complaint reveals an active emergency:

```text
Private Complaint
       |
Immediate Danger Identified
       |
       v
Emergency Response
```

Emergency response should not wait for ordinary complaint processing.

---

# 15. Public Community Concern Workflow

```text
Resident
   |
   v
Select PUBLIC COMMUNITY CONCERN
   |
   v
Enter Concern
   |
   v
Check Existing PUBLIC Concerns
   |
   +---- Similar Public Concern Exists
   |           |
   |           v
   |      Show Existing Concern
   |           |
   |           +--> Support It
   |           +--> View It
   |           +--> Add Evidence where allowed
   |
   +---- No Existing Concern
               |
               v
        Submit New Public Concern
               |
               v
          Community Visibility
```

**Duplicate detection only applies to public concerns.**

---

# 16. Why Duplicate Detection Is Only for Public Concerns

Public concerns share a common community feed.

Without duplicate detection:

```text
Flooding Purok 4
▲ 120

Flooding near Purok 4
▲ 80

Purok 4 drainage flooding
▲ 95
```

Resident support becomes fragmented.

Instead:

```text
Recurring Flooding — Purok 4
▲ 295
```

This gives the community and officials a clearer picture.

Private complaints do not need this public aggregation behavior.

---

# 17. Public Duplicate Detection

Possible signals:

- Category
- Location
- Geographic distance
- Similar title
- Similar description
- Existing active public concerns

The system should recommend an existing concern rather than silently blocking the resident.

Example:

```text
A similar public concern already exists.

RECURRING FLOODING — PUROK 4

▲ 428 residents support this concern.

[VIEW CONCERN]

[SUPPORT THIS CONCERN]

[ADD INFORMATION]

[MY CONCERN IS DIFFERENT]
```

The resident can still continue if the problem is genuinely different.

---

# 18. Public Concern Example

```text
RECURRING FLOODING — PUROK 4

Category:
Flooding / Drainage

Criticality:
HIGH

Status:
UNDER REVIEW

▲ 428 Supporters

Affected Area:
Purok 4

Latest Barangay Update:
Engineering inspection scheduled for August 18.
```

---

# 19. Resident Support / Upvotes

Public concerns can receive support.

An upvote means:

> "This problem affects me, concerns me, or deserves barangay attention."

Possible interface labels:

```text
▲ SUPPORT

AFFECTED / CONCERNED

UPVOTE
```

One verified resident should have only one active support record per public concern.

---

# 20. No Downvotes

Public concerns should not have downvotes.

```text
UPVOTE / SUPPORT:
YES

DOWNVOTE:
NO
```

A legitimate public problem should not lose visibility because unrelated residents disagree with it.

---

# 21. No Resident Karma

Avoid:

```text
Resident Karma
Top Poster
Follower Count
Most Popular Resident
Complaint Leaderboard
```

The system exists to solve barangay problems rather than create social-media status.

---

# 22. Upvote Integrity

The database should enforce:

```text
UNIQUE(
    concern_id,
    resident_id
)
```

Support totals should come from valid backend records.

Residents can remove their support.

---

# 23. Popularity Does Not Equal Priority

A core rule:

```text
POPULARITY != PRIORITY
```

Example:

```text
Covered Court Renovation
850 supporters
Criticality: LOW

Exposed Electrical Wiring Near School
92 supporters
Criticality: CRITICAL
```

The electrical hazard may require action first.

---

# 24. Criticality

Suggested levels:

```text
CRITICAL
HIGH
MODERATE
LOW
```

Possible factors include:

- Safety risk
- Health risk
- Disaster risk
- Infrastructure danger
- Essential-service disruption
- Number of affected residents
- Geographic impact
- Official assessment

Criticality changes should be audited.

---

# 25. Popularity

Popularity can use:

- Resident support
- Participation
- Repeated public concern attempts redirected to the existing concern
- Poll engagement

The system can distinguish:

```text
CRITICAL + POPULAR

CRITICAL + LOW ENGAGEMENT

NON-CRITICAL + POPULAR

NON-CRITICAL + LOW ENGAGEMENT
```

---

# 26. Public Concern Priority Context

Officials should see:

```text
Resident Support
Criticality
Affected Area
Urgency
Safety Risk
Health Risk
Concern Age
Community Poll Results
Available Evidence
Official Assessment
```

These do not need to become one opaque numerical score.

---

# 27. Public Concern Feed

Possible resident views:

```text
Critical
Most Supported
Recently Reported
My Purok
Near Me
Under Review
In Progress
Recently Resolved
```

The feed should never be sorted only by upvotes.

---

# 28. Public Concern Evidence

Residents may contribute additional evidence where allowed.

Examples:

- Photo
- Video
- Updated location
- New occurrence information

Evidence should be moderated before public display when necessary.

---

# 29. Community Poll Integration

A public concern may lead to a community poll.

Example:

```text
Public Concern:
Recurring Flooding — Purok 4

Poll:
Which intervention should receive priority?

○ Drainage clearing
○ Drainage expansion
○ Flood barrier
○ Engineering assessment
```

Poll results become another signal for barangay decision-making.

Not every concern needs a poll.

---

# 30. Official Public Updates

Officials can publish updates.

Example:

```text
BARANGAY UPDATE

Engineering inspection completed.

Two blocked drainage sections were identified.

Clearing is scheduled for August 20.
```

---

# 31. Public Concern Status

Suggested statuses:

```text
SUBMITTED
UNDER_REVIEW
VERIFIED
ACTION_REQUIRED
PLANNED
SCHEDULED
IN_PROGRESS
RESOLVED
REJECTED
DUPLICATE
CLOSED
```

---

# 32. Public Timeline

Example:

```text
August 3  — SUBMITTED
August 5  — UNDER REVIEW
August 7  — VERIFIED
August 10 — PLANNED
August 18 — SCHEDULED
August 20 — IN PROGRESS
August 21 — RESOLVED
```

---

# 33. Resolution

Example:

```text
RESOLVED

Action Taken:
Blocked drainage cleared and accumulated waste removed.

Completed:
August 21, 2026

Responsible Unit:
Barangay Maintenance Team
```

---

# 34. Resolution Feedback

Residents may answer:

```text
Has the problem been resolved in your area?

○ Yes
○ Partially
○ No
```

This provides another signal without automatically rewriting official status.

---

# 35. Reopening Public Concerns

If a resolved problem returns, residents may report that the concern has reoccurred.

Officials can reopen it or create a new occurrence while preserving history.

---

# 36. Public Comments

The initial version does not need unrestricted comments.

Structured engagement can use:

- Support/upvotes
- Evidence
- Polls
- Resolution feedback

This reduces spam, arguments, harassment, and moderation workload.

Comments can be considered later.

---

# 37. Public Privacy

Even though a concern is public, the reporting resident's identity does not necessarily need to be displayed.

Example:

```text
Reported by:
Verified Resident
```

The backend maintains accountability while the public interface protects unnecessary personal information.

---

# 38. Public Concern Moderation

Moderators may:

- Review inappropriate submissions
- Detect/merge duplicate public concerns
- Hide sensitive information
- Moderate evidence
- Correct categories
- Review abuse
- Escalate safety issues

Moderation actions should be audited.

---

# 39. Merging Duplicate Public Concerns

If two public concerns are later found to represent the same problem:

```text
Public Concern A
+
Public Concern B
        |
        v
Merged Public Concern
```

Preserve:

- Supporters
- Evidence
- Updates
- History
- Audit trail

If the same resident supported both concerns, count them only once after merging.

---

# 40. Emergency Relationship

Both Private Complaints and Public Concerns are separate from Emergency Reporting.

If immediate danger exists:

```text
This appears to require immediate assistance.

[REPORT EMERGENCY]
```

A public concern should never need upvotes before emergency responders can be notified.

---

# 41. Blotter Relationship

Blotter integration primarily applies to private/formal matters.

A public concern should not automatically become a blotter case.

If an individual incident associated with a public problem requires formal documentation, officials can create the appropriate separate record.

---

# 42. Announcement Integration

Major public concern updates can generate announcements.

Example:

```text
Public Concern:
Recurring Flooding — Purok 4

Announcement:
Drainage clearing scheduled August 20.
Temporary road closure 8 AM–2 PM.
```

---

# 43. Election Integration

Critical and highly supported **public concerns** can become candidate-comparison topics.

Example:

```text
Flooding
CRITICAL
611 supporters

Public Safety
CRITICAL
430 supporters

Waste Management
POPULAR
782 supporters

Youth Employment
POPULAR
710 supporters
```

Candidate comparison can then show each verified candidate's published position on these actual community concerns.

Private complaints are **not** used as public candidate-comparison topics.

---

# 44. Community-Driven Election Topics

```text
PUBLIC COMMUNITY CONCERNS
        |
Resident Support + Criticality
        |
        v
Critical + Popular Concerns
        |
        v
Candidate Comparison Topics
```

This keeps election comparisons connected to issues residents intentionally raised publicly.

---

# 45. Notifications

## Private Complaint Notifications

Residents may receive:

```text
Complaint received
Complaint assigned
Additional information requested
Status changed
Complaint resolved
```

## Public Concern Notifications

Residents who submit/support/follow a concern may receive:

```text
Concern verified
Official update posted
Work scheduled
Work started
Concern resolved
```

Users should be able to mute non-essential updates.

---

# 46. Abuse Prevention

Possible controls include:

- Verified resident accounts
- Rate limiting
- Attachment validation
- Public duplicate detection
- One support per resident
- Moderation
- Audit logs
- Account restrictions for confirmed malicious abuse

Private complaints should not be similarity-scanned for the purpose of making them public.

---

# 47. Unified Data Model

A single `ConcernReport` can represent both submission types.

## ConcernReport

```text
id
resident_id
type
category_id
title
description
latitude
longitude
address
status
priority_or_criticality
assigned_official_id
assigned_unit_id
created_at
updated_at
resolved_at
```

Where:

```text
type = PRIVATE | PUBLIC
```

Some fields only apply to one type.

---

# 48. Public Support

## ConcernSupport

```text
concern_id
resident_id
created_at

UNIQUE:
concern_id + resident_id
```

Only valid when:

```text
ConcernReport.type = PUBLIC
```

---

# 49. Evidence

## ConcernEvidence

```text
id
concern_id
uploader_id
file_url
file_type
visibility
approval_status
created_at
```

Private evidence remains restricted.

Public evidence may require moderation before community display.

---

# 50. Updates

## ConcernUpdate

```text
id
concern_id
official_id
content
visibility
status_after_update
created_at
```

Possible visibility:

```text
INTERNAL
RESIDENT_ONLY
PUBLIC
```

A PRIVATE concern cannot expose a PUBLIC update.

---

# 51. Poll Links

## ConcernPoll

```text
concern_id
poll_id
created_at
```

Normally used only for public concerns.

---

# 52. Blotter Links

## ConcernBlotterLink

```text
concern_id
blotter_record_id
created_at
created_by
```

Most relevant to private complaints requiring formal incident/dispute documentation.

---

# 53. Audit Log

## ConcernAuditLog

```text
id
concern_id
actor_id
actor_type
action
metadata
created_at
```

Important actions include:

- Submission
- Assignment
- Status change
- Evidence upload
- Public duplicate merge
- Criticality change
- Official update
- Resolution
- Blotter referral
- Emergency escalation

---

# 54. API Concepts

Shared:

```text
POST /concerns
GET  /concerns/:id
GET  /my-concerns
```

Public:

```text
GET    /community/concerns
POST   /community/concerns/:id/support
DELETE /community/concerns/:id/support
POST   /community/concerns/:id/evidence
POST   /community/concerns/:id/feedback
```

Administration:

```text
POST /admin/concerns/:id/update
POST /admin/concerns/:id/status
POST /admin/community/concerns/:id/merge
```

The server must validate that public-only actions are used only with `type = PUBLIC`.

---

# 55. Permissions

## Resident

For their Private Complaints:

- Submit
- View
- Add evidence
- View permitted updates
- Provide follow-up information

For Public Concerns:

- Submit
- View
- Support/remove support
- Add allowed evidence
- Participate in linked polls
- Provide resolution feedback

## Official

Can:

- Review assigned submissions
- Add appropriate updates
- Change operational status
- Process private complaints
- Process public concerns
- Refer appropriate private matters to blotter
- Escalate emergencies

## Moderator

Can:

- Moderate public concerns
- Merge duplicate public concerns
- Moderate public evidence
- Review abuse

## Administrator

Can:

- Configure categories
- Configure permissions
- Manage criticality rules
- Review audit history

---

# 56. Analytics

## Private Complaint Analytics

Aggregate only:

- Complaints by category
- Complaints by area
- Average resolution time
- Unresolved complaints
- Reopened complaints
- Referrals

## Public Concern Analytics

- Most supported concerns
- Critical unresolved concerns
- Concerns by area
- Participation
- Resolution time
- Recurring public problems
- Poll engagement

Private complaint content should not leak into public analytics.

---

# 57. Suggested Resident Landing Page

```text
REPORT A CONCERN

How should your concern be handled?

[ PRIVATE COMPLAINT ]

For personal, sensitive, or individual concerns.
Only you and authorized barangay personnel can access it.


[ PUBLIC COMMUNITY CONCERN ]

For problems affecting the community.
Other residents can see and support the concern.
```

A short link can provide:

```text
Not sure which one to choose?
```

---

# 58. "Not Sure?" Guidance

Example:

```text
Choose PRIVATE if:

• It involves another identifiable person.
• It contains sensitive information.
• You only want barangay officials to see it.
• You need individual assistance.

Choose PUBLIC if:

• It concerns roads, drainage, flooding, waste,
  streetlights, public facilities, or another
  community-wide problem.
• You want other residents to see the problem.
• You want residents affected by it to support it.
```

If the resident still cannot decide, PRIVATE is the safer privacy-preserving option.

The system should never publish a private complaint automatically afterward.

---

# 59. Simplified Architecture

The module becomes:

```text
                 CONCERNS MODULE
                       |
           +-----------+-----------+
           |                       |
           v                       v
        PRIVATE                   PUBLIC
       COMPLAINT             COMMUNITY CONCERN
           |                       |
           v                       v
     Private Handling        Public Visibility
           |                       |
           v                       +--> Upvotes
      Resolution                  +--> Evidence
           |                       +--> Polls
           +--> Blotter           +--> Public Updates
           +--> Emergency         +--> Election Topics
```

There is no automatic:

```text
Private Complaint
      |
"Enough similar complaints"
      |
      v
Public Concern
```

That workflow is intentionally removed.

---

# 60. Duplicate Detection Rule

The duplicate rule is now simple:

```text
PRIVATE COMPLAINT
Duplicate public-concern detection:
NO

PUBLIC COMMUNITY CONCERN
Duplicate public-concern detection:
YES
```

The purpose is not to determine whether multiple residents privately complained about the same thing.

The purpose is simply to keep the **public community feed** from containing several copies of the same concern.

---

# 61. Core Principle: Resident Controls Visibility

The resident makes the visibility decision at submission.

```text
PRIVATE
means private.

PUBLIC
means community-visible.
```

The system should clearly communicate this before submission.

---

# 62. Core Principle: Public Support Belongs Only to Public Concerns

Only intentionally public concerns receive:

```text
Upvotes
Community support
Public evidence
Community polls
Public issue status
Election-topic consideration
```

Private complaints remain outside those engagement mechanics.

---

# 63. Core Principle: Keep Duplicate Detection Focused

Duplicate detection exists where it provides clear value:

```text
PUBLIC COMMUNITY FEED
```

It prevents:

```text
Flooding Purok 4
Flooding near Purok 4
Purok 4 drainage flooding
```

from splitting community support.

It does not need to create complicated cross-analysis of private resident complaints.

---

# 64. Complete Workflow

```text
                 RESIDENT HAS A CONCERN
                          |
                          v
                  CHOOSE VISIBILITY
                          |
              +-----------+-----------+
              |                       |
              v                       v
           PRIVATE                   PUBLIC
          COMPLAINT            COMMUNITY CONCERN
              |                       |
              v                       v
         Submit Privately      Check Public Duplicates
              |                       |
              v               +-------+-------+
        Barangay Review        |               |
              |                v               v
              |          Existing Issue    New Issue
              |                |               |
              |                v               v
              |             Support        Publish
              |                |               |
              |                +-------+-------+
              |                        |
              |                        v
              |                Community Support
              |                        |
              |                +-------+-------+
              |                |               |
              |                v               v
              |            Critical         Popular
              |                |               |
              |                +-------+-------+
              |                        |
              v                        v
       Private Resolution        Barangay Action
              |                        |
      +-------+-------+                v
      |               |           Public Updates
      v               v                |
   Blotter         Emergency           v
                                  Resolution
                                       |
                                       v
                              Community Feedback
```

---

# 65. Final Philosophy

The Complaints and Community Concerns module should be easy for residents to understand.

There are only two choices:

```text
PRIVATE COMPLAINT
or
PUBLIC COMMUNITY CONCERN
```

The resident decides which one they are submitting.

Private complaints stay private and receive direct barangay handling.

Public concerns are intentionally visible to the community and can receive support/upvotes, evidence, polls, official updates, and broader community engagement.

Duplicate detection is only needed for public concerns because its purpose is to prevent duplicate public posts from splitting community support.

This simpler design keeps privacy predictable, reduces unnecessary backend complexity, and makes the purpose of each option obvious to residents while preserving the powerful community-engagement features of the system.
