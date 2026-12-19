# JustShadi Website & Studio Admin Platform

Next.js 15 App Router web application, REST API backend, 6-Matrix Compatibility Engine, Bilingual Vedic Kundli Engine, Drizzle ORM PostgreSQL schema, and Role-Based Studio Admin CMS.

## Workspaces Included
- `apps/web` — Next.js 15 App Router website, member portal (`/app/*`), billing & Studio CMS (`/studio`)
- `packages/db` — Drizzle ORM PostgreSQL schema & idempotent seed
- `packages/matching` — 6-Matrix 100-point compatibility scoring engine
- `packages/kundli` — Bilingual (English & Hindi) Vedic Ashtakoot & Manglik calculator
- `packages/shared` — Shared Zod schemas, legal age/Gotra rules & 86 SEO directory taxonomy

## Quick Start
```bash
cp .env.example .env.local
npm install
npm run db:seed
npm run dev:web
```

## Database migrations

Schema is managed with `drizzle-kit push` for development. For an existing production database apply the SQL files in
`packages/db/migrations/` in order (all are idempotent): `0001`, `0002`, `0003_otp_ip_throttle.sql`
(adds `otp_verifications.ip_hash`, required by the per-requester OTP throttles — deploy it **before** the new code) and
`0004_updated_at_indexes.sql` (indexes behind the directory's read-time safety filters; safe to apply at any time).

## Security regression suites

* `npm test` — unit and integration tests (no server needed).
* `npm run e2e -w apps/web` — end-to-end product flows against a running server.
* `npm run attack -w apps/web` — adversarial suites (account takeover, OTP abuse, IDOR, races, payments/webhooks,
  uploads, CSRF, path/verb tricks, route fuzzing). Each test asserts the *secure* outcome; a failure is a vulnerability.
  Needs a running server (`BASE_URL`, default `http://localhost:3100`) on a **throw-away** database, `DATABASE_URL`,
  `DATA_ENCRYPTION_KEY`, `CRON_SECRET`, `RAZORPAY_WEBHOOK_SECRET` set to the same values as the server, and
  `OTP_PROVIDER=console` in non-production mode (for the OTP tests). Never point it at production data.
