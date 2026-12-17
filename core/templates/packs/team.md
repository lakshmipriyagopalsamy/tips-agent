---
name: NAME
kind: team
description: How <team> builds and reviews software.
applies_when: {}      # {} = always. Or limit with paths: ["services/orders/**"]
priority: high
owner: ""
---

## Decisions this pack always raises
- <e.g. "Any new endpoint: which auth scope? Recommend: reuse an existing scope.">

## Conventions
- <e.g. "Errors are returned as Result<T, AppError>; never throw across module boundaries.">
- <e.g. "Structured logs with request_id; no PII.">
- <Ownership: who must review changes to which folders.>

## Red flags for slicing
- <e.g. "Config changes deploy separately from code that reads them.">

## Review checklist
- [ ] <e.g. "Dashboards and alerts updated for new failure modes.">
