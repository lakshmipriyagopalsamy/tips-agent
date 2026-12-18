// 0.7: diagrams in plans — generated slice map (tips plan graph), diagram checks in tips plan check.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sliceGraph, writeGraph, graphBlock, mermaidBlocks } from '../lib/diagram.mjs';
import { parsePlan } from '../lib/validate.mjs';
import { stubCitedCode } from './_fixture.mjs';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'tips.mjs');
const EXAMPLE = path.join(PKG, 'examples/add-coupon-codes');
const cleanup = [];

function repo(audience) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tips-dia-'));
  cleanup.push(dir);
  const t = (args) => { const r = spawnSync('node', [CLI, ...args, '--dir', dir], { encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };
  t(['init', '--tools', 'agents-md', '--no-detect', ...(audience ? ['--audience', audience] : [])]);
  const planDir = path.join(dir, '.tips/plans/SHOP-482-coupon-codes');
  fs.cpSync(EXAMPLE, planDir, { recursive: true });
  const planPath = path.join(planDir, 'plan.md');
  stubCitedCode(dir, fs.readFileSync(planPath, 'utf8'));
  const plan = (fn) => (fn ? fs.writeFileSync(planPath, fn(fs.readFileSync(planPath, 'utf8'))) : fs.readFileSync(planPath, 'utf8'));
  return { dir, t, plan };
}
const withoutMap = (s) => s.replace(/<!-- TIPS:SLICE-MAP:BEGIN[\s\S]*?<!-- TIPS:SLICE-MAP:END -->\n?/, '');

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

try {
  test('slice map: one box per slice, coloured by status, arrows from dependencies', () => {
    const text = fs.readFileSync(path.join(EXAMPLE, 'plan.md'), 'utf8');
    const g = sliceGraph(parsePlan(text), text);
    assert.match(g, /^```mermaid\nflowchart LR\n/);
    assert.match(g, /S1\["1 · Characterization tests for quote\(\)<br\/><i>done<\/i>"\]:::done/); // backticks stripped
    assert.match(g, /S3\[[^\n]*in review[^\n]*\]:::review/);
    assert.match(g, /S4\[[^\n]*\]:::progress/);
    for (const e of ['S1 --> S5', 'S4 --> S5', 'S5 --> S6']) assert.ok(g.includes(e), e);
    assert.match(g, /classDef done /);
  });

  test('tips plan graph prints the map; --write puts it under Slices and is idempotent', () => {
    const { t, plan } = repo();
    plan(withoutMap);
    let r = t(['plan', 'graph']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /flowchart LR/);
    assert.equal(graphBlock(plan()), null);
    r = t(['plan', 'graph', '--write']);
    assert.match(r.out, /slice map written/);
    assert.match(plan(), /## 5\. Slices\n\n<!-- TIPS:SLICE-MAP:BEGIN/);
    r = t(['plan', 'graph', '--write']);
    assert.match(r.out, /slice map up to date/);
  });

  test('plan check: missing slice map, then stale map after a status change', () => {
    const { t, plan } = repo();
    assert.match(t(['plan', 'check']).out, /0 errors, 0 warnings/);
    plan(withoutMap);
    assert.match(t(['plan', 'check']).out, /no slice map — run `tips plan graph --write`/);
    t(['plan', 'graph', '--write']);
    plan((s) => s.replace(/(\| 4 \| Pure `applyCoupon\(\)`[^\n]*\| )in progress( \|)/, '$1in review$2')
      .replace('## 6. Delivery log\n| Slice | Branch | PR | Checks | Approved by | Date | Built with | Mirror read |\n|---|---|---|---|---|---|---|---|\n',
        '## 6. Delivery log\n| Slice | Branch | PR | Checks | Approved by | Date | Built with | Mirror read |\n|---|---|---|---|---|---|---|---|\n| 4 | `b` | pending | tests ✅ | A. Engineer | 2026-12-18 | unknown | `api/services/tax.ts`, `api/services/__tests__/tax.test.ts`: structure and cases |\n'));
    const r = t(['plan', 'check']);
    assert.match(r.out, /slice map is out of date/);
    t(['plan', 'graph', '--write']);
    assert.match(t(['plan', 'check']).out, /0 errors, 0 warnings/);
  });

  test('plan check: Current state needs a diagram from status mapped; bad diagrams are reported', () => {
    const { t, plan } = repo();
    plan((s) => s.replace(/(## 2\. Current state → Change\n)[\s\S]*?(- \*\*Will change)/, '$1$2'));
    assert.match(t(['plan', 'check']).out, /Current state: no diagram/);
    plan((s) => s.replace('- **Will change', '```mermaid\nflowchart LR\n  A --> B\n```\n\n```mermaid\numl\n  A\n```\n\n```mermaid\n```\n\n- **Will change'));
    const r = t(['plan', 'check']);
    assert.doesNotMatch(r.out, /Current state: no diagram/);
    assert.match(r.out, /"uml" is not a Mermaid diagram type/);
    assert.match(r.out, /diagram at line \d+ is empty/);
  });

  test('mermaidBlocks records section, type and size; comments are ignored', () => {
    const b = mermaidBlocks('## 2. Current state\n```mermaid\n%% note\nsequenceDiagram\n  A->>B: x\n```\n');
    assert.deepEqual(b, [{ section: '2. Current state', line: 2, type: 'sequenceDiagram', lines: 2 }]);
  });

  test('builder: slice map uses the Summary rows and flags engineer review; diagram fences are not "code"', () => {
    const { t, plan } = repo('builder');
    plan((s) => withoutMap(s)
      .replace(/^(- \*\*Rollback:\*\*.*)$/gm, '$1\n- **Try it:** checkout works as before\n- **Engineer review:** no')
      .replace(/(### Slice 5[\s\S]*?- \*\*Engineer review:\*\*) no/, '$1 yes (money)')
      .replace(/## Summary\n[\s\S]*?(?=\n## 1\.)/, '## Summary\n**What changes:** Customers can enter a coupon code.\n\n```mermaid\nflowchart LR\n  A[Customer types a code] --> B[Price drops<br/>before tax]\n```\n\n| # | What you get after this step | Size | Risk |\n|---|---|---|---|\n| 5 | Checkout takes coupons, switched off | medium | medium |\n'));
    t(['plan', 'graph', '--write']);
    const text = plan();
    assert.match(text, /S5\["5 · Checkout takes coupons, switched off<br\/><i>todo<\/i><br\/>⚑ engineer review"\]/);
    assert.match(text, /S1\["1 · Characterization tests for quote\(\)/); // no Summary row: falls back to the title
    let r = t(['plan', 'check']);
    assert.doesNotMatch(r.out, /mentions files or code/);
    plan((s) => s.replace('A[Customer types a code]', 'A[checkout.ts route]'));
    r = t(['plan', 'check']);
    assert.match(r.out, /Summary: mentions files or code, but audience is builder/);
  });

  test('writeGraph returns null without a Slices heading; labels escape quotes', () => {
    assert.equal(writeGraph('# x\n## 1. Requirement\n', 'G'), null);
    const p = { slices: [{ n: 1, title: 'Say "hi" `now`', status: 'todo', dependsOn: [] }] };
    assert.match(sliceGraph(p), /S1\["1 · Say #quot;hi#quot; now<br\/><i>todo<\/i>"\]:::todo/);
  });

  console.log(`\nall ${n} diagram checks passed`);
} finally {
  for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true });
}
