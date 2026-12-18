# SHOP-482: Customers can apply a coupon code at checkout

> Illustrative output for a fictional Node/TypeScript shop (`api/` Express + Postgres). Paths and line numbers are examples.
> It passes `tips plan check --file examples/add-coupon-codes/plan.md` with no errors. Because the code it cites isn't included, the evidence check warns that the cited files don't exist here. For a plan whose evidence is checked against real code, see [demo-shop](../demo-shop/app/reference/SHOP-482-coupon-codes/plan.md).

| | |
|---|---|
| Implementer | A. Engineer |
| Status | sliced |
| Packs loaded | core/design-basics, core/small-prs, languages/typescript-node, domains/payments, practices/feature-flags |
| Last updated | 2026-12-16 |
| Planned with | unknown (example plan) |

## Summary
**What changes:** Customers can enter a coupon code at checkout and get a percentage or fixed amount off. Invalid codes are rejected with a clear error. The feature ships dark behind `checkout.coupons` and is switched on in staging in the last slice.

```mermaid
flowchart LR
  A[Customer enters code] --> B{Valid?}
  B -- yes --> C[Discount before tax] --> D[Order stores<br/>discount_cents] --> E[Receipt shows discount]
  B -- no --> F[422 COUPON_INVALID]
```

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
**Today**
```mermaid
sequenceDiagram
  participant R as routes/checkout.ts
  participant Q as CheckoutService.quote
  participant T as tax.ts
  participant O as repos/orders.ts
  participant J as jobs/revenue-report.ts
  R->>Q: quote(cart), body checked by zod
  Q->>T: tax on subtotalCents
  Q->>O: insert orders row
  J->>O: nightly, reads subtotal_cents
```

**After this change**
```mermaid
flowchart LR
  R[routes/checkout.ts<br/>+ couponCode]:::changed --> Q[CheckoutService.quote<br/>discount before tax]:::changed
  Q --> AC[applyCoupon]:::new --> CR[(coupons table)]:::new
  Q --> T[tax.ts]
  Q --> O[(orders<br/>+ discount_cents)]:::changed
  O -.-> J[revenue-report job<br/>subtotal_cents unchanged]
  classDef new fill:#dcfce7,stroke:#15803d,color:#14532d
  classDef changed fill:#fef9c3,stroke:#a16207,color:#713f12
```

- **Will change:** `api/services/checkout.ts:41` applies the discount before tax; `api/repos/orders.ts:30` stores `discount_cents`; new coupons table, repo and domain function.
- **Blast radius:** `api/jobs/revenue-report.ts:18` reads `subtotal_cents` and assumes it equals the line-item sum (D4).
- **Tests today:** `quote()` has none (`api/services/checkout.ts:41`), so slice 1 adds them.
- **Surprises:** tax rounding happens in two places (`api/services/tax.ts:12` and `api/repos/orders.ts:44`). Slice 5 must not add a third.

**Conventions here** (new code must look like this)
| Convention | Example |
|---|---|
| Money is integer cents, `*Cents` in code and `*_cents` in SQL | `api/repos/orders.ts:30` |
| Request bodies are validated with zod in the route, never in services | `api/routes/checkout.ts:22` |
| Services are plain functions taking a repo argument; no classes, no globals | `api/services/checkout.ts:41` |
| One migration per change, numbered, never edited after merge | `db/migrations/0007_orders.sql:1` |
| Pure rules get table-driven tests next to them in `__tests__/` | `api/services/__tests__/tax.test.ts:1` |

<details><summary>Evidence: entry point, flow and data, step by step</summary>

1. `POST /checkout` validates the body with zod and calls `quote(cart)` (`api/routes/checkout.ts:22`).
2. `CheckoutService.quote()` sums line items into `subtotalCents` (`api/services/checkout.ts:41`).
3. Tax is computed on the subtotal (`api/services/tax.ts:12`).
4. The `orders` row is inserted with `subtotal_cents`, `tax_cents`, `total_cents` (`api/repos/orders.ts:30`).
5. Data: the `orders` table (`db/migrations/0007_orders.sql:1`). No coupons table exists.

