# Barangay Management System — Community Engagement Module

## 1. Overview

The Community Engagement module is the resident-facing information and participation space of the Barangay Management System.

Its purpose is not to become a generic social-media feed. Instead, it should provide structured ways for the barangay to:

- Publish official announcements.
- Keep residents informed about programs, schedules, emergencies, and community activities.
- Run community polls and consultations.
- Allow residents to express which community issues deserve attention.
- Provide structured candidate information during barangay election periods.
- Collect community sentiment about candidates without presenting that sentiment as an official election result.
- Improve transparency between residents and barangay officials.

The module should separate **official information**, **community consultation**, and **election-related information** so residents can clearly understand what type of content they are viewing.

---

# 2. Main Components

The Community Engagement module can be divided into three major areas:

```text
Community Engagement
│
├── Announcements
│
├── Community Polls / Consultations
│
└── Candidate Information & Sentiment
```

These features may appear together inside a community dashboard or feed, but they should remain distinct content types internally.

---

# 3. Community Dashboard

The Community Dashboard acts as the main resident information feed.

Possible sections include:

```text
IMPORTANT ANNOUNCEMENTS

COMMUNITY POLLS

BARANGAY PROGRAMS

UPCOMING EVENTS

COMMUNITY ISSUES

ELECTION INFORMATION
```

Content should be categorized rather than ranked purely by popularity.

A highly important barangay announcement should not disappear simply because another post receives more engagement.

Priority, relevance, publication date, and official status should influence visibility.

---

# 4. Official Announcements

Announcements are official communications published by authorized barangay personnel.

Examples include:

- Barangay events
- Vaccination schedules
- Medical missions
- Waste collection changes
- Road closures
- Water interruptions
- Community meetings
- Scholarship announcements
- Relief distribution
- Disaster preparation
- Evacuation instructions
- Public service schedules
- Barangay ordinance information
- Election-related administrative announcements

Announcements should visually indicate that they are **official barangay information**.

---

# 5. Announcement Categories

Announcements should have configurable categories.

Example categories:

```text
GENERAL
EVENT
HEALTH
PUBLIC_SAFETY
DISASTER
INFRASTRUCTURE
PUBLIC_SERVICE
EDUCATION
YOUTH
SENIOR_CITIZEN
ELECTION
URGENT
```

Administrators should be able to create or disable categories instead of requiring them to be permanently hard-coded.

---

# 6. Announcement Priority

Announcements can have different priority levels.

Example:

| Priority | Purpose |
|---|---|
| Critical | Immediate safety or disaster information |
| High | Important time-sensitive barangay information |
| Normal | Standard announcements |
| Low | General informational content |

Critical announcements may be pinned automatically while active.

Example:

```text
CRITICAL

Flood evacuation begins at 8:00 PM.
Residents of Purok 3 and Purok 4 should proceed to the designated evacuation center.
```

---

# 7. Announcement Targeting

Not every announcement needs to notify every resident.

Announcements may target:

- Entire barangay
- Specific purok or zone
- Specific resident groups
- Senior citizens
- Youth
- Registered program participants
- Barangay officials
- Other configurable audiences

Example:

```text
Announcement:
Water interruption

Target:
Purok 2
Purok 3

Residents outside those areas:
Can still view the public announcement if appropriate,
but do not necessarily receive a push notification.
```

This reduces unnecessary notifications.

---

# 8. Announcement Scheduling

Officials should be able to:

- Publish immediately
- Schedule publication
- Set an expiration date
- Pin an announcement
- Archive an announcement

Example:

```text
Publish At: August 20, 2026 — 8:00 AM
Expire At: August 23, 2026 — 11:59 PM
```

Expired announcements remain available in the archive when appropriate but should no longer dominate the active feed.

---

# 9. Announcement Attachments

Announcements may contain:

- Images
- PDF documents
- Posters
- Registration links
- Maps
- Contact information

Attachments should have file-type, size, security, and access controls.

---

# 10. Announcement Notifications

Officials should decide whether publishing an announcement also sends a notification.

Possible notification levels:

