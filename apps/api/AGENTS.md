# API AGENTS.md

Applies to the `api` backend application.

## Tech Stack

- Node.js
- Fastify
- TypeScript
- REST API
- Zod
- PostgreSQL
- Prisma ORM
- Modular Monolith architecture
- Cloudflare R2 for file storage

## Architecture

Organize the backend by business domain.

```text
api/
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
│   │   ├── realtime/
│   │   └── cache/
│   │
│   ├── shared/
│   │   ├── errors/
│   │   ├── middleware/
│   │   ├── utils/
│   │   ├── constants/
│   │   └── types/
│   │
│   ├── config/
│   ├── app.ts
│   └── server.ts
│
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
│
├── tests/
└── package.json
```

## Module Structure

Use this pattern when a module is large enough to need separation:

```text
complaints/
├── complaints.routes.ts
├── complaints.controller.ts
├── complaints.service.ts
├── complaints.repository.ts
├── complaints.schema.ts
└── complaints.types.ts
```

Do not create every file automatically for tiny modules. Add layers only when they have a clear responsibility.

## Request Flow

Prefer:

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

### Routes

Responsible for:

- endpoint definitions
- middleware
- request schemas
- route registration

### Controllers

Responsible for:

- reading HTTP input
- calling services
- returning HTTP responses

Controllers should remain thin.

### Services

Responsible for:

- business rules
- workflows
- permission-related business decisions
- coordination between repositories or modules

Most business logic belongs here.

### Repositories

Responsible for:

- Prisma queries
- persistence operations
- database-specific data access

Do not place HTTP logic inside repositories.

## Module Boundaries

- Keep code in the correct business module.
- Do not directly depend on another module's internal repository or private implementation.
- Use clear public services or interfaces when modules need to interact.
- Avoid circular dependencies.
- Shared code belongs in `shared/` only when it is genuinely shared.

## Prisma Rules

- Use Prisma for normal database access.
- Use `select` when only specific fields are required.
- Avoid returning entire records unnecessarily.
- Use transactions when related operations must succeed or fail together.
- Avoid N+1 queries.
- Paginate large queries.
- Add indexes for frequently filtered, sorted, or relational fields.
- Prefer clear Prisma queries over unnecessary raw SQL.
- Use raw SQL only when Prisma cannot reasonably express an important query.

## Validation

Use Zod for external input:

- request bodies
- query parameters
- route parameters
- configuration where appropriate

Never trust client input.

## Authentication and Authorization

- Enforce authentication on protected routes.
- Enforce permissions on the backend.
- Never trust role or permission values sent by the client.
- Check resource ownership when applicable.
- Return only data the authenticated user is allowed to access.

RBAC and permission checks must remain server-side.

## Security

- Never expose secrets.
- Keep credentials in environment variables.
- Validate upload type and size.
- Limit unnecessary personal information in API responses.
- Audit sensitive actions where appropriate.
- Use secure HTTP-only cookies where authentication uses cookies.
- Apply rate limiting to sensitive or abuse-prone endpoints when needed.

## Error Handling

Use consistent application errors.

- Handle expected errors clearly.
- Convert domain/application errors into appropriate HTTP responses.
- Do not expose database errors or stack traces to clients.
- Log unexpected failures.
- Avoid large try/catch blocks when errors can be handled centrally.

## Performance

- Return only required fields.
- Paginate large collections.
- Avoid repeated database calls inside loops.
- Avoid loading unnecessary relations.
- Keep API responses small.
- Do not add Redis or caching until there is a demonstrated need.
- Use background or async processing only when it provides a clear benefit.

## File Storage

Use Cloudflare R2 for files such as:

- IDs
- complaint evidence
- attachments
- generated documents
- program-related uploads

Store file metadata and object keys in PostgreSQL rather than storing large file binaries directly in the database.

## Testing

Prioritize tests for:

- authentication
- RBAC and permissions
- resident verification
- document workflows
- complaint workflows
- blotter workflows
- financial assistance eligibility
- emergency actions
- program eligibility
- election rules
- important Prisma transactions

## File Size

- Follow the global 600-line guideline.
- Split large modules by responsibility.
- Do not create giant service or controller files.
- Prefer focused services and repositories when a domain becomes complex.
