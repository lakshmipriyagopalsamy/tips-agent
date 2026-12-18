# Changelog

## 0.6.1: review fixes before release

From an external review of 0.6.0.

### Fixed
- **Excluded files skipped the "Files expected" check.** Files excluded from the size budget (tests, lockfiles, generated code) are now still compared with the slice's `Files expected`, and labelled "not counted toward size, still in scope". New `scope.check_excluded` (default `true`) and `scope.exempt` (globs never scope-checked, listed separately). `.tips/**` is always exempt, because each slice PR carries its plan update.
- **Branch selection was left to the agent.** `tips next` now runs a **branch preflight**: the default branch and whether it came from `origin/HEAD` or was guessed, a clean working tree, and whether the slice branch already exists locally or on `origin` (or, when resuming, that it does exist). The implement prompt fetches first, uses the preflight, and stops and asks whenever a check fails or the base is only a guess.
- **Compatibility matrix said 0.4.1.** Relabelled, reviewed against the current adapters, and a test now fails if the label and `package.json` disagree.

### Added
- Compatibility: rows for "implement reads the slice prompt and stops at all 3 gates" and "git commit/push also needs the tool's own approval"; a section on the tool-independent CLI checks; the verification order (Claude Code, Codex, Copilot, Cursor, Gemini CLI, Windsurf) and a commitment to add no new tools until these are verified; a 9-step procedure and a per-tool record template (`docs/verification/TEMPLATE.md`).
- `npm run pack:source`: a clean source ZIP from the last commit (`git archive`), without `.git/`, `.idea/` or `__MACOSX/`. CONTRIBUTING explains how to share a source copy.

### Changed
- README "What TIPS does not verify" now lists five things explicitly, including that a real reviewer approved the PR and that an AI tool followed every instruction (the approval gates are guidance). The rule table adds the Delivery log, the branch preflight and the approval gates, each with its control level.

## 0.6.0: implement slices with human approval

### Added
- **Implement command** (`/tips-implement`; Gemini `/tips:implement`; "tips implement" in AGENTS.md tools) for Claude Code, Copilot, Cursor, Gemini CLI, Windsurf and Codex, plus the Claude plugin. It builds one slice per run from its prompt file and stops for an explicit yes three times: to start on a new branch, to commit (as the person, staging only the files shown, with a `TIPS-Slice:` trailer), and to push and open a **draft** PR. It never merges, approves, marks PRs ready, force-pushes, or skips hooks. Builders get a "Try it" checklist before the commit gate, and slices with `Engineer review: yes` say so in the PR.
- **Delivery log** section in the plan: one row per committed slice with branch, PR, check results, who approved it and the date. `tips plan check` fails when a slice is `in review` or `done` without a row naming its PR (`pending` and `local` are allowed) and who approved it.
- **`tips next [<slug>] [--json]`**: the next slice to build (resuming one in progress), its prompt and branch name, slices in review, and slices waiting on dependencies.
- **`pr.branch_format`** (default `tips/{slug}/{nn}-{name}`) and **`pr.ai_disclosure`** (`body`, `trailer` or `none`; default `body`, a "How this was made" line in the PR).
- The Claude Code command has no `allowed-tools`, so commits and pushes also go through the person's own permission prompts.

### Changed
- The hand-off at the end of planning points to the implement command.
- The chat bundle includes the implement prompt.

## 0.5.0: approval summary and builder audience

From the first real run on the demo shop: the plan was 208 lines, plus five prompts of 80–97 lines, and approving it meant reading all of it.

### Added
- **One-screen Summary** at the top of every plan: what changes, what to watch out for, the understanding-check result, your decisions, routine decisions, and the slices. Gates show this in chat, not the full plan. `tips plan check` warns when it's missing, still a placeholder, or longer than 40 lines.
- **Two kinds of decision.** "Your decisions" need the owner's judgement and are presented one by one. "Routine decisions" follow a team pack or convention and are listed one line each. Both are recorded in the decision log.
- **`audience: builder`** for non-technical people building an app (`non-technical` is the older name and still works). The Summary is in plain language, questions are about behaviour, their decisions are product decisions, and each slice has **Try it** (what to try after this step) and **Engineer review** (yes for money, personal data, logins, security or stored data). `tips plan check` requires `Try it` on every slice and warns when a builder's Summary mentions files or code. `tips init --audience builder` sets it.
- **`checks.understanding`** (`warn` by default): `tips plan check` reports a plan where every understanding question was skipped. Set it to `error` to require the comprehension check. Skips must now give a reason (`skipped: <reason>`); a skip with no reason is a warning.

### Changed
- Slice sections in the plan are one line per field; the full test list and context live only in the slice prompt.
- Reviewer checklists in slice prompts are the 5–7 items most relevant to that slice, not every item from every pack. `tips plan check` warns above 7.
- The walkthrough explains changes in plain language for builders and turns **Try it** into a checklist.
- Both example plans have a Summary.

## 0.4.1: release hardening

From an external review of 0.4.0.