```text
NO_NOTIFICATION
NORMAL_NOTIFICATION
IMPORTANT_NOTIFICATION
EMERGENCY_OVERRIDE
```

The emergency override should be restricted to authorized roles.

Ordinary community announcements should not abuse emergency-style notifications.

---

# 11. Announcement Acknowledgement

For important announcements, the barangay may optionally request acknowledgement.

Example:

```text
Flood Preparedness Notice

[ I HAVE READ THIS ]
```

This can help officials estimate whether important information has reached residents.

It should not be required for ordinary posts.

---

# 12. Community Polls

Community polls allow the barangay to ask residents for structured feedback.

The goal is not simply entertainment or popularity.

Polls should help officials understand:

- Resident priorities
- Community preferences
- Support for proposed projects
- Satisfaction with barangay services
- Preferred schedules
- Local concerns
- Which community problems residents believe require attention

Example:

```text
Which project should receive higher priority?

○ Drainage improvement
○ Street lighting
○ Covered court repair
○ Waste management
○ Community health program
```

---

# 13. Poll Types

Different poll types can be supported.

## Single Choice

Residents select one option.

## Multiple Choice

Residents may select several options.

## Rating

Example:

```text
How satisfied are you with barangay waste collection?

1  2  3  4  5
```

## Yes / No

Useful for simple consultations.

## Priority Ranking

Residents rank several community needs.

Example:

```text
Rank these from highest to lowest priority:

1. Flood control
2. Street lighting
3. Road repair
4. Waste collection
```

Priority ranking can provide more useful information than simple likes.

---

# 14. Poll Eligibility

Some polls may be public while others should only accept responses from verified residents.

Possible eligibility rules include:

- Any registered resident
- Verified barangay resident
- Specific purok residents
- Specific age group
- Specific program participants
- One response per verified resident

The poll should clearly display who is eligible.

---

# 15. Preventing Poll Manipulation

Community polls should not rely only on browser cookies or IP addresses.

For meaningful barangay consultation, votes should normally be tied to verified resident accounts.

Possible controls include:

- One vote per eligible resident
- Verified residency
- Server-side vote validation
- Duplicate prevention
- Audit logging
- Rate limiting
- Poll closing timestamps

The public poll result should never expose which individual resident selected which option unless there is a legitimate administrative reason and appropriate access control.

---

# 16. Anonymous Poll Responses

The system may support anonymous-to-public voting.

This means:

```text
SYSTEM:
Knows that Resident #123 already voted.

PUBLIC:
Cannot see how Resident #123 voted.
```

This allows duplicate prevention while protecting residents from unnecessary exposure.

For sensitive consultations, even administrators should receive aggregated results wherever possible.

---

# 17. Poll Lifecycle

Suggested poll statuses:

```text
DRAFT
SCHEDULED
OPEN
CLOSED
ARCHIVED
CANCELLED
```

Example lifecycle:

```text
DRAFT
  |
SCHEDULED
  |
OPEN
  |
CLOSED
  |
ARCHIVED
```

---

# 18. Poll Results

Results may be displayed using:

- Vote count
- Percentage
- Bar charts
- Ranking
- Participation rate

Example:

```text
Drainage Improvement       43%
Street Lighting            27%
Waste Management           18%
Covered Court Repair       12%
```

The system should also show participation context.

Example:

```text
437 verified residents participated.
```

A percentage without participation information can be misleading.

---

# 19. Polls Are Consultation, Not Automatic Decisions

A major design principle is:

> Winning a community poll should not automatically force the barangay to implement that option.

Poll results represent community feedback.

Final decisions may still depend on:

- Budget
- Legal requirements
- Technical feasibility
- Urgency
- Available personnel
- Government regulations
- Existing barangay plans

The system should therefore label polls as consultations unless they are explicitly created under a process where the result is binding.

---

# 20. Connecting Polls to Community Problems

Polls become more useful when connected to actual community issues.

Example:

```text
Community Issue:
Repeated flooding in Purok 5

Barangay Consultation:
Which improvement should be prioritized?

○ Drainage clearing
○ Additional drainage construction
○ Flood barriers
○ Further engineering assessment
```

