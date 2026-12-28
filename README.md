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
`0004_updated_at_indexes.sql` (indexes behind the directory's read-time safety filters; safe to apply at any time) and
`0005_studio_admin_v2.sql` (admin v2: the `member_notes` table plus new CRM, careers, consultation and settings columns — deploy it **before** the new code) and
`0006_value_actor_invoicing.sql` (stored membership value, notification actor, billing state and invoice columns — deploy it
**before** the new code) and
`0007_biodata_intake_queue.sql` (the shared office biodata queue — deploy it **before** the new code),
`0008_interest_send_ledger.sql` (one row per interest sent, used for the monthly allowance and the re-send limit; fills itself
from existing interests once — deploy it **before** the new code) and
`0009_rate_limit_counters.sql` (request limits shared by all server instances; without it each instance counts on its own).

## Office biodata intake

* Text is read from uploaded biodata in the operator's browser. Always compare the fields marked for checking with the
  original, especially the mobile number and community.
* Full-page scans are never attached as profile photos on their own. Use **Crop** or **Add** to choose a portrait.
* With the second check switched on, the server refuses to create a profile until a different staff member approves the queue
  item (Super Admin excepted). This covers single and CSV import.
* A member can send the same person at most 3 interests in 30 days (withdraw and re-send included).

## Admin portal

* Staff sign in at **`/admin`** (password, or OTP sent to the staff mobile/email). Staff are refused by the member login, and
  members are refused by the admin login. `/studio` redirects anyone who is not signed-in staff to `/admin`.
* Create the first Super Admin on the server (never through the website):
  `ADMIN_PHONE=9XXXXXXXXX ADMIN_EMAIL=you@example.com npm run db:create-admin`
  (add `ADMIN_PASSWORD=...` of at least 12 characters, or one is generated and printed once; `ADMIN_RESET=true` resets an
  existing *staff* account's password and unlocks it; a member account is never converted). Further staff are invited
  from **Editorial CMS & Team**.
* **Governance → Audit Trail** (Super Admin only) searches/filters every staff action and exports CSV.
* Every API route is wrapped in `safeRoute` (`apps/web/src/lib/api-safe.ts`): an unexpected failure always returns JSON
  `{ ok:false, error, code }` (never an empty 500) and is logged server-side. `route-policy.test.ts` fails the build if a
  new route is not wrapped, or if a studio route writes audit rows with the error-swallowing helper.
* Admin OTP needs `RESEND_API_KEY` and/or `MSG91_*` configured in production. Codes are printed to the server log only when `NODE_ENV` is not `production`, whatever the hostname; otherwise the screen says OTP is not configured.
* Staff sessions last 12 hours (members: 30 days).
* Memberships: buying the same plan again adds days to the end of the current period. Buying a higher plan starts it now and
  converts the unused value of the old plan into extra days of the new one. Buying a lower plan while a higher one is active is
  refused at checkout (and, if a payment slips through, extends the higher plan by the equivalent value instead of replacing it).
* `db:create-admin` stops if the phone and the email belong to two different accounts, so it can never promote the wrong person.
* Membership value: each subscription stores the rupee value actually paid (or granted). Upgrades convert the unused part of
  that stored value, and a partial refund reduces it.
* Photos and videos uploaded by members stay hidden from others until staff approve them in **Moderation** (oldest first).
  Someone must work that queue every day. Media approved before this change stays approved.
* GST invoices: prices include 18% GST. With `COMPANY_GSTIN` set, checkout asks for the billing state when it cannot be
  worked out from the profile. Credit notes are **not** generated; find refunds that need one in the audit trail
  (`creditNoteRequired`).

## How discovery treats members
* A signed-in groom is shown brides and a bride is shown grooms in Search, Swipe and recommendations. "All" in Search still
  shows everyone.
* Profiles that fail a Must-Have rule (the member's or the other side's, such as a same-gotra exclusion) are left out.
  Search says how many and offers to show them.

## Security regression suites

* `npm test` — unit and integration tests (no server needed).
* `npm run e2e -w apps/web` — end-to-end product flows against a running server.
* `npm run lint -w apps/web` — ESLint (Next core-web-vitals + TypeScript). Currently 0 errors (warnings only).
* `npm run attack:10 -w apps/web` — signed-in password change, main photo, unblock, and discovery defaults (prospective
  matches first, Must-Have exclusions hidden). Needs the production-mode server.
* `npm run attack:9 -w apps/web` — biodata intake and second-check rules, queue photos, erasure and export of intake
  records, re-send limit and staff edit rules. Needs the production-mode server.
* `npm run attack:8 -w apps/web` — Round 2 and 3 audit regressions (guest data exposure, profile-view limit, plan value,
  erasure and export, notifications, photo review, GST invoices, login attempts). Needs a production-mode server started
  with a test `COMPANY_GSTIN` and `ALLOW_SANDBOX_PAYMENTS=true`. Never set the sandbox flag on a real deployment. Run
  attack 2 to 7 with both unset.
* `npm run attack:7 -w apps/web` — pre-launch audit regressions (plan stacking and upgrades, swipe-undo side effects, cumulative refunds,
  oversized uploads, photo-access approval, real 404s and canonical URLs). Needs the production-mode server.
* `npm run attack:6 -w apps/web` — regression tests for the external review findings (chat read access, swipe undo, partial refunds,
  early renewal, IST month/day boundaries, staff session length, wrong-typed JSON, audit export).
* `npm run attack:5 -w apps/web` — the admin portal battery (role matrix of every studio endpoint, admin sign-in, member/staff
  management rules, moderation, safety, billing, CMS, leads, import, audit).
* `npm run attack -w apps/web` — adversarial suites (account takeover, OTP abuse, IDOR, races, payments/webhooks,
  uploads, CSRF, path/verb tricks, route fuzzing). Each test asserts the *secure* outcome; a failure is a vulnerability.
  Needs a running server (`BASE_URL`, default `http://localhost:3100`) on a **throw-away** database, `DATABASE_URL`,
  `DATA_ENCRYPTION_KEY`, `CRON_SECRET`, `RAZORPAY_WEBHOOK_SECRET` set to the same values as the server, and
  `OTP_PROVIDER=console` in non-production mode (for the OTP tests). Never point it at production data.
