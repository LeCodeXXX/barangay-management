# Barangay Management System — Emergency Response Management

## 1. Overview

The Emergency Response Management feature is designed to help residents quickly report urgent incidents while allowing barangay officials to coordinate an appropriate response without relying on hard-coded responder assignments.

The main idea is that an emergency report should not simply send a notification to every barangay official. Instead, the system should determine which officials are relevant to the incident, which officials are currently near the emergency location, and how many responders are actually required.

An authorized administrator or dispatcher remains in control of the final response team.

The system therefore combines:

- Resident emergency reporting
- Location-aware emergency detection
- Configurable emergency responder groups
- Proximity-based official selection
- Dispatcher/admin-controlled responder assignment
- Configurable responder count
- Targeted notifications
- Response acknowledgement
- Live incident status tracking
- Anti-abuse and false-report protection
- Complete emergency activity logs

---

## 2. Main Objectives

The emergency feature should accomplish the following:

1. Allow residents to report emergencies as quickly as possible.
2. Immediately provide barangay officials with enough information to evaluate the incident.
3. Avoid notifying unrelated officials.
4. Prioritize officials who are physically close to the emergency.
5. Allow administrators to decide how many responders are needed.
6. Allow administrators to configure which officials or responder groups are eligible for particular emergency types.
7. Prevent the system from depending on hard-coded responder assignments.
8. Reduce prank, accidental, duplicate, and intentionally false reports.
9. Track whether officials have received, acknowledged, accepted, and responded to an incident.
10. Maintain an audit trail for accountability and later evaluation.

---

# 3. Emergency Report Flow

## 3.1 Resident Starts an Emergency Report

A resident opens the Emergency section of the application and selects an emergency category.

Example categories may include:

- Medical emergency
- Road accident
- Fire
- Crime in progress
- Violence or public disturbance
- Flooding
- Disaster-related emergency
- Missing or endangered person
- Infrastructure hazard
- Other emergency

Emergency categories should be configurable by barangay administrators rather than permanently defined only in the source code.

Each category may have its own:

- Required information
- Priority level
- Eligible responder groups
- Default recommended responder count
- Verification requirements
- Notification rules

---

## 3.2 Emergency Information

The report should collect only information that is useful during an emergency.

Possible information includes:

- Emergency type
- Short description
- Current location
- Optional photo or video evidence
- Number of people affected
- Whether someone is injured
- Whether the danger is still active
- Reporter identity
- Reporter contact information
- Timestamp

The system should automatically attach the resident's current GPS location when permission is available.

The resident should also be able to manually correct the location if GPS is inaccurate.

---

# 4. Emergency Location

Location is one of the most important parts of the emergency system because responder selection should consider physical proximity.

A report should contain:

```text
latitude
longitude
location_accuracy
formatted_address
barangay_zone_or_purok
reported_at
```

The system may obtain the location from:

- Phone GPS
- Browser geolocation
- A manually selected point on a map
- A saved household address as a fallback

The GPS accuracy value should also be stored when available so officials can determine whether the reported location is reliable.

---

# 5. Emergency Submission Protection

The emergency button should remain easy to access, but submitting a report should contain protections against accidental or immature use.

The goal is **not** to make emergency reporting difficult.

The goal is to introduce enough accountability that users understand that the feature is reserved for real emergencies.

## 5.1 Confirmation Step

Before the final submission, the application may show a short confirmation such as:

> You are about to submit an emergency report to barangay responders. False or intentionally misleading reports may result in account restrictions and further barangay action.

The confirmation should still be quick enough that it does not create a dangerous delay.

---

## 5.2 Authenticated Residents

Whenever possible, emergency reports should come from authenticated and verified resident accounts.

A verified resident account may be connected to:

- Resident profile
- Household
- Contact number
- Barangay residency record

This gives officials additional confidence in the report and creates accountability.

Emergency access should still be designed carefully so authentication failures do not unnecessarily prevent a genuine emergency from being reported.

---

## 5.3 Rate Limiting

The system should prevent one account or device from repeatedly submitting emergency reports within an unreasonable amount of time.

Example:

```text
Resident submits emergency
        |
        v
Check active/recent emergency reports
        |
        +---- Suspicious repeated submissions ----> Additional confirmation / restriction
        |
        +---- Normal submission ------------------> Continue
```

Rate limiting should not automatically block every repeated report because multiple emergencies can genuinely occur.

Instead, the system should consider:

- Number of reports
- Time between reports
- Whether previous incidents remain active
- Similarity of locations
- Similarity of descriptions
- Previous false-report history

---

