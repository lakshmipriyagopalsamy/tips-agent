# Implementation prompt — SHOP-482 slice 1: Characterization tests for quote() and checkout

> Paste this whole file into a fresh AI coding session at the root of the demo shop.

## Your task
Add tests in `test/checkout.test.js` that pin what `quote()` and `handleCheckout()` return today. Do not change any code under `src/`.

**Non-goals (do NOT do these in this change):**
- Any production code change, even an obvious fix (the missing validation is noted for later).

## Context: how it works today
- `POST /checkout` → `handleCheckout` (`src/server.js:7`) → `quote()` (`src/checkout.js:5`) → `computeTax()` (`src/tax.js:4`) → `createOrder()` (`src/orders.js:4`).
- All money is integer cents. `src/reports/revenue.js` treats `subtotal_cents` as goods sold.

## Decisions already made (do not re-decide)
- None. This slice must not change behaviour.

If you believe a decision is wrong or impossible, STOP and explain why instead of working around it.

## Scope
- Files you are expected to change: `test/checkout.test.js`
- Files you must NOT change: `src/**`
- Budget: at most 0 changed lines of non-test code. If you cannot finish within budget or scope, STOP and report what remains and a suggested split.

## Team conventions (from team/shop-team)
- Business rules are pure functions; I/O stays in `src/server.js` and `src/orders.js`.
- Client errors are `{ code, message }` with an UPPER_SNAKE `code`.
- Tests use `node:test` in `test/`, named for behaviour.

## Tests
- `quote`: empty cart → zeros; one item; several items; a subtotal where tax rounds (e.g. 1007 → 81).
- `handleCheckout`: 201 with order fields; 400 `BAD_REQUEST` when `cartId` is missing. Call `resetOrders()` between tests.
- Run: `npm test`

## When you are done
Reply with a PR walkthrough: summary, what changed (by intent), how to review (which file first), how it was tested, anything you were unsure about.

Put this line in the PR description: `TIPS-Slice: SHOP-482-coupon-codes#1`
