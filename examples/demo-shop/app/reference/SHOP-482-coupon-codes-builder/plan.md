# SHOP-482: Customers can apply a coupon code at checkout

> Reference plan for the TIPS demo shop with `audience: builder`: the same ticket and slices as [the engineer plan](../SHOP-482-coupon-codes/plan.md), written for a non-technical person building the app. Compare the two Summaries. The slice prompts are shared, because they are written for the AI, not the person.

| | |
|---|---|
| Implementer | Demo Builder |
| Status | sliced |
| Packs loaded | core/design-basics, core/small-prs, team/shop-team, domains/payments, practices/feature-flags, practices/tdd |
| Last updated | 2026-12-17 |
| Planned with | unknown (example plan) |

## Summary
**What changes:** Customers can type a coupon code at checkout and pay less. WELCOME10 takes 10% off and SAVE5 takes 5.00 off, until their expiry dates. A wrong or expired code shows an error, and the customer can try again. Coupons stay switched off until you turn them on for the campaign.

```mermaid
flowchart LR
  A[Customer types a code] --> B{Code OK and<br/>not expired?}
  B -- yes --> C[Price drops<br/>before tax] --> D[Order saved,<br/>discount shown]
  B -- no --> E[Message: code<br/>not valid]
```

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
**Today**
```mermaid
flowchart LR
  A[Customer checks out] --> B[Add up the items] --> C[Add 8% tax] --> D[Save the order]
  D -.-> R[Finance report<br/>adds up what was sold]
```

**After this change**
```mermaid
flowchart LR
  A[Customer checks out<br/>with a code] --> S{Coupons<br/>switched on?}:::new
  S -- no --> B[Add up the items]
  S -- yes --> K[Check the code]:::new
  K -- not valid --> E[Show a message]:::new
  K -- valid --> B
  B --> X[Take off the discount]:::new --> C[Add tax]:::changed --> D[Save the order<br/>and the discount]:::changed
  D -.-> R[Finance report<br/>unchanged]
  classDef new fill:#dcfce7,stroke:#15803d,color:#14532d
  classDef changed fill:#fef9c3,stroke:#a16207,color:#713f12
```

- **Will change:** `src/server.js:8` accepts `couponCode`; `src/checkout.js:13` taxes the discounted amount; `src/orders.js:4` stores `discount_cents`; new `src/coupons.js`, `src/flags.js`.
- **Blast radius:** `src/reports/revenue.js:7` sums `subtotal_cents` as goods sold, so the subtotal must keep its meaning (D4).
- **Tests today:** only `test/tax.test.js:5`; `quote()` and `handleCheckout()` have none, so slice 1 adds them.
- **Surprises:** `quote()` doesn't validate `priceCents` or `quantity` (`src/checkout.js:10`). Out of scope; noted for a follow-up.

**Conventions here** (new code must look like this)
| Convention | Example |
|---|---|
| Money is integer cents: `*Cents` in code, `*_cents` on stored orders | `src/checkout.js:3`, `src/orders.js:8` |
| Bad input to a pure function throws `TypeError` or `RangeError` | `src/tax.js:5` |
| HTTP errors return `{ status, json: { code, message } }`, codes in UPPER_SNAKE | `src/server.js:9` |
| Small modules of exported functions, one comment line on top, no classes | `src/tax.js:1` |
| Tests: `node:test` with `assert/strict`, one behaviour per `test()` | `test/tax.test.js:1` |

<details><summary>Evidence: entry point, flow and data, step by step</summary>

1. `POST /checkout` enters `handleCheckout`, which checks `cartId` and `items` (`src/server.js:7`).
2. `quote()` sums `priceCents × quantity` into `subtotalCents` (`src/checkout.js:9`).
3. `computeTax()` applies 8%, rounded to the cent (`src/tax.js:4`).
4. `createOrder()` stores `subtotal_cents`, `tax_cents` and `total_cents`, and drops any other field (`src/orders.js:4`).
5. Orders live in an in-memory array that stands in for the `orders` table (`src/orders.js:2`). No coupons exist.

</details>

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
Chosen: **stop and show an error.** The customer knows what happened and can fix the code or carry on.

