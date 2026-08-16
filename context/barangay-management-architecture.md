# Barangay Management System Architecture

## Recommended Approach

Use a **hybrid architecture**:

- **Modular Monolith** for the core Barangay Management System.
- **Microservices only when a component clearly benefits from independent deployment or scaling.**
- **No AI microservice is planned for now.**

The system should begin as a well-structured modular monolith rather than a collection of microservices.

> **Start with domain boundaries, not deployment boundaries.**

---

## Core Modular Monolith

The main backend should contain clearly separated business modules.

```text
Barangay Management Backend
│
├── People
│   ├── Residents
│   ├── Non-residents
│   └── Verification
│
├── Identity
│   ├── Accounts
│   └── Authentication
│
├── Access Control
│   ├── RBAC
│   ├── Permissions
│   └── Official Appointments
│
├── Documents
│
├── Complaints / Community Concerns
│
├── Blotter
│
├── Financial Assistance
│
├── Emergencies
│   ├── Emergency Reports
│   ├── Incident Coordination
│   └── Response Tracking
│
├── Barangay Programs
│   ├── Program Management
│   ├── Beneficiary Enrollment
│   └── Participation Tracking
│
├── Community Engagement
│   ├── Announcements
│   └── Polls
│
├── Elections
│
└── Audit
```

Each module should own its business logic and communicate with other modules through defined services or interfaces rather than directly depending on internal implementation details.

---

## Why Modular Monolith First?

Many Barangay operations are closely connected.

For example:

```text
Person
   ↓
Residency / Verification
   ↓
Eligibility
   ↓
Documents / Assistance / Complaints / Other Services
```

Keeping these domains inside one application makes transactions, authorization, auditing, and data consistency significantly easier.

It also avoids unnecessary distributed-system complexity such as:

- service-to-service failures
- distributed transactions
- retries
- message queues
- eventual consistency
- service discovery
- distributed tracing

---

## Possible Future Microservices

Only extract components when there is a clear architectural reason.

Good future candidates include:

### Notification Service

Responsible for:

- Email
- SMS
- In-app notifications
- Other notification channels

Example:

```text
Complaint Created
      ↓
Domain Event
      ↓
Notification Service
      ↓
SMS / Email / In-app
```

### File Processing Service

Could eventually handle:

- uploaded documents
- generated PDFs
- attachments
- image processing
- document storage integration

These services can remain internal modules initially and be extracted later if necessary.

---

## Core Domains That Should Stay Together Initially

The following should remain part of the modular monolith:

- People / Resident Records
- Non-residents
- Accounts
- Verification
- RBAC
- Barangay Officials
- Official Appointments
- Documents
- Complaints / Community Concerns
- Blotter
- Financial Assistance
- Emergencies
- Barangay Programs
- Announcements
- Polls
- Elections
- Audit Logging

These features frequently depend on the same person, residency, authorization, and official records.

---

## Architecture Principle

Structure the system so that modules could become services later without requiring a complete redesign.

For example:

```text
Today

modules/
└── notifications/

Future

services/
└── notification-service/
```

A module should only become a microservice when independent deployment, scaling, technology requirements, or operational isolation provide a real benefit.

---

## Final Architecture Direction

```text
                Clients
                   │
                   ▼
        ┌──────────────────────┐
        │ Barangay Core Backend│
        │   Modular Monolith   │
        │                      │
        │ People               │
        │ Identity             │
        │ RBAC / Officials     │
        │ Documents            │
        │ Complaints           │
        │ Blotter              │
        │ Assistance           │
        │ Emergencies          │
        │ Programs             │
        │ Community            │
        │ Elections            │
        │ Audit                │
        └──────────┬───────────┘
                   │
             Domain Events
                   │
          ┌────────┴────────┐
          ▼                 ▼
   Notifications       File Processing
   (Future Service)    (Future Service)
```

## Decision

The Barangay Management System will use a **modular monolith as its primary architecture**, while maintaining clean boundaries that allow selected modules to become microservices in the future.

Microservices will be introduced only when they solve an actual architectural or operational problem rather than simply because the overall system is large.
