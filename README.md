# TIPS

[![Test](https://github.com/lakshmipriyagopalsamy/tips-agent/actions/workflows/test.yml/badge.svg)](https://github.com/lakshmipriyagopalsamy/tips-agent/actions/workflows/test.yml)
[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25397833.svg)](https://doi.org/10.5281/zenodo.25397833)

**Ticket → Implementation → PR, in Slices.**

*Understand, decide, slice — then build.*

TIPS is an open-source, **tool-neutral** agent workflow that sits between a ticket and the AI coding tool. Instead of pasting a Jira description straight into a prompt and getting a 600-line PR back, the implementer goes through a short, guided conversation that ends with:

- a **map of the current code** and what this change will touch, with file and line references
- a **comprehension check**, so the person who owns the PR can actually walk a reviewer through it
- a **decision log** of the design choices (error handling, data structures, contracts, rollout) that a human made on purpose
- the work **sliced into small, independently mergeable PRs** (default ≤ 200 changed lines each)
- **one self-contained implementation prompt per slice**, with the decisions locked in, so the coding AI doesn't silently make them up

It works with **Claude Code, GitHub Copilot, OpenAI Codex, Cursor, Gemini CLI, Windsurf**, any tool that reads `AGENTS.md`, and plain chat AIs. One install per repository, shared by the whole team, whatever tool each person uses.

## Why

AI makes generating code cheap. It doesn't make *understanding* code cheap, for the author or for the reviewer. Three things go wrong:

1. **No one owns the design.** Small stories still carry decisions: failure semantics, data shape, backward compatibility. When the ticket goes straight into a prompt, the model makes those decisions and no one reviews them.
2. **PRs get too big to review.** Reviewers either rubber-stamp them or stall.
3. **Authors lose confidence.** The engineer is accountable for code they can't fully explain.

TIPS puts human decisions and small PRs back at the centre without slowing people down. Most of the time goes into the questions that matter.

### What makes TIPS different

**TIPS keeps a named human accountable for AI-written code, from ticket to pull request.** It isn't another coding agent: it runs inside the one you already use, and adds what passing tests can't show.

- **Understanding is checked.** The engineer answers questions about the code and the diff. The answers are evaluated and recorded, and so is skipping them.
- **Decisions have owners.** The AI proposes, a person decides, and the plan says who. Start, commit and open PR are three separate approvals.
- **Instructions are backed by checks.** The AI is *told* to stay in scope; `tips check` *compares the real diff* with the slice's files and line budget, locally and in CI.
- **One workflow, any model or tool.** Switch between planning and building, or at any slice. The approvals and checks stay the same.

We haven't proven it's better than other approaches; that needs a controlled study. [Why TIPS](docs/WHY-TIPS.md) covers agents vs skills, how it compares with Spec Kit and BMAD, what we don't claim, and the study we'd like to run.

**New here?** Try the 30-minute demo, `npm run demo -- ../tips-demo-shop` ([walkthrough](docs/PLAYBOOK.md#2-try-it-the-demo-shop)), then read the [Playbook](docs/PLAYBOOK.md): how implementers, reviewers, tech leads and non-technical builders use TIPS day to day, plus a 4-week rollout plan. Not technical? Start with the [builder quick start](docs/BUILDER-QUICKSTART.md).

## How it works

```
Ticket ─► 1 Clarify ─► 2 Map current code ─► 3 Understanding check ─► 4 Design decisions ─► 5 Slice ─► 6 Prompts per PR
            gate                                    gate                     gate             gate
                                                                                                │
   per slice:  tips implement ─► you approve: start ─► AI builds it ─► walkthrough ─► you approve: commit ─► you approve: draft PR
               (one slice per run; never merges; records who approved each slice in the plan's Delivery log)
```

Everything is written to `.tips/plans/<ticket>/` in your repo: `plan.md` plus `slice-NN-*.md` prompts. Commit the plan so reviewers can read the *why* next to the PR. See [examples/add-coupon-codes](examples/add-coupon-codes/) for a full worked example.

## Architecture: one core, many tools

```
your-repo/
├── .tips/                      ← single source of truth, committed
│   ├── config.yaml             ← audience, gates, PR size budget, tools, pack sources
│   ├── workflow/               ← the TIPS core (managed; replaced on upgrade)
│   ├── packs/                  ← YOUR knowledge
│   │   ├── core/               ← basics (shipped)
│   │   ├── team/               ← your team's conventions, ownership, review norms
│   │   ├── practices/          ← TDD, feature flags, release process, security review…
│   │   ├── domains/            ← payments, healthcare, logistics…
│   │   ├── languages/ frameworks/
│   │   └── org/                ← synced from a shared org repo (tips sync)
│   └── plans/                  ← generated plans and slice prompts
│
├── AGENTS.md                   ← Codex, Copilot coding agent, Cursor, Jules, Amp, Zed…
├── .agents/skills/tips/        ← Codex skill
├── .claude/                    ← Claude Code: skill, /tips-plan, /tips-implement, /tips-walkthrough, optional planner/implementer agents, mapper subagent
├── .github/                    ← Copilot: instructions, prompt files, planner, implementer + read-only mapper agents, skill
├── .cursor/                    ← Cursor: rule + commands
├── .gemini/  GEMINI.md         ← Gemini CLI: /tips:plan, /tips:implement, /tips:walkthrough
└── .windsurf/                  ← Windsurf: rule + workflows
```

The tool files that `tips init` writes into a repository are **thin pointers** to `.tips/workflow/`: a few lines saying which workflow file to follow. Change a pack or upgrade the workflow, and every tool picks it up. There is nothing to regenerate. (The optional Claude Code plugin is different. It's installed once per machine, not per repo, so its commands embed generated copies of the core instructions, built from `core/` by `npm run build:plugin`.) Tool file locations live in one table, [lib/adapters.mjs](lib/adapters.mjs), so they're easy to update when a tool changes where it looks.

## Install

Requires Node 18+. Run in your repository root:

```bash
npx tips-agent init                                   # detects your tools and languages
npx tips-agent init --tools claude,copilot,codex,cursor --packs payments,tdd
```

(Until it's published to npm: `git clone` this repo and run `node /path/to/tips/bin/tips.mjs init`.)

Then commit `.tips/` and the generated tool files.

### Use it in your tool

| Tool | Plan a ticket | Build the next slice | Walk through a slice |
|---|---|---|---|
| Claude Code | `/tips-plan <ticket>` | `/tips-implement` | `/tips-walkthrough` |
| GitHub Copilot (VS Code) | `/tips-plan` prompt, or pick the **tips** agent | `/tips-implement` | `/tips-walkthrough` |
| Cursor | `/tips-plan <ticket>` | `/tips-implement` | `/tips-walkthrough` |
| Gemini CLI | `/tips:plan <ticket>` | `/tips:implement` | `/tips:walkthrough` |
| Windsurf | `/tips-plan` workflow | `/tips-implement` | `/tips-walkthrough` |
| Codex, Copilot coding agent, any AGENTS.md tool | "tips plan: <ticket>" | "tips implement" | "tips walkthrough" |
| ChatGPT / Claude.ai / any chat | paste `.tips/TIPS-BUNDLE.md` then your ticket | paste a slice prompt into your coding tool | paste your diff and ask for the walkthrough |

Plans are **visual**: each has a small Mermaid diagram of how it will work, **Today** and **After this change** diagrams of the code flow (new parts green, changed parts yellow), a data diagram when a decision changes data, and a **slice map** generated by `tips plan graph --write` and coloured by status. GitHub, GitLab, VS Code and most AI tools draw them; `tips plan check` warns when one is missing or the slice map is out of date.

Plans are **short and grounded**. Every section is a picture, a few one-line bullets, and folded `<details>` for the evidence. The plan names how code is already written here (**Conventions here**, each with a `path:line` example), and every slice shows its **Shape** (the new signatures) and a **Mirror** (an existing file the new code should look like). `tips plan check` confirms every cited `path:line` and Mirror file exists, and warns when a section gets too long to read.

`tips implement` builds **one slice per run** and stops three times for your explicit yes: to start (on a new branch), to commit (as you, with a `TIPS-Slice:` trailer), and to push and open a **draft** PR. It never merges, approves, force-pushes or skips hooks. Each slice gets a row in the plan's **Delivery log** (branch, PR, checks, who approved), and `tips plan check` fails if a slice in review has none. `tips next` shows which slice is ready.

### One workflow. Switch model or tool at any slice.

The plan and slice prompts are files in your repo, so nothing ties building to the tool or model that did the planning. The plan, approvals and checks are the same every way:

| You want | Do this |
|---|---|
| Same tool, same model | `/tips-plan <ticket>`, then `/tips-implement` in a fresh session |
| Same tool, another model | Start a fresh session, pick the model, then `/tips-implement` |
| Another tool | `tips handoff <plan> --to copilot`, then follow the steps it prints |

You can choose again for every slice: a light model for the tests, a strong one for the money rules.

**Use a fresh session for each slice**, even with the same tool and model. In the planning session the AI remembers your conversation and can quietly fill gaps in the slice prompt. A fresh session works only from the plan you approved, so it shows whether the prompt is complete, and it doesn't carry the long planning chat.

```bash
tips build --tools claude,copilot                # set up both tools (the list replaces the old one)
tips handoff <plan>                              # is the plan ready? how do I start the next slice in each tool?
tips handoff <plan> --to copilot --model strong  # one tool, your own choice of tier (or a model name)
```

- **Suggested model:** each slice suggests `light`, `standard` or `strong`, by risk. `models` in the config maps those to each tool's model names. It's a suggestion: whoever runs the slice chooses.
- **Readiness:** `tips handoff` refuses until the plan passes `tips plan check`, every decision and the slices are approved, and the earlier slices it needs are done.
- **Record:** the plan notes which tool and model planned it and built each slice, so you can compare combinations later. These are self-reported.
- **Optional shortcuts:** `claude --agent tips-planner` and `claude --agent tips-implementer --model <model>`, or Copilot's **tips** and **tips-implementer** agents. They follow the same workflow files as the commands; there's nothing extra to install.

TIPS doesn't start the other tool for you: `tips handoff` prints the command or the steps. No pairing has been verified end to end yet ([compatibility matrix](docs/COMPATIBILITY.md#tool-pairs)).

The Claude Code plugin (`/tips:plan`) still works for people who'd rather install it once for every repo: see [Claude Code plugin](#claude-code-plugin).

## Add your domain, team and practice knowledge

The workflow is the same everywhere. What differs between teams is *knowledge*, and that lives in **skill packs**: short Markdown files with up to four sections.

| Section | What it does |
|---|---|
| Decisions this pack always raises | Adds design questions to Phase 4 |
| Conventions | Feeds recommendations and constraints in each slice prompt |
| Red flags for slicing | Hard rules for where slices may not be cut |
| Review checklist | Appended to every PR walkthrough |

```bash
tips pack list                         # what's installed, what's in the library
tips pack new team backend-guild       # your team's conventions and review norms
tips pack new domain claims            # business rules and risk areas
tips pack new practice release-train   # how you work
tips pack add payments tdd feature-flags python   # starter packs from the library
tips validate                          # check frontmatter, kinds, size, leftover placeholders
```

Packs load automatically when their `applies_when` (file paths, languages, ticket keywords) matches. When packs disagree, the more specific one wins: team beats practice beats domain beats language beats core. Full spec: [core/references/skill-packs.md](core/references/skill-packs.md).

### Share packs across an organisation

Keep org-wide packs (security standards, platform conventions, architecture principles) in one Git repo and sync them into every project:

```bash
tips source add https://github.com/your-org/engineering-packs.git#main   # branch or tag after #
tips sync                              # → .tips/packs/org/engineering-packs-<id>/
tips source list                       # shows each source, its pack count and synced commit
tips source remove <source>            # also deletes that source's synced packs
```

Sync is safe by design. Each source is fetched and validated in a staging folder first, and only replaces the previously synced packs if everything is valid. If a source is missing, can't be cloned, has invalid packs or unexpectedly contains no packs, nothing changes and the command fails. Folders for sources you've removed are pruned. Synced packs are instructions your AI will follow, so review the diff before committing.

## Three levels of control

TIPS connects three kinds of control. Knowing which level a rule lives at tells you how much to trust it.

| Level | What it covers | Enforced by | Can it be bypassed? |
|---|---|---|---|
| **1. Guidance** | Comprehension questions, design discussion, recommendations, phase gates in the conversation, "no code while planning" | Instructions to the AI model | Yes. A model can ignore them, and a person can skip them |
| **2. Structural validation** | Plan has every section for its status; each decision has a chosen option, an owner and (if the column is used) an explicit approval; each slice has all fields; estimates fit the budget; prompt files exist; config and packs are well-formed | The TIPS CLI: `tips plan check`, `tips validate`, `tips sync` | Only by editing the files. The checks are deterministic |
| **3. Execution validation** | PR names its slice; changed lines and files within budget; changed files inside the slice's scope; excluded-file volume capped | Git and CI: `tips check`, plus `tips ci github` | Only by changing the config, which shows up in review |

Rule by rule:

| Rule | Level | Detail |
|---|---|---|
| Understand before building | 1 | Comprehension questions; answers recorded in the plan |
| Plan complete before building | 2 | `tips plan check`: each status requires the earlier phases' content |
| Every decision has a human owner | 2 | `tips plan check` requires a "Decided by" for each decision, and "Approved: yes" when the plan has an Approved column |
| PR belongs to an approved slice | 3 | `tips check` reads `TIPS-Slice: <plan>#<n>` from the PR description. `checks.slice_reference: error` makes it required; `TIPS-Slice: none <reason>` is an explicit, visible opt-out |
| Per-slice size budget | 3 | `tips check` counts changed lines and files. Tests, lockfiles, generated/vendored code and `.tips/` aren't counted; they're listed separately, and `budget.max_excluded_lines` can cap them |
| PR stays inside its slice | 3 | `tips check` compares changed files (both paths of a rename) with `Files expected` / `Must not touch`. Files excluded from the size budget are still scope-checked (`scope.check_excluded`); `.tips/**` and `scope.exempt` globs are exempt and listed separately |
| Plan cites real code | 2 | `tips plan check` confirms each backticked `path:line` and each slice's Mirror file exists and the line is within the file (`checks.evidence`). It can't confirm the map is *right*: that's what the comprehension check is for |
| New code fits the code around it | 1 | Conventions table and a Mirror per slice; the walkthrough lists every place the diff differs from them, each needing a reason |
| Each committed slice names its PR and approver | 2 | `tips plan check` requires a Delivery log row (PR, Approved by) for every slice in review or done |
| Implementation starts from an approved plan | 2 | `tips handoff` refuses a plan with errors, unapproved decisions, unapproved slices or open dependencies. The implement prompt runs it first, but nothing stops someone pasting a prompt by hand |
| The Mirror file was read before coding | 1 + 2 | The implementer names each Mirror file and what it copied; `tips plan check` warns when the Delivery log's "Mirror read" is missing or doesn't name them. It's the AI's claim, not proof |
| Slice branch starts from the right base | 1 + CLI | `tips next` reports the default branch (and whether it was read from `origin/HEAD` or guessed), a clean working tree, and whether the branch already exists; the implement prompt stops and asks when any of these fails |
| Commit and PR only with the person's yes | 1 | The implement command's three approval gates are instructions to the AI. Your tool's own permission prompts for `git commit` / `git push` are a second layer, depending on its settings |
| Codebase mapper is read-only | Tool permissions | Claude `Read, Grep, Glob`; Copilot `read, search`. Guidance in other tools |

**What TIPS does not verify.** Passing every check doesn't establish:

- that the implementation is **functionally correct**, or **elegant**: Mirror and conventions give the reviewer something concrete to compare against, but the judgement is theirs;
- that the AI's map of the current code is **right**: TIPS checks the cited files and lines exist, not what they say;
- that the engineer **understands every implementation detail**;
- that the person named in "Decided by" or "Approved by" **actually approved** it (TIPS records approval; it doesn't authenticate it);
- that a **real reviewer approved the PR** on GitHub or elsewhere;
- that **Planned with**, **Built with** and **Mirror read** are true: they're reported by the AI or the person;
- that an AI tool **followed every instruction**, including the approval gates. The gates are guidance (level 1), and no tool has been verified end to end yet ([compatibility matrix](docs/COMPATIBILITY.md)).

For stronger assurance, pair TIPS with your existing controls: required reviewers or CODEOWNERS on `.tips/plans/`, branch protection, and your test suite. Linking decision approval to a GitHub review is on the roadmap.

Run the checks in CI:

```bash
tips ci github     # writes .github/workflows/tips.yml: validate + plan check + check, on every PR
```

Each PR names its slice in its description: `TIPS-Slice: SHOP-482-coupon-codes#5`, or `TIPS-Slice: none typo fix` for changes that don't need a plan. Make any check advisory with `checks.<size|scope|plan|slice_reference>: warn` in `.tips/config.yaml`. That's useful while a team is adopting TIPS. Locally, run `tips check` before you push to see what CI will say.

## Configure

`.tips/config.yaml`:

- `audience: engineer | builder`: for a non-technical person building an app, the plan's Summary is in plain language, questions are about behaviour (never code), decisions they own are product decisions, and every slice says what to **try** and whether it needs **engineer review**. `non-technical` is the older name and still works.
- `gates: strict | advisory`: in strict mode the agent is instructed not to move on until the current phase is done (guidance, see above). Advisory records gaps and continues.
- `budget`: max changed lines and files per slice (default 200 / 10). `budget.exclude` adds globs that don't count.
- `checks`: `error | warn | off` for `size`, `scope`, `plan`, `slice_reference`, `understanding` (a plan whose understanding questions were all skipped) and `evidence` (cited `path:line` and Mirror files must exist).
- `budget.max_excluded_lines`: cap on lines in files that aren't counted (0 = no cap).
- `pr.branch_format` (default `tips/{slug}/{nn}-{name}`) and `pr.ai_disclosure` (`body`, `trailer` or `none`): how the implement command names branches and discloses AI help in PRs.
- `models`: the planner's tier, and each tool's model names for `light`, `standard` and `strong`. Only Claude Code has defaults (`haiku`, `sonnet`, `opus`). Run `tips build` after changing the planner's.
- `tools`: which AI tools to generate files for (`tips build` after changing).
- `packs`: packs to always load. `pack_sources`: shared pack repos.

## Upgrade

```bash
npx tips-agent@latest init     # replaces .tips/workflow/ and core packs; keeps your config, packs and plans
```

## Claude Code plugin

```bash
claude plugin marketplace add lakshmipriyagopalsamy/tips-agent
claude plugin install tips@tips
```

Gives `/tips:plan` and `/tips:walkthrough` in every repository. If a repository has `.tips/`, the plugin uses that repository's pinned workflow and packs.

## Repository layout

```
core/            the tool-neutral workflow: WORKFLOW.md, prompts, mapper, references, templates
packs/           library packs: core, languages, domains, practices
lib/adapters.mjs per-tool file definitions
bin/tips.mjs     the CLI (zero dependencies)
skills/ commands/ agents/ .claude-plugin/   Claude Code plugin wrapper (generated from core/)
docs/PLAYBOOK.md how to use TIPS, by role
examples/        worked examples, and demo-shop/ (practice project for `npm run demo`)
scripts/         build-plugin.mjs: generates the Claude plugin files from core/
test/            smoke and regression tests (npm test)
```

## Roadmap

- [ ] Ticket connectors: pull from Jira / Linear / GitHub Issues via MCP; post the slice plan back as sub-tasks
- [x] GitHub Actions workflow for size, scope, plan and slice-reference checks (`tips ci github`, 0.4)
- [ ] Link decision approval to GitHub reviews (approval verified, not just recorded)
- [ ] TIPS Lite mode and adaptive comprehension checks for small tickets
- [ ] Verified compatibility in each AI tool (see [docs/COMPATIBILITY.md](docs/COMPATIBILITY.md))
- [ ] Pack registry: discover and install community packs by name
- [ ] Metrics: PR size, time-to-first-review, review rounds, before and after
- [ ] More community packs (Go, .NET, React, data pipelines, mobile, healthcare, fintech)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Packs are the easiest place to start.

## Cite

Gopalsamy, L. P. (2026). *TIPS: Ticket → Implementation → PR, in Slices* [Software]. Zenodo. https://doi.org/10.5281/zenodo.25397833

That DOI always leads to the latest version; version 0.9.0 is [10.5281/zenodo.25397834](https://doi.org/10.5281/zenodo.25397834). On GitHub, you can also use **Cite this repository**.

## License

[MIT](LICENSE)