This transforms engagement from generic popularity into problem-oriented participation.

---

# 21. Community Priority Signals

Community engagement should help identify issues that require barangay attention.

Signals may include:

```text
Issue upvotes
Poll participation
Poll results
Number of related complaints
Number of affected residents
Geographic concentration
Urgency classification
Official assessment
```

Popularity should be **one signal**, not the only signal.

For example, a safety problem affecting 20 residents may require more urgent action than a cosmetic issue receiving 200 upvotes.

---

# 22. Community Engagement and Complaint Integration

Community polls and community issues may connect to the Complaint Management module.

Conceptually:

```text
Resident Complaints
       |
       v
Similar Issue Detected
       |
       v
Community Issue
       |
       +------> Residents Upvote / Support
       |
       +------> Barangay Creates Poll
       |
       +------> Officials Post Updates
       |
       v
Barangay Action
```

This gives residents visibility into problems beyond isolated individual complaints.

---

# 23. Candidate Information

During barangay election periods, the system may provide a dedicated Candidate Information section.

Its main purpose is to provide residents with structured information about candidates.

It should **not** operate as an official voting system unless the system is separately authorized and designed for that legal purpose.

The candidate section is primarily informational and community-oriented.

---

# 24. Candidate Profiles

Each candidate profile may contain:

```text
Full Name
Photo
Position Sought
Short Biography
Education
Professional Background
Public Service Experience
Platforms
Priority Programs
Relevant Experience
Candidate Statement
Publicly Available References
```

Information should come from clearly identified sources.

Candidate-submitted information should be labeled as candidate-submitted.

Officially verified information should be labeled separately.

---

# 25. Candidate Profile Example

```text
JUAN DELA CRUZ

Candidate for Barangay Captain

Background:
Former barangay council member with six years of public service experience.

Priority Programs:
- Flood mitigation
- Youth employment
- Barangay health services
- Digital barangay services

Candidate Statement:
[Candidate-provided statement]

Information Status:
Candidate Submitted
```

The interface should use consistent formatting for every candidate so one candidate is not visually favored.

---

# 26. Candidate Information Verification

Candidate information should have verification states.

Example:

```text
UNVERIFIED
CANDIDATE_SUBMITTED
ADMIN_REVIEWED
OFFICIALLY_VERIFIED
```

This helps prevent unverified claims from appearing as established facts.

---

# 27. Equal Candidate Presentation

The system should avoid giving arbitrary preferential treatment to candidates.

Candidate profiles should follow the same:

- Layout
- Information fields
- Image dimensions
- Platform sections
- Visibility rules

Default candidate ordering should use a neutral method such as alphabetical ordering or another clearly disclosed neutral rule.

Paid promotion or hidden algorithmic boosting should not influence candidate visibility.

---

# 28. Candidate Comparison

Residents may be allowed to compare candidates using structured information.

Example:

| Information | Candidate A | Candidate B |
|---|---|---|
| Position | Captain | Captain |
| Public Service Experience | 6 years | 3 years |
| Flood Control | Priority | Priority |
| Health Programs | Included | Included |
| Youth Programs | Included | Included |

The system should present factual information rather than generating a recommendation such as:

```text
"You should vote for Candidate A."
```

The goal is to help residents evaluate information themselves.

---

# 29. Candidate Platforms

Candidate platforms should be structured by topic when possible.

Possible topics:

```text
Public Safety
Health
Infrastructure
Flood Control
Education
Youth Development
Senior Citizens
Livelihood
Waste Management
Digital Services
Transparency
Disaster Preparedness
```

This makes comparisons easier than relying entirely on long campaign statements.

---

# 30. Candidate Sentiment

The community may be interested in how residents currently feel about candidates.

The system can support a **candidate sentiment feature**, but it must be clearly separated from official election results.

Candidate sentiment represents:

> The opinions of participating residents inside the platform at a particular point in time.

It does NOT represent:

