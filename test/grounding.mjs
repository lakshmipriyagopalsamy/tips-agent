// 0.8: plans grounded in the real code and short enough to read — evidence, conventions, Shape/Mirror, visible length.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { citations, conventions, visibleLines, checkEvidence } from '../lib/grounding.mjs';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'tips.mjs');
const APP = path.join(PKG, 'examples/demo-shop/app');
const REF = path.join(APP, 'reference/SHOP-482-coupon-codes');
const cleanup = [];

// A copy of the demo shop with the engineer reference plan installed: real code, real citations.
function shop() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tips-grd-'));
  cleanup.push(dir);
  fs.cpSync(APP, dir, { recursive: true, filter: (p) => !p.includes(`${path.sep}reference`) });
  const t = (args) => { const r = spawnSync('node', [CLI, ...args, '--dir', dir], { encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };
  t(['init', '--tools', 'agents-md', '--no-detect']);
  const planDir = path.join(dir, '.tips/plans/SHOP-482-coupon-codes');
  fs.cpSync(REF, planDir, { recursive: true });
  const planPath = path.join(planDir, 'plan.md');
  const plan = (fn) => (fn ? fs.writeFileSync(planPath, fn(fs.readFileSync(planPath, 'utf8'))) : fs.readFileSync(planPath, 'utf8'));
  const cfg = (fn) => { const p = path.join(dir, '.tips/config.yaml'); fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8'))); };
  return { dir, t, plan, cfg };
}

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

try {
  test('the demo reference plan is grounded in the demo code: 0 warnings', () => {
    const { t } = shop();
    const r = t(['plan', 'check']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /0 errors, 0 warnings/);
  });

  test('citations: backticked path:line and ranges only, not prose or diagrams', () => {
    const c = citations('see `src/a.js:3` and `src/b.ts:4-9` and `x.md:2–3`\nsrc/c.js:1 is prose\n```mermaid\n  A[`src/d.js:1`]\n```\n`not-a-path:1` `https://x.io:443`');
    assert.deepEqual(c.map((x) => `${x.file}:${x.from}-${x.to}`), ['src/a.js:3-3', 'src/b.ts:4-9', 'x.md:2-3']);
  });

  test('evidence: a missing file and a line past the end are reported; nothing found at all is one message', () => {
    const { t, plan } = shop();
    plan((s) => s.replace('`src/server.js:9`', '`src/servr.js:9`').replace('`test/tax.test.js:5`', '`test/tax.test.js:500`'));
    const r = t(['plan', 'check']);
    assert.match(r.out, /Evidence: `src\/servr\.js` is cited \(line \d+\) but does not exist/);
    assert.match(r.out, /Evidence: `test\/tax\.test\.js:500` \(line \d+\) is past the end of the file \(14 lines\)/);
    const ev = checkEvidence('`nope/a.js:1` `nope/b.js:2`', os.tmpdir());
    assert.equal(ev.found.length, 0);
    const { t: t2, plan: plan2 } = shop();
    plan2((s) => s.replace(/`src\//g, '`gone/').replace(/`test\//g, '`gone/'));
    assert.match(t2(['plan', 'check']).out, /Evidence: none of the \d+ cited files exist here/);
  });

  test('evidence: checks.evidence = error fails the check; off skips it', () => {
    const { t, plan, cfg } = shop();
    plan((s) => s.replace('`src/server.js:9`', '`src/servr.js:9`'));
    cfg((c) => c.replace('evidence: warn', 'evidence: error'));
    let r = t(['plan', 'check']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /1 errors/);
    cfg((c) => c.replace('evidence: error', 'evidence: off'));
    r = t(['plan', 'check']);
    assert.doesNotMatch(r.out, /Evidence:/);
    cfg((c) => c.replace('evidence: off', 'evidence: loud'));
    assert.equal(t(['validate']).code, 1);
  });

  test('conventions: missing table, too few, and rows without a path:line example', () => {
    const { t, plan } = shop();
    const original = plan();
    plan((s) => s.replace('**Conventions here**', '**Notes**'));
    assert.match(t(['plan', 'check']).out, /no "\*\*Conventions here\*\*" table/);
    plan(() => original.replace(/(\| Money is integer cents[^\n]*\n)[\s\S]*?(\n\n<details>)/, '$1| Errors are polite | see the server |$2'));
    const r = t(['plan', 'check']);
    assert.match(r.out, /Conventions here: 2 listed — name at least 3/);
    assert.match(r.out, /Conventions here: 1 without a `path:line` example/);
    const rows = conventions('**Conventions here**\n| Convention | Example |\n|---|---|\n| a | `x.js:1` |\n| b | `y.js:2` |\n\nafter');
    assert.deepEqual(rows.map((x) => x.rule), ['a', 'b']);
  });

  test('Shape and Mirror: missing fields warn; a Mirror that does not exist is reported', () => {
    const { t, plan } = shop();
    plan((s) => s.replace(/- \*\*Shape:\*\*[^\n]*\n(?=- \*\*Mirror:\*\* `test\/tax)/, '').replace('`src/orders.js:4` itself', '`src/order.js:4` itself'));
    const r = t(['plan', 'check']);
    assert.match(r.out, /Slice 1: no "- \*\*Shape:\*\*"/);
    assert.match(r.out, /Slice 3: Mirror `src\/order\.js` does not exist/);
    plan((s) => s.replace(/- \*\*Mirror:\*\*[^\n]*small pure module[^\n]*\n/, ''));
    assert.match(t(['plan', 'check']).out, /Slice 2: no "- \*\*Mirror:\*\*"/);
  });

  test('visible length: long Current state and Decision log warn; folding into <details> clears it', () => {
    const { t, plan } = shop();
    const filler = Array.from({ length: 18 }, (_, i) => `Extra line ${i + 1} of explanation.`).join('\n');
    plan((s) => s.replace('\n**Conventions here**', `\n${filler}\n\n**Conventions here**`).replace('\n**D2:**', `\n${filler}\n\n**D2:**`));
    let r = t(['plan', 'check']);
    assert.match(r.out, /Current state: \d+ visible lines — keep 15 or fewer/);
    assert.match(r.out, /Decision log: \d+ visible lines for 5 decisions/);
    plan((s) => s.split(filler).join(`<details><summary>More</summary>\n\n${filler}\n\n</details>`));
    r = t(['plan', 'check']);
    assert.doesNotMatch(r.out, /visible lines/);
    assert.equal(visibleLines('a\n| t |\n```mermaid\nx\n```\n<details>\nhidden\n</details>\n<!-- c -->\nb'), 2);
  });

  test('every shipped slice prompt carries Shape, Mirror and the fit question', () => {
    const dirs = ['examples/add-coupon-codes', 'examples/demo-shop/app/reference/SHOP-482-coupon-codes'];
    for (const d of dirs) for (const f of fs.readdirSync(path.join(PKG, d)).filter((x) => /^slice-\d+.*\.md$/.test(x) && !x.endsWith('-PR.md'))) {
      const s = fs.readFileSync(path.join(PKG, d, f), 'utf8');
      assert.match(s, /^## Shape$/m, `${d}/${f}`);
      assert.match(s, /\*\*Mirror:\*\*/, `${d}/${f}`);
      assert.match(s, /differs from the Mirror|\*\*Fit:\*\*/, `${d}/${f}`);
    }
    const tpl = fs.readFileSync(path.join(PKG, 'core/templates/slice-prompt.md'), 'utf8');
    assert.match(tpl, /## Make it look like the code around it/);
  });

  console.log(`\nall ${n} grounding checks passed`);
} finally {
  for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true });
}
