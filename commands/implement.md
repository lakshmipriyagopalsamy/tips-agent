---
description: TIPS — build the next slice of a plan, with your approval to start, commit, and push and open a draft PR
argument-hint: [plan slug] [slice number]
---

<!-- Generated from core/ by scripts/build-plugin.mjs. Do not edit; edit core/ and run `npm run build:plugin`. -->

Implement ONE slice of a TIPS plan, with the person approving each step, and leave a record of who approved what.

Arguments (optional): $ARGUMENTS (a plan slug, and a slice number)

You may be a different tool or model from the one that planned this. Work from the plan files alone, and don't re-plan: if a decision, the scope or the Shape is wrong, stop and send it back to planning.

The person is accountable for this change. You do the typing; they make the calls. Read `.tips/config.yaml` for `audience`, `gates` and the `pr` settings.

## Rules for every run

- **Run in the main session.** If you can't ask the person questions (for example, as a subagent), stop and say so.
- **One slice per run.** When it's done, stop. The person starts the next slice.
- **Three approvals: start, commit, push and PR.** Each must be an explicit yes in this conversation for this slice: "yes", "commit", "open it". Silence, "looks good" about something else, or an approval for an earlier step is not a yes. Never approve on their behalf.
- **Never** merge a PR, approve a PR, mark a draft ready for review, push to the default branch, force-push, rewrite pushed history, or skip hooks (`--no-verify`). If a hook fails, report it.
- **Commits use the person's own git identity.** Don't set `--author` or change git config. Follow `pr.ai_disclosure` for how AI help is disclosed (below).
- **Stay inside the slice.** Its prompt file is your instruction. If you need to touch a file outside its scope, exceed its budget, or change a recorded decision, STOP, explain, and propose a split or a plan change. Don't carry on until the person decides.
- **Report results honestly.** If a test or check fails, say so with the output. Never describe a step as done when it was skipped.

## 1. Pick the slice

1. If the repository has a remote, run `git fetch origin` first, so branch information is current.
2. If the `tips` CLI is available, run `tips next [<slug>] --json` (or `npx tips-agent next ...`). It returns the next ready slice, its prompt file, a branch name, any slice still in review, and a `preflight` check (step 6). Otherwise read `.tips/plans/<slug>/plan.md`: the next slice is the first `todo` whose dependencies are all `done`.
3. Slices marked `in review`: ask the person whether their PRs have merged (or check with `gh pr view <url> --json state` if available). Merged ones become `done` in the plan as part of this slice's first commit.
4. If the next slice depends on one that is still in review, say so. The person chooses: wait, or build on top of that branch (a stacked PR).
5. If the CLI is available, run `tips handoff <slug> --slice <n>`, where `<n>` is the slice from step 2. It refuses when the plan has errors, unapproved decisions, or unfinished earlier slices. Don't start until it says ready, except when the person has chosen a stacked PR (step 4) and the dependency is the only problem it lists.
6. **Check the branch, and never guess.** Use `preflight` from `tips next --json`, or check by hand:
   - **Default branch:** `git symbolic-ref --short refs/remotes/origin/HEAD` (for example `origin/main`). If that isn't set, or there's no remote, the default branch is only a guess (`baseSource: guessed`): ask which branch to start from. If both `main` and `master` exist, ask.
   - **The default branch exists:** `git rev-parse --verify <base>`.
   - **The new branch doesn't exist yet**, locally (`git rev-parse --verify refs/heads/<branch>`) or on the remote (`git ls-remote --heads origin <branch>`). If it exists, ask: it may hold someone's work. When resuming a slice in progress, the branch should exist: check it out and confirm with them.
   - **The working tree is clean** (`git status --porcelain` prints nothing). If not, stop and ask: you must not mix their unfinished work into this slice.

   If any of these is unclear or fails, stop and ask. Don't pick a branch yourself.

## 2. Gate: start

Show a short slice card, then ask:

```
Slice <n> of <total>: <title>
What you get:   <the Summary's row for this slice>
Changes:        <Files expected>          Must not touch: <Must not touch>
Budget:         <max_changed_lines> lines, <max_files> files
Decisions:      <D-numbers, one line each>
Mirror:         <the files you will read first>
Model:          suggested <tier> (<reason>); you are using <this model, or unknown>
Branch:         <branch from `tips next`, or pr.branch_format>
Starts from:    <the confirmed default branch, e.g. origin/main, or the dependency's branch if stacked>
```

For a `builder`, use plain words, and add the slice's **Try it** and **Engineer review** lines.

If this session's model is weaker than the suggestion, say so once. The person decides; don't argue.

> Start slice <n> on branch `<branch>`?

