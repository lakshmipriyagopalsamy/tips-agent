# SHOP-482: Customers can apply a coupon code at checkout

> Reference plan for the TIPS demo shop with `audience: builder`: the same ticket and slices as [the engineer plan](../SHOP-482-coupon-codes/plan.md), written for a non-technical person building the app. Compare the two Summaries. The slice prompts are shared, because they are written for the AI, not the person.

| | |
|---|---|
| Implementer | Demo Builder |
| Status | sliced |
| Packs loaded | core/design-basics, core/small-prs, team/shop-team, domains/payments, practices/feature-flags, practices/tdd |
| Last updated | 2026-12-17 |

## Summary
**What changes:** Customers can type a coupon code at checkout and pay less. WELCOME10 takes 10% off and SAVE5 takes 5.00 off, until their expiry dates. A wrong or expired code shows an error, and the customer can try again. Coupons stay switched off until you turn them on for the campaign.

**Watch out:** Finance's revenue report must not change, so the discount is stored on its own. Three of the four steps handle money, so an engineer must review them before they go live.

**Understanding check:** 2 of 3 solid, 1 talked through (what a customer sees with a wrong code).

**Your decisions** (need your judgement)
| ID | In plain words | Chosen |
|---|---|---|
| D2 | If a code is wrong or expired, should checkout stop, or carry on without a discount? | Stop and show an error; no order is made |
| D3 | 10% of 19.95 is 1.995. Round the discount up or down? | Up: the customer gets the half cent (Finance agreed) |
| D5 | Turn coupons on straight away, or keep them off until the campaign starts? | Off until you switch them on |

**Routine decisions** (AI defaults you accepted, details in §4): D1 money kept in whole cents (payments pack) · D4 discount stored separately, so Finance's report is unchanged (team pack)

**Slices** (4 steps, all small)
| # | What you get after this step | Size | Risk | Engineer review |
|---|---|---|---|---|
| 1 | Nothing visible: safety tests for today's checkout | small | low | no |
| 2 | The coupon rules exist, but checkout doesn't use them yet | small | low | yes (money) |
| 3 | Orders can record a discount, always zero for now | small | low | yes (stored data) |
| 4 | Checkout accepts coupons when you switch them on | medium | medium | yes (money) |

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
1. Q: Can a customer use more than one coupon on an order? — A: No, one only.
2. Q: Where do coupons come from? — A: A fixed list for the launch campaign; adding one needs a small change by the AI.

## 2. Current state → Change
_For the AI and any engineer who helps. In chat, the builder got: "Today checkout adds up the items, adds 8% tax and saves the order. Nothing handles discounts. Finance has a report that adds up what was sold, and it would give wrong numbers if a discount were mixed into the price."_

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
| 1 | A customer buys 20.00 of goods with WELCOME10. Is the 10% taken off before or after tax? | "Before, so they pay less tax too" | ✅ | — |
| 2 | Finance's report adds up what was sold. Why would mixing the discount into the price be a problem? | "Their sales numbers would look lower than what we actually sold" | ✅ | — |
| 3 | A customer types SAVE5 on 1 February 2027. What should they see? | "The discount anyway?" | 🟡 | Talked through: it expired on 31 January, so they see an error and can carry on without it |

## 4. Decision log
| ID | Decision | Options considered | Chosen | Decided by | Approved | Slice |
|---|---|---|---|---|---|---|
| D1 | Money for fixed coupons | float dollars; integer cents | integer cents (`amountCents`) | default (payments pack), accepted by Demo Builder | yes | 2 |
| D2 | Wrong or expired code | carry on without discount; stop with an error | stop with 422 `COUPON_INVALID`, no order created | Demo Builder | yes | 4 |
| D3 | Rounding a percentage discount | round up; round down | half-up to the cent on the discount | Demo Builder, agreed with Finance | yes | 2 |
| D4 | Meaning of `subtotal_cents` | store discounted value; add `discount_cents` | add `discount_cents`; subtotal unchanged | default (team pack), accepted by Demo Builder | yes | 3, 4 |
| D5 | When coupons go live | straight away; off until switched on | flag `checkout.coupons` in `src/flags.js`, default off | Demo Builder | yes | 4 |

