# SHOP-482: Customers can apply a coupon code at checkout

> Reference plan for the TIPS demo shop. Generate your own with `/tips-plan` first, then compare.

| | |
|---|---|
| Implementer | Demo Engineer |
| Status | sliced |
| Packs loaded | core/design-basics, core/small-prs, team/shop-team, domains/payments, practices/feature-flags, practices/tdd |
| Last updated | 2026-12-16 |

## Summary
**What changes:** Customers can type `WELCOME10` or `SAVE5` at checkout and pay less. Unknown or expired codes are rejected with an error and no order is created. Ships behind the `checkout.coupons` flag, off by default.

**Watch out:** Finance's revenue report reads `subtotal_cents`, so its meaning stays the same (D4); changes to `src/reports/**` need Finance review.

**Understanding check:** 1 of 3 solid, 2 followed up and resolved (discount before tax, who reads `subtotal_cents`).

**Your decisions** (need your judgement)
| ID | In plain words | Chosen |
|---|---|---|
| D2 | Bad code: stop with an error, or ignore it? | 422 `COUPON_INVALID`, no order |
| D3 | How to round percentage discounts | Half-up to the cent (Finance) |
| D4 | Does `subtotal_cents` start including discounts? | No: new `discount_cents` field |

**Routine decisions** (team defaults, details in §4): D1 integer cents (payments pack) · D5 flag in `src/flags.js`, default off (team pack)

**Slices** (4 PRs, largest about 80 lines)
| # | What you get after this step | Size | Risk |
|---|---|---|---|
| 1 | Tests that pin today's checkout | tests only | low |
| 2 | Coupon rules in one tested function, unused | 60 | low |
| 3 | Orders can store a discount, always 0 | 20 | low |
| 4 | Checkout accepts coupons, flag off | 80 | medium |

## 1. Requirement
**Restatement:** At checkout a customer may send one coupon code. If it exists and has not expired, the subtotal is reduced by a percentage or a fixed amount before tax, and the discount is stored on the order and returned. Unknown or expired codes return an error and leave the order unchanged.

**Acceptance criteria**
- [ ] AC1 `WELCOME10` takes 10% off the subtotal before tax.
- [ ] AC2 `SAVE5` takes 500 cents off, never below zero. (proposed)
- [ ] AC3 Unknown or expired code → 422 `{ code: "COUPON_INVALID" }`; no order created.
- [ ] AC4 The order stores and returns `discount_cents`. (proposed)

**Out of scope**
- Admin for creating coupons, usage limits, stacking coupons, receipt UI.

**Open questions → answers / assumptions**
1. Q: One coupon per order? — A: Yes.
2. Q: Where do coupons come from? — A: A static list in code for the launch campaign (assumption, agreed with PM).

## 2. Current state → Change
**Entry points**
- `POST /checkout` → `handleCheckout` (`src/server.js:7`)

**Flow today**
1. `handleCheckout` validates `cartId` and `items` (`src/server.js:8`).
2. `quote()` sums `priceCents × quantity` into `subtotalCents` (`src/checkout.js:9`).
3. `computeTax()` applies 8% to the subtotal (`src/tax.js:4`).
4. `createOrder()` stores `subtotal_cents`, `tax_cents`, `total_cents` (`src/orders.js:4`).

**Data**
- In-memory `orders` (`src/orders.js:2`). No coupons exist.

**Will change**
- `src/server.js` — accept `couponCode`, map errors to 422.
- `src/checkout.js` — apply discount before tax.
- `src/orders.js` — new `discount_cents`.
- New `src/coupons.js`, new `src/flags.js`.

**Blast radius**
- `src/reports/revenue.js:7` sums `subtotal_cents` as goods sold; it breaks silently if subtotal starts including discounts.

**Existing tests / gaps**
- Only `test/tax.test.js`. `quote()` and `handleCheckout` are untested.

**Surprises**
- `quote()` does not validate `priceCents` or `quantity`.

## 3. Understanding check
| # | Question | Answer (summary) | Result | Follow-up |
|---|---|---|---|---|
| 1 | Where is tax calculated, and should the discount apply before or after it? | "In tax.js, discount after tax" | 🟡 | Resolved: discount applies before tax (`src/checkout.js:13`) |
| 2 | What else reads `subtotal_cents`? | "Nothing" | ❌ | Resolved: the revenue report (`src/reports/revenue.js:7`); led to D4 |
| 3 | Where should a bad coupon code be rejected? | "In handleCheckout, with a code" | ✅ | — |

