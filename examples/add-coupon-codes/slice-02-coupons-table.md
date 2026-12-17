# Implementation prompt — SHOP-482 slice 02: coupons table + repo (unused)

## Your task
Create a `coupons` table and a repository with `findActiveByCode(code, now)`. Nothing calls it yet.

**Non-goals (do NOT do these in this change):**
- Using coupons in checkout. Admin endpoints. Usage limits.

## Context: how it works today
- Migrations live in `db/migrations/`; repos follow `api/repos/orders.ts`.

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
Reply with a PR walkthrough (summary, what changed by intent, how to review, how tested, anything you were unsure about).
Put this line in the PR description: `TIPS-Slice: SHOP-482-coupon-codes#2`