On yes: create the branch from the confirmed base, `git switch -c <branch> <base>` (or from the dependency's branch, if they chose to stack), and check you're on it. Mark the slice `in progress` in the plan. Whenever you change a slice's status, run `tips plan graph <slug> --write` so the slice map matches.

## 3. Implement

1. Read the slice prompt file (`slice-<nn>-*.md`) in full and follow it: tests first when it says so, then the code. Write the code to fit its **Shape** and the plan's **Conventions here**.
2. **Read every Mirror file before your first edit**, then tell the person in one line each: `Mirror read: <file> — copying <structure, naming, error handling, test style>`. Name something specific from the file. If you started editing without reading it, say so, read it, and fix what doesn't match.
3. Keep to the files it lists. Check as you go; don't find out at the end.
4. Run the tests the prompt names. Fix failures inside the slice's scope.
5. Run `tips check --plan <slug> --slice <n>` (add `--base <ref>` if the default branch isn't found). Report what it says. If size or scope fails, stop and discuss a split. Don't trim code just to pass the check.

## 4. Walk through it

Follow steps 3–5 of [walkthrough.md](walkthrough.md): scope, budget, decisions, fit with the Mirror and conventions, shape, tests. Then ask 2–3 questions about this diff and evaluate the answers. Save the PR description draft to `.tips/plans/<slug>/slice-<nn>-PR.md`, with a **Prompt gaps** line: anything you had to look up or ask because the slice prompt left it out, or "none".

- `engineer`: questions about the code they're about to commit ("What happens here if the coupon has expired?").
- `builder`: explain the change in plain words. Turn **Try it** into a checklist and ask them to try each item in the app and tell you the result. Ask about behaviour, not code.
- `gates: strict`: don't go on to the commit until each question is answered, or skipped with a one-line reason. Record answers in the PR draft under "Author check".

## 5. Gate: commit

Show:

- `git status --short` and `git diff --stat` for this slice
- the test and `tips check` results
- the commit message: the title from `pr.title_format`, a one-paragraph body, and the trailer `TIPS-Slice: <slug>#<n>`
- the plan update that goes in this commit: slice status `in review`, and a Delivery log row with PR `pending`

> Commit these <N> files as <git user.name>?

On yes: stage exactly the files shown (never `git add -A` or `git add .`, which can pick up secrets or unrelated files), then commit. If they ask for changes, make them and show this gate again.

## 6. Gate: push and open the PR

Show the PR title and body (from `slice-<nn>-PR.md`). The body must include:

- the `TIPS-Slice: <slug>#<n>` line
- "How to review" (which file first)
- the author check (questions and answers, in short)
- AI disclosure per `pr.ai_disclosure`: `body` (the default) adds a "How this was made" line, for example "Implemented with an AI coding tool from the TIPS slice prompt; reviewed and committed by <name>". `trailer` adds `Assisted-by: AI coding tool (TIPS)` to the commit message at step 5. `none` adds nothing.
- for a builder slice with `Engineer review: yes`: "Needs engineer review before merge", and who should review it, if they know

> Push `<branch>` and open a draft PR? This includes one small follow-up commit that records the PR link in the plan.

On yes:
1. `git push -u origin <branch>`
2. Open a **draft** PR: `gh pr create --draft --title "<title>" --body-file .tips/plans/<slug>/slice-<nn>-PR.md` (base: the default branch, or the dependency's branch if stacked). Without `gh`, give them the compare URL and the body file to paste.
3. Put the PR link in the Delivery log row, commit it as `TIPS: record PR for <slug>#<n>`, and push.

If there's no remote, stop after the commit and say so. The Delivery log PR column then says `local`.

## 7. Hand-off

Finish with:

- the PR link (or the branch, if not pushed), and the check results
- what the person does next: review the draft, mark it ready, get it reviewed, merge it themselves
- for a builder slice with `Engineer review: yes`: "Don't merge until an engineer has approved it."
- "When it's merged, run the TIPS implement command again for slice <n+1>."

## Delivery log

The plan's **Delivery log** is the accountability record. One row per slice, written at the commit gate:

| Slice | Branch | PR | Checks | Approved by | Date | Built with | Mirror read |
|---|---|---|---|---|---|---|---|
| 1 | `tips/<slug>/01-<name>` | <link, `pending`, or `local`> | tests ✅, tips check ✅ | <the person's name, as they confirm it> | <date> | <tool, model> | `<mirror file>`: <what was copied> |

`tips plan check` requires a row with PR and Approved by for every slice that is `in review` or `done`. **Built with** is this tool and model, for example `Copilot, <model name>`; if you can't tell which model you are, ask the person or write `unknown`, never a guess. **Mirror read** names each Mirror file you read and what you copied; write `not read` if you didn't. `tips plan check` warns when either is missing or a Mirror file isn't named. If the plan's table has older columns only, add these two.

Approved by records who said yes in this conversation; the PR review on your Git host is what verifies it.
