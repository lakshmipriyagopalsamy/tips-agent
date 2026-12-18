# Implementation prompt — SHOP-482 slice 05: Wire coupon into quote() behind flag

## Your task
Make `CheckoutService.quote()` accept an optional coupon code and, when the `checkout.coupons` flag is on, apply it to the subtotal before tax using the existing `applyCoupon()` function. Persist the discount in `orders.discount_cents`.

**Non-goals:** receipt/UI changes, enabling the flag, usage limits, admin endpoints.

## Context: how it works today
- `api/routes/checkout.ts:22` parses the body and calls `quote(cart)`.
- `api/services/checkout.ts:41` sums line items → `subtotalCents`, then calls `computeTax(subtotalCents)` (`api/services/tax.ts:12`).
- `api/repos/orders.ts:30` inserts the order; `discount_cents` column exists (slice 3) and defaults to 0.
- `api/domain/coupons.ts` exports `applyCoupon(subtotalCents, coupon): { discountCents }` (slice 4).

## Shape
`quote(cart, { couponCode? }, repos) → { subtotalCents, discountCents, taxCents, totalCents }`

## Make it look like the code around it
- **Mirror:** `api/routes/checkout.ts:22` for validation and errors, `api/services/checkout.ts:41` for the service. Read it first. Match its structure, naming, error handling and test style.
- **Conventions here:**
  - Money is integer cents, `*Cents` in code and `*_cents` in SQL (`api/repos/orders.ts:30`)
  - Request bodies are validated with zod in the route, never in services (`api/routes/checkout.ts:22`)
  - Services are plain functions taking a repo argument; no classes, no globals (`api/services/checkout.ts:41`)
  - One migration per change, numbered, never edited after merge (`db/migrations/0007_orders.sql:1`)
  - Pure rules get table-driven tests next to them in `__tests__/` (`api/services/__tests__/tax.test.ts:1`)
- Reuse existing helpers before writing new ones. Add no new dependency or pattern unless a decision says so.
- If the mirrored code does something you think is wrong, follow it anyway and say so in your walkthrough. Don't fix it in this slice.

## Decisions already made (do not re-decide)
- **D1:** amounts are integer cents with currency.
- **D2:** unknown/expired code → HTTP 422 `{ code: "COUPON_INVALID" }`; no coupon code → unchanged behaviour.
- **D4:** do not change the meaning of `subtotal_cents`. Tax is computed on `subtotal - discount`; store `discount_cents` separately.
- **D5:** all new behaviour behind `flags.isOn("checkout.coupons")`; flag off must be byte-for-byte today's behaviour.

## Scope
- Expected: `api/routes/checkout.ts`, `api/services/checkout.ts`, `api/repos/orders.ts`, tests.
- Must NOT change: `api/jobs/revenue-report.ts`, `api/services/tax.ts`, migrations.
- Budget: ≤ 120 changed non-test lines, ≤ 5 files. Otherwise STOP and report.

## Team conventions
- Validate request body with the existing zod schema in `checkout.ts`; extend it.
- No floating promises. Errors propagate to `errorMiddleware`.
- Retries must not double-apply: discount is computed from the cart each time, never added incrementally.

## Tests
- Flag off: all slice-1 characterization tests pass unchanged.
- Flag on: AC1, AC2, AC3 as integration tests against `POST /checkout`.
- Run: `npm test -- checkout`

## When you are done
Reply with a PR walkthrough (summary, what changed by intent, how to review, how tested, where the code differs from the Mirror and why, anything uncertain).

Reviewer checklist:
- [ ] Amounts are integers in minor units with currency.
- [ ] Retries cannot double-apply.
- [ ] Flag-off path is unchanged.

Put this line in the PR description: `TIPS-Slice: SHOP-482-coupon-codes#5`
