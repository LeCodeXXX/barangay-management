# Community Programs & Events Module

## Barangay Management System

## 1. Module Overview

The **Community Programs & Events Module** manages social, recreational, educational, cultural, sports, and community activities organized by the barangay.

This module is intentionally separate from the Financial Assistance Module.

Financial Assistance focuses on:

- Beneficiary eligibility
- Assistance approval
- Financial release
- Public-resource tracking

Community Programs & Events focuses on:

- Event information
- Participation
- Registration
- Schedules
- Attendance
- Team or participant management
- Public updates
- Results
- Community engagement

The goal is not to automate every activity inside a barangay event. Some processes are better handled manually.

For example, the system does **not** need to calculate judging scores for pageants, singing contests, fashion events, or similar activities unless there is a future operational reason to do so.

Instead, the module should automate only the parts that reduce administrative work or provide useful information to residents.

> **Automate what improves organization, participation, transparency, and public updates — not every activity simply because it can be digitized.**

---

# 2. Main Objectives

The Community Programs & Events Module should:

1. Allow authorized barangay personnel to create and publish community programs.
2. Allow residents to discover upcoming programs and events.
3. Support resident registration when needed.
4. Allow staff to register participants manually or onsite.
5. Support participant limits and registration periods.
6. Support team-based events when required.
7. Publish schedules and important event updates.
8. Notify registered participants about changes and reminders.
9. Allow final results or winners to be published manually.
10. Support advanced tracking for leagues and tournaments where ongoing results matter.
11. Maintain an event history.
12. Provide participation analytics to authorized officials.
13. Use role-based access so event organizers do not need full system administration access.

---

# 3. Supported Program Categories

The system should support configurable program categories rather than creating separate modules for every barangay activity.

Examples include:

- Sports Programs
- Leagues and Tournaments
- Pageants
- Singing Competitions
- Fashion Events
- Talent Competitions
- Youth Programs
- Seminars
- Workshops
- Clean-Up Drives
- Community Celebrations
- Health and Wellness Activities
- Fitness Programs
- Holiday Events
- Cultural Events
- Educational Activities
- Volunteer Activities
- Other Barangay Programs

A basic classification may look like:

```text
PROGRAM CATEGORY

SPORTS
CONTEST
SEMINAR
COMMUNITY ACTIVITY
CELEBRATION
HEALTH / WELLNESS
YOUTH PROGRAM
CULTURAL EVENT
OTHER
```

The category helps organize programs but should not automatically force a complicated workflow.

---

# 4. Program Support Levels

The module should distinguish between **Simple Programs** and **Trackable Competitive Programs**.

## 4.1 Simple Programs

These programs primarily need information, participants, schedules, and updates.

Examples:

- Pageants
- Singing contests
- Fashion shows
- Seminars
- Clean-up drives
- Community celebrations
- Zumba sessions
- Workshops
- Youth events
- Talent programs

Recommended capabilities:

```text
Program Information
Registration
Participant List
Schedule
Venue
Announcements
Notifications
Attendance (optional)
Final Results / Winners
Program History
```

The actual competition or activity may happen entirely offline.

For example, a pageant may use the system to publish:

```text
Barangay Pageant 2026

Date:
September 10, 2026

Venue:
Barangay Covered Court

Contestants:
18

Registration:
Closed

Final Results:
Champion: Maria Santos
1st Runner-Up: Carla Reyes
2nd Runner-Up: Ana Cruz
```

The system does not need to calculate judge scores.

---

## 4.2 Trackable Competitive Programs

Some programs benefit significantly from ongoing digital updates.

Examples:

- Basketball leagues
- Volleyball leagues
- Chess tournaments
- Esports tournaments
- Inter-purok competitions
- Other structured leagues

These programs may enable:

```text
Teams / Competitors
Rosters
Fixtures
Schedules
Scores
Match Results
Standings
Tournament Progress
Playoffs
Final Results
```

This tracking is useful because residents may repeatedly check the application for current standings, schedules, and results.

---

# 5. Program Creation

Authorized users can create a new community program.

