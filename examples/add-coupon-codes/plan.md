# SHOP-482: Customers can apply a coupon code at checkout

> Illustrative output for a fictional Node/TypeScript shop (`api/` Express + Postgres). Paths and line numbers are examples.
> This file passes `tips plan check --file examples/add-coupon-codes/plan.md`.

| | |
|---|---|
| Implementer | A. Engineer |
| Status | sliced |
| Packs loaded | core/design-basics, core/small-prs, languages/typescript-node, domains/payments, practices/feature-flags |
| Last updated | 2026-12-16 |

## Summary
**What changes:** Customers can enter a coupon code at checkout and get a percentage or fixed amount off. Invalid codes are rejected with a clear error. The feature ships dark behind `checkout.coupons` and is switched on in staging in the last slice.

**Watch out:** The revenue report job reads `subtotal_cents`, so its meaning stays the same (D4). Finance signed off the rounding rule (D3).

**Understanding check:** 1 of 3 solid, 2 followed up and resolved (tax order, who reads `subtotal_cents`).

**Your decisions** (need your judgement)
| ID | In plain words | Chosen |
|---|---|---|
| D2 | Bad code: stop with an error, or ignore it? | 422 error; checkout can retry without a coupon |
| D3 | How to round percentage discounts | Half-up to the cent (Finance) |
| D4 | Does `subtotal_cents` start including discounts? | No: new `discount_cents` column |

**Routine decisions** (team defaults, details in §4): D1 integer cents + currency (payments pack) · D5 flag, default off (feature-flags pack)

**Slices** (6 PRs, largest about 110 lines)
| # | What you get after this step | Size | Risk |
|---|---|---|---|
| 1 | Tests that pin today's totals | tests only | low |
| 2 | Coupons table and repository, unused | 90 | low |
| 3 | `discount_cents` on orders, always 0 | 40 | low |
| 4 | Discount maths in one tested function | 70 | low |
| 5 | Checkout applies coupons, flag off | 110 | medium |
| 6 | Receipt shows the discount; flag on in staging | 60 | medium |

## 1. Requirement
**Restatement:** A customer enters a code on checkout. If the code exists and has not expired, the order subtotal is reduced by a percentage or a fixed amount, and the discount is shown and stored on the order. Invalid or expired codes show an error and do not block checkout.

**Acceptance criteria**
- [ ] AC1 Valid percentage code reduces subtotal by that percentage.
- [ ] AC2 Valid fixed code reduces subtotal by that amount, never below zero. (proposed)
- [ ] AC3 Expired or unknown code returns a clear error; order unchanged.
- [ ] AC4 The applied discount is persisted on the order and shown on the receipt. (proposed)

**Out of scope**
- Creating coupons (admin UI), per-customer usage limits, stacking multiple coupons.

**Open questions → answers / assumptions**
1. Q: One coupon per order? — A: Yes (product confirmed).
2. Q: Usage limits? — A: Not now; follow-up ticket SHOP-490.

## 2. Current state → Change
**Entry points**
- `POST /checkout` → `api/routes/checkout.ts:22`

**Flow today**
1. Route validates the body with zod and calls `quote(cart)` (`api/routes/checkout.ts:22`).
2. `CheckoutService.quote()` sums line items into `subtotalCents` (`api/services/checkout.ts:41`).
3. Tax is computed on the subtotal (`api/services/tax.ts:12`).
4. The `orders` row is inserted with `subtotal_cents`, `tax_cents`, `total_cents` (`api/repos/orders.ts:30`).

**Data**
- `orders` table (`db/migrations/0007_orders.sql`). No coupons table exists.

**Will change**
- `api/services/checkout.ts` — apply the discount before tax.
- `orders` table — new `discount_cents` column.
- New `coupons` table, repo and domain function.

**Blast radius**
- `api/jobs/revenue-report.ts:18` reads `subtotal_cents` and assumes it equals the line-item sum.

**Existing tests / gaps**
- `quote()` has no tests (`api/services/__tests__/` has none for it).

**Surprises**
- Tax rounding happens in two places (`tax.ts:12` and `orders.ts:44`).

