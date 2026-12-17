---
name: payments
kind: domain
description: Example domain pack for money movement. Copy into .tips/packs/ and adapt.
applies_when:
  keywords: ["payment", "refund", "charge", "payout", "invoice", "coupon", "discount", "price", "billing"]
priority: high
---

## Decisions this pack always raises
- **Idempotency**: how is a retried or double-submitted request prevented from charging twice? Recommend: idempotency key persisted with a unique constraint.
- **Money representation**: integer minor units plus currency code. Never floats.
- **Rounding**: where and how (banker's vs. half-up), and who signed it off (finance/product)?
- **Audit trail**: what record proves who changed what amount and when?

## Red flags for slicing
- Turning on a money-affecting behaviour in the same PR that introduces it. Always dark-launch behind a flag first.

## Review checklist
- [ ] Amounts are integers in minor units with currency.
- [ ] Retries cannot double-apply.
- [ ] Every amount change is auditable.
