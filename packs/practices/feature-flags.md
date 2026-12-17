---
name: feature-flags
kind: practice
description: Trunk-based delivery with feature flags for user-facing changes.
applies_when: {}
priority: normal
---

## Decisions this pack always raises
- **Flag or no flag**: does this change alter what users see or what data is written? Recommend: flag it, default off.
- **Flag removal**: which follow-up removes the flag, and when?

## Conventions
- Flag names: `<area>.<feature>`, e.g. `checkout.coupons`.
- Flag-off path must behave exactly as before; prove it with existing tests.

## Red flags for slicing
- Introducing a behaviour and turning it on in the same PR.

## Review checklist
- [ ] Flag defaults to off in every environment except where stated.
- [ ] Clean-up ticket for removing the flag exists.
