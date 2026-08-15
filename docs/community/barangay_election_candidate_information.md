# Barangay Management System — Election and Candidate Information Module

## Overview
The Election and Candidate Information module gives residents a structured, politically neutral way to learn about people officially participating in barangay elections.

It is informational and community-oriented, not an official electronic voting system.

Its main purposes are to display verified official candidates, reflect withdrawals, present candidate information consistently, compare candidates using actual community concerns, support structured candidate Q&A, and optionally provide clearly labeled community sentiment.

## Candidate Inclusion
Only people verified as officially running for a barangay position appear in the public candidate directory.

There is no need to publicly expose unnecessary candidacy verification states such as `UNVERIFIED`, `CANDIDATE_SUBMITTED`, or `ADMIN_REVIEWED`.

```text
Potential Candidate
       |
Official Candidacy Verified
       |
       v
Public Candidate Directory
```

The public directory therefore contains actual official candidates rather than rumored or speculative candidacies.

## Candidate Status
Once officially verified, only meaningful candidacy changes need to be represented:

```text
RUNNING
WITHDRAWN
```

`RUNNING` means the person is officially participating.

`WITHDRAWN` means an officially verified candidate subsequently withdrew. The profile may remain available for transparency but must be clearly marked as withdrawn and removed from active-candidate comparisons.

## Candidate Profiles
Profiles may include:
- Full name and photo
- Position sought
- Biography
- Education
- Professional background
- Public-service experience
- Complete platform
- Priority programs
- Candidate statement
- Positions on major community concerns
- Relevant source information

Only verified official candidates receive public candidate profiles.

Candidate-provided claims should be identified by source rather than automatically treated as independently verified facts.

## Equal Presentation
All candidates should use consistent layouts, image dimensions, information sections, typography, and comparison treatment. Default ordering should follow a neutral disclosed rule. Engagement should never secretly boost a candidate.

## Community-Driven Comparison
The comparison view must prioritize issues coming from the **critical and most popular concerns actually raised by residents** through:
- Community polls
- Community complaints
- Complaint upvotes/support
- Repeated related complaints
- Community concern engagement
- Official criticality assessment

This replaces arbitrary developer-selected comparison categories.

## Selecting Comparison Issues
```text
Community Polls --------+
                        |
Community Complaints ---+
                        |
Resident Support -------+
                        |
                        v
               Community Concerns
                        |
              +---------+---------+
              |                   |
              v                   v
       Critical Concerns    Popular Concerns
              |                   |
              +---------+---------+
                        |
                        v
             Candidate Comparison
```

Comparison topics should prioritize issues that are critical because of urgency/safety/community impact, highly supported or repeatedly raised, relevant to barangay responsibilities, and sufficiently current.

## Example Comparison
Suppose the community identifies:

```text
Critical:
- Flooding in Purok 4
- Public safety at night

Most Popular:
- Waste management
- Youth employment
- Barangay health services
```

The comparison can display:

| Community Concern | Candidate A | Candidate B | Candidate C |
|---|---|---|---|
| Flooding / Drainage | Candidate's published proposal | Candidate's published proposal | Candidate's published proposal |
| Public Safety | Published position | Published position | Published position |
| Waste Management | Published position | Published position | Published position |
| Youth Employment | Published position | Published position | Published position |
| Health Services | Published position | Published position | Published position |

The system presents each candidate's actual stated position. It does not decide which proposal is best.

If a candidate has not provided a position, display:

```text
No published position available.
```

The system must never infer or invent a political position.

## Why an Issue Is Displayed
Residents should be able to see why a concern appears.

```text
Flooding and Drainage
CRITICAL COMMUNITY CONCERN

Related complaints: 84
Resident supporters: 611
Related polls: 2
Affected areas: Purok 3, Purok 4
```

Or:

```text
Youth Employment
HIGH COMMUNITY INTEREST

Resident supporters: 782
Community poll ranking: #2
```

## Dynamic Comparison Topics
Community priorities can change. Comparison topics may update when new concerns become critical or gain substantial support, but changes should be controlled and auditable.

Possible controls include minimum participation thresholds, authorized review, fixed update intervals, and critical-concern overrides.

## Complete Platforms
Candidate profiles may still contain complete platforms across public safety, health, infrastructure, flood control, education, youth, senior citizens, livelihood, waste management, digital services, transparency, disaster preparedness, and other areas.

The comparison view, however, prioritizes current critical and popular community concerns.

## Candidate Questions
Residents can submit questions, especially questions connected to community concerns.

```text
Community Concern:
Recurring flooding in Purok 4

Question:
What specific actions will you take to reduce flooding in Purok 4?
```

Residents can support questions they also want answered. Similar questions can be merged so support is not fragmented.

```text
Resident Question
      |
Moderation / Duplicate Detection
      |
Public Question
      |
Resident Support
      |
Candidate Response
      |
Published Answer
```