# 6. Duplicate Emergency Detection

Multiple residents may report the same accident, fire, flood, or other event.

The system should attempt to detect possible duplicates using factors such as:

- Emergency category
- Distance between reports
- Time difference
- Similar descriptions

For example:

```text
Report A
Accident
10:21 PM
Location X

Report B
Accident
10:23 PM
35 meters from Location X
```

Instead of automatically creating two completely separate incidents, the system can flag Report B as a **possible duplicate**.

A dispatcher can then:

- Merge the report into the existing incident
- Keep it separate
- Use it as additional evidence or confirmation

Multiple independent reports may also increase confidence that an emergency is genuine.

---

# 7. Emergency Incident Creation

A resident submission is a **report**.

Once the system or an authorized official accepts it for response, it becomes an **incident**.

This distinction is useful because several reports may belong to one real-world incident.

Example:

```text
Resident Report #101
Resident Report #102
Resident Report #103
          |
          v
Emergency Incident #24
```

An incident becomes the main object used for dispatching and tracking responders.

---

# 8. Emergency Priority

Each incident should have a priority level.

Example:

| Priority | Meaning |
|---|---|
| Critical | Immediate danger to life |
| High | Serious incident requiring rapid response |
| Medium | Urgent but currently controlled |
| Low | Requires attention but not immediate dispatch |

Priority can initially be suggested based on the emergency category and answers provided by the resident.

However, authorized officials should be able to modify the priority after reviewing the report.

---

# 9. Configurable Responder Groups

Officials should **not** be hard-coded into emergency categories.

Instead, the system should allow administrators to configure responder groups.

Examples:

```text
Medical Response Team
Disaster Response Team
Peace and Order Team
Traffic Response Team
Fire Response Team
General Emergency Team
```

Officials can belong to one or more groups.

Example:

```text
Official A
- Medical Response Team
- Disaster Response Team

Official B
- Peace and Order Team

Official C
- Traffic Response Team
- Disaster Response Team
```

This makes the system adaptable when officials, duties, or barangay organizational structures change.

---

# 10. Emergency Category Rules

Each emergency category may contain configurable dispatch rules.

Example:

```yaml
Emergency Type: Road Accident

Eligible Responder Groups:
  - Traffic Response Team
  - Medical Response Team

Default Recommended Responders: 3

Priority: High

Require Location: Yes

Allow Nearby Official Recommendation: Yes
```

Another example:

```yaml
Emergency Type: Fire

Eligible Responder Groups:
  - Disaster Response Team
  - Fire Response Team

Default Recommended Responders: 5

Priority: Critical
```

These rules are configuration data managed through the administration interface.

They should not require changing application source code every time assignments change.

---

# 11. Responder Availability

An official should have an availability state.

Possible states include:

```text
AVAILABLE
BUSY
RESPONDING
OFF_DUTY
UNAVAILABLE
```

Only officials who are appropriate for the incident should normally appear in the recommended responder list.

For example, the system should avoid recommending:

- An off-duty official
- An official already responding to another critical incident
- An official who is outside the configured response area
- An official who is not assigned to an eligible responder group

---

# 12. Proximity-Based Responder Selection

One of the major principles of the emergency feature is:

> The system should notify relevant officials who are actually close enough to respond rather than automatically notifying every official assigned to the emergency category.

The system can calculate the distance between:

```text
Emergency location
        and
Current/last known official location
```

Officials are then ranked based on factors such as:

1. Eligibility for the emergency type
2. Availability
3. Distance from the incident
4. Current workload
5. Response role
6. Other barangay-defined dispatch rules

Conceptually:

```text
Emergency Incident
        |
        v
Get eligible responder groups
        |
        v
Get officials in those groups
        |
        v
Remove unavailable officials
        |
        v
Calculate distance to emergency
        |
        v
Rank eligible officials
        |
        v
Show recommendations to dispatcher
```

---

# 13. Official Location Privacy

Location tracking for barangay officials should be purpose-limited.

The system should not expose an official's precise location to ordinary residents.

Location information should only be accessible to authorized dispatchers or administrators when necessary for emergency response.

Possible privacy controls include:

- Location tracking only while on duty
- Location tracking only when the official marks themselves available
- Limited location history retention
- Role-based access to precise coordinates
- Audit logs when official location information is viewed

---

# 14. Dispatcher/Admin Assignment

The system should **recommend**, but an authorized dispatcher or administrator should control the final assignment.

The dispatcher sees an incident dashboard containing:

```text
Incident:
Road Accident

Priority:
Critical

Location:
Purok 4

Recommended Responders:
1. Official A — 230 m away — Available
2. Official D — 410 m away — Available
3. Official B — 620 m away — Available
4. Official F — 1.1 km away — Available
```

The dispatcher may then select which officials should respond.

This prevents the application from blindly dispatching officials using only an algorithm.

---

# 15. Configurable Number of Responders

Different emergencies require different numbers of responders.

The system should therefore allow the dispatcher or authorized administrator to specify:

```text
Required Responders: 3
```

The category configuration may provide a recommended default, but it should remain adjustable.

Example:

```text
Road Accident
Recommended: 3

Dispatcher determines multiple injured residents are present.

Required responders changed to: 5
```

This creates a flexible response model instead of permanently assigning a fixed number of officials.

---

# 16. Targeted Emergency Notification

Only selected or relevant officials should receive the actionable emergency notification.

The notification may include:

- Emergency type
- Priority
- Location
- Distance from official
- Short description
- Number of responders requested
- Time reported
- Navigation/map button
- Accept/decline response action

Example:

```text
CRITICAL EMERGENCY

Road Accident
Purok 4
Approx. 350 meters from your location

3 responders requested.

[ACCEPT RESPONSE]
[UNAVAILABLE]
[VIEW INCIDENT]
```

---

# 17. Notification Escalation

A notification does not guarantee that an official will actually respond.

Therefore, the system should track acknowledgement.

Example flow:

```text
Notification Sent
      |
      v
Waiting for Response
      |
      +---- ACCEPT ----> Official Assigned
      |
      +---- DECLINE ---> Find another official
      |
      +---- TIMEOUT ---> Escalate / notify next candidate
```

If too few officials accept the request, the system should recommend or notify additional eligible officials.

Example:

```text
Required responders: 4
Accepted responders: 2

System recommends 2 additional nearby officials.
```

The dispatcher can then approve additional assignments.

---

# 18. Responder States Per Incident

Each responder assignment may have its own status.

Example states:

```text
NOTIFIED
ACKNOWLEDGED
ACCEPTED
DECLINED
EN_ROUTE
ARRIVED
COMPLETED
CANCELLED
```

This gives dispatchers a live view of the response.

Example:

```text
Official A — ARRIVED
Official B — EN_ROUTE
Official C — ACCEPTED
Official D — NOTIFIED
```

---

# 19. Incident Status

The incident itself should also have a lifecycle.

Recommended statuses:

```text
REPORTED
UNDER_REVIEW
VERIFIED
DISPATCHING
RESPONDERS_EN_ROUTE
RESPONDERS_ON_SCENE
RESOLVED
CANCELLED
FALSE_REPORT
DUPLICATE
```

Example lifecycle:

```text
REPORTED
   |
UNDER_REVIEW
   |
VERIFIED
   |
DISPATCHING
   |
RESPONDERS_EN_ROUTE
   |
RESPONDERS_ON_SCENE
   |
RESOLVED
```

---

# 20. Emergency Command Dashboard

Authorized personnel should have an emergency dashboard showing active incidents.

Example:

| Incident | Type | Priority | Location | Responders | Status |
|---|---|---|---|---:|---|
| #24 | Accident | Critical | Purok 4 | 3/4 | En Route |
| #25 | Flooding | High | Purok 2 | 4/4 | On Scene |
| #26 | Disturbance | High | Purok 7 | 2/2 | Dispatching |

The dashboard should prioritize critical incidents and incidents that still lack enough responders.

---

# 21. Map-Based Emergency Dashboard

A map view can make emergency coordination significantly easier.

The dispatcher may see:

```text
[Emergency Marker]

        Official A
           ↓

Official C     Emergency     Official B

                Official D
```

The map may display:

- Active emergency incidents
- Available responders
- Assigned responders
- Responders en route
- Barangay zones or puroks
- Approximate responder distance

Only authorized personnel should have access to this information.

---

# 22. Emergency Evidence

Residents may optionally attach evidence such as:

- Photo
- Short video
- Audio
- Description

Evidence can help dispatchers verify what happened before responders arrive.

However, evidence should never be mandatory when requiring it would delay an urgent report.

Uploads should also have:

- File size limits
- Allowed file types
- Malware/security validation
- Access control

---

# 23. False Emergency Reports

False reports must be handled carefully.

A report should not automatically be classified as fake simply because officials could not immediately verify it.

Authorized officials may classify incidents after investigation.

Possible outcomes:

```text
VALID
UNCONFIRMED
ACCIDENTAL
DUPLICATE
FALSE_REPORT
MALICIOUS_FALSE_REPORT
```

The system should preserve evidence and activity logs before imposing account restrictions.

