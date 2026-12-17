---
name: shop-team
kind: team
description: How the demo shop team builds and reviews code.
applies_when: {}
priority: high
owner: "@shop-team"
---

## Decisions this pack always raises
- **New request field**: where is it validated? Recommend: in `handleCheckout` (`src/server.js`), returning 400/422 with a `code`, never deeper.
- **New money value**: integer cents only. Recommend: name it `*_cents` in stored data and `*Cents` in code.

## Conventions
- Pure functions for business rules (`src/*.js` with no I/O); I/O stays in `src/server.js` and `src/orders.js`.
- Errors returned to clients are `{ code, message }` with an UPPER_SNAKE `code`.
- Tests use `node:test`, live in `test/`, and are named for behaviour.
- `src/reports/**` is owned by Finance: changes need their review.

## Red flags for slicing
- Changing what `subtotal_cents` means. The revenue report depends on it.
- A user-visible change without a flag in `src/flags.js`.

## Review checklist
- [ ] Money stays in integer cents end to end.
- [ ] Error responses have a `code`.
- [ ] `npm test` passes.