- Official votes
- Election results
- A scientifically representative election forecast
- COMELEC data
- Guaranteed barangay-wide opinion

---

# 31. Candidate Sentiment Methods

Possible approaches include:

## Favorability Poll

```text
How do you currently view this candidate?

○ Favorable
○ Neutral
○ Unfavorable
○ Not familiar enough
```

## Candidate Preference Poll

```text
Based on the information currently available, which candidate do you currently prefer?
```

If implemented, this must prominently state that it is an informal community poll and not an official vote.

## Issue-Based Candidate Sentiment

Instead of asking only who residents prefer, the system can ask:

```text
Which candidate's flood-control platform do you prefer?
```

This provides more meaningful information about why residents support particular candidates.

---

# 32. Candidate Sentiment Results

Candidate sentiment should include context.

Example:

```text
Candidate A

Favorable:       52%
Neutral:         21%
Unfavorable:     17%
Not Familiar:    10%

Participants:
682 verified residents

Poll Period:
October 1–October 7

This is an informal community sentiment poll and is not an official election result.
```

Displaying the number of participants and polling period prevents percentages from appearing more authoritative than they actually are.

---

# 33. Sentiment Over Time

If multiple sentiment polls are conducted, the system may show historical trends.

Example:

```text
Candidate A Favorability

Week 1: 41%
Week 2: 45%
Week 3: 49%
Week 4: 52%
```

However, the interface should avoid presenting this as a scientifically predictive election model unless appropriate sampling methodology actually exists.

---

# 34. Preventing Candidate Sentiment Manipulation

Election-related community polls require stronger controls than ordinary engagement polls.

Possible controls include:

- Verified resident accounts
- One response per poll
- Residency validation
- Poll audit logs
- Rate limiting
- Bot protection
- No anonymous guest voting
- Clear opening and closing times
- Administrative review of suspicious voting patterns

The system should not allow administrators to secretly modify individual votes or totals.

Corrections or invalidations should be auditable.

---

# 35. Candidate Comments and Discussion

Open candidate comment sections create significant moderation, misinformation, harassment, and defamation risks.

A safer initial implementation is to prioritize:

- Structured candidate information
- Structured questions
- Polls
- Issue-based sentiment
- Moderated public questions

instead of unrestricted political comment threads.

If discussion features are eventually added, they should require strong moderation and reporting systems.

---

# 36. Candidate Questions

Residents may submit questions they want candidates to answer.

Example:

```text
Question:
What is your plan for recurring flooding in Purok 4?

Support:
326 residents
```

Popular questions can be surfaced based on resident support.

Candidates may then provide an official response.

This creates a structured form of community engagement without turning the feature into an uncontrolled social-media debate.

---

# 37. Candidate Q&A Workflow

```text
Resident Submits Question
        |
        v
Moderation / Duplicate Detection
        |
        v
Public Candidate Question
        |
        v
Residents Support Question
        |
        v
Candidate / Authorized Representative Responds
        |
        v
Response Published
```

Similar questions should be merged where appropriate so community support is not split across duplicates.

---

# 38. Election Information Separation

The system should visually separate:

```text
OFFICIAL ELECTION INFORMATION

CANDIDATE-PROVIDED INFORMATION

COMMUNITY SENTIMENT

COMMUNITY QUESTIONS
```

Residents should always know which type of information they are viewing.

For example, an official election schedule should not look identical to an informal candidate preference poll.

---

# 39. Moderation

Community engagement requires moderation.

Moderators may need to review:

- Inappropriate poll submissions
- Duplicate community issues
- Candidate misinformation reports
- Harassment
- Spam
- Manipulation attempts
- False official announcements
- Abusive content

Moderation actions should be logged.

---

# 40. Role-Based Permissions

## Resident

Can:

- View announcements
- Participate in eligible polls
- View poll results when enabled
- View candidate information
- Participate in eligible candidate sentiment polls
- Submit candidate questions when enabled
- Support community questions
- Report problematic content

## Barangay Official / Content Manager

Can:

- Create announcements
- Manage assigned announcement categories
- Create community consultations
- Publish updates

## Moderator

