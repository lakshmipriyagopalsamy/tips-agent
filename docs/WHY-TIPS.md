# Why TIPS

> **TIPS is a human-accountable engineering workflow for AI-assisted software development.** It makes sure the person whose name is on the pull request understands the change, made its decisions, and approved each step, and it leaves a record of that in the repository.

Passing tests show that code does what the tests check. They don't show that anyone understood the change, chose its design on purpose, or can explain it to a reviewer. That gap is what TIPS works on.

## What TIPS is, and isn't

| Part | Role |
|---|---|
| Your AI coding tool (Claude Code, Copilot, Codex, Cursor…) | The **agent runtime**: the model, its context, and its ability to edit files and run commands |
| The TIPS workflow | The **engineering process** that agent is told to follow |
| The `tips` command | **Deterministic checks** that give the same answer whatever the AI did |

TIPS is one workflow with two steps, planning and building. The planner and implementer agents are optional shortcuts into those steps, not new AI models or separate products. They run inside your coding tool. TIPS is meant to stay that way: a lightweight layer, not another agent platform.

## Agent or skill?

Neither is better. A **skill** teaches an AI how to do one activity, such as writing tests. A **workflow** takes a change through a sequence of activities, decisions, checks and handoffs. TIPS uses both: it's installed as a skill in tools that support them, and your own knowledge goes in skill packs.

The file format isn't the difference. A modern skill can hold a multi-step workflow and scripts too. What matters is **what the process controls, and what evidence it leaves behind**.

## Four design commitments

1. **Comprehension is checked, not assumed.** Before design, the engineer answers questions about the current code, the answers are evaluated, and the result is recorded, including when it was skipped. After each slice they answer questions about the diff.
2. **People own the decisions and the transitions.** The AI proposes, a person decides, and the plan records who. Starting a slice, committing, and opening a PR are three separate approvals.
3. **Instructions are backed by checks.** The AI is told to stay inside the slice. Then `tips check` compares the real diff with that slice's files and line budget, on your machine and in CI.
4. **The process belongs to the team, not the tool.** Plans and prompts are files in your repository. You can switch model or tool between planning and building, or at any slice.

## Compared with other projects

These are good projects, and they overlap with TIPS. This compares **emphasis, as their own documentation described it in December 2026**. It isn't a ranking, and a blank would not mean "can't": all of them can be customised.

| | [Spec Kit](https://github.com/github/spec-kit) | [BMAD Method](https://github.com/bmad-code-org/BMAD-METHOD) | TIPS |
|---|---|---|---|
| Centre of gravity | The **specification**, carried through planning, tasks, implementation and convergence | **Agile delivery** with specialist agents, from idea to built and verified work | The **accountable engineer**, from ticket to reviewable PR |
| Human review | Workflows with review gates after the specification and the plan | Plan approval on larger changes; an optional walkthrough where a person reviews a change block by block | Gates through planning, then separate approvals to start, commit, and open the PR |
| Understanding | Clarifying questions about the specification | Walkthrough explains the change at the reader's pace, with no verdict | The **engineer** answers questions about the code and the diff; answers are evaluated and recorded |
| Size and scope | Broken into tasks; consistency analysis across artifacts | Guidance on size, routing by size, splitting of larger goals | A budget and file scope per slice, compared with the actual diff by a command and in CI |
| Breadth | Broad: features, bug fixing, idea assessment, extensions, many integrations | Broad: product, design, architecture, testing and more, with modules | Narrow on purpose: one ticket, sliced into small PRs |

**Choose Spec Kit** to make specifications the source of truth. **Choose BMAD** for a full agile method with specialist roles. **Choose TIPS** when the problem is that AI writes changes faster than your engineers can understand, own and review them. They can be combined: a spec from either can be the requirement you give TIPS.

Something wrong or out of date here? Please open an issue.

## What we don't claim

- **Not proven better.** No controlled study has compared TIPS with ordinary AI-assisted development or with the projects above.
- **Not verified in every tool.** Setup files are generated for six coding tools; none has been tested end to end yet. Track it in the [compatibility matrix](COMPATIBILITY.md).
- **Not authentication.** TIPS records who approved. It doesn't prove who they are.
- **Not proof of understanding or correctness.** See [what TIPS does not verify](../README.md#three-levels-of-control).

## The question we want to answer

> Does TIPS improve human comprehension, decision accountability and reviewability of AI-generated changes, while preserving delivery efficiency?

A fair test gives comparable tasks and the same coding agent to two groups: one using its normal AI-assisted process, the other using TIPS. It would measure:

| Outcome | Measure |
|---|---|
| Comprehension | Engineers explain the change to someone who doesn't know their group |
| Reviewability | Review cycles, and time to the first substantive review |
| Quality | Rework after review, defects found, scope violations |
| Cost | Time from ticket to merge, including the time TIPS adds |

If TIPS adds time without improving the first three, that's a result worth publishing too. If you'd like to run a pilot or study with it, open an issue.

## Related work by the same author

- **CATS** ([white paper](https://doi.org/10.5281/zenodo.24846940)): principles for keeping a system's capacity to absorb change in step with how fast change is produced. TIPS puts a similar idea into practice for a single ticket.
- **[absorption-meter](https://github.com/lakshmipriyagopalsamy/absorption-meter)**: measures, from version-control history, how much change is absorbed without rework. It could help measure whether a process like TIPS makes a difference.