Example:

```text
CREATE PROGRAM

Program Name:
Inter-Purok Basketball League 2026

Category:
Sports

Description:
Annual inter-purok basketball league.

Registration Required:
Yes

Registration Period:
August 15–22

Program Period:
August 30 – September 20

Venue:
Barangay Covered Court

Maximum Teams:
12

Enable Competition Tracking:
Yes
```

For a simpler event:

```text
CREATE PROGRAM

Program Name:
Barangay Singing Contest

Category:
Contest

Registration Required:
Yes

Participant Limit:
20

Enable Competition Tracking:
No
```

This keeps program creation flexible without creating separate software flows for every event type.

---

# 6. Program Statuses

Recommended program statuses:

```text
DRAFT
    ↓
PUBLISHED
    ↓
REGISTRATION OPEN
    ↓
REGISTRATION CLOSED
    ↓
ONGOING
    ↓
COMPLETED
```

Alternative statuses:

- **CANCELLED**
- **POSTPONED**
- **SUSPENDED**

## Status Meaning

### DRAFT

The program exists internally but is not yet visible to residents.

### PUBLISHED

Program information is publicly available.

### REGISTRATION OPEN

Participants may register.

### REGISTRATION CLOSED

Registration is no longer accepting participants.

### ONGOING

The event or program is currently taking place.

### COMPLETED

The program has ended and may display final results, attendance, or summary information.

### POSTPONED

The event has been moved to a future date.

### CANCELLED

The program will no longer proceed.

---

# 7. Resident / Citizen Experience

The resident-facing side should focus on discovering and participating in community activities.

Residents can:

- Browse upcoming programs.
- View program details.
- View schedules.
- View venue information.
- View registration requirements.
- Register online when enabled.
- View their registration status.
- Join or create teams where allowed.
- View league teams and rosters where public.
- View fixtures and match schedules.
- View scores and standings for trackable competitions.
- Receive reminders and program updates.
- View final results or winners.
- View completed programs.

Example:

```text
UPCOMING PROGRAMS

🏀 Inter-Purok Basketball League
Registration Open

🎤 Barangay Singing Contest
Registration Open

🌱 Community Clean-Up Drive
August 24

🎉 Barangay Foundation Celebration
September 3
```

---

# 8. Registration

Registration should be optional per program.

A program may support:

- Online resident registration
- Staff-assisted registration
- Onsite registration
- Team registration
- No registration at all

Unlike Financial Assistance, online registration may be allowed as a normal convenience feature because these are generally community and social programs rather than essential public assistance.

However, staff should still be able to register residents manually.

```text
Resident Registration
        ↓
Online
   OR
Barangay Staff Registration
        ↓
Participant Record
```

This provides accessibility without requiring every participant to use the application.

---

# 9. Participant Capacity

Programs may define a participant limit.

Example:

```text
Community Zumba Event

Capacity:
100 participants

Registered:
86

Remaining:
14
```

For teams:

```text
Inter-Purok Basketball League

Maximum Teams:
12

Registered Teams:
12

Registration:
CLOSED
```

The system may automatically stop accepting new registrations when capacity is reached.

Authorized staff may still have an override permission for exceptional administrative cases.

---

# 10. Participant Verification

Programs may optionally define participation conditions.

Examples:

- Must be a barangay resident.
- Must belong to a specific age group.
- Must belong to a specific purok.
- Must not already be registered on another team.
- Must meet program-specific requirements.

People Records may assist with validation.

Example:

```text
Participant:
Juan Dela Cruz

Barangay Resident: ✓
Age: 21 ✓
Registered on another team: No ✓
```

The module should not require People Records verification for every public event.

Some activities may allow guests or non-residents depending on barangay policy.

---

# 11. Simple Event Flow

Typical flow for a simple program:

```text
Authorized User Creates Program
        ↓
Program Reviewed / Published
        ↓
Announcement Released
        ↓
Registration Opens (if required)
        ↓
Residents Register
        ↓
Registration Closes
        ↓
Event Schedule Confirmed
        ↓
Participants Receive Reminder
        ↓
Event Happens
        ↓
Attendance Recorded (optional)
        ↓
Final Results / Winners Entered Manually
        ↓
Program Marked Completed
```