Can:

- Review reported content
- Review candidate questions
- Merge duplicates
- Remove content that violates community rules
- Record moderation reasons

## Administrator

Can:

- Configure announcement categories
- Configure poll types
- Configure eligibility rules
- Manage election information settings
- Manage permissions
- Review audit logs

Sensitive election-related controls may require additional restricted roles.

---

# 41. Audit Trail

Important community-engagement actions should be recorded.

Example:

```text
08:00 Administrator created announcement
08:05 Announcement published
09:10 Community poll created
09:30 Poll opened
15:21 Resident vote recorded
18:00 Poll closed
18:01 Results finalized
```

Election-related actions should have especially strong auditability.

Examples:

```text
Candidate profile modified
Candidate verification status changed
Candidate sentiment poll created
Poll eligibility changed
Poll opened
Poll closed
Result correction performed
```

---

# 42. Suggested Data Model

## Announcement

```text
id
author_id
category_id
title
content
priority
status
publish_at
expire_at
is_pinned
created_at
updated_at
```

## AnnouncementAudience

```text
announcement_id
audience_type
audience_reference_id
```

## AnnouncementAttachment

```text
id
announcement_id
file_url
file_type
created_at
```

## CommunityPoll

```text
id
creator_id
title
description
poll_type
status
eligibility_rule
opens_at
closes_at
show_results
created_at
```

## PollOption

```text
id
poll_id
label
display_order
```

## PollResponse

```text
id
poll_id
resident_id
created_at
```

## PollSelection

```text
response_id
option_id
rank_or_value
```

## Candidate

```text
id
full_name
position
photo
biography
education
experience
candidate_statement
verification_status
created_at
updated_at
```

## CandidatePlatform

```text
id
candidate_id
topic
description
source_type
```

## CandidateSentimentPoll

```text
id
candidate_id
question
status
opens_at
closes_at
created_at
```

## CandidateSentimentResponse

```text
id
poll_id
resident_id
sentiment_value
created_at
```

## CandidateQuestion

```text
id
resident_id
question
status
support_count
created_at
```

## CandidateQuestionSupport

```text
question_id
resident_id
created_at
```

## CandidateResponse

```text
id
question_id
candidate_id
response
verification_status
created_at
```

---

# 43. Suggested Module Architecture

Conceptually:

```text
Resident Application
        |
        v
Community Engagement Module
        |
        +--------> Announcement Management
        |
        +--------> Poll / Consultation Management
        |
        +--------> Community Issue Integration
        |
        +--------> Candidate Information
        |
        +--------> Candidate Sentiment
        |
        +--------> Candidate Q&A
        |
        +--------> Notification System
        |
        +--------> Moderation
        |
        +--------> Audit / Analytics
```

These should initially be treated as logical modules.

They do not need to become separate microservices immediately.

---

# 44. Community Analytics

The module can provide barangay administrators with aggregated analytics such as:

- Announcement reach
- Announcement acknowledgement rate
- Poll participation
- Participation by purok
- Most-supported community issues
- Community priorities over time
- Frequently raised concerns
- Candidate-information page engagement
- Candidate sentiment participation

Analytics should focus on aggregate community behavior rather than unnecessary profiling of individual residents.

---

# 45. Avoiding a Popularity-Only System

A central design decision is that community engagement should **not** simply copy the mechanics of mainstream social media.

For example:

```text
Bad approach:

Most Likes = Most Important
```

Instead:

```text
Community Priority =
    Resident Support
    + Urgency
    + Number of Affected Residents
    + Official Assessment
    + Supporting Complaints
    + Poll Results
    + Geographic Impact
```

These factors do not necessarily need to become one numerical score.

The important principle is that officials receive enough context to determine why an issue matters.

---

# 46. Transparency After Polls

Community participation becomes less meaningful if residents vote but never know what happened afterward.

After an important consultation, officials should be able to publish an outcome.

Example:

```text
COMMUNITY CONSULTATION RESULT

Top Priority:
Drainage Improvement — 47%

Barangay Response:
The proposal has been forwarded for technical and budget assessment.

Current Status:
Under Review
```