## 3. Understanding check
| # | Question | Answer (summary) | Result | Follow-up |
|---|---|---|---|---|
| 1 | Is tax calculated before or after the discount should apply, and where? | "After, in checkout" | 🟡 | Resolved: tax is in `tax.ts:12`, after subtotal; discount must apply before it |
| 2 | Which other code reads `subtotal_cents`? | "Only checkout" | ❌ | Resolved: revenue report job; led to D4 |
| 3 | What happens today if two checkout requests arrive for the same cart? | "Second fails on the cart-lock unique index" | ✅ | — |

## 4. Decision log
| ID | Decision | Options considered | Chosen | Decided by | Approved | Slice |
|---|---|---|---|---|---|---|
| D1 | Money representation for fixed coupons | float dollars; integer cents + currency | integer cents + currency, same as orders | A. Engineer | yes | 2, 4 |
| D2 | Invalid code: error vs. silent ignore | 422 error; ignore and continue | 422 `COUPON_INVALID`; checkout allowed without coupon | A. Engineer + PM | yes | 5 |
| D3 | Percentage rounding | half-up on discount; banker's | round half-up to the cent, on the discount amount | Finance (via PM) | yes | 4 |
| D4 | Keep `subtotal_cents` meaning stable? | change meaning; add `discount_cents` | add `discount_cents`; `subtotal_cents` unchanged | A. Engineer | yes | 3, 5 |
| D5 | Rollout | ship on; flag default off | flag `checkout.coupons`, default off | A. Engineer | yes | 5, 6 |

D4 keeps the revenue report correct without touching it. Reviewers should check that no slice writes the discounted value into `subtotal_cents`.

## 5. Slices
| # | Title | Why (one sentence) | Est. lines | Depends on | Risk | Status |
|---|---|---|---|---|---|---|
| 1 | Characterization tests for `quote()` | Pin today's totals before changing them | 0 | — | low | done |
| 2 | `coupons` table + repo (unused) | Data exists before code needs it | 90 | — | low | done |
| 3 | `discount_cents` on orders (default 0) | Expand step for orders; no behaviour change | 40 | — | low | in review |
| 4 | Pure `applyCoupon()` domain function | Discount math and rounding, fully unit-tested | 70 | — | low | in progress |
| 5 | Wire coupon into `quote()` behind flag | The behaviour change, dark-launched | 110 | 1–4 | medium | todo |
| 6 | Receipt shows discount; enable flag in staging | User-visible change | 60 | 5 | medium | todo |

### Slice 1 — Characterization tests for `quote()`
- **Purpose:** Pin current checkout totals so later slices can prove they changed nothing when the flag is off.
- **Behaviour change:** no
- **Implements:** —
- **Files expected:** `api/services/__tests__/checkout.quote.test.ts`
- **Must not touch:** `api/services/**`, `api/routes/**`, `db/**`
- **Tests:** 6 cases: empty cart, single item, multiple items, tax rounding edge, zero-price item, large quantity.
- **Verify:** `npm test -- checkout.quote`
- **Deploy notes:** none
- **Rollback:** plain revert
- **Prompt:** [slice-01-characterization-tests.md](slice-01-characterization-tests.md)

### Slice 2 — `coupons` table + repo (unused)
- **Purpose:** Create storage for coupons without any code reading it yet.
- **Behaviour change:** no
- **Implements:** D1
- **Files expected:** `db/migrations/0012_coupons.sql`, `api/repos/coupons.ts`, `api/repos/__tests__/coupons.test.ts`
- **Must not touch:** `api/services/**`, `api/routes/**`, `db/migrations/0007_orders.sql`
- **Tests:** repo `findActiveByCode` returns active coupons, ignores expired ones.
- **Verify:** `npm run db:migrate && npm test -- coupons`
- **Deploy notes:** migration runs before deploy; table unused until slice 5.
- **Rollback:** revert code; leave the empty table (drop in a follow-up if abandoned).
- **Prompt:** [slice-02-coupons-table.md](slice-02-coupons-table.md)