Example programs:

- Singing contest
- Pageant
- Fashion event
- Seminar
- Clean-up drive
- Community celebration

---

# 12. League / Tournament Flow

Trackable competitive programs may have a deeper workflow.

```text
League Created
        ↓
Registration Opens
        ↓
Teams Register
        ↓
Team Rosters Finalized
        ↓
Registration Closes
        ↓
Fixtures / Schedule Created
        ↓
League Begins
        ↓
Match Played
        ↓
Authorized User Records Result
        ↓
Standings Updated
        ↓
Next Matches
        ↓
Playoffs / Finals
        ↓
Champion / Final Results
        ↓
League Completed
```

This is one of the areas where ongoing system updates provide real value to residents.

---

# 13. Team Management

Team-based programs may enable team management.

Example:

```text
TEAM PUROK 3

Team Captain:
Juan Santos

Players:
1. Juan Santos
2. Mark Reyes
3. Pedro Cruz
4. Carlo Lim
5. Miguel Garcia
```

Possible team features:

- Team name
- Team captain
- Team roster
- Purok or zone
- Registration status
- Maximum roster size
- Player verification
- Team logo or image where appropriate
- Competition status

The system may prevent a resident from joining multiple teams in the same league when the program rules prohibit it.

---

# 14. League Fixtures and Match Results

For trackable leagues:

```text
AUGUST 20

7:00 PM
Purok 1 vs Purok 3
Barangay Covered Court

8:30 PM
Purok 2 vs Purok 4
Barangay Covered Court
```

After a match:

```text
FINAL

Purok 1   82
Purok 3   76
```

An authorized organizer or result recorder enters the final result.

The system may then update standings automatically.

---

# 15. Standings

For leagues, standings may be shown publicly.

Example:

```text
TEAM        W    L

Purok 1     4    1
Purok 3     3    2
Purok 4     2    3
Purok 2     1    4
```

Depending on the sport, optional statistics may be added later.

The initial implementation should remain simple and should not attempt to recreate full professional sports-management software.

---

# 16. Contest Results

For pageants, singing contests, fashion events, or similar competitions, final results should normally be entered manually.

Example:

```text
BARANGAY SINGING CONTEST 2026

Champion:
Maria Santos

1st Runner-Up:
Juan Reyes

2nd Runner-Up:
Carla Cruz
```

The module should not initially include:

- Judge score computation
- Automated ranking
- Rating systems
- Public popularity scoring
- Automated winner determination

Those activities can remain outside the application.

The system's responsibility is to publish the official result after authorized personnel enters it.

---

# 17. Attendance

Attendance should be optional.

Programs that may benefit from attendance include:

- Seminars
- Workshops
- Clean-up drives
- Health activities
- Youth programs
- Volunteer programs

Possible attendance methods:

- Manual staff check-in
- Participant list
- QR check-in in a future version

Attendance does not need to be enabled for programs where it adds little value.

---

# 18. Announcements and Public Updates

Programs should integrate closely with the Announcements capability.

Example:

```text
PROGRAM UPDATE

Inter-Purok Basketball League

Tonight's Purok 2 vs Purok 4 game
has been moved to 8:00 PM due to rain.
```

Program organizers may publish:

- Registration announcements
- Schedule changes
- Venue changes
- Participant reminders
- Match updates
- Cancellation notices
- Final results

---

# 19. Notifications

Registered residents may receive notifications for relevant program changes.

Examples:

### Registration Confirmation

```text
Registration Confirmed

You are registered for the
Barangay Clean-Up Drive.

Date:
August 24

Meeting Point:
Barangay Hall
```

### Schedule Reminder

```text
Program Reminder

The Inter-Purok Basketball League
opens tomorrow at 7:00 PM.
```

### Schedule Change

```text
Schedule Updated

Purok 1 vs Purok 3 has been moved
from 7:00 PM to 8:00 PM.
```

### Result Update