---

# 24. Resident Trust / Abuse History

The system may maintain an internal emergency-report history for abuse prevention.

Examples of useful information:

- Previous valid emergency reports
- Previous accidental emergency reports
- Confirmed malicious false reports
- Current reporting restrictions
- Verification status

This information should be used carefully and should not prevent a resident from reporting a genuine life-threatening emergency solely because of an earlier mistake.

---

# 25. Possible Anti-Abuse Actions

Depending on barangay policy, confirmed malicious abuse may result in:

1. Warning
2. Temporary emergency-report restriction
3. Requirement for additional verification
4. Manual review of future reports
5. Administrative action
6. Referral to appropriate authorities when required

The software itself should record what happened rather than automatically making legal conclusions.

---

# 26. Emergency Audit Trail

Every important action should be logged.

Example events:

```text
22:14:03 Resident submitted emergency report
22:14:05 System detected location
22:14:06 Incident created
22:14:10 Dispatcher opened incident
22:14:18 Priority changed to Critical
22:14:25 Official A notified
22:14:25 Official B notified
22:14:26 Official C notified
22:14:39 Official A accepted
22:14:42 Official B accepted
22:15:01 Official C accepted
22:16:21 Official A marked En Route
22:19:46 Official A arrived
22:35:11 Incident resolved
```

Audit records are important for:

- Accountability
- Complaint investigation
- Response-time analysis
- Security investigations
- System improvement

---

# 27. Response Time Analytics

Because emergency response time is important, the system should store timestamps for major stages.

Possible metrics include:

```text
Report-to-review time

Report-to-dispatch time

Notification-to-acceptance time

Acceptance-to-arrival time

Total report-to-arrival time

Total incident duration
```

Example:

```text
Reported: 10:10:00 PM
Dispatched: 10:11:20 PM
Responder accepted: 10:11:48 PM
Responder arrived: 10:17:02 PM

Report-to-arrival:
7 minutes 2 seconds
```

These metrics can later help barangay administrators determine:

- Which areas experience slower response
- Which emergency types require more resources
- Whether more responders are needed during certain hours
- Whether dispatch rules need adjustment

---

# 28. Suggested Core Data Model

A possible data structure is shown below.

## EmergencyReport

```text
id
resident_id
category_id
description
latitude
longitude
location_accuracy
address
created_at
verification_status
possible_duplicate_incident_id
```

## EmergencyIncident

```text
id
category_id
priority
latitude
longitude
address
status
required_responder_count
created_at
verified_at
resolved_at
dispatcher_id
```

## EmergencyCategory

```text
id
name
description
default_priority
recommended_responder_count
is_active
```

## ResponderGroup

```text
id
name
description
```

## EmergencyCategoryResponderGroup

```text
category_id
responder_group_id
```

## OfficialResponderGroup

```text
official_id
responder_group_id
```

## OfficialAvailability

```text
official_id
status
latitude
longitude
location_updated_at
on_duty
```

## IncidentResponder

```text
id
incident_id
official_id
status
notified_at
accepted_at
en_route_at
arrived_at
completed_at
```

## EmergencyAuditLog

```text
id
incident_id
actor_id
actor_type
event_type
metadata
created_at
```

---

# 29. Suggested Service Responsibilities

If the Barangay Management System later uses microservices, emergency handling can eventually be separated into logical services.

A possible architecture is:

```text
Resident Application
        |
        v
API Gateway
        |
        v
Emergency Service
        |
        +--------> Resident Service
        |
        +--------> Official / Personnel Service
        |
        +--------> Location / Proximity Service
        |
        +--------> Notification Service
        |
        +--------> Audit / Analytics
```

However, these boundaries do not necessarily need to become separate deployable microservices immediately.

For a personal project, they can initially remain well-separated modules inside the backend and be extracted later if the system grows.

---

# 30. Emergency Service

The Emergency Service would be responsible for:

- Emergency report creation
- Emergency validation
- Incident creation
- Priority management
- Incident lifecycle
- Responder requirements
- Responder assignment
- Duplicate incident handling

---

# 31. Location / Proximity Logic

The location component is responsible for:

- Storing emergency coordinates
- Receiving official availability locations
- Calculating responder distance
- Filtering officials by configured response radius
- Ranking nearby officials

A future implementation can use geospatial database functionality such as PostGIS if PostgreSQL is used.

---

# 32. Notification Service

The notification component would handle:

- Emergency push notifications
- Responder assignment notifications
- Escalation notifications
- Dispatcher alerts
- Incident update notifications
- Notification delivery status

Possible channels may eventually include:

