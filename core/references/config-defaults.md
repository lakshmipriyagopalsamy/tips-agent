# Default configuration

Used when the repository has no `.tips/config.yaml`. Teams override any key there.

```yaml
# Who is implementing. engineer | builder (a non-technical person building an app;
# the older name non-technical also works). Builders get plain-language summaries,
# behaviour questions, "Try it" steps, and engineer review flagged for risky slices.
audience: engineer

# strict: phases do not advance until a gate is passed.
# advisory: gaps are recorded but the agent continues.
gates: strict

# Per-slice budget. Tests, lockfiles, snapshots and generated code are excluded.
budget:
  max_changed_lines: 200
  max_files: 10
  review_minutes: 15
  # Extra globs not counted toward the budget (added to the built-in list of tests,
  # lockfiles, snapshots, generated/vendored code and .tips/). Set use_default_exclude: false to replace it.
  exclude: []
  use_default_exclude: true
  # Cap on lines in excluded files (0 = no cap). Excluded changes are not size-checked;
  # a cap stops large production edits hiding in excluded paths.
  max_excluded_lines: 0

# Deterministic checks run by `tips plan check` and `tips check` (and the CI workflow from `tips ci github`).
# error = fail the check, warn = report only, off = skip.
checks:
  size: error     # changed lines / files vs budget
  scope: warn     # PR files vs the slice's "Files expected" / "Must not touch"
  plan: error     # plan complete for its status; slice estimates within budget
  slice_reference: warn   # PR must name its slice ("TIPS-Slice: <plan>#<n>" or "TIPS-Slice: none <reason>"); error = required
  understanding: warn     # plan check flags a plan whose understanding questions were all skipped; error = required
  evidence: warn          # plan check: cited `path:line` and Mirror files must exist; error = required

# Scope check (tips check): changed files vs the slice's "Files expected".
scope:
  # Files excluded from the size budget (tests, lockfiles, generated code) are still compared
  # with "Files expected". Set false to skip them; tips check then says so.
  check_excluded: true
  # Globs never scope-checked, reported separately. .tips/** is always exempt (plan updates).
  exempt: []

# Where plans are written, relative to the repo root.
plans_dir: .tips/plans

# Packs to always load, by path relative to .tips/packs/ (e.g. team/backend-guild.md).
packs: []

# AI tools to generate setup files for (used by `tips build`).
tools: [agents-md]

# Models. The planner maps code and frames decisions, so it defaults to a strong model. Each slice in a plan
# suggests a tier (light | standard | strong) by risk; whoever runs the slice can always choose another.
# Map tiers to your tools' own model names. Unmapped tools: TIPS names the tier and you pick the model.
# Run `tips build` after changing the planner's tier or model.
models:
  planner: strong
  claude: { light: haiku, standard: sonnet, strong: opus }
  # copilot: { light: "<name>", standard: "<name>", strong: "<name>" }   # names as shown in the model picker
  # codex: { light: "<name>", standard: "<name>", strong: "<name>" }

# Shared pack repositories synced into .tips/packs/org/ by `tips sync`.
pack_sources: []

# Optional PR conventions that slice prompts follow.
pr:
  title_format: "[{ticket}] {slice_title}"
  # Branch for each slice, used by `tips next` and the implement command.
  branch_format: "tips/{slug}/{nn}-{name}"
  # How PRs disclose AI help: body (a "How this was made" line), trailer (a commit trailer), or none.
  ai_disclosure: body
  require_feature_flag_for_user_facing: false
  template: .github/pull_request_template.md
```
