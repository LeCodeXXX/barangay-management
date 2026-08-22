# Barangay Management System - Staff Web

Responsive Next.js staff portal for People Data, identity/account administration, scoped official authority, and audit workflows.

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Set `API_BASE_URL` to the Fastify API origin. Keep it server-only; never use a `NEXT_PUBLIC_` variable for the API origin.
3. Install and start the app:

```bash
pnpm install
pnpm dev
```

The web app runs at `http://localhost:3000` by default. The example configuration expects the API at `http://127.0.0.1:4000`.

## Architecture

- Next.js App Router with a mobile-first staff shell
- Feature code under `src/features`; route files remain thin
- Same-origin route handlers act as the browser-facing API boundary
- Access and refresh tokens remain in `HttpOnly`, `SameSite=Strict` cookies
- Mutating requests enforce origin/fetch-site checks
- The backend remains authoritative for authentication, permissions, scope, separation of duties, and validation
- URL parameters drive supported directory and audit filters

### Why these folders exist

```text
src/
├── app/             URLs, layouts, loading states, and same-origin API routes
├── features/        Business screens and feature-specific API calls
│   ├── auth/          Login, session, password, and MFA behavior
│   ├── people/        People Data staff workflows
│   └── administration/ Staff accounts, access control, and audit
├── components/      UI shared by more than one feature
├── lib/             Shared technical utilities
└── test/            Browser-test setup
```

Small files under `app/` are intentional Next.js route entry points. They keep URL definitions separate from feature logic and should remain thin. Files under `features/auth/server/` are the browser-facing authentication boundary: they validate same-origin requests, refresh sessions, and keep access and refresh tokens in `HttpOnly` cookies. They are security-focused modules, not duplicate backend authentication.

At this phase, add code to an existing feature unless it is reused across features. Do not create a shared abstraction for a single screen.

## Implemented staff areas

- Login, refresh, logout, forced password change, MFA enrollment and disablement
- People directory, person records, residency, households, masked contacts, classifications, and duplicate merge review
- Resident-registration intake and queue; resident-update intake and review
- Classification-definition administration and contextual non-resident assessments
- Identity-verified staff-account provisioning
- Account lifecycle, MFA recovery, and session revocation
- Positions, roles, assignments, scoped access requests, conflict policies, and governance bootstrap
- Filtered audit history

Decision screens that cannot show a complete review record are intentionally not exposed. These include resident-registration decisions, identity-verification decisions, registration-linked non-resident decisions, pending assignment approval, and access-change approval/rejection until the API provides the required detail projections.

## Verification

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```
