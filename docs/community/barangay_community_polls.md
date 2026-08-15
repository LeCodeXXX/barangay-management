# Barangay Management System — Community Polls and Consultation Module

## Overview
The Community Polls module gives residents a structured way to participate in barangay decision-making and surface important community concerns. It is designed to produce actionable community information rather than simple popularity metrics.

It should help determine what problems residents experience, which concerns affect the most people, which issues are critical, what improvements residents prioritize, and what topics should later appear in candidate comparisons.

## Poll Types
Supported formats can include Single Choice, Multiple Choice, Rating, Yes/No, and Priority Ranking.

Example:
```text
Which project should receive higher priority?

○ Drainage improvement
○ Street lighting
○ Covered court repair
○ Waste management
○ Community health program
```

## Eligibility and Integrity
Polls may be open to registered residents, verified residents, residents of an affected purok, specific age groups, or program participants.

Meaningful consultations should use server-side validation, one response per eligible resident, duplicate prevention, rate limiting, opening/closing timestamps, and audit logs.

The system may know that a resident voted without publicly revealing their individual response.

## Lifecycle
```text
DRAFT -> SCHEDULED -> OPEN -> CLOSED -> ARCHIVED
```

## Results
Results can show vote counts, percentages, rankings, participant counts, participation rates, and privacy-safe geographic distributions.

Percentages should always include participation context.

Poll results are consultation unless explicitly part of a legally/formally binding process. Budget, technical feasibility, urgency, regulations, and other constraints still affect final barangay decisions.

## Community Concerns
Polls should connect with concerns raised through complaints and resident engagement.

Important signals include:
- Community poll results
- Complaint upvotes/support
- Number of related complaints
- Number of affected residents
- Urgency
- Geographic concentration
- Official assessment
- Repeated reports over time

Popularity is only one signal.

## Critical vs Popular Concerns
Critical concerns may involve public safety, health risks, severe infrastructure problems, flooding/disaster risk, repeated incidents, or large community impact.

Popular concerns receive substantial resident support, repeated complaints, high poll rankings, or significant participation.

These are intentionally separate concepts:
```text
Critical but not highly popular
Popular but not critical
Both critical and popular
Neither
```

A critical concern should remain visible even when a less serious issue receives more votes.

## Concern Aggregation
Similar complaints should be grouped into a common concern where appropriate.

```text
Flooding complaint
Drainage overflow complaint
Heavy-rain flooding complaint
        |
        v
Community Concern:
Purok 4 Drainage and Flooding
```

This prevents resident support from being fragmented across duplicates.

## Complaint Integration
```text
Resident Complaint
       |
       v
Similarity / Duplicate Detection
       |
       v
Community Concern
       |
       +--> Resident Support / Upvotes
       +--> Related Complaints
       +--> Community Poll
       +--> Official Assessment
       |
       v
Priority / Criticality Evaluation
```

## Priority Context
The system should not implement `Most Upvotes = Highest Priority`.

Officials should instead see resident support, poll results, complaint frequency, affected residents, urgency, safety impact, geographic impact, and official assessment. These do not necessarily need to become one automated numerical score.

## Connection to Elections
Critical and most-popular community concerns become inputs to the Election and Candidate Information module.

Example:
```text
Top Community Concerns

1. Flooding and drainage
2. Public safety
3. Waste management
4. Youth employment
5. Health services
```

Candidate comparison then shows what each candidate proposes for these real community concerns.

```text
Resident Problems
      |
      v
Community Engagement
      |
      v
Critical + Popular Concerns
      |
      v
Candidate Comparison
```

## Follow-Through
After important consultations, officials should publish outcomes and subsequent status updates.

```text
Top Priority: Drainage Improvement — 47%
Barangay Response: Forwarded for technical and budget assessment.
Status: UNDER REVIEW
```

Residents should later see whether an issue was approved, rejected, deferred, or implemented.

## Suggested Data
```text
CommunityPoll:
id, creator_id, title, description, poll_type, status,
eligibility_rule, opens_at, closes_at, show_results, created_at

PollOption:
id, poll_id, label, display_order

PollResponse:
id, poll_id, resident_id, created_at

PollSelection:
response_id, option_id, rank_or_value

CommunityConcern:
id, title, description, category, criticality, status,
affected_area, created_at, updated_at

ConcernComplaint:
concern_id, complaint_id

ConcernPoll:
concern_id, poll_id

ConcernSupport:
concern_id, resident_id, created_at
```

## Core Principle
Community engagement should produce actionable community intelligence. The system tracks both critical concerns and popular concerns, allowing them to influence barangay planning, complaint prioritization, consultations, and election candidate comparisons.