- In-app notifications
- Push notifications
- SMS fallback
- Other communication channels supported by the barangay

Critical response should not depend solely on users manually opening the application.

---

# 33. Role-Based Access

Suggested permissions:

## Resident

Can:

- Submit emergency reports
- View their submitted report
- Provide additional information
- See safe status updates

Cannot:

- View officials' precise locations
- Assign responders
- Change emergency priority
- Access other residents' private reports

## Responder / Official

Can:

- Receive assigned emergency alerts
- Accept or decline assignment
- Mark en route
- Mark arrived
- Add response notes
- Complete assigned response duties

## Dispatcher

Can:

- Review incidents
- View nearby eligible officials
- Set required responder count
- Assign responders
- Escalate incidents
- Change operational status

## Administrator

Can:

- Configure emergency categories
- Configure responder groups
- Assign officials to responder groups
- Configure dispatch rules
- Review emergency logs
- Review abuse history
- Manage permissions

---

# 34. Key Design Principle: Configuration Over Hard Coding

A central design decision for the emergency feature is that the relationship between emergencies and officials should be configurable.

Avoid designs such as:

```python
if emergency_type == "fire":
    notify(captain)
    notify(tanod_1)
    notify(tanod_2)
```

Instead, use configuration stored in the database:

```text
Emergency Category
      |
      v
Eligible Responder Groups
      |
      v
Currently Eligible Officials
      |
      v
Nearby Officials
      |
      v
Dispatcher Assignment
```

This allows the barangay to change personnel assignments without requiring a software update.

---

# 35. Key Design Principle: Recommendation, Not Blind Automation

The application should assist officials but should not completely replace operational judgment.

The system is responsible for:

- Finding eligible officials
- Calculating proximity
- Showing availability
- Recommending responders
- Tracking the required number of responders
- Sending notifications
- Escalating unanswered assignments

The dispatcher remains responsible for:

- Determining the actual response team
- Increasing or reducing responder count
- Handling unusual situations
- Reassigning officials
- Escalating an emergency

---

# 36. Key Design Principle: Response Speed Without Sacrificing Security

Emergency reporting has two competing requirements:

```text
FAST ACCESS
    vs.
ABUSE PREVENTION
```

The design should not solve abuse by adding excessive steps that make genuine emergencies difficult to report.

Instead, the system should rely on:

- Verified resident accounts
- Quick confirmation
- Rate limiting
- Duplicate detection
- Audit logs
- Evidence
- Report history
- Manual investigation
- Account-level consequences for confirmed abuse

This keeps the reporting flow fast while still providing accountability.

---

# 37. Complete Conceptual Workflow

```text
RESIDENT
   |
   v
Select Emergency Type
   |
   v
Provide Essential Information
   |
   v
Capture Emergency Location
   |
   v
Confirm Emergency Submission
   |
   v
Create Emergency Report
   |
   v
Anti-Abuse + Duplicate Checks
   |
   v
Create / Attach to Incident
   |
   v
Determine Priority
   |
   v
Load Category Dispatch Rules
   |
   v
Find Eligible Responder Groups
   |
   v
Find Available Officials
   |
   v
Calculate Distance from Incident
   |
   v
Rank Nearby Eligible Officials
   |
   v
DISPATCHER REVIEWS RECOMMENDATIONS
   |
   +---- Set Required Responder Count
   |
   +---- Select Officials
   |
   v
Send Targeted Emergency Alerts
   |
   v
Officials Accept / Decline
   |
   +---- Not Enough Accepted
   |          |
   |          v
   |    Recommend / Notify Additional Officials
   |
   v
Responders Mark EN_ROUTE
   |
   v
Responders ARRIVE
   |
   v
Emergency Handled
   |
   v
Incident RESOLVED
   |
   v
Audit + Response-Time Analytics
```

---

# 38. Final Emergency Feature Philosophy

The Emergency Response Management feature is not intended to be only an emergency button.

It is intended to function as a lightweight **barangay emergency dispatch and coordination system**.

Its core principles are:

- Residents can quickly request help.
- Reports remain accountable and resistant to abuse.
- Emergency categories and responder assignments are configurable.
- Officials are not unnecessarily notified.
- Responders are selected based on role, availability, and proximity.
- Dispatchers control how many people respond.
- Dispatchers control the final responder assignment.
- Officials acknowledge and update their response status.
- The system knows whether enough responders are actually on the way.
- Every important action is recorded.
- Response-time data can later be used to improve barangay operations.

This approach allows the emergency module to grow from a simple reporting feature into one of the central operational components of the Barangay Management System.
