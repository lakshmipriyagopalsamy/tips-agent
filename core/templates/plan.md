# <TICKET-ID>: <Title>

| | |
|---|---|
| Implementer | <name> |
| Status | clarifying · mapped · understood · decided · sliced · in progress · done |
| Packs loaded | <list> |
| Last updated | <date> |

## 1. Requirement
**Restatement:** <3–6 sentences>

**Acceptance criteria**
- [ ] AC1 ...
- [ ] AC2 ... (proposed)

**Out of scope**
- ...

**Open questions → answers / assumptions**
1. Q: ... — A: ...

## 2. Current state → Change
**Entry points**
**Flow today**
1. ... (`path:line`)

**Data**
**Will change** (file — why)
**Blast radius**
**Existing tests / gaps**
**Surprises**

## 3. Understanding check
| # | Question | Answer (summary) | Result | Follow-up |
|---|---|---|---|---|
| 1 | | | ✅/🟡/❌/skipped | |

## 4. Decision log
| ID | Decision | Options considered | Chosen | Decided by | Approved | Slice |
|---|---|---|---|---|---|---|
| D1 | | | | | | |

<Details for each decision: context, consequences, what reviewers should check.>

## 5. Slices
| # | Title | Why (one sentence) | Est. lines | Depends on | Risk | Status |
|---|---|---|---|---|---|---|
| 1 | | | | — | low | todo |

### Slice 1 — <title>
- **Purpose:** <one sentence>
- **Behaviour change:** yes/no — <what callers/users notice>
- **Implements:** D1, D3   (or `none` for refactors / tests)
- **Files expected:** `path/to/file.ts`, `path/glob/**`   (paths in backticks — `tips check` compares them with the PR)
- **Must not touch:** `path/**`
- **Tests:** ...
- **Verify:** <commands / manual steps>
- **Deploy notes:** <flags, migrations, ordering>
- **Rollback:** <plain revert safe? if not, what>
- **Prompt:** [slice-01-<name>.md](slice-01-<name>.md)
