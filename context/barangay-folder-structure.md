# Barangay Management System - Folder Structure

## Project Structure

```text
barangay-management/
|
├── apps/
│   ├── web/
│   └── api/
│
├── packages/
│   └── shared/
│
├── docs/
│
├── docker-compose.yml
└── README.md
```

## Frontend

```text
apps/web/
|
├── src/
│   ├── app/
│   │   ├── (public)/
│   │   ├── (auth)/
│   │   ├── (resident)/
│   │   └── (official)/
│   │
│   ├── features/
│   │   ├── people/
│   │   ├── documents/
│   │   ├── complaints/
│   │   ├── blotter/
│   │   ├── assistance/
│   │   ├── emergencies/
│   │   ├── programs/
│   │   ├── community/
│   │   └── elections/
│   │
│   ├── components/
│   ├── lib/
│   └── types/
│
├── public/
├── package.json
└── next.config.ts
```

Frontend rule:
- `app/` = pages and routes
- `features/` = feature-specific logic and components
- `components/` = reusable UI components

## Backend

```text
apps/api/
|
├── src/
│   ├── modules/
│   │   ├── people/
│   │   ├── identity/
│   │   ├── access-control/
│   │   ├── documents/
│   │   ├── complaints/
│   │   ├── blotter/
│   │   ├── financial-assistance/
│   │   ├── emergencies/
│   │   ├── programs/
│   │   ├── community/
│   │   ├── elections/
│   │   ├── notifications/
│   │   └── audit/
│   │
│   ├── infrastructure/
│   │   ├── database/
│   │   ├── storage/
│   │   └── realtime/
│   │
│   ├── shared/
│   ├── app.ts
│   └── server.ts
│
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
│
├── tests/
├── package.json
└── Dockerfile
```

## Typical Backend Module

```text
complaints/
|
├── complaints.routes.ts
├── complaints.controller.ts
├── complaints.service.ts
├── complaints.repository.ts
├── complaints.schema.ts
└── complaints.types.ts
```

Flow:

```text
Route
  ↓
Controller
  ↓
Service
  ↓
Repository
  ↓
Prisma
  ↓
PostgreSQL
```

Keep modules separated by business domain so the system stays organized as it grows.
