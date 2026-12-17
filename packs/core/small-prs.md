---
name: small-prs
kind: core
description: Norms that keep PRs small and humanly reviewable.
applies_when: {}
priority: high
---

## Red flags for slicing
- Over budget (see config). Split before writing the prompt, not after the code exists.
- Generated or formatting-only changes mixed with logic. Put them in their own slice.
- More than one migration per slice.

## Review checklist
- [ ] The author can explain every changed line without opening the AI chat.
- [ ] The PR description says how to review it (which file first).
- [ ] Rollback is stated.
