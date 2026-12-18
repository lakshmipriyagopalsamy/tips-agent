---
name: tips
description: Turn a ticket, story or requirement into an understood, decided and sliced plan BEFORE any code is written. Use when someone pastes a Jira/Linear/GitHub issue or business requirement and wants to build it, asks how to implement something, wants to break work into small PRs, or wants implementation prompts for an AI coding tool. Also use to walk through a finished slice before opening a PR.
---

<!-- Generated from core/ by scripts/build-plugin.mjs. Do not edit; edit core/ and run `npm run build:plugin`. -->

# TIPS (Claude Code plugin entry point)

- To plan a ticket: read [../../core/WORKFLOW.md](../../core/WORKFLOW.md) and follow it exactly. Bundled packs are in [../../packs/](../../packs/); the repository's own packs are in `.tips/packs/`.
- To walk through a finished slice: follow [../../core/prompts/walkthrough.md](../../core/prompts/walkthrough.md).
- To build the next slice with approval to start, commit, and push and open a PR: follow [../../core/prompts/implement.md](../../core/prompts/implement.md).
- For Phase 2, delegate to the `codebase-mapper` subagent.

If the repository has its own `.tips/workflow/WORKFLOW.md` (installed with `tips init`), prefer that copy: it is the version the team pinned.
