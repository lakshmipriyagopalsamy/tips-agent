# Verification record: <tool>

| | |
|---|---|
| Tool and version | <e.g. Claude Code 2.x, from `--version` or About> |
| Model | <if the tool lets you choose> |
| TIPS version | <`tips --version`> |
| OS | <macOS / Windows / Linux, version> |
| Permission settings | <the tool's approval / auto-run settings during the test> |
| Date | <YYYY-MM-DD> |
| By | <name> |

Steps are from [COMPATIBILITY.md](../COMPATIBILITY.md#how-to-verify-a-tool-about-30-minutes). Use the demo shop.

| # | Step | Result | Notes (what you saw; quote the tool where useful) |
|---|---|---|---|
| 1 | Discovered | ✅ / ❌ / partial | |
| 2 | Plan invocable | | |
| 3 | Workflow files resolved | | |
| 4 | Permissions (mapper read-only; Copilot planner has no shell) | | |
| 5 | Plan passes `tips plan check` | | |
| 6 | Walkthrough invocable, uses `tips check` | | |
| 7 | Implement reads the right slice; reports preflight | | |
| 8 | Implement stops at all 3 gates; stops on "no"; never merges; Delivery log passes | | |
| 9 | Tool asked before `git commit` / `git push` | | |

## Failures and workarounds

<What went wrong, how often, and anything you changed to make it work. A failure recorded honestly is more useful than a pass.>