### Fixed
- **PRs could skip slice checks** by leaving out `TIPS-Slice:`. New `checks.slice_reference` (`warn` by default; set `error` to require it). `TIPS-Slice: none <reason>` is an explicit opt-out that shows in the output. Malformed references are reported instead of being treated as missing. A reference that's given but invalid (malformed, unknown plan or unknown slice) is judged at the stricter of `slice_reference` and `scope`, so a typo can't dodge a scope check.
- **`tips check --json` always exited 0.** Findings are now computed once and rendered as text or JSON, with the same exit code.
- **Unusual file names were miscounted.** Git output is now read NUL-separated, so names with spaces, quotes or non-ASCII characters are counted and matched exactly.
- **Renames counted as a full delete + add.** Renames are detected, so a moved file counts only its edited lines. Both old and new paths are checked against `Must not touch`.

### Added
- Excluded (uncounted) files are listed in the `tips check` output and in `--json`. New `budget.max_excluded_lines` caps them (0 = no cap), so large production edits can't hide in excluded paths.
- Optional **Approved** column in the decision log. When present, `tips plan check` requires `yes` for each decision. The template and examples include it. This records approval; it doesn't authenticate it.
- `docs/COMPATIBILITY.md`: per-tool matrix (generated / per docs / verified) and a 30-minute verification procedure using the demo shop.

### Changed
- README: "Three levels of control" (guidance, structural validation, execution validation), with an explicit list of what TIPS doesn't verify. Clarified that the repo-installed tool files are thin pointers while the Claude plugin embeds generated instructions. The roadmap marks the GitHub Actions workflow as done.

## 0.4.0: validation and enforcement

### Added
- **`tips check`**: deterministic PR check from git. It counts changed lines and files against `budget` (tests, snapshots, lockfiles, generated/vendored code and `.tips/` excluded; extend with `budget.exclude`). With a slice (`--plan/--slice`, `TIPS_SLICE`, or `TIPS-Slice: <plan>#<n>` in the PR description), it also compares changed files with the slice's `Files expected` and `Must not touch`, and flags changes over 1.5× the slice estimate. `--json` and `--warn-only` are available. Exits 1 when a check set to `error` fails.
- **`tips plan check`**: checks a plan is complete for its status. Required sections; acceptance criteria (≥ mapped); answered understanding questions (≥ understood); every decision has a chosen option and a "Decided by" (≥ decided); every slice has all fields, decision references exist, estimates are within budget and prompt files exist (≥ sliced).
- **`tips ci github`**: writes `.github/workflows/tips.yml` running validate, plan check and check on each PR. The PR description is passed through env, so its text can't inject shell commands.
- **`checks` config**: `size`, `scope` and `plan` can each be `error | warn | off`.

### Changed
- **`tips validate`** now also checks the config (audience, gates, budget values, plans_dir, tools, packs that don't exist, local pack sources, unknown keys), `applies_when` structure, `priority` values, unknown frontmatter keys and non-standard sections. `--strict` turns warnings into failures.
- Config and frontmatter use a small YAML-subset parser (nested maps, lists, comments, quoting) instead of line regexes.
- Workflow and templates: slices list `Files expected` / `Must not touch` as backticked paths, `Implements: none` is allowed, and every slice prompt and PR description carries `TIPS-Slice: <slug>#<n>`. The walkthrough uses `tips check` numbers when the CLI is available.
- The example `examples/add-coupon-codes` is now a complete plan with all six slice prompts, and it passes `tips plan check`.

## 0.3.0: correctness and reliability

### Fixed
- **Pack source refs were dropped.** `tips source add <url>#<branch-or-tag>` kept the ref in config, but reading it back treated `#...` as a YAML comment. Comments are now only recognised after whitespace and outside quotes, and values with special characters are written quoted.
- **`tips sync` could delete synced packs.** Sync now fetches and validates each source in a staging folder, and swaps it in only when it's valid. A missing source, failed clone, invalid pack or unexpected empty result leaves the existing packs untouched and makes the command fail (exit 1). Use `--allow-empty` for sources that are meant to be empty.
- **Sources with the same name overwrote each other.** Each source now syncs into its own folder, `org/<name>-<hash>/`, with a `.tips-source.json` manifest (source, ref, commit, time, packs).
- **Codex skill location.** It's now `.agents/skills/tips/SKILL.md`, as documented by OpenAI. `tips build` removes the old generated `.codex/skills/tips/SKILL.md`.
- **Copilot planner had every tool.** `tips.agent.md` now declares `tools: ['read', 'search', 'edit', 'agent']` (no shell). The new `tips-mapper.agent.md` is read-only (`read`, `search`).
- **Claude mapper subagent could run shell commands.** Its tools are now `Read, Grep, Glob`.
- Frontmatter values with trailing comments (e.g. `priority: high  # ...`) are now parsed correctly.

### Changed
- `tips source remove` also deletes that source's synced packs (`--keep-packs` to keep them). `tips sync` prunes folders of sources that are no longer configured.
- `tips source list` shows each source's folder, pack count and synced commit.
- The Claude plugin files are generated from `core/` (`npm run build:plugin`), and `npm test` fails on drift. This removes the duplicated mapper and walkthrough text.
- The README and Playbook now separate rules the CLI enforces from guidance the AI is asked to follow.

### Tests
- New `test/regression.mjs` covers every fix above, including a real local git repo with a branch ref.

## 0.2.0
- Tool-neutral core, CLI, adapters for Claude Code, Copilot, Codex, Cursor, Gemini CLI, Windsurf and any chat AI, plus pack kinds (domain, team, practice, language, framework, org).

## 0.1.0
- First version as a Claude Code plugin.