```text
Match Result

Purok 1 defeated Purok 3
82–76.
```

Residents should only receive notifications relevant to programs they follow or participate in, unless an update is intended for the whole barangay.

---

# 20. User Roles and Capabilities

## 20.1 Citizen / Resident

Residents can:

- View published programs.
- Search or browse events.
- View program descriptions.
- View registration periods.
- Register when online registration is enabled.
- View personal registration status.
- Join teams where permitted.
- View schedules.
- View program updates.
- View league standings.
- View scores and match results.
- View final event results.
- Receive notifications.
- View completed programs.

Residents cannot:

- Create official barangay programs.
- Modify official schedules.
- Enter match results.
- Publish winners.
- Edit other participants.
- Change program capacity.

---

## 20.2 Barangay Staff / Admin

Authorized staff may:

- Create draft programs.
- Edit program information.
- Open or close registration.
- Register residents manually.
- Manage participant lists.
- Verify participants where required.
- Manage event capacity.
- Update schedules.
- Record attendance.
- Enter final results when authorized.
- Assist residents with registration.
- Manage basic event information.

Access should be permission-based.

Not every admin or staff user needs access to every program.

---

## 20.3 Barangay Officials

Authorized officials may:

- Create or approve programs.
- Assign event organizers.
- Publish programs.
- Review participation.
- Monitor program progress.
- Review final results.
- View analytics.
- Cancel or postpone programs when authorized.
- Oversee programs assigned to their committee or responsibility.

Different officials may have different permissions.

---

## 20.4 Event Organizer

An **Event Organizer** should be treated as a program-specific role or permission assignment rather than a full system administrator.

Example:

```text
Program:
Inter-Purok Basketball League

Organizer:
Kagawad Reyes

Permissions:
✓ Manage participants
✓ Manage teams
✓ Update schedules
✓ Record match results
✓ Publish program updates

No Access:
✗ Financial Assistance
✗ Blotter Records
✗ Resident Record Administration
```

This allows a barangay official or authorized staff member to manage one event without receiving unrelated administrative privileges.

---

## 20.5 Referee / Result Recorder

For leagues or tournaments, the barangay may assign a limited role to record results.

Possible permissions:

```text
VIEW_ASSIGNED_MATCHES
RECORD_MATCH_RESULT
EDIT_UNCONFIRMED_RESULT
VIEW_TEAM_ROSTERS
```

This role should not automatically allow the user to:

- Create programs
- Modify residents
- Change registration rules
- Access unrelated modules

This role is optional and only needed for trackable competitions.

---

# 21. Suggested Permissions

Possible RBAC permissions include:

```text
VIEW_PROGRAMS
CREATE_PROGRAM
EDIT_PROGRAM
PUBLISH_PROGRAM
CANCEL_PROGRAM
POSTPONE_PROGRAM

OPEN_REGISTRATION
CLOSE_REGISTRATION
REGISTER_PARTICIPANT
REMOVE_PARTICIPANT
VIEW_PARTICIPANTS

MANAGE_TEAMS
MANAGE_ROSTERS

MANAGE_PROGRAM_SCHEDULE
RECORD_ATTENDANCE

RECORD_MATCH_RESULT
EDIT_MATCH_RESULT
MANAGE_STANDINGS

PUBLISH_PROGRAM_UPDATE
PUBLISH_FINAL_RESULT

ASSIGN_EVENT_ORGANIZER
VIEW_PROGRAM_ANALYTICS
VIEW_PROGRAM_AUDIT_LOG
```

Permissions should be assigned based on role and program responsibility.

---

# 22. Event History

Completed programs should remain accessible as historical records.

Example:

```text
COMPLETED PROGRAMS

Inter-Purok Basketball League 2026
Champion: Purok 1
Teams: 10
Completed: September 20

Barangay Singing Contest 2026
Champion: Maria Santos
Participants: 18
Completed: September 10

Community Clean-Up Drive
Participants: 124
Completed: August 24
```

Historical records can help the barangay:

- Review previous activities
- Avoid schedule conflicts
- Understand participation patterns
- Plan recurring programs
- Show past community engagement

