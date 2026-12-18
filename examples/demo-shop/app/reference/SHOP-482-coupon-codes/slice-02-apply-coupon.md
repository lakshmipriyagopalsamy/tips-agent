# Implementation prompt — SHOP-482 slice 2: Pure applyCoupon() and coupon lookup

> Paste this whole file into a fresh AI coding session at the root of the demo shop.

## Your task
Create `src/coupons.js` exporting `findCoupon(code, now)` (static list: `WELCOME10` 10% until 2027-03-31, `SAVE5` 500 cents until 2027-01-31) and `applyCoupon(subtotalCents, coupon) → { discountCents }`. Nothing calls them yet.

**Non-goals (do NOT do these in this change):**
- Calling these from checkout. Storing anything.

## Context: how it works today
- `POST /checkout` → `handleCheckout` (`src/server.js:7`) → `quote()` (`src/checkout.js:5`) → `computeTax()` (`src/tax.js:4`) → `createOrder()` (`src/orders.js:4`).
- All money is integer cents. `src/reports/revenue.js` treats `subtotal_cents` as goods sold.

## Shape
`findCoupon(code, now) → coupon | null` · `applyCoupon(subtotalCents, coupon) → { discountCents }`

## Make it look like the code around it
- **Mirror:** `src/tax.js` for a small pure module, `test/tax.test.js` for tests. Read it first. Match its structure, naming, error handling and test style.
- **Conventions here:**
  - Money is integer cents: `*Cents` in code, `*_cents` on stored orders (`src/checkout.js:3`, `src/orders.js:8`)
  - Bad input to a pure function throws `TypeError` or `RangeError` (`src/tax.js:5`)
  - HTTP errors return `{ status, json: { code, message } }`, codes in UPPER_SNAKE (`src/server.js:9`)
  - Small modules of exported functions, one comment line on top, no classes (`src/tax.js:1`)
  - Tests: `node:test` with `assert/strict`, one behaviour per `test()` (`test/tax.test.js:1`)
- Reuse existing helpers before writing new ones. Add no new dependency or pattern unless a decision says so.
- If the mirrored code does something you think is wrong, follow it anyway and say so in your walkthrough. Don't fix it in this slice.

## Decisions already made (do not re-decide)
- **D1:** fixed amounts are integer cents (`amountCents`).
- **D3:** percentage discount rounds half-up to the cent.

If you believe a decision is wrong or impossible, STOP and explain why instead of working around it.

## Scope
- Files you are expected to change: `src/coupons.js`, `test/coupons.test.js`
- Files you must NOT change: `src/checkout.js`, `src/server.js`, `src/orders.js`, `src/reports/**`
- Budget: at most 60 changed lines of non-test code. If you cannot finish within budget or scope, STOP and report what remains and a suggested split.

## Team conventions (from team/shop-team)
- Business rules are pure functions; I/O stays in `src/server.js` and `src/orders.js`.
- Client errors are `{ code, message }` with an UPPER_SNAKE `code`.
- Tests use `node:test` in `test/`, named for behaviour.

## Tests
- Percent; fixed; fixed larger than subtotal clamps discount to the subtotal; half-up at .5 cent; expired → null; unknown → null; codes are case-insensitive.
- Run: `npm test`

## When you are done
Reply with a PR walkthrough: summary, what changed (by intent), how to review (which file first), how it was tested, where the code differs from the Mirror and why, anything you were unsure about.

Put this line in the PR description: `TIPS-Slice: SHOP-482-coupon-codes#2`
