// 0.5: approval summary, understanding-check skips, builder audience, short reviewer checklists.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { stubCitedCode } from './_fixture.mjs';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'tips.mjs');
const cleanup = [];

function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tips-aud-'));
  cleanup.push(dir);
  const t = (args) => {
    const r = spawnSync('node', [CLI, ...args, '--dir', dir], { encoding: 'utf8' });
    return { code: r.status, out: r.stdout + r.stderr };
  };
  const cfg = (fn) => { const p = path.join(dir, '.tips/config.yaml'); fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8'))); };
  t(['init', '--tools', 'agents-md', '--no-detect']);
  const planDir = path.join(dir, '.tips/plans/SHOP-482-coupon-codes');
  fs.cpSync(path.join(PKG, 'examples/add-coupon-codes'), planDir, { recursive: true });
  const planPath = path.join(planDir, 'plan.md');
  stubCitedCode(dir, fs.readFileSync(planPath, 'utf8'));
  const plan = (fn) => fs.writeFileSync(planPath, fn(fs.readFileSync(planPath, 'utf8')));
  return { dir, t, cfg, plan, planDir };
}
const summaryOf = (s) => s.match(/## Summary\n[\s\S]*?(?=\n## 1\.)/)[0];
// Edit rows of the Understanding check table only (the Summary and Slices tables also have numbered rows).
const inUnderstanding = (s, fn) => s.replace(/(## 3\. Understanding check\n)([\s\S]*?)(?=\n## 4\.)/, (_, h, body) => h + fn(body));
const skipAll = (s) => inUnderstanding(s, (b) => b.replace(/(\n\| [123] \|[^|]*\|)[^|]*\|[^|]*\|[^|]*\|/g, '$1 — | skipped: pairing with the area owner | |'));

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

try {
  test('example plan with a Summary passes with no warnings', () => {
    const { t } = repo();
    const r = t(['plan', 'check']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /0 errors, 0 warnings/);
  });

  test('missing Summary is a warning; a template placeholder too', () => {
    const { t, plan } = repo();
    plan((s) => s.replace(summaryOf(s), ''));
    let r = t(['plan', 'check']);
    assert.equal(r.code, 0);
    assert.match(r.out, /no "## Summary" section/);
    plan((s) => s.replace('## 1. Requirement', '## Summary\n**What changes:** <2–3 plain sentences>\n\n## 1. Requirement'));
    r = t(['plan', 'check']);
    assert.match(r.out, /Summary: still the template placeholder/);
  });

  test('a Summary longer than one screen is a warning', () => {
    const { t, plan } = repo();
    plan((s) => s.replace('**Watch out:**', Array.from({ length: 30 }, (_, i) => `- detail ${i}`).join('\n') + '\n\n**Watch out:**'));
    assert.match(t(['plan', 'check']).out, /Summary: \d+ lines — keep it to one screen/);
  });

  test('all understanding questions skipped: warn by default, error or off when configured', () => {
    const { t, cfg, plan } = repo();
    plan(skipAll);
    let r = t(['plan', 'check']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /all 3 questions were skipped — the comprehension gate was not passed/);
    assert.doesNotMatch(r.out, /with no reason/);
    cfg((s) => s.replace('understanding: warn', 'understanding: error'));
    r = t(['plan', 'check']);
    assert.equal(r.code, 1);
    assert.match(r.out, /comprehension gate was not passed/);
    cfg((s) => s.replace('understanding: error', 'understanding: off'));
    r = t(['plan', 'check']);
    assert.equal(r.code, 0);
    assert.doesNotMatch(r.out, /comprehension gate/);
  });

  test('a skip with no reason is a warning; one skipped question alone is not a gate failure', () => {
    const { t, plan } = repo();
    plan((s) => inUnderstanding(s, (b) => b.replace(/(\n\| 3 \|[^|]*\|)[^|]*\|[^|]*\|[^|]*\|/, '$1 — | skipped by implementer | |')));
    const r = t(['plan', 'check']);
    assert.equal(r.code, 0);
    assert.match(r.out, /1 skipped question\(s\) with no reason/);
    assert.doesNotMatch(r.out, /comprehension gate/);
  });

  test('audience builder: valid, needs "Try it" on every slice, plain-language Summary', () => {
    const { t, cfg, plan } = repo();
    cfg((s) => s.replace('audience: engineer', 'audience: builder'));
    assert.match(t(['validate']).out, /0 errors/);
    let r = t(['plan', 'check']);
    assert.equal(r.code, 1);
    assert.match(r.out, /Slice 1: missing "- \*\*Try it:\*\*"/);
    assert.match(r.out, /Summary: mentions files or code, but audience is builder/);
    plan((s) => s.replace(/^(- \*\*Rollback:\*\*.*)$/gm, '$1\n- **Try it:** checkout works the same as before\n- **Engineer review:** no'));
    plan((s) => s.replace(summaryOf(s), '## Summary\n**What changes:** Customers can enter a coupon code at checkout and pay less.\n\n'));
    r = t(['plan', 'check']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /0 errors, 0 warnings/);
  });

  test('audience: the older name non-technical still works; unknown values fail', () => {
    const { t, cfg } = repo();
    cfg((s) => s.replace('audience: engineer', 'audience: non-technical'));
    assert.match(t(['validate']).out, /0 errors/);
    assert.match(t(['plan', 'check']).out, /missing "- \*\*Try it:\*\*"/);
    cfg((s) => s.replace('audience: non-technical', 'audience: designer'));
    const r = t(['validate']);
    assert.equal(r.code, 1);
    assert.match(r.out, /audience: "designer" is not one of engineer \| builder \| non-technical/);
  });

  test('a slice prompt with a long reviewer checklist is a warning', () => {
    const { t, planDir } = repo();
    const p = path.join(planDir, 'slice-01-characterization-tests.md');
    fs.appendFileSync(p, '\nReviewer checklist (from team packs):\n' + Array.from({ length: 9 }, (_, i) => `- [ ] extra item ${i}`).join('\n') + '\n');
    assert.match(t(['plan', 'check']).out, /Slice 1: reviewer checklist has \d+ items — keep the 7 or fewer/);
  });

  test('init --audience builder writes the setting; config validates checks.understanding', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tips-aud-'));
    cleanup.push(dir);
    spawnSync('node', [CLI, 'init', '--tools', 'agents-md', '--no-detect', '--audience', 'builder', '--dir', dir]);
    const c = fs.readFileSync(path.join(dir, '.tips/config.yaml'), 'utf8');
    assert.match(c, /^audience: builder$/m);
    fs.writeFileSync(path.join(dir, '.tips/config.yaml'), c.replace('understanding: warn', 'understanding: sometimes'));
    const r = spawnSync('node', [CLI, 'validate', '--dir', dir], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stdout + r.stderr, /checks.understanding: "sometimes"/);
  });

  console.log(`\nall ${n} audience checks passed`);
} finally {
  for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true });
}
