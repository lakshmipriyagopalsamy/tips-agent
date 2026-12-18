# SHOP-482: Customers can apply a coupon code at checkout

> Reference plan for the TIPS demo shop. Generate your own with `/tips-plan` first, then compare.

| | |
|---|---|
| Implementer | Demo Engineer |
| Status | sliced |
| Packs loaded | core/design-basics, core/small-prs, team/shop-team, domains/payments, practices/feature-flags, practices/tdd |
| Last updated | 2026-12-16 |
| Planned with | unknown (example plan) |

## Summary
**What changes:** Customers can type `WELCOME10` or `SAVE5` at checkout and pay less. Unknown or expired codes are rejected with an error and no order is created. Ships behind the `checkout.coupons` flag, off by default.

```mermaid
flowchart LR
  A[Customer sends couponCode] --> B{Valid and<br/>not expired?}
  B -- yes --> C[Discount before tax] --> D[Order saved with<br/>discount_cents]
  B -- no --> E[422 COUPON_INVALID<br/>no order]
```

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
**Today**
```mermaid
sequenceDiagram
  participant C as Client
  participant S as server.js handleCheckout
  participant Q as checkout.js quote
  participant T as tax.js computeTax
  participant O as orders.js createOrder
  participant R as reports/revenue.js
  C->>S: POST /checkout {cartId, items}
  S->>Q: quote(cart)
  Q->>T: computeTax(subtotalCents)
  T-->>Q: taxCents
  Q-->>S: subtotal, tax, total
  S->>O: createOrder(totals)
  O-->>S: order
  S-->>C: 201 order
  R->>O: later, sums subtotal_cents and tax_cents
```

**After this change**
```mermaid
flowchart LR
  C[Client<br/>+ couponCode] --> S[handleCheckout<br/>validates couponCode]:::changed
  S --> F{flag<br/>checkout.coupons}:::new
  F -- off --> Q[quote<br/>discount before tax]:::changed
  F -- on --> CP[coupons.js<br/>applyCoupon]:::new
  CP -- invalid or expired --> E[422 COUPON_INVALID]:::new
  CP -- discount --> Q
  Q --> T[computeTax]
  Q --> O[createOrder<br/>+ discount_cents]:::changed
  O -.-> R[revenue report<br/>subtotal_cents unchanged]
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

**D2:** an error tells the customer what happened; a silent ignore would charge more than they expected. Reviewers check: no order is saved on error.
**D4:** `revenue.js` keeps working unchanged. Reviewers check: `subtotal_cents` is never the discounted amount.

<details><summary>D4: order data after the change</summary>

```mermaid
erDiagram
  ORDER {
    int subtotal_cents "sum of line items, unchanged"
    int discount_cents "NEW, 0 when no coupon"
    int tax_cents "8% of subtotal minus discount"
    int total_cents "subtotal - discount + tax"
  }
```

</details>

## 5. Slices

<!-- TIPS:SLICE-MAP:BEGIN (generated by `tips plan graph --write`; do not edit by hand) -->
```mermaid
flowchart LR
  S1["1 · Characterization tests for quote() and checko…<br/><i>todo</i>"]:::todo
  S2["2 · Pure applyCoupon() and coupon lookup<br/><i>todo</i>"]:::todo
  S3["3 · discount_cents on orders (default 0)<br/><i>todo</i>"]:::todo
  S4["4 · Accept couponCode at checkout behind a flag<br/><i>todo</i>"]:::todo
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
- **Tests:** empty cart, one item, several items, tax rounding edge, 400 on missing `cartId`.
- **Verify:** `npm test`
- **Deploy notes:** none
- **Rollback:** plain revert
- **Prompt:** [slice-01-characterization-tests.md](slice-01-characterization-tests.md)

### Slice 2 — Pure `applyCoupon()` and coupon lookup
- **Purpose:** Discount math, rounding and expiry in one pure function, not called yet.
- **Shape:** `findCoupon(code, now) → coupon | null` · `applyCoupon(subtotalCents, coupon) → { discountCents }`
- **Mirror:** `src/tax.js` for a small pure module, `test/tax.test.js` for tests
- **Model:** strong — money and rounding rules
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
- **Shape:** `createOrder({ cartId, subtotalCents, discountCents = 0, taxCents, totalCents }) → order`
- **Mirror:** `src/orders.js:4` itself: add the field the same way
- **Model:** standard — one stored field, always 0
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
- **Shape:** `isOn(name) → boolean` · `quote(cart, { discountCents = 0 }) → { subtotalCents, discountCents, taxCents, totalCents }`
- **Mirror:** `src/server.js:9` for the error response, `src/tax.js` for the flags module
- **Model:** strong — changes what customers pay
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
| Slice | Branch | PR | Checks | Approved by | Date | Built with | Mirror read |
|---|---|---|---|---|---|---|---|