Later:

```text
UPDATE

The drainage improvement project has been approved for implementation.

Expected Start:
November 2026
```

This creates a feedback loop between participation and government action.

---

# 47. Community Engagement Feedback Loop

The intended cycle is:

```text
INFORMATION
     |
     v
Residents Become Aware
     |
     v
Residents Participate
     |
     v
Barangay Receives Structured Feedback
     |
     v
Officials Evaluate
     |
     v
Barangay Takes Action
     |
     v
Officials Publish Updates
     |
     v
Residents See What Happened
```

This is more valuable than engagement metrics alone.

---

# 48. Relationship With Other Barangay Modules

The Community Engagement module should connect with other parts of the system.

```text
Emergency Management
       |
       +---- Critical public announcements

Complaint Management
       |
       +---- Community issues
       +---- Issue support/upvotes
       +---- Consultation polls

Project Management
       |
       +---- Project updates
       +---- Community feedback

Resident Management
       |
       +---- Poll eligibility
       +---- Residency verification

Notification System
       |
       +---- Announcement notifications
       +---- Poll reminders

Election Information
       |
       +---- Candidate profiles
       +---- Candidate Q&A
       +---- Candidate sentiment
```

---

# 49. Key Design Principle: Official Information Must Be Identifiable

Residents should immediately be able to distinguish between:

- Official barangay announcements
- Resident/community opinions
- Candidate-provided statements
- Informal community sentiment
- Verified election information

The system should use labels and source information rather than allowing these content types to blend together.

---

# 50. Key Design Principle: Engagement Should Lead to Actionable Information

The purpose of engagement is not to maximize:

```text
Likes
Comments
Views
```

The purpose is to help answer questions such as:

```text
What problems are residents experiencing?

Which problems affect the most people?

What projects do residents prioritize?

What information does the barangay need to communicate?

What do residents think about a proposed action?

What issues do residents want candidates to address?

What are candidates actually proposing?
```

---

# 51. Key Design Principle: Political Neutrality

The Barangay Management System itself should remain politically neutral.

It may provide:

- Candidate information
- Candidate platforms
- Candidate statements
- Community questions
- Informal sentiment data
- Candidate comparisons based on structured facts

It should not:

- Endorse candidates
- Generate personalized voting recommendations
- Secretly boost one candidate
- Present informal sentiment as official election results
- Allow administrators to manipulate results without an audit trail

---

# 52. Complete Conceptual Workflow

```text
                        COMMUNITY ENGAGEMENT
                                |
          +---------------------+---------------------+
          |                     |                     |
          v                     v                     v
    ANNOUNCEMENTS         COMMUNITY POLLS       ELECTION INFO
          |                     |                     |
          v                     v                     v
 Official Information    Community Questions    Candidate Profiles
          |                     |                     |
          v                     v                     v
 Target Residents        Verified Participation Candidate Platforms
          |                     |                     |
          v                     v                     v
 Notifications           Aggregated Results     Candidate Q&A
          |                     |                     |
          v                     v                     v
 Resident Awareness      Barangay Evaluation    Sentiment Polls
          |                     |                     |
          +----------+----------+----------+----------+
                     |
                     v
              BARANGAY RESPONSE
                     |
                     v
               PUBLIC UPDATE
                     |
                     v
              RESIDENT FEEDBACK
```

---

# 53. Final Community Engagement Philosophy

The Community Engagement module should function as a structured digital connection between the barangay and its residents rather than as another general-purpose social network.

The module is built around three ideas:

1. **Information** — Residents should easily receive reliable barangay announcements and updates.
2. **Participation** — Residents should have structured ways to express priorities and participate in consultations.
3. **Transparency** — Residents should be able to see how community feedback connects to barangay decisions and actions.

During election periods, the same system can provide structured candidate information and carefully labeled community sentiment while remaining politically neutral.

The result is a community platform where popularity can help surface concerns, but importance is ultimately determined using broader signals such as urgency, affected residents, supporting complaints, poll results, and official assessment.
