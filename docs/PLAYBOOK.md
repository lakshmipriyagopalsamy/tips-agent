# TIPS Playbook

How to use TIPS day to day, for each role, and how to roll it out to a team.

**Contents**
1. [The one-minute version](#1-the-one-minute-version)
3. [Implementer: from ticket to merged PRs](#3-implementer-from-ticket-to-merged-prs)
4. [Non-technical builder](#4-non-technical-builder)
5. [Reviewer](#5-reviewer)
6. [Tech lead: set up the team](#6-tech-lead-set-up-the-team)
7. [Writing good packs](#7-writing-good-packs)
8. [Organisation: share standards across teams](#8-organisation-share-standards-across-teams)
9. [Rolling it out: a 4-week pilot](#9-rolling-it-out-a-4-week-pilot)
10. [Which tickets, which mode](#10-which-tickets-which-mode)
11. [Anti-patterns](#11-anti-patterns)
12. [FAQ](#12-faq)
13. [Cheat sheet](#13-cheat-sheet)

---

## 1. The one-minute version

```
Paste ticket → answer the agent's questions → make the design calls → approve the slices
            → implement one slice at a time with its prompt → walkthrough → small PR → repeat
```

- **You decide; the AI recommends.** Every design choice ends up in a decision log with your name on it.
- **One slice = one small PR** (200 changed lines by default). The reviewer reads it in about 15 minutes.
- **You can explain every line**, because you answered the questions before any code existed.

---

## 2. Try it: the demo shop

The fastest way to learn TIPS is to run it once on a small, realistic codebase before using it on your own. The demo shop is a tiny checkout service (Node, no dependencies) with a ticket to add coupon codes. That ticket hides a real trap: Finance's revenue report depends on `subtotal_cents`. It takes about 30–45 minutes.

### Step 1: Install TIPS on your machine (once)

Until TIPS is published on npm, install it from a clone:

```bash
git clone https://github.com/lakshmipriyagopalsamy/tips-agent.git && cd tips-agent && npm link
```

```bash
tips --version
```

`npm link` creates a global `tips` command that points at your clone. To use it without installing anything globally, run `node /path/to/tips/bin/tips.mjs` wherever this playbook says `tips`.

### Step 2: Create the demo project

From the TIPS folder:

```bash
npm run demo -- ../tips-demo-shop
```

This copies the shop and commits it, installs TIPS for Claude Code, Copilot, Codex, AGENTS.md tools and chat AIs, adds the payments, feature-flags and TDD packs plus a filled-in team pack (`.tips/packs/team/shop-team.md`), and commits again. Check it:

```bash
cd ../tips-demo-shop && npm test && tips validate
```

Take two minutes to read `tickets/SHOP-482-coupon-codes.md` and `.tips/packs/team/shop-team.md`. Notice that the ticket says nothing about the revenue report.

### Step 3: Plan the ticket with your AI tool (about 20 minutes)

Open `tips-demo-shop` in your AI tool and start the plan:

| Tool | Type |
|---|---|
| Claude Code / Cursor / Copilot | `/tips-plan` then paste the ticket file's contents |
| Codex / AGENTS.md tools | `tips plan:` then paste the ticket |
| ChatGPT / Claude.ai | paste `.tips/TIPS-BUNDLE.md`, then the ticket |

Play the implementer. Things to watch for:

- **Packs loaded:** the agent should name `team/shop-team` and `domains/payments` (the ticket says "coupon").
- **Current-state map:** does it find `src/reports/revenue.js` in the blast radius? If not, ask "what else reads `subtotal_cents`?" That's the comprehension check doing its job.
- **Decisions:** expect money representation, rounding, invalid-code behaviour, whether `subtotal_cents` changes meaning, and rollout. Make each call yourself.
- **Slices:** expect about 4, each tiny. Ask it to merge or split one, just to try it.

Then check the plan it wrote:

```bash
tips plan check
```

Fix anything it reports (ask the agent to), until it passes.

### Step 4: Compare with the reference plan

```bash
diff -r .tips/plans/*/ reference/SHOP-482-coupon-codes/ | less
```

The reference plan isn't the "right answer". Look for decisions you made differently, and for risks either plan missed. If your agent never found the revenue report, that's a reason to improve the team pack ("`src/reports/**` is owned by Finance" is already there; would a red flag help?).

To continue with the reference plan instead of yours:

```bash
cp -r reference/SHOP-482-coupon-codes .tips/plans/
```

### Step 5: Build slice 1 and check it

```bash
git checkout -b shop-482/slice-1
```

Open a **fresh** AI session, paste `.tips/plans/<your-plan>/slice-01-*.md`, and let it implement. Slice 1 only adds tests. Then:

```bash
npm test
```
```bash
tips check --plan SHOP-482-coupon-codes --slice 1
```

You should see `0 / 200 changed lines` (tests aren't counted) and `no must-not-touch files changed`. Run `/tips-walkthrough` to get the PR description.

### Step 6: See the guardrails catch a mistake

Make the classic "while I'm here" change that slice 1 forbids:

```bash
echo "// quick fix while I'm here" >> src/checkout.js
```
```bash
tips check --plan SHOP-482-coupon-codes --slice 1
```

`tips check` reports that `src/checkout.js` is a file this slice must not touch. With the default `checks.scope: warn` it's a warning. Set `scope: error` in `.tips/config.yaml` and run it again: now it fails, the same way it would fail CI. Undo the change with `git checkout src/checkout.js`.

### Step 7: Keep going (optional)

Build slices 2–4 the same way: one branch, one fresh session and one `tips check` per slice. By slice 4 you'll have shipped coupons behind a flag in four PRs that each take a few minutes to review, and the revenue report still works.

### What to take back to your team

- Which questions from the agent were useful, and which were noise? That tells you what to put in your team pack.
- How long did planning take, compared with how long the PR review would have taken?
- Would your reviewers be happier with four small PRs and a plan, or one big one?

---

## 3. Implementer: from ticket to merged PRs

### Step 1: Start the plan (about 2 minutes)

Open your AI tool in the repository and start TIPS with the ticket text. Paste the full description and any acceptance criteria, not just the ticket ID.

| Tool | Type |
|---|---|
| Claude Code / Cursor / Copilot | `/tips-plan` then paste the ticket |
| Gemini CLI | `/tips:plan <ticket>` |
| Codex / any AGENTS.md tool | `tips plan:` then paste the ticket |
| ChatGPT / Claude.ai | paste `.tips/TIPS-BUNDLE.md`, then the ticket |

The agent tells you which packs it loaded (e.g. `core, team/backend-guild, domains/payments`). If a pack you expected is missing, say so now.

### Step 2: Clarify (about 5 minutes)

The agent restates the ticket, proposes acceptance criteria and lists open questions.

- **Correct the restatement** if it's wrong. This is the cheapest bug you will ever fix.
- For open questions you can't answer, **ask the product owner now** or accept the agent's stated assumption. Assumptions are recorded, so they're visible in review.
- Answer in batches: `1: yes, one coupon per order. 2: assume no usage limits.`

### Step 3: Read the current-state map (about 5 minutes)

The agent maps how the code works today, with `file:line` references, and what your change will touch. It starts with two small diagrams: **Today**, and **After this change** with new parts in green and changed parts in yellow.

- **Start with the diagrams.** If the "after" picture surprises you, say so now: that's the cheapest moment to change course.
- **Check Conventions here.** Three to five lines on how code is written in this area, each with an example. If one is wrong, every slice will copy the mistake, so correct it now.
- The step-by-step evidence is folded under **Evidence**. Open it when something in the bullets doesn't match what you know.

- **Open two or three of the cited files.** Do it. It's what turns "the AI said" into "I know".
- Read **Blast radius** carefully: it lists callers and jobs that break silently.
- Read **Surprises**: missing tests and odd code here usually become slice 1.

### Step 4: Understanding check (about 5 minutes)

You get 3–5 questions such as *"Which other code reads `subtotal_cents`?"*

- Answer in your own words. Short answers are fine.
- 🟡 or ❌ is not a failure: the agent fills the gap with code references. That gap was going to surface in review anyway; better now.
- In a real emergency you can type `skip`. The agent asks for a one-line reason and records it. `tips plan check` warns when every question was skipped, and your team can make that an error (`checks.understanding: error`).

### Step 5: Make the design decisions (about 10 minutes)

The agent shows you the plan's **Summary**: what will change, what to watch out for, and the decisions. It doesn't paste the whole plan into the chat. Decisions come in two groups:

- **Your decisions**: the ones that need your judgement (behaviour users notice, money, data, real trade-offs). Usually 2–4, each with options, a recommendation and its consequences.
- **Routine decisions**: already answered by a team pack or convention. One line each, so you can read and accept them together, or promote one to "your decision".

- **Accept, change or defer** each one. "Accept D1, D3. For D2 use option B. Defer D5 to slice 4."
- If you aren't sure, **ask your lead now, with the decision text**. A two-minute question here replaces a 40-comment PR thread.
- Recommendations that come from team packs are labelled. If a pack is wrong, fix the pack (see [section 7](#7-writing-good-packs)), not just this plan.

### Step 6: Approve the slices (about 5 minutes)

You get a table like this:

| # | Title | Why | Est. lines | Risk |
|---|---|---|---|---|
| 1 | Characterization tests for `quote()` | Pin current totals | 0 (+tests) | low |
| 2 | `coupons` table + repo (unused) | Data before code | ~90 | low |
| ... | | | | |

- Ask to **merge, split or reorder**: "merge 2 and 3", "split 5: happy path first, errors second".
- Early slices that change no behaviour (tests, refactors, unused code) are a good sign. They merge fast and make later slices safe.
- If there are more than about 8 slices, the ticket is probably two tickets. Tell your PO.

### Step 7: Implement one slice at a time

The plan and one prompt per slice are saved in `.tips/plans/<ticket>/`. Run `tips next` to see which slice is ready.

**With the implement command** (recommended): run `/tips-implement` (Gemini: `/tips:implement`, others: "tips implement") in a **fresh** session. It builds one slice and stops three times for your yes:

1. **Start.** It shows the slice card (what you get, files, budget, decisions) and asks to create the branch, e.g. `tips/SHOP-482-coupon-codes/01-characterization-tests`.
2. **Commit.** After building and testing, it runs `tips check`, walks you through the diff, and asks you 2–3 questions about it. Then it shows the files and commit message and asks to commit, as you, with a `TIPS-Slice:` trailer.
3. **Push and PR.** It shows the PR description and asks to push and open a **draft** PR.

It never merges or approves. You mark the PR ready, get it reviewed and merge it. The plan's **Delivery log** records the branch, PR, check results and your name for each slice, plus the tool and model that built it and the Mirror files it read. When the PR is merged, run the command again for the next slice.

**With a different model**: start the fresh session, pick the model, and run the implement command as above.

**In a different tool**: run `tips handoff <plan>`. It checks the plan is ready, then shows how to start the next slice in each tool you've set up, with the suggested model.

It's the same workflow either way, and you can choose again for each slice. When you're unsure, pick the stronger model. Always use a fresh session: it works only from the plan you approved, so it shows up anything the prompt is missing. If the implementer has to ask for something the prompt left out, it lists it under **Prompt gaps** in the PR draft; fix the later prompts before you build them.

**By hand**: create a branch, open a fresh AI session, paste `slice-01-*.md`, and let it implement. Then run the walkthrough (Step 8) and add the Delivery log row yourself.

Either way: if the AI **stops and reports** (over budget, needs to touch an out-of-scope file, disagrees with a decision), that's the system working. Decide, update the plan, continue. Read the diff yourself before you approve the commit.

### Step 8: Walkthrough before the PR (about 5 minutes)

Run `/tips-walkthrough` (Gemini: `/tips:walkthrough`, others: "tips walkthrough"). It:

- compares the diff with the slice's scope and size budget
- flags **silent decisions** the AI made (swallowed exceptions, new dependencies, unbounded loops)
- asks you 2–3 questions a reviewer would ask
- drafts the PR description at `.tips/plans/<ticket>/slice-NN-PR.md`

Fix what it finds, paste the PR description (it includes the `TIPS-Slice:` line), and run `tips check` to see exactly what CI will report. Then open the PR and start the next slice. Slices with no dependency between them can be built and reviewed in parallel.

### Time budget

For a typical 3–5 point story, the planning steps take **30–40 minutes**. That's usually less time than one round of review comments on a 600-line PR, and the slices then merge in hours, not days.

---

## 4. Non-technical builder

New to TIPS? The [builder quick start](BUILDER-QUICKSTART.md) walks through installing it and your first change, step by step.

You're building an app with AI and you don't read code. TIPS still helps you own what you ship: you own **what the app does**, step by step, and an engineer checks the risky parts.

Set it up with `tips init --audience builder`, or set `audience: builder` in `.tips/config.yaml`. Then:

- **You approve one screen.** Each plan starts with a plain-language Summary with a small picture of how it will work: what will change, what to watch out for, the decisions that are yours, and the steps. No file names or code. The technical detail is further down, for the AI and any engineer who helps you.
- **You're asked about behaviour, not code**: *"If a customer enters an expired code, what should they see?"*
- **Your decisions are product decisions**: *"If a code is wrong, should checkout stop, or carry on without a discount?"* Technical choices are listed as routine decisions with the AI's recommended default, and you can ask about any of them.
- **Every step says what to try**, for example *"Type WELCOME10 at checkout: the total drops by 10%."* Run `/tips-implement`: it builds one step, then gives you a short checklist to try in the app before it asks to save (commit) the step.
- **Some steps need an engineer.** Any step that touches money, personal data, logins or security, or changes stored data, is marked `Engineer review: yes`. The implement command opens these as draft PRs that say "Needs engineer review before merge". Don't merge them until an engineer has approved.

Be clear about what this means: you can stand behind how the app behaves, not behind how the code is written. The plan records which decisions you made and which were defaults you accepted. That's honest, and it tells an engineer exactly where to look.

---

## 5. Reviewer

A TIPS PR comes with context. Use it.

1. **Look at the TIPS CI check**: size against the budget, and files against the slice scope. If it's red, ask for a split before reading any code.
2. **Read the PR description**: it tells you which file to read first.
3. **Skim the plan** (`.tips/plans/<ticket>/plan.md`): the **After this change** diagram and the **slice map** show where this PR fits; the slice's **Shape** says what the code should look like from outside, and its **Mirror** names the existing file to compare it with; then the decision log for the decisions this slice implements, and the slice's purpose and scope.
4. **Review against the slice, not the whole feature.** Ask:
   - Does it do exactly the one thing in its title?
   - Does the code follow the recorded decisions?
   - Any decision made silently that isn't in the log?
   - Is rollback as safe as stated?
5. **Disagree with a decision?** Comment on the decision in the plan, not on 12 lines of code. If it changes, the author updates the plan and the remaining slices.
6. **Over budget or out of scope?** Ask for a split. That's the agreed norm, not nit-picking.

Tip: ask the author one question from the walkthrough in person or on a call. If they can answer it, approve with confidence.

---

## 6. Tech lead: set up the team

### Install (about 15 minutes)

```bash
cd your-repo
npx tips-agent init --tools claude,copilot,codex,cursor    # the tools your team actually uses
```

Then:

1. **Set the budget** in `.tips/config.yaml`: start at `max_changed_lines: 200`. Tighten later.
2. **Pick the gate mode**: `strict` for the pilot (people feel the full flow), `advisory` later for experienced people.
3. **Create the team pack**: `tips pack new team <team-name>`. Spend 30 minutes filling it with the 5–10 rules you repeat most in code review.
4. **Add domain and practice packs**: `tips pack add payments feature-flags tdd`, or `tips pack new domain <name>`.
5. `tips validate`, then commit `.tips/` and the generated tool files in **one PR**. Use it as the first demo.
6. **Turn on the checks in CI**: `tips ci github`. For the pilot, start with `checks.scope: warn` and `checks.slice_reference: warn`, and keep `size` and `plan` at `error`. After the pilot, set `slice_reference: error` so every PR names its slice, or says `TIPS-Slice: none <reason>`.

### Make it the default path

- Add a line to your PR template: `TIPS-Slice: <plan-slug>#<n>`. CI uses it to check size and scope against the right slice. For changes that don't need a plan (typos, config values), write `TIPS-Slice: none <reason>`. It's allowed, but visible to reviewers.
- Consider CODEOWNERS on `.tips/plans/` so decision changes get a named reviewer. TIPS records who approved a decision; your review process is what verifies it.
- In refinement or sprint planning, run TIPS Phases 1–5 together on one ticket. Slice tables are better estimates than story points.
- Commit plans with the PRs (recommended) so decisions are searchable later. If your team prefers not to, add `.tips/plans/` to `.gitignore`, but then link the plan in the PR.

### Keep packs alive

- When a review comment repeats, **turn it into a pack rule** the same week.
- When a recommendation is consistently overridden, **fix or delete that rule**.
- Review packs once a quarter. Delete anything nobody would block a PR for.

---

## 7. Writing good packs

A pack is a set of instructions your AI will follow. Short and specific beats complete.

| Good | Not useful |
|---|---|
| "Amounts are `long` cents plus an ISO currency code. Never `double`." | "Handle money carefully." |
| "Outbound HTTP calls use `HttpClientFactory` with a 2 s timeout and 2 retries." | "Use best practices for HTTP." |
| "Recommend: idempotency key with a unique DB constraint for every POST that charges." | "Think about idempotency." |
| "Never ship a Flyway migration and the entity change in one PR." | "Be careful with migrations." |

Rules of thumb:

- **Under 150 lines.** One pack per concern. `tips validate` warns above that.
- **Write a recommendation, not just a question.** "Recommend: X because Y" lets the agent give a real default.
- **Use `applies_when`** so packs load only when relevant (`paths` for code ownership, `keywords` for domain words in tickets).
- **Put an `owner`** in the frontmatter so people know who to ask.
- Packs go through PR review like code. They change how every AI in the repo behaves.

---

## 8. Organisation: share standards across teams

1. Create one repo, e.g. `engineering-packs`, with a `packs/` folder: security, observability, API standards, architecture principles. Use `kind: org`.
2. In each project:
   ```bash
   tips source add https://github.com/your-org/engineering-packs.git#main
   tips sync
   ```
3. Run `tips sync` in CI on a schedule, or before a release, and open a PR with the diff so teams see changes to the standards.
4. Teams override org rules in their own team pack when they have a reason. TIPS shows the override in the decision's context, which makes exceptions visible instead of hidden.

---

## 9. Rolling it out: a 4-week pilot

| Week | What | Who |
|---|---|---|
| 0 | Collect a baseline from the last 4–6 weeks: median PR size, time to first review, time to merge, review rounds per PR | Lead |
| 1 | Install, write the team pack, run one ticket together live (mob-style) | Whole team |
| 2–3 | Every new story goes through TIPS in `strict` mode. 10-minute retro each Friday: which questions were useful, which were noise? Fix packs. | Everyone |
| 4 | Compare with the baseline. Decide: keep, adjust (`advisory` mode, budget), or stop | Team |

**Measure:**
- median changed lines per PR
- time to first review and time to merge
- review rounds and comment count per PR
- reverts and hotfixes linked to these tickets
- a one-question survey per PR: *"How confident were you explaining this PR?"* (1–5), from author and reviewer

**Expect** planning to feel slower in week 1 and faster by week 3, as packs improve and people learn to answer quickly.

---

## 10. Which tickets, which mode

| Situation | Use TIPS? | How |
|---|---|---|
| Normal story or feature | Yes | Full flow |
| Bug fix with an unclear cause | Yes | Phases 1–3 matter most. Slice 1 is often a failing test that reproduces the bug |
| One-line fix, typo, config value | No | Just do it. Small PRs are already the goal |
| Production hotfix | After the fact | Fix first. Run TIPS afterwards for the real fix and follow-up slices |
| Spike or prototype | Partly | Phases 1–2 to understand. Don't slice throwaway code |
| Greenfield service | Yes | Phase 2 becomes a proposed layout. Phase 4 decisions matter even more |
| Large epic | Yes, per story | If a story produces more than 8 slices, split the story first |
| Refactor or migration | Yes | Slicing patterns (characterization tests, expand/contract) are made for this |

**Gate modes:** `strict` for new team members, unfamiliar code, risky domains and the pilot. `advisory` for experienced people on familiar code.

---

## 11. Anti-patterns

- **Rubber-stamping decisions.** Typing "accept all" without reading. The log has your name on it, so read it.
- **Pasting all slice prompts into one session.** Each slice gets a fresh session and its own PR.
- **Ignoring "stop and report".** If the AI says it needs to go over budget, re-slice. Don't remove the limit.
- **Editing `.tips/workflow/`.** Upgrades replace it. Put your rules in packs.
- **Packs as wiki pages.** Long, generic packs waste context and get ignored. Keep only rules you'd block a PR for.
- **Using TIPS as a gate for its own sake.** If the questions feel like noise for a class of tickets, change the mode or skip TIPS for them, and fix the packs.

---

## 12. FAQ

**Does it work without access to the code (plain chat)?**
Yes, with the bundle. Paste the relevant code when asked. The agent marks which claims come from your description rather than from code it read.

**Will it slow us down?**
Planning takes 30–40 minutes for a typical story. Teams usually get that back in fewer review rounds and faster merges. Measure it with the pilot.

**Can people on the same team use different AI tools?**
Yes. Everyone shares `.tips/` (same workflow, packs and plans). Only the small pointer files differ per tool.

**Where does our code go?**
Nowhere new. TIPS is Markdown files and a local CLI. Your AI tool's usual data policy applies.

**Our ticket system is Jira/Linear/GitHub Issues. Is it connected?**
Not yet: paste the ticket text. Connectors are on the roadmap. If your AI tool already has an MCP connector for your tracker, the agent can read the ticket itself.

**Does strict mode actually block anything?**
Partly. The size budget, slice scope and plan completeness are checked deterministically by `tips check` and `tips plan check`, which can fail CI (`tips ci github`). Phase gates during the conversation and "no code during planning" are still instructions to the AI. See "What TIPS enforces" in the README.

**Can we change the slice size?**
Yes: `budget.max_changed_lines` in `.tips/config.yaml`. Tests, lockfiles and generated code don't count.

**How do we upgrade?**
`npx tips-agent@latest init`. It replaces only the workflow and the core packs.

---

## 13. Cheat sheet

```
Try it first
  npm run demo -- ../tips-demo-shop          (from the TIPS folder)

Setup (once per repo)
  npx tips-agent init --tools <claude,copilot,codex,cursor,gemini,windsurf>
  tips pack new team <name>         tips pack add <payments|tdd|feature-flags|python|...>
  tips validate                     git add .tips AGENTS.md .claude .github ...  && commit

Every ticket
  /tips-plan <ticket>      then: tips plan check <slug>               (Gemini /tips:plan · others: "tips plan: <ticket>")
  answer → decide → approve slices
  per slice: fresh session + /tips-implement → approve start → approve commit → approve draft PR → review → merge
            (switch model: pick it in the fresh session · switch tool: tips handoff <slug> --to <tool>)
            (PR description includes  TIPS-Slice: <slug>#<n>)

CI (once)
  tips ci github

Keep it healthy
  repeated review comment → new pack rule
  overridden recommendation → fix the pack
  tips sync                         (org packs)
  npx tips-agent@latest init        (upgrade)
```
