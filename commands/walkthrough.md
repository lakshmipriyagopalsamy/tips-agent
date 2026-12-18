---
description: TIPS — check the current diff against its slice and draft a PR walkthrough
argument-hint: [plan slug] [slice number]
---

<!-- Generated from core/ by scripts/build-plugin.mjs. Do not edit; edit core/ and run `npm run build:plugin`. -->

Check my current change against its TIPS plan, and help me own it before I open the PR.

Arguments (optional): $ARGUMENTS

1. Find the plan: use the slug given, or the most recently modified `.tips/plans/*/plan.md` (or `plans_dir` from `.tips/config.yaml`). Find the slice: use the number given, or the first slice not marked done.
2. Get the numbers. If the `tips` CLI is available, run `tips check --plan <slug> --slice <n> --json` (or `npx tips-agent check ...`) and use its counts and scope results. They are deterministic and match what CI will report. Otherwise, use `git diff` against the merge base with the default branch (staged and unstaged) and count changed lines, excluding tests, lockfiles and generated files.
3. Report, briefly:
   - **Scope**: files changed that the slice did not expect, and expected files left untouched.
   - **Budget**: changed lines and files vs. the budget. If over, propose where to split.
   - **Decisions**: for each decision the slice implements, does the code follow it? Cite `path:line`. Flag any new decision the code made silently (new error handling style, new dependency, new data structure, swallowed exceptions, unbounded loops).
   - **Mirror read**: which Mirror files were read before the code was written, and what was copied from each. Say `not read` if you don't know.
   - **Fit**: compare the diff with the slice's **Mirror** file and the plan's **Conventions here**. List each place it differs (structure, naming, error handling, test style, a new helper where one already existed) with `path:line`. Each difference needs a reason, or a fix before commit.
   - **Shape**: do the new signatures match the slice's **Shape** line? A changed signature is a silent decision.
   - **Tests**: do the tests cover the slice's acceptance check?
4. Ask me 2–3 questions about the diff that a reviewer would ask ("Why does X catch and continue here?"). Evaluate my answers as in the comprehension check. This is to build confidence, so be constructive.
5. Write a PR description draft to `.tips/plans/<slug>/slice-<nn>-PR.md` with these sections: Summary (one paragraph), Why (link to ticket and decisions), What changed (grouped by intent, not by file), How to review (the order to read files in), How it was tested, Rollback, plus the 5–7 review checklist items from loaded skill packs most relevant to this slice.
6. Mark the slice `in review` in plan.md.

If `audience` in `.tips/config.yaml` is `builder` (or `non-technical`): explain the change in plain language, with no code. Turn the slice's **Try it** line into a short checklist they can run in the app, ask your questions about behaviour, not code, and keep the PR description's "How to review" for the engineer. If the slice says `Engineer review: yes`, say clearly that an engineer must review it before it is merged.

Do not modify source code.
