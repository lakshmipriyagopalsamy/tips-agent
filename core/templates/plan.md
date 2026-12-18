# <TICKET-ID>: <Title>

| | |
|---|---|
| Implementer | <name> |
| Status | clarifying · mapped · understood · decided · sliced · in progress · done |
| Packs loaded | <list> |
| Planned with | <tool, model; or unknown> |
| Last updated | <date> |

## Summary
<!-- One screen (about 40 lines). This is what the owner reads to approve: keep detail in the sections below.
     No path:line references here. Audience builder: no file names or code terms. -->
**What changes:** <2–3 plain sentences: what users will notice>

```mermaid
flowchart LR
  %% How it will work after the change: up to 8 boxes, plain words
  A[<who or what starts it>] --> B[<step>] --> C[<result>]
```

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
**Today**
```mermaid
sequenceDiagram
  %% Entry point → modules → data, as it works now. About 12 boxes at most.
  participant U as <caller>
  participant A as <module>
  U->>A: <request>
```

**After this change**
```mermaid
flowchart LR
  %% Same flow; mark new parts :::new and changed parts :::changed
  A[<module>] --> B[<new part>]:::new
  classDef new fill:#dcfce7,stroke:#15803d
  classDef changed fill:#fef9c3,stroke:#a16207
```

<!-- Next to the diagrams, at most 15 visible lines. Each bullet one line, with a `path:line` citation.
     Evidence and long explanations go inside <details>: folded, not deleted. -->
- **Will change:** <file — why, one line each>
- **Blast radius:** <who else reads or calls this, and could break>
- **Tests today:** <what covers it, and the gap>
- **Surprises:** <anything odd that shapes the slices>

**Conventions here** (new code must look like this)
| Convention | Example |
|---|---|
| <how errors are returned> | `path:line` |
| <how money / ids / dates are represented> | `path:line` |
| <how tests are written> | `path:line` |

<details><summary>Evidence: entry points, flow and data, step by step</summary>

1. <step> (`path:line`)
2. ...

</details>

## 3. Understanding check
| # | Question | Answer (summary) | Result | Follow-up |
|---|---|---|---|---|
| 1 | | | ✅/🟡/❌/skipped | |

## 4. Decision log
| ID | Decision | Options considered | Chosen | Decided by | Approved | Slice |
|---|---|---|---|---|---|---|
| D1 | | | | | | |

<!-- Under the table, at most 3 visible lines per decision: the one-line reason and what reviewers should check.
     Longer context goes in <details>. If a decision changes the shape of data, add a small erDiagram or classDiagram. -->
**D1:** <why this option, one line>. Reviewers check: <one line>.

<details><summary>D1: context and options</summary>

<context, trade-offs, consequences>

</details>

## 5. Slices
<!-- Slice map: run `tips plan graph --write` after writing the slices table. It is generated; don't draw it. -->

| # | Title | Why (one sentence) | Est. lines | Depends on | Risk | Status |
|---|---|---|---|---|---|---|
| 1 | | | | — | low | todo |

### Slice 1 — <title>
- **Purpose:** <one sentence>
- **Shape:** `newFunction(arg, other) → result`   (new or changed signatures only, no bodies; or `none`)
- **Mirror:** `path/to/similar.ts` for structure, `path/to/similar.test.ts` for tests   (existing code the new code should look like)
- **Model:** <light, standard or strong> — <why: risk, not size>   (a suggestion; whoever runs the slice decides)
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
| Slice | Branch | PR | Checks | Approved by | Date | Built with | Mirror read |
|---|---|---|---|---|---|---|---|
