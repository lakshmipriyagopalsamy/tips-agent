# Implementation prompt — <TICKET-ID> slice <nn>: <title>

> Paste this whole file into your AI coding tool in a fresh session, from the repository root.

## Your task
<One paragraph: what to build in this slice and why.>

**Non-goals (do NOT do these in this change):**
- ...

## Context: how it works today
<Short walk-through with `path:line` references, only what this slice needs.>

## Shape
<The new or changed signatures, from the plan's Shape line. Write the code to fit them.>

## Make it look like the code around it
- **Mirror:** <the existing file(s) from the plan>. Read them before your first edit, and say in one line what you are copying from each. Match their structure, naming, error handling and test style.
- **Conventions here:** <the plan's conventions table, one line each, with its example>
- Reuse existing helpers before writing new ones. Add no new dependency or pattern unless a decision says so.
- If the mirrored code does something you think is wrong, follow it anyway and say so in your walkthrough. Don't fix it in this slice.

## Decisions already made (do not re-decide)
- **D1 — <title>:** <chosen option, and the one-line reason>
- **D3 — <title>:** ...

If you believe a decision is wrong or impossible, STOP and explain why instead of working around it.

## Scope
- Files you are expected to change: ...
- Files you must NOT change: ...
- Budget: at most <N> changed lines of non-test code across at most <M> files. If you cannot finish within budget or scope, STOP and report what remains and a suggested split.

## Team conventions to follow
<Conventions from loaded skill packs, quoted. Only those not already shown by the Mirror file.>

## Tests
- Add/update: ...
- Acceptance check for this slice: ...
- Run: `<test command>`

## When you are done
Reply with a PR walkthrough:
1. **Summary** — one paragraph.
2. **What changed** — grouped by intent, not by file.
3. **How to review** — the order to read files in, and the one thing most worth checking.
4. **How it was tested.**
5. **Fit:** where this code differs from the Mirror file or the conventions, and why. "None" is a fine answer.
6. **Mirror read:** each Mirror file you read, and what you copied from it. Write "not read" if you didn't.
7. **Prompt gaps:** anything you had to look up or ask because this prompt left it out, or "none".
8. **Anything you were unsure about**, or any choice you had to make that is not covered above.

Put this line in the PR description: `TIPS-Slice: <slug>#<n>`

Reviewer checklist (the 5–7 items from team packs most relevant to this slice; not every pack item):
- [ ] ...
