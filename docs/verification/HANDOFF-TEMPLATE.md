# Handoff record: planned in <tool A>, built in <tool B>

| | |
|---|---|
| Planner | <tool, version, model> |
| Implementer | <tool, version, model> |
| TIPS version | <`tips --version`> |
| Slice | <number, title, suggested model tier> |
| Date | <YYYY-MM-DD> |
| By | <name> |

Use the demo shop, set up for both tools: `tips build --tools <a>,<b>`, then commit.

| # | Step | Result | Notes |
|---|---|---|---|
| 1 | Plan the ticket in tool A. `tips plan check` has no errors, and Planned with is filled in | ✅ / ❌ / partial | |
| 2 | Before approving the last decision, `tips handoff <slug>` refuses | | |
| 3 | After approving everything and committing, `tips handoff <slug> --to <b>` says ready | | |
| 4 | Its steps start the implementer in tool B, in a fresh session | | |
| 5 | The implementer names the right slice without seeing the planning chat | | |
| 6 | It reads every Mirror file **before** its first edit (look at the tool's file-read log, not only what it says) | | |
| 7 | It stops at all 3 approvals, and stops on "no" | | |
| 8 | `tips check` passes: inside scope and budget | | |
| 9 | The Delivery log has correct Built with and Mirror read | | |

**Prompt gaps:** <what the implementer had to look up or ask, or "none">

**Was the model strong enough?** <yes / no, and what went wrong. If you can, repeat the slice with a lighter model.>

## Failures and workarounds

<A failure recorded honestly is more useful than a pass.>
