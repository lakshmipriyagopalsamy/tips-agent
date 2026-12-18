# Implementation prompt — SHOP-482 slice 02: coupons table + repo (unused)

## Your task
Create a `coupons` table and a repository with `findActiveByCode(code, now)`. Nothing calls it yet.

**Non-goals (do NOT do these in this change):**
- Using coupons in checkout. Admin endpoints. Usage limits.

## Context: how it works today
- Migrations live in `db/migrations/`; repos follow `api/repos/orders.ts`.

## Shape
`coupons(code text primary key, kind, value, currency, expires_at)` · `findByCode(db, code) → Coupon | null`

## Make it look like the code around it
- **Mirror:** `db/migrations/0007_orders.sql` for the migration, `api/repos/orders.ts` for the repo. Read it first. Match its structure, naming, error handling and test style.
- **Conventions here:**
  - Money is integer cents, `*Cents` in code and `*_cents` in SQL (`api/repos/orders.ts:30`)
  - Request bodies are validated with zod in the route, never in services (`api/routes/checkout.ts:22`)
  - Services are plain functions taking a repo argument; no classes, no globals (`api/services/checkout.ts:41`)
  - One migration per change, numbered, never edited after merge (`db/migrations/0007_orders.sql:1`)
  - Pure rules get table-driven tests next to them in `__tests__/` (`api/services/__tests__/tax.test.ts:1`)
- Reuse existing helpers before writing new ones. Add no new dependency or pattern unless a decision says so.
- If the mirrored code does something you think is wrong, follow it anyway and say so in your walkthrough. Don't fix it in this slice.

## Decisions already made (do not re-decide)
- **D1:** fixed amounts are integer cents plus a currency code.

If you believe a decision is wrong or impossible, STOP and explain why instead of working around it.

## Scope
- Files you are expected to change: `db/migrations/0012_coupons.sql`, `api/repos/coupons.ts`, `api/repos/__tests__/coupons.test.ts`
- Files you must NOT change: `api/services/**`, `api/routes/**`, existing migrations
- Budget: at most 90 changed lines of non-test code. If you cannot finish within budget or scope, STOP and report what remains and a suggested split.

## Team conventions to follow
- Columns: `code` (unique), `kind` (percent|fixed), `percent`, `amount_cents`, `currency`, `expires_at`.

## Tests
- Active coupon found; expired coupon ignored; unknown code returns null.
- Run: `npm run db:migrate && npm test -- coupons`

## When you are done
Reply with a PR walkthrough (summary, what changed by intent, how to review, how tested, where the code differs from the Mirror and why, anything you were unsure about).
Put this line in the PR description: `TIPS-Slice: SHOP-482-coupon-codes#2`
