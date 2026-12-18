# Contributing to TIPS

Thanks for helping. Ways to contribute, easiest first:

1. **Try it on a real ticket** and open an issue: where did it slow you down, ask a pointless question, or miss a decision that mattered?
2. **Add or improve a skill pack** in `packs/languages/` or `packs/domains/`. Follow the format in `core/references/skill-packs.md` (include `kind:`), and run `npm test`. Keep packs under ~150 lines, and only include rules a senior engineer on that stack would actually enforce.
3. **Add a worked example** in `examples/<name>/`: ticket, resulting plan, and one slice prompt.
4. **Add or fix a tool adapter** in `lib/adapters.mjs` when a tool changes where it reads files, or to support a new tool.
5. **Improve the core workflow** (`core/WORKFLOW.md`). Changes here affect everyone, so open an issue first and describe the before/after behaviour on a concrete ticket.

## Single source of truth

- `core/` holds the workflow. The Claude plugin files (`skills/`, `commands/`, `agents/`) are **generated** from it: edit `core/`, then run `npm run build:plugin`. `npm test` fails if they drift.
- Per-tool file locations live only in `lib/adapters.mjs`. When a tool moves where it reads files, change it there, and add the old path to `LEGACY_FILES` so `tips build` cleans it up.

## Principles

- The human decides; the agent recommends.
- Small, mergeable slices beat clever plans.
- Every claim about code cites `path:line`.
- Respect people's time: raise only the questions that change the outcome.

## Tests

Run `npm test` before opening a PR. GitHub Actions runs the same suite on Node 18, 20 and 22 for every push and pull request (`.github/workflows/test.yml`).

## Sharing a source copy

Don't zip the folder by hand: that picks up `.git/`, `.idea/` and macOS `__MACOSX/` metadata. Either point people at GitHub's **Code → Download ZIP** (built from the committed files only), or run `npm run pack:source`, which writes `tips-agent-<version>.zip` from the last commit with `git archive`. For npm, `npm pack` uses the `files` list in `package.json`.

## Pull requests

Practise what we preach: one purpose per PR, ideally under 200 changed lines, with a description that says how to review it.