**D2. If a code is wrong or expired, should checkout stop, or carry on without a discount?**
- Context: the customer typed the code expecting to pay less; carrying on silently would charge them more than they expected.
- Options: A) carry on without the discount · B) stop and show an error.
- Recommend: **B**. The customer knows what happened and can fix the code or carry on.
- Consequences: one more error message to word; an engineer checks no order is saved on error.

**D3. 10% of 19.95 is 1.995. Round the discount up or down?**
- Context: money must be whole cents; the payments pack requires a decided rounding rule.
- Options: A) round half up (customer gets the cent) · B) round down (the shop keeps it).
- Recommend: **A**, the same way tax is rounded today. Finance agreed.
- Consequences: at most half a cent per order in the customer's favour.

**D5. Turn coupons on straight away, or keep them off until the campaign starts?**
- Context: the payments pack says money changes ship switched off first.
- Options: A) on when released · B) off until you switch them on.
- Recommend: **B**. You can release safely and switch on when the email goes out.
- Consequences: one extra small step later to switch coupons on.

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
- **Tests:** today's totals, tax rounding and the missing-cart error.
- **Verify:** `npm test`
- **Rollback:** plain revert
- **Try it:** nothing changes for customers. Check out a basket as usual: the total is the same as before.
- **Engineer review:** no
- **Prompt:** [slice-01-characterization-tests.md](../SHOP-482-coupon-codes/slice-01-characterization-tests.md)

### Slice 2 — Pure `applyCoupon()` and coupon lookup
- **Purpose:** Discount math, rounding and expiry in one pure function, not called yet.
- **Behaviour change:** no
- **Implements:** D1, D3
- **Files expected:** `src/coupons.js`, `test/coupons.test.js`
- **Must not touch:** `src/checkout.js`, `src/server.js`, `src/orders.js`, `src/reports/**`
- **Tests:** percent, fixed, capped at subtotal, half-cent rounding, expired, unknown.
- **Verify:** `npm test`
- **Rollback:** plain revert
- **Try it:** nothing visible yet. Ask the AI to show you the test results: WELCOME10 on 19.95 gives 2.00 off.
- **Engineer review:** yes (money rules)
- **Prompt:** [slice-02-apply-coupon.md](../SHOP-482-coupon-codes/slice-02-apply-coupon.md)

### Slice 3 — `discount_cents` on orders (default 0)
- **Purpose:** Orders can store a discount while `subtotal_cents` keeps its meaning (D4).
- **Behaviour change:** no (always 0 until slice 4)
- **Implements:** D4
- **Files expected:** `src/orders.js`, `test/orders.test.js`
- **Must not touch:** `src/checkout.js`, `src/reports/**`
- **Tests:** new orders have `discount_cents: 0` unless given.
- **Verify:** `npm test`
- **Rollback:** plain revert
- **Try it:** place an order: it now shows a discount of 0, and the total is unchanged.
- **Engineer review:** yes (changes stored orders)
- **Prompt:** [slice-03-orders-discount.md](../SHOP-482-coupon-codes/slice-03-orders-discount.md)

### Slice 4 — Accept `couponCode` at checkout behind a flag
- **Purpose:** With `checkout.coupons` on, apply a valid coupon before tax and store the discount.
- **Behaviour change:** yes, only with the flag on.
- **Implements:** D2, D4, D5
- **Files expected:** `src/flags.js`, `src/checkout.js`, `src/server.js`, `test/checkout.coupons.test.js`
- **Must not touch:** `src/reports/**`, `src/tax.js`
- **Tests:** flag off: slice-1 tests unchanged; flag on: AC1–AC4.
- **Verify:** `npm test`
- **Rollback:** flag off, or plain revert.
- **Try it:** with coupons switched off, a code makes no difference. Switch them on: WELCOME10 takes 10% off, SAVE5 takes 5.00 off, and a made-up code shows an error with no order saved.
- **Engineer review:** yes (money; must be reviewed before switching coupons on)
- **Prompt:** [slice-04-checkout-coupon-flag.md](../SHOP-482-coupon-codes/slice-04-checkout-coupon-flag.md)

## 6. Delivery log
| Slice | Branch | PR | Checks | Approved by | Date |
|---|---|---|---|---|---|