### Slice 3 — `discount_cents` on orders (default 0)
- **Purpose:** Add a column for the discount so `subtotal_cents` keeps its meaning (D4).
- **Behaviour change:** no
- **Implements:** D4
- **Files expected:** `db/migrations/0013_orders_discount.sql`, `api/repos/orders.ts`
- **Must not touch:** `api/services/**`, `api/jobs/revenue-report.ts`
- **Tests:** existing order repo tests pass; new test reads back `discount_cents = 0`.
- **Verify:** `npm run db:migrate && npm test -- orders`
- **Deploy notes:** additive migration with default; safe with old code running.
- **Rollback:** revert code; column stays with default 0.
- **Prompt:** [slice-03-orders-discount-column.md](slice-03-orders-discount-column.md)

### Slice 4 — Pure `applyCoupon()` domain function
- **Purpose:** Put the discount math and rounding in one pure, fully tested function.
- **Behaviour change:** no (not called yet)
- **Implements:** D1, D3
- **Files expected:** `api/domain/coupons.ts`, `api/domain/__tests__/coupons.test.ts`
- **Must not touch:** `api/services/**`, `api/routes/**`, `db/**`
- **Tests:** percentage, fixed, fixed larger than subtotal (clamps to 0), half-up rounding at .5 cent, currency mismatch rejected.
- **Verify:** `npm test -- domain/coupons`
- **Deploy notes:** none
- **Rollback:** plain revert
- **Prompt:** [slice-04-apply-coupon-function.md](slice-04-apply-coupon-function.md)

### Slice 5 — Wire coupon into `quote()` behind flag
- **Purpose:** Apply a valid coupon at checkout when `checkout.coupons` is on.
- **Behaviour change:** yes, only with the flag on: discount applied before tax and stored in `discount_cents`.
- **Implements:** D2, D4, D5
- **Files expected:** `api/routes/checkout.ts`, `api/services/checkout.ts`, `api/repos/orders.ts`, `api/routes/__tests__/checkout.coupons.test.ts`
- **Must not touch:** `api/jobs/revenue-report.ts`, `api/services/tax.ts`, `db/**`
- **Tests:** flag off: slice-1 tests unchanged; flag on: AC1–AC3 as integration tests.
- **Verify:** `npm test -- checkout`
- **Deploy notes:** flag defaults off in all environments.
- **Rollback:** turn the flag off; plain revert also safe (column keeps 0 for new orders).
- **Prompt:** [slice-05-wire-into-quote.md](slice-05-wire-into-quote.md)

### Slice 6 — Receipt shows discount; enable flag in staging
- **Purpose:** Show the discount on the receipt (AC4) and turn the feature on in staging.
- **Behaviour change:** yes, in staging only.
- **Implements:** D5
- **Files expected:** `web/src/checkout/Receipt.tsx`, `web/src/checkout/__tests__/Receipt.test.tsx`, `config/flags/staging.json`
- **Must not touch:** `config/flags/production.json`, `api/**`
- **Tests:** receipt renders discount line only when `discount_cents > 0`.
- **Verify:** `npm test -- Receipt`; manual check in staging with code `TEST10`.
- **Deploy notes:** production flag flip is a separate change after a staging soak.
- **Rollback:** flag off in staging; revert UI.
- **Prompt:** [slice-06-receipt-and-flag.md](slice-06-receipt-and-flag.md)

## 6. Delivery log
| Slice | Branch | PR | Checks | Approved by | Date |
|---|---|---|---|---|---|
| 1 | `tips/SHOP-482-coupon-codes/01-characterization-tests` | https://github.com/example/shop/pull/101 | tests ✅, tips check ✅ | A. Engineer | 2026-12-16 |
| 2 | `tips/SHOP-482-coupon-codes/02-coupons-table` | https://github.com/example/shop/pull/102 | tests ✅, tips check ✅ | A. Engineer | 2026-12-16 |
| 3 | `tips/SHOP-482-coupon-codes/03-orders-discount-column` | https://github.com/example/shop/pull/104 | tests ✅, tips check ✅ (scope warning: migration file) | A. Engineer | 2026-12-17 |
