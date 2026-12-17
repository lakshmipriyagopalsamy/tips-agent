---
name: tdd
kind: practice
description: Test-driven development. Each slice starts from a failing test.
applies_when: {}
priority: normal
---

## Decisions this pack always raises
- **Test level per acceptance criterion**: unit, integration or end-to-end? Recommend: the lowest level that proves the behaviour a user sees.

## Conventions
- Each slice prompt lists the failing test(s) to write first, then the code to make them pass.
- Tests are named for behaviour ("rejects expired coupon"), not for methods.

## Red flags for slicing
- A behaviour-changing slice with no test that fails before the change.

## Review checklist
- [ ] Each new behaviour has a test that would fail without the change.
- [ ] No test only asserts that a mock was called.