## 4. Decision log
| ID | Decision | Options considered | Chosen | Decided by | Approved | Slice |
|---|---|---|---|---|---|---|
| D1 | Money for fixed coupons | float dollars; integer cents | integer cents (`amountCents`) | Demo Engineer | yes | 2 |
| D2 | Invalid code behaviour | ignore silently; 422 error | 422 `COUPON_INVALID`, no order created | Demo Engineer + PM | yes | 4 |
| D3 | Percentage rounding | half-up; banker's | half-up to the cent on the discount | Finance (via PM) | yes | 2 |
| D4 | Meaning of `subtotal_cents` | store discounted value; add `discount_cents` | add `discount_cents`; subtotal unchanged | Demo Engineer | yes | 3, 4 |
| D5 | Rollout | always on; flag default off | flag `checkout.coupons` in `src/flags.js`, default off | Demo Engineer | yes | 4 |

## 5. Slices
| # | Title | Why (one sentence) | Est. lines | Depends on | Risk | Status |
|---|---|---|---|---|---|---|
| 1 | Characterization tests for `quote()` and checkout | Pin today's behaviour before changing it | 0 | — | low | todo |
| 2 | Pure `applyCoupon()` and coupon lookup | Discount rules in one tested function, unused | 60 | — | low | todo |
| 3 | `discount_cents` on orders (default 0) | Store the discount without changing subtotal | 20 | — | low | todo |
| 4 | Accept `couponCode` at checkout behind a flag | The behaviour change, dark-launched | 80 | 1, 2, 3 | medium | todo |

### Slice 1 — Characterization tests for `quote()` and checkout
- **Purpose:** Pin current totals and responses so later slices can prove nothing changed with the flag off.
- **Behaviour change:** no
- **Implements:** none
- **Files expected:** `test/checkout.test.js`
- **Must not touch:** `src/**`
- **Tests:** empty cart, one item, several items, tax rounding edge, 400 on missing `cartId`.
- **Verify:** `npm test`
- **Deploy notes:** none
- **Rollback:** plain revert
- **Prompt:** [slice-01-characterization-tests.md](slice-01-characterization-tests.md)

### Slice 2 — Pure `applyCoupon()` and coupon lookup
- **Purpose:** Discount math, rounding and expiry in one pure function, not called yet.
- **Behaviour change:** no
- **Implements:** D1, D3
- **Files expected:** `src/coupons.js`, `test/coupons.test.js`
- **Must not touch:** `src/checkout.js`, `src/server.js`, `src/orders.js`, `src/reports/**`
- **Tests:** percent, fixed, fixed larger than subtotal clamps to 0, half-up at .5 cent, expired, unknown.
- **Verify:** `npm test`
- **Deploy notes:** none
- **Rollback:** plain revert
- **Prompt:** [slice-02-apply-coupon.md](slice-02-apply-coupon.md)

### Slice 3 — `discount_cents` on orders (default 0)
- **Purpose:** Orders can store a discount while `subtotal_cents` keeps its meaning (D4).
- **Behaviour change:** no (always 0 until slice 4)
- **Implements:** D4
- **Files expected:** `src/orders.js`, `test/orders.test.js`
- **Must not touch:** `src/checkout.js`, `src/reports/**`
- **Tests:** new orders have `discount_cents: 0` unless given.
- **Verify:** `npm test`
- **Deploy notes:** none
- **Rollback:** plain revert
- **Prompt:** [slice-03-orders-discount.md](slice-03-orders-discount.md)

### Slice 4 — Accept `couponCode` at checkout behind a flag
- **Purpose:** With `checkout.coupons` on, apply a valid coupon before tax and store the discount.
- **Behaviour change:** yes, only with the flag on.
- **Implements:** D2, D4, D5
- **Files expected:** `src/flags.js`, `src/checkout.js`, `src/server.js`, `test/checkout.coupons.test.js`
- **Must not touch:** `src/reports/**`, `src/tax.js`
- **Tests:** flag off: slice-1 tests unchanged; flag on: AC1–AC4.
- **Verify:** `npm test`
- **Deploy notes:** flag defaults off.
- **Rollback:** flag off, or plain revert.
- **Prompt:** [slice-04-checkout-coupon-flag.md](slice-04-checkout-coupon-flag.md)

## 6. Delivery log
| Slice | Branch | PR | Checks | Approved by | Date |
|---|---|---|---|---|---|
