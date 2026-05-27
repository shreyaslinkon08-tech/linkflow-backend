# LinkFlow Backend

NestJS backend foundation for LinkFlow, an AI-powered WhatsApp business automation SaaS for Indian SMBs.

## What Is Included

- Modular NestJS monolith with REST APIs and WebSocket inbox events.
- JWT auth with organization/workspace scoping and RBAC guards.
- Prisma PostgreSQL schema for users, organizations, workspaces, inbox, CRM, workflows, campaigns, templates, analytics, billing, notifications, AI logs, and audit logs.
- BullMQ workflow queue backed by Redis.
- Meta WhatsApp Cloud API webhook boundary with mock-safe outbound sending.
- AI provider abstraction with mock defaults and Groq-ready adapter shape.
- Voice provider abstraction with mock STT/TTS defaults.
- Business pack seeding for gyms, salons, clinics, coaching institutes, restaurants, and real estate.

## Local Setup

```bash
cd backend
cp .env.example .env
docker compose up -d postgres redis
npm install
npm run prisma:generate
npm run prisma:migrate
npm run prisma:seed
npm run start:dev
```

For Supabase, set `DATABASE_URL` to the transaction-mode pooler URL and `DIRECT_URL` to the session-mode pooler URL from the Supabase Prisma connection screen.

The API defaults to `http://localhost:4000/api/v1`.

Swagger docs are available at `http://localhost:4000/docs`.

## Verification

```bash
npm run prisma:validate
npm run build
npm test
npm run test:e2e
docker build -t linkflow-backend .
```

## Integration Defaults

External integrations are disabled unless credentials are present:

- `AI_PROVIDER=mock` uses deterministic local replies.
- `STORAGE_PROVIDER=mock` returns mock storage URLs.
- WhatsApp outbound messages return mock payloads unless `WHATSAPP_ACCESS_TOKEN` and a phone number ID are configured.
- Voice transcription and TTS return mock outputs unless provider-specific env vars are configured.

## Main API Groups

- `POST /auth/signup`, `POST /auth/login`, `GET /auth/me`
- `POST /onboarding/complete`
- `GET /dashboard/summary`
- `GET/POST/PATCH /crm/leads`
- `GET /inbox/conversations`, `GET /inbox/conversations/:id/messages`, `POST /inbox/conversations/:id/messages`
- `GET/POST/PATCH /workflows`, `POST /workflows/:id/run-test`
- `GET/POST /campaigns`, `POST /campaigns/generate`, `POST /campaigns/:id/schedule`
- `GET/POST /templates`, `POST /templates/business-packs/:packId/activate`
- `GET /analytics/summary`
- `GET/PATCH /settings/business`, `GET/PATCH /settings/ai`
- `GET /billing/usage`, `GET /billing/invoices`
