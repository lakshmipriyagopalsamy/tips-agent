---
name: NAME
kind: domain
description: Business rules and risk areas for <domain>.
applies_when:
  keywords: []        # words in tickets that mean this domain is involved
  paths: []           # code locations owned by this domain
priority: high
owner: ""
---

## Decisions this pack always raises
- <e.g. "Who approves changes to eligibility rules? Recommend: product + compliance sign-off recorded in the plan.">

## Conventions
- <e.g. "Dates are stored in UTC; displayed in the customer's timezone.">
- <Glossary: domain terms and what they mean in code.>

## Red flags for slicing
- <e.g. "Never enable a rule change for all customers in the PR that introduces it.">

## Review checklist
- [ ] <e.g. "Audit log entry for every state change.">
