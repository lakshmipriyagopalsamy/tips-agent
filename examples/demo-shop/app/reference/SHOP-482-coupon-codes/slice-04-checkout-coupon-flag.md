# Implementation prompt — SHOP-482 slice 4: Accept couponCode at checkout behind a flag

> Paste this whole file into a fresh AI coding session at the root of the demo shop.

## Your task
Add `src/flags.js` with `isOn(name)` (reads `process.env.FLAGS`, comma-separated; `checkout.coupons` default off). When it's on, `handleCheckout` accepts optional `couponCode`, `quote()` applies the coupon before tax, and the order stores `discount_cents`. With the flag off, behaviour is exactly as today.

**Non-goals (do NOT do these in this change):**
- Receipt or UI changes. Usage limits. Touching the revenue report or tax.

## Context: how it works today
- `POST /checkout` → `handleCheckout` (`src/server.js:7`) → `quote()` (`src/checkout.js:5`) → `computeTax()` (`src/tax.js:4`) → `createOrder()` (`src/orders.js:4`).
- All money is integer cents. `src/reports/revenue.js` treats `subtotal_cents` as goods sold.

## Shape
`isOn(name) → boolean` · `quote(cart, { discountCents = 0 }) → { subtotalCents, discountCents, taxCents, totalCents }`

## Make it look like the code around it
- **Mirror:** `src/server.js:9` for the error response, `src/tax.js` for the flags module. Read it first. Match its structure, naming, error handling and test style.
- **Conventions here:**
  - Money is integer cents: `*Cents` in code, `*_cents` on stored orders (`src/checkout.js:3`, `src/orders.js:8`)
  - Bad input to a pure function throws `TypeError` or `RangeError` (`src/tax.js:5`)
  - HTTP errors return `{ status, json: { code, message } }`, codes in UPPER_SNAKE (`src/server.js:9`)
  - Small modules of exported functions, one comment line on top, no classes (`src/tax.js:1`)
  - Tests: `node:test` with `assert/strict`, one behaviour per `test()` (`test/tax.test.js:1`)
- Reuse existing helpers before writing new ones. Add no new dependency or pattern unless a decision says so.
- If the mirrored code does something you think is wrong, follow it anyway and say so in your walkthrough. Don't fix it in this slice.

## Decisions already made (do not re-decide)
- **D2:** unknown/expired code → 422 `{ code: "COUPON_INVALID", message }`, no order created.
- **D4:** `subtotal_cents` unchanged; tax is computed on `subtotal − discount`; store `discount_cents`.
- **D5:** behind `checkout.coupons`, default off.

If you believe a decision is wrong or impossible, STOP and explain why instead of working around it.

## Scope
- Files you are expected to change: `src/flags.js`, `src/checkout.js`, `src/server.js`, `test/checkout.coupons.test.js`
- Files you must NOT change: `src/reports/**`, `src/tax.js`
- Budget: at most 80 changed lines of non-test code. If you cannot finish within budget or scope, STOP and report what remains and a suggested split.

## Team conventions (from team/shop-team)
- Business rules are pure functions; I/O stays in `src/server.js` and `src/orders.js`.
- Client errors are `{ code, message }` with an UPPER_SNAKE `code`.
- Tests use `node:test` in `test/`, named for behaviour.

## Tests
- Flag off: all slice-1 tests pass unchanged, and `couponCode` is ignored.
- Flag on: WELCOME10 and SAVE5 totals (AC1, AC2); unknown and expired → 422 and no order (AC3); order has `discount_cents` (AC4).
- Run: `npm test`

## When you are done
Reply with a PR walkthrough: summary, what changed (by intent), how to review (which file first), how it was tested, where the code differs from the Mirror and why, anything you were unsure about.

Put this line in the PR description: `TIPS-Slice: SHOP-482-coupon-codes#4`