---

# 23. Program Analytics

Authorized officials may view aggregated statistics.

Examples:

```text
Programs This Year:
24

Total Registrations:
1,842

Average Attendance:
76%

Most Participated Programs:
1. Basketball League
2. Christmas Program
3. Community Clean-Up Drive
```

Additional useful analytics:

- Programs by category
- Participants per event
- Registration versus attendance
- Most active age groups
- Most active puroks where appropriate
- Number of cancelled/postponed programs
- Sports participation
- Repeat participants
- Program popularity over time

Analytics should remain secondary to the operational purpose of the module.

---

# 24. Audit Trail

Important administrative changes should be recorded.

Example:

```text
Inter-Purok Basketball League 2026

Aug 10, 09:14
Program created
by Staff A

Aug 12, 10:30
Program published
by Official B

Aug 20, 16:45
Match schedule updated
by Organizer C

Aug 21, 21:15
Purok 1 vs Purok 3 result recorded
82–76
by Result Recorder D
```

Audit records may track:

- Program creation
- Program editing
- Registration opening/closing
- Participant changes
- Team changes
- Schedule changes
- Result changes
- Cancellation or postponement
- Final result publication

This helps prevent silent or unauthorized changes.

---

# 25. Connected Modules and Shared Capabilities

## 25.1 People Records

**Connection: Important**

People Records may be used to:

- Verify resident participants.
- Pull resident names and basic information.
- Check age requirements.
- Check barangay residency.
- Prevent duplicate registrations.
- Prevent joining multiple teams where prohibited.

Flow:

```text
People Records
      ↓
Resident Identity
      ↓
Program Registration
```

Not every program requires resident verification.

---

## 25.2 Announcements

**Connection: Critical**

Announcements are used to publish:

- New programs
- Registration openings
- Schedules
- Venue information
- Changes
- Cancellations
- Final results

Flow:

```text
Program Created
      ↓
Published
      ↓
Announcement
      ↓
Residents Discover Program
```

---

## 25.3 Notifications

**Connection: Important**

Notifications may be sent for:

- Registration confirmation
- Registration deadlines
- Event reminders
- Schedule changes
- Venue changes
- Team updates
- Match results
- Cancellation or postponement
- Final results

---

## 25.4 Community Engagement

**Connection: Useful**

Community Engagement may interact with Programs through:

- Public discussion around activities
- Community polls about future programs
- Feedback after events
- Upvotes or interest signals for proposed community activities

Example:

```text
Community Poll

Which activity should the barangay
organize next month?

○ Basketball Tournament
○ Clean-Up Drive
○ Youth Talent Show
○ Community Fitness Event
```

The Programs module handles the actual event once the barangay decides to create it.

---

## 25.5 RBAC / User Management

**Connection: Critical**

RBAC determines who can:

- Create programs
- Publish programs
- Register participants
- Manage teams
- Update schedules
- Record results
- Publish winners
- View analytics

Program-specific organizer permissions should be supported.

---

## 25.6 Audit Logs

**Connection: Important**

Tracks significant administrative actions and result changes.

This is particularly useful for sports results, schedules, participant lists, and published outcomes.

---

## 25.7 Analytics

**Connection: Useful**

Aggregated program information may feed the barangay dashboard.

Examples:

- Active programs
- Upcoming programs
- Number of participants
- Participation trends
- Popular program categories
- Attendance rates

---

# 26. Module Relationship Overview

```text
                       PEOPLE RECORDS
                             │
                       Participant Data
                             │
                             ▼
                COMMUNITY PROGRAMS & EVENTS
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
        ▼                    ▼                    ▼
 ANNOUNCEMENTS          NOTIFICATIONS       COMMUNITY ENGAGEMENT
 Program discovery      Reminders/updates   Polls/feedback
        │                    │                    │
        └────────────────────┼────────────────────┘
                             │
                             ▼
                          ANALYTICS
                             │
                             ▼
                         AUDIT LOGS
                             │
                             ▼
                      RBAC / USER ACCESS
```