## Candidate Sentiment
Optional sentiment features may measure opinions among participating verified residents during a defined period.

Examples include Favorable / Neutral / Unfavorable / Not Familiar, candidate preference polls, and issue-based sentiment.

Sentiment is **not** an official vote, election result, guaranteed representation of the whole barangay, or scientific election forecast unless scientifically valid methodology actually exists.

Results should show participant count and polling period.

Election-related polls require verified residency, one response per poll, server-side validation, rate limiting, bot protection, defined opening/closing times, and auditability. Administrators must not be able to silently alter totals.

## Open Comments
The initial implementation should avoid unrestricted candidate comment threads because of harassment, misinformation, defamation, spam, coordinated manipulation, and moderation complexity.

Prefer structured candidate profiles, comparisons, Q&A, community concern positions, and structured sentiment.

## Withdrawals
When an official candidate withdraws:
- Mark the candidate `WITHDRAWN`.
- Clearly display the withdrawal.
- Remove them from active candidate comparisons.
- Stop new candidate-preference responses for them where appropriate.
- Preserve relevant historical information.
- Audit when and why the status changed.

## Official Election Information
Official election administration information should remain visually separate from candidate/community content.

```text
OFFICIAL ELECTION INFORMATION
CANDIDATE INFORMATION
COMMUNITY QUESTIONS
COMMUNITY SENTIMENT
```

## Political Neutrality
The system may display verified candidates, backgrounds, complete platforms, community-driven comparisons, candidate answers, and clearly labeled sentiment.

It must not endorse candidates, recommend who residents should vote for, secretly promote a candidate, invent candidate positions, present sentiment as official results, or manipulate ordering for political advantage.

## Suggested Data
```text
Candidate:
id, full_name, position, photo, biography, education, experience,
candidate_statement, candidacy_status, verified_at, withdrawn_at,
created_at, updated_at

candidacy_status:
RUNNING | WITHDRAWN

CandidatePlatform:
id, candidate_id, topic, description, source, created_at, updated_at

CandidateConcernPosition:
id, candidate_id, community_concern_id, position_text, source, published_at

CandidateQuestion:
id, resident_id, community_concern_id, question, status,
support_count, created_at

CandidateQuestionSupport:
question_id, resident_id, created_at

CandidateResponse:
id, question_id, candidate_id, response, source, created_at

CandidateSentimentPoll:
id, question, status, opens_at, closes_at, created_at

CandidateSentimentResponse:
id, poll_id, candidate_id, resident_id, sentiment_value, created_at
```

## Integration
```text
Complaint Management
        |
Community Concerns
        ^
        |
Community Polls
        |
        v
Critical + Popular Concerns
        |
        v
Election Module
        |
        +--> Candidate Comparison
        +--> Candidate Questions
        +--> Issue-Based Sentiment
```

## Audit
Log candidate publication, profile/platform changes, withdrawals, concern positions, comparison-topic changes, sentiment poll lifecycle, and any result correction. Important records should identify actor, action, timestamp, reason where appropriate, previous value, and new value.

## Core Principles

### Only Official Candidates Are Shown
```text
Not officially verified as running
        =
Do not display as a candidate
```

Once verified, the public status is `RUNNING`; if the candidate later withdraws, it becomes `WITHDRAWN`.

### Residents Define Important Comparison Issues
Candidate comparison should answer:

> What are these candidates proposing for the problems residents are actually raising?

The comparison topics therefore come from critical and highly popular concerns surfaced through community polls, complaints, and engagement.

### Criticality and Popularity Are Different
A critical issue does not need the most votes to deserve comparison visibility.

```text
Issue A:
Public safety hazard
180 supporters
CRITICAL

Issue B:
Covered court renovation
850 supporters
POPULAR
```

Both may deserve visibility for different reasons.

## Complete Workflow
```text
COMMUNITY COMPLAINTS + COMMUNITY POLLS
                    |
                    v
           COMMUNITY CONCERNS
                    |
          +---------+---------+
          |                   |
          v                   v
       CRITICAL             POPULAR
       CONCERNS             CONCERNS
          |                   |
          +---------+---------+
                    |
                    v
       CANDIDATE COMPARISON TOPICS
                    |
                    v
           VERIFIED CANDIDATES
                    |
                    v
       Candidate Positions / Plans
                    |
                    v
        Neutral Comparison Display
                    |
          +---------+---------+
          |                   |
          v                   v
    Candidate Q&A       Community Sentiment
```

## Final Philosophy
Only people verified as officially running should appear as candidates. If one later withdraws, the system simply reflects that withdrawal rather than exposing unnecessary verification states.

Candidate comparison is grounded in the barangay's actual community concerns. Critical problems and the most popular issues raised through polls, complaints, and resident engagement become the major comparison topics.

```text
Residents Raise Problems
        |
Community Identifies Important Concerns
        |
Candidates Explain Their Positions
        |
Residents Compare Candidates
```

The system provides neutral information and structure. The resident makes the political decision.
