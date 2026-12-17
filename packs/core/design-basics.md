---
name: design-basics
kind: core
description: Language-agnostic engineering basics every slice should respect.
applies_when: {}
priority: normal
---

## Decisions this pack always raises
- **Error handling for each new failure point**: propagate, retry, degrade, or compensate. Recommend: follow the nearest existing pattern in the module; never swallow an exception without logging and a comment explaining why.
- **Unbounded work**: any loop, query or recursion over data that can grow. Recommend: bound it (pagination, batch size, limit, timeout).

## Conventions
- Validate at the boundary (request handler, message consumer, CLI parser); trust validated data inside.
- One level of abstraction per function. Name things for what they mean in the domain.
- No secrets, tokens or personal data in logs, errors, or test fixtures.
- New dependencies are a decision: raise them in Phase 4.

## Red flags for slicing
- A slice that both refactors and changes behaviour.
- A slice that cannot be reverted without data loss, and does not say so.
- A slice with no test, unless it is pure config or docs.

## Review checklist
- [ ] Every new failure path is handled or explicitly propagated.
- [ ] No unbounded loops/queries introduced.
- [ ] Names match the domain language in the ticket.
- [ ] The PR does one thing, stated in its title.
