# Implementation prompt — SHOP-482 slice 05: Wire coupon into quote() behind flag

## Your task
Make `CheckoutService.quote()` accept an optional coupon code and, when the `checkout.coupons` flag is on, apply it to the subtotal before tax using the existing `applyCoupon()` function. Persist the discount in `orders.discount_cents`.

**Non-goals:** receipt/UI changes, enabling the flag, usage limits, admin endpoints.

## Context: how it works today
- `api/routes/checkout.ts:22` parses the body and calls `quote(cart)`.
- `api/services/checkout.ts:41` sums line items → `subtotalCents`, then calls `computeTax(subtotalCents)` (`api/services/tax.ts:12`).
- `api/repos/orders.ts:30` inserts the order; `discount_cents` column exists (slice 3) and defaults to 0.
- `api/domain/coupons.ts` exports `applyCoupon(subtotalCents, coupon): { discountCents }` (slice 4).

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
Reply with a PR walkthrough (summary, what changed by intent, how to review, how tested, anything uncertain).

Reviewer checklist:
- [ ] Amounts are integers in minor units with currency.
- [ ] Retries cannot double-apply.
- [ ] Flag-off path is unchanged.

Put this line in the PR description: `TIPS-Slice: SHOP-482-coupon-codes#5`
