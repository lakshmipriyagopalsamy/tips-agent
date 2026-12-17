// The demo project: created by scripts/create-demo.mjs, its tests pass, and the
// playbook walkthrough (reference plan → slice 1 → tips check) behaves as documented.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const parent = fs.mkdtempSync(path.join(os.tmpdir(), 'tips-demo-'));
const demo = path.join(parent, 'shop');
const env = { ...process.env, TIPS_BASE: '', TIPS_SLICE: '', TIPS_PR_BODY: '', GITHUB_BASE_REF: '' };
const tips = (...a) => { const r = spawnSync(process.execPath, [path.join(PKG, 'bin/tips.mjs'), ...a, '--dir', demo], { encoding: 'utf8', env }); return { code: r.status, out: r.stdout + r.stderr }; };
const sh = (cmd, ...a) => execFileSync(cmd, a, { cwd: demo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

try {
  test('create-demo builds a committed repo with TIPS installed', () => {
    execFileSync(process.execPath, [path.join(PKG, 'scripts/create-demo.mjs'), demo], { stdio: 'ignore' });
    for (const p of ['.tips/workflow/WORKFLOW.md', '.tips/packs/team/shop-team.md', '.tips/packs/domains/payments.md', '.claude/commands/tips-plan.md', '.github/agents/tips.agent.md', '.agents/skills/tips/SKILL.md', 'AGENTS.md', 'tickets/SHOP-482-coupon-codes.md'])
      assert.ok(fs.existsSync(path.join(demo, p)), p);
    assert.equal(sh('git', 'status', '--porcelain').trim(), '');
    assert.match(sh('git', 'log', '--oneline'), /Add TIPS/);
  });

  test('demo shop tests pass and packs validate', () => {
    sh('npm', 'test', '--silent');
    assert.match(tips('validate').out, /0 errors, 0 warnings/);
  });

  test('reference plan passes plan check once copied in', () => {
    fs.cpSync(path.join(demo, 'reference/SHOP-482-coupon-codes'), path.join(demo, '.tips/plans/SHOP-482-coupon-codes'), { recursive: true });
    const r = tips('plan', 'check');
    assert.equal(r.code, 0, r.out);
  });

  test('slice 1 done right: tests only, check passes with 0 counted lines', () => {
    sh('git', 'checkout', '-q', '-b', 'shop-482/slice-1');
    fs.writeFileSync(path.join(demo, 'test/checkout.test.js'), "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { quote } from '../src/checkout.js';\n\ntest('empty cart totals zero', () => {\n  assert.deepEqual(quote({ items: [] }), { subtotalCents: 0, taxCents: 0, totalCents: 0 });\n});\n");
    sh('npm', 'test', '--silent');
    const r = tips('check', '--base', 'main', '--plan', 'SHOP-482-coupon-codes', '--slice', '1');
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /0 \/ 200 changed lines/);
    assert.match(r.out, /no must-not-touch files changed/);
  });

  test('slice 1 with a sneaky src change: scope flags it, and fails at checks.scope: error', () => {
    fs.appendFileSync(path.join(demo, 'src/checkout.js'), '\n// quick fix while I am here\n');
    let r = tips('check', '--base', 'main', '--plan', 'SHOP-482-coupon-codes', '--slice', '1');
    assert.equal(r.code, 0, 'scope defaults to warn');
    assert.match(r.out, /must not touch\n\s+src\/checkout\.js/);
    const cfg = path.join(demo, '.tips/config.yaml');
    fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace('scope: warn', 'scope: error'));
    r = tips('check', '--base', 'main', '--plan', 'SHOP-482-coupon-codes', '--slice', '1');
    assert.equal(r.code, 1, r.out);
  });

  console.log(`\nall ${n} demo checks passed`);
} finally {
  fs.rmSync(parent, { recursive: true, force: true });
}
