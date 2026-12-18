# <TICKET-ID>: <Title>

| | |
|---|---|
| Implementer | <name> |
| Status | clarifying · mapped · understood · decided · sliced · in progress · done |
| Packs loaded | <list> |
| Last updated | <date> |

## Summary
<!-- One screen (about 40 lines). This is what the owner reads to approve: keep detail in the sections below.
     No path:line references here. Audience builder: no file names or code terms. -->
**What changes:** <2–3 plain sentences: what users will notice>

**Watch out:** <1–3 risks, and who needs to be told>

**Understanding check:** <e.g. 4 of 5 solid, 1 followed up — or "skipped: <reason>">

**Your decisions** (need your judgement)
| ID | In plain words | Chosen |
|---|---|---|
| D1 | <the question, as the owner would say it> | <the choice> |

**Routine decisions** (team defaults, details in §4): <D2 one-line default · D3 ...>

**Slices** (<n> steps, largest about <N> lines)
| # | What you get after this step | Size | Risk |
|---|---|---|---|
| 1 | <plain description> | <lines, or small/medium for a builder> | low |
<!-- Audience builder: add an "Engineer review" column (yes/no). -->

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
- **Tests:** <one line; the full list goes in the slice prompt>
- **Verify:** <commands / manual steps>
- **Deploy notes:** <flags, migrations, ordering>
- **Rollback:** <plain revert safe? if not, what>
- **Try it:** <audience builder only: what they can click, type or see after this step>
- **Engineer review:** <audience builder only: yes (reason) for money, personal data, logins, security or stored data; otherwise no>
- **Prompt:** [slice-01-<name>.md](slice-01-<name>.md)

## 6. Delivery log
<!-- Written by the TIPS implement command at each slice's commit gate. One row per slice that has been committed.
     `tips plan check` requires PR and Approved by for every slice that is "in review" or "done". -->
| Slice | Branch | PR | Checks | Approved by | Date |
|---|---|---|---|---|---|