<details><summary>Context and options</summary>

- Context: the customer typed the code expecting to pay less; carrying on silently would charge them more than they expected.
- Options: A) carry on without the discount · B) stop and show an error.
- Consequences: one more error message to word; an engineer checks no order is saved on error.

</details>

**D3. 10% of 19.95 is 1.995. Round the discount up or down?**
Chosen: **round half up**, the same way tax is rounded today. Finance agreed.

<details><summary>Context and options</summary>

- Context: money must be whole cents; the payments pack requires a decided rounding rule.
- Options: A) round half up (customer gets the cent) · B) round down (the shop keeps it).
- Consequences: at most half a cent per order in the customer's favour.

</details>

**D5. Turn coupons on straight away, or keep them off until the campaign starts?**
Chosen: **off until you switch them on.** You can release safely and switch on when the email goes out.

<details><summary>Context and options</summary>

- Context: the payments pack says money changes ship switched off first.
- Options: A) on when released · B) off until you switch them on.
- Consequences: one extra small step later to switch coupons on.

</details>

## 5. Slices

<!-- TIPS:SLICE-MAP:BEGIN (generated by `tips plan graph --write`; do not edit by hand) -->
```mermaid
flowchart LR
  S1["1 · Nothing visible: safety tests for today's che…<br/><i>todo</i>"]:::todo
  S2["2 · The coupon rules exist, but checkout doesn't…<br/><i>todo</i><br/>⚑ engineer review"]:::todo
  S3["3 · Orders can record a discount, always zero for…<br/><i>todo</i><br/>⚑ engineer review"]:::todo
  S4["4 · Checkout accepts coupons when you switch them…<br/><i>todo</i><br/>⚑ engineer review"]:::todo
  S1 --> S4
  S2 --> S4
  S3 --> S4
  classDef done fill:#dcfce7,stroke:#15803d,color:#14532d
  classDef review fill:#fef9c3,stroke:#a16207,color:#713f12
  classDef progress fill:#dbeafe,stroke:#1d4ed8,color:#1e3a8a
  classDef blocked fill:#fee2e2,stroke:#b91c1c,color:#7f1d1d
  classDef todo fill:#f3f4f6,stroke:#6b7280,color:#111827
```
<!-- TIPS:SLICE-MAP:END -->
| # | Title | Why (one sentence) | Est. lines | Depends on | Risk | Status |
|---|---|---|---|---|---|---|
| 1 | Characterization tests for `quote()` and checkout | Pin today's behaviour before changing it | 0 | — | low | todo |
| 2 | Pure `applyCoupon()` and coupon lookup | Discount rules in one tested function, unused | 60 | — | low | todo |
| 3 | `discount_cents` on orders (default 0) | Store the discount without changing subtotal | 20 | — | low | todo |
| 4 | Accept `couponCode` at checkout behind a flag | The behaviour change, dark-launched | 80 | 1, 2, 3 | medium | todo |

### Slice 1 — Characterization tests for `quote()` and checkout
- **Purpose:** Pin current totals and responses so later slices can prove nothing changed with the flag off.
- **Shape:** none (tests only)
- **Mirror:** `test/tax.test.js` for test style
- **Model:** light — tests only, clear Mirror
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
- **Shape:** `findCoupon(code, now) → coupon | null` · `applyCoupon(subtotalCents, coupon) → { discountCents }`
- **Mirror:** `src/tax.js` for a small pure module, `test/tax.test.js` for tests
- **Model:** strong — money and rounding rules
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
- **Shape:** `createOrder({ cartId, subtotalCents, discountCents = 0, taxCents, totalCents }) → order`
- **Mirror:** `src/orders.js:4` itself: add the field the same way
- **Model:** standard — one stored field, always 0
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
- **Shape:** `isOn(name) → boolean` · `quote(cart, { discountCents = 0 }) → { subtotalCents, discountCents, taxCents, totalCents }`
- **Mirror:** `src/server.js:9` for the error response, `src/tax.js` for the flags module
- **Model:** strong — changes what customers pay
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
| Slice | Branch | PR | Checks | Approved by | Date | Built with | Mirror read |
|---|---|---|---|---|---|---|---|