---

# 27. End-to-End Example: Simple Event

## Barangay Singing Contest

### Step 1 — Creation

Authorized staff creates:

```text
Barangay Singing Contest 2026

Category:
Contest

Registration:
August 20–28

Event Date:
September 10

Participant Limit:
20
```

### Step 2 — Publication

An official or authorized organizer publishes the event.

An announcement appears to residents.

### Step 3 — Registration

Residents may register online or staff may register them manually.

The system stops normal registration once 20 participants are accepted.

### Step 4 — Event

The singing competition takes place physically.

Judges perform scoring outside the application.

### Step 5 — Final Result

Authorized personnel enters:

```text
Champion:
Maria Santos

1st Runner-Up:
Carla Reyes

2nd Runner-Up:
Juan Cruz
```

### Step 6 — Completion

The program is marked:

```text
COMPLETED
```

Residents can view the final result and event history.

---

# 28. End-to-End Example: Basketball League

## Step 1 — League Creation

```text
Inter-Purok Basketball League 2026

Maximum Teams:
12

Registration:
August 15–22

Competition Tracking:
Enabled
```

## Step 2 — Team Registration

Teams register.

Staff verifies players if required.

### Example:

```text
Purok 3

Players:
12 / 15

Status:
REGISTERED
```

## Step 3 — Registration Closes

Final rosters are confirmed.

## Step 4 — Fixtures

Organizer publishes match schedules.

```text
August 30

7:00 PM
Purok 1 vs Purok 3

8:30 PM
Purok 2 vs Purok 4
```

## Step 5 — Results

After each match, an authorized user records the final score.

```text
Purok 1  82
Purok 3  76
```

## Step 6 — Standings

The system updates public standings.

## Step 7 — Playoffs / Finals

Tournament progression is updated until the final match.

## Step 8 — Completion

Champion and final standings are published.

The league becomes part of Program History.

---

# 29. Design Principles

### Keep Simple Events Simple

Not every barangay activity needs a complicated digital workflow.

### Do Not Automate Judging Without a Need

Pageant, singing, fashion, and similar judging can remain manual.

### Track What Residents Actually Care About

Schedules, teams, scores, standings, registration, and public updates have clear value.

### Support Both Online and Staff Registration

The app can provide convenient registration without preventing staff-assisted participation.

### Use Specialized Features Only When Enabled

League tracking should not appear in a seminar or clean-up drive.

### Separate Organizer Access From Full Administration

Running an event should not give someone access to unrelated barangay records.

### Preserve History

Completed programs should remain available for future reference and analytics.

---

# 30. Final Module Scope

```text
COMMUNITY PROGRAMS & EVENTS
│
├── Program Management
│   ├── Create
│   ├── Edit
│   ├── Publish
│   ├── Postpone
│   ├── Cancel
│   └── Complete
│
├── Program Information
│   ├── Description
│   ├── Category
│   ├── Venue
│   ├── Registration period
│   ├── Event schedule
│   └── Capacity
│
├── Participation
│   ├── Online registration
│   ├── Staff registration
│   ├── Participant lists
│   ├── Verification
│   └── Attendance (optional)
│
├── Team Programs
│   ├── Teams
│   ├── Rosters
│   └── Team validation
│
├── League / Tournament Tracking
│   ├── Fixtures
│   ├── Scores
│   ├── Match results
│   ├── Standings
│   ├── Playoffs
│   └── Champion
│
├── Simple Competition Results
│   ├── Manual winners
│   └── Final result publication
│
├── Communication
│   ├── Announcements
│   ├── Notifications
│   └── Program updates
│
├── History & Analytics
│   ├── Completed programs
│   ├── Participation history
│   ├── Attendance statistics
│   └── Program analytics
│
└── Governance
    ├── RBAC
    ├── Event Organizer permissions
    ├── Result Recorder permissions
    └── Audit Logs
```

The Community Programs & Events Module should function as a **flexible community activity management system** that keeps common events simple while allowing deeper tracking only for programs—such as leagues and tournaments—where regular updates provide clear value to residents.
