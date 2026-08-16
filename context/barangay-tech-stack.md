# Barangay Management System - Tech Stack

## Frontend
- Next.js
- React
- TypeScript
- Tailwind CSS
- PWA support

## Backend
- Node.js
- Fastify
- TypeScript
- REST API
- Zod
- Modular Monolith architecture

## Database
- PostgreSQL
- Prisma ORM

## Authentication and Authorization
- HTTP-only cookies
- RBAC for officials, admins, and staff

## Storage
- Cloudflare R2 for IDs, attachments, evidence, generated documents, and uploads

## Realtime
Use SSE or WebSockets only when needed for:
- emergency updates
- notifications
- live status updates

## Caching
- Redis later if real performance needs appear

## Deployment
- Docker
- Cloudflare CDN

## Architecture Summary

```text
Next.js PWA
     |
     | REST
     v
Fastify Backend
Modular Monolith
     |
     +---- PostgreSQL + Prisma
     |
     +---- Cloudflare R2
     |
     +---- Redis (later if needed)
```

Priority: keep the system fast, lightweight, and usable on older smartphones.
