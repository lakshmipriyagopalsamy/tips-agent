// Generates the Claude Code plugin wrapper (skills/, commands/, agents/) from core/.
// core/ is the single source of truth: never edit the generated files by hand.
//
//   node scripts/build-plugin.mjs           write the files
//   node scripts/build-plugin.mjs --check   exit 1 if any generated file is out of date (used by npm test)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const NOTE = '<!-- Generated from core/ by scripts/build-plugin.mjs. Do not edit; edit core/ and run `npm run build:plugin`. -->';

const DESCRIPTION =
  'Turn a ticket, story or requirement into an understood, decided and sliced plan BEFORE any code is written. ' +
  'Use when someone pastes a Jira/Linear/GitHub issue or business requirement and wants to build it, asks how to implement something, ' +
  'wants to break work into small PRs, or wants implementation prompts for an AI coding tool. Also use to walk through a finished slice before opening a PR.';

const body = (p) => read(p).replace(/^# .*\n+/, ''); // drop the file's own H1

const files = {
  'skills/tips/SKILL.md': `---
name: tips
description: ${DESCRIPTION}
---

${NOTE}

# TIPS (Claude Code plugin entry point)

- To plan a ticket: read [../../core/WORKFLOW.md](../../core/WORKFLOW.md) and follow it exactly. Bundled packs are in [../../packs/](../../packs/); the repository's own packs are in \`.tips/packs/\`.
- To walk through a finished slice: follow [../../core/prompts/walkthrough.md](../../core/prompts/walkthrough.md).
- To build the next slice with approval to start, commit, and push and open a PR: follow [../../core/prompts/implement.md](../../core/prompts/implement.md).
- For Phase 2, delegate to the \`codebase-mapper\` subagent.

If the repository has its own \`.tips/workflow/WORKFLOW.md\` (installed with \`tips init\`), prefer that copy: it is the version the team pinned.
`,

  'commands/plan.md': `---
description: TIPS — turn a ticket into an understood, decided plan of small PRs with one prompt per PR
argument-hint: <ticket text | file path>
---

${NOTE}

Use the \`tips\` skill to plan this requirement. Follow every phase and gate. Do not write implementation code.

$ARGUMENTS
`,

  'commands/walkthrough.md': `---
description: TIPS — check the current diff against its slice and draft a PR walkthrough
argument-hint: [plan slug] [slice number]
---

${NOTE}

${body('core/prompts/walkthrough.md').replace('{{ARGS}}', '$ARGUMENTS')}`,

  'commands/implement.md': `---
description: TIPS — build the next slice of a plan, with your approval to start, commit, and push and open a draft PR
argument-hint: [plan slug] [slice number]
---

${NOTE}

${body('core/prompts/implement.md').replace('{{ARGS}}', '$ARGUMENTS')}`,

  'agents/codebase-mapper.md': `---
name: codebase-mapper
description: Read-only explorer that maps the current implementation for a TIPS plan (Phase 2) and returns a cited Current state → Change map.
tools: Read, Grep, Glob
---

${NOTE}

${body('core/agents/codebase-mapper.md')}`,
};

const check = process.argv.includes('--check');
let stale = 0;
for (const [p, content] of Object.entries(files)) {
  const abs = path.join(ROOT, p);
  const current = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
  if (current === content) continue;
  if (check) { stale++; console.error(`out of date: ${p}`); continue; }
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content);
  console.log(`wrote ${p}`);
}
if (check && stale) { console.error('Run `npm run build:plugin` and commit the result.'); process.exit(1); }
if (check) console.log('plugin files are up to date with core/');
