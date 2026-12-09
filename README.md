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