</details>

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

**D4:** keeps the revenue report correct without touching it. Reviewers check: no slice writes the discounted value into `subtotal_cents`.

## 5. Slices

<!-- TIPS:SLICE-MAP:BEGIN (generated by `tips plan graph --write`; do not edit by hand) -->
```mermaid
flowchart LR
  S1["1 · Characterization tests for quote()<br/><i>done</i>"]:::done
  S2["2 · coupons table + repo (unused)<br/><i>done</i>"]:::done
  S3["3 · discount_cents on orders (default 0)<br/><i>in review</i>"]:::review
  S4["4 · Pure applyCoupon() domain function<br/><i>in progress</i>"]:::progress
  S5["5 · Wire coupon into quote() behind flag<br/><i>todo</i>"]:::todo
  S6["6 · Receipt shows discount; enable flag in staging<br/><i>todo</i>"]:::todo
  S1 --> S5
  S2 --> S5
  S3 --> S5
  S4 --> S5
  S5 --> S6
  classDef done fill:#dcfce7,stroke:#15803d,color:#14532d
  classDef review fill:#fef9c3,stroke:#a16207,color:#713f12
  classDef progress fill:#dbeafe,stroke:#1d4ed8,color:#1e3a8a
  classDef blocked fill:#fee2e2,stroke:#b91c1c,color:#7f1d1d
  classDef todo fill:#f3f4f6,stroke:#6b7280,color:#111827
```
<!-- TIPS:SLICE-MAP:END -->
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
- **Shape:** none (tests only)
- **Mirror:** `api/services/__tests__/tax.test.ts` for table-driven tests
- **Model:** light — tests only, clear Mirror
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
- **Shape:** `coupons(code text primary key, kind, value, currency, expires_at)` · `findByCode(db, code) → Coupon | null`
- **Mirror:** `db/migrations/0007_orders.sql` for the migration, `api/repos/orders.ts` for the repo
- **Model:** standard — new migration and repo, nothing reads them yet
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
- **Shape:** `orders.discount_cents integer not null default 0`
- **Mirror:** `db/migrations/0007_orders.sql`, `api/repos/orders.ts:30`
- **Model:** standard — changes a stored table, default 0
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
- **Shape:** `applyCoupon(subtotalCents, coupon, now) → { discountCents } | { error: 'COUPON_INVALID' }`
- **Mirror:** `api/services/tax.ts` for a pure money rule, `api/services/__tests__/tax.test.ts` for tests
- **Model:** strong — money and rounding rules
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
- **Shape:** `quote(cart, { couponCode? }, repos) → { subtotalCents, discountCents, taxCents, totalCents }`
- **Mirror:** `api/routes/checkout.ts:22` for validation and errors, `api/services/checkout.ts:41` for the service
- **Model:** strong — changes what customers pay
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
- **Shape:** `<Receipt discountCents?>` · `checkout.coupons: true` in staging
- **Mirror:** `web/src/checkout/Receipt.tsx` itself: add the row the way tax is shown
- **Model:** standard — UI behind a flag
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
| Slice | Branch | PR | Checks | Approved by | Date | Built with | Mirror read |
|---|---|---|---|---|---|---|---|
| 1 | `tips/SHOP-482-coupon-codes/01-characterization-tests` | https://github.com/example/shop/pull/101 | tests ✅, tips check ✅ | A. Engineer | 2026-12-16 | unknown | `api/services/__tests__/tax.test.ts`: table-driven cases |
| 2 | `tips/SHOP-482-coupon-codes/02-coupons-table` | https://github.com/example/shop/pull/102 | tests ✅, tips check ✅ | A. Engineer | 2026-12-16 | unknown | `db/migrations/0007_orders.sql`: up/down layout; `api/repos/orders.ts`: query helpers |
| 3 | `tips/SHOP-482-coupon-codes/03-orders-discount-column` | https://github.com/example/shop/pull/104 | tests ✅, tips check ✅ (scope warning: migration file) | A. Engineer | 2026-12-17 | unknown | `db/migrations/0007_orders.sql`: column style; `api/repos/orders.ts`: row mapping |
