// Tests for 0.4 deterministic checks: validate (config + packs), plan check, check (size + scope), ci github.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'tips.mjs');
const cleanup = [];

function newRepo({ git: withGit = false } = {}) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'tips-checks-'));
  cleanup.push(repo);
  const t = (args, env = {}) => {
    const r = spawnSync('node', [CLI, ...args, '--dir', repo], { encoding: 'utf8', env: { ...process.env, TIPS_BASE: '', TIPS_SLICE: '', TIPS_PR_BODY: '', GITHUB_BASE_REF: '', ...env } });
    return { code: r.status, out: r.stdout + r.stderr };
  };
  const w = (p, s) => { fs.mkdirSync(path.dirname(path.join(repo, p)), { recursive: true }); fs.writeFileSync(path.join(repo, p), s); };
  const cfg = (fn) => { const p = path.join(repo, '.tips/config.yaml'); fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8'))); };
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { cwd: repo, stdio: 'ignore' });
  t(['init', '--tools', 'agents-md', '--no-detect']);
  if (withGit) { g('init', '-q', '-b', 'main'); g('add', '-A'); g('commit', '-q', '-m', 'base'); g('checkout', '-q', '-b', 'feature'); }
  return { repo, t, w, cfg, g };
}
const lines = (n, prefix = 'x') => Array.from({ length: n }, (_, i) => `${prefix}${i}`).join('\n') + '\n';
const copyExample = (repo, slug) => {
  const dst = path.join(repo, '.tips/plans', slug);
  fs.cpSync(path.join(PKG, 'examples/add-coupon-codes'), dst, { recursive: true });
  return dst;
};

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

try {
  // ---------- validate: config ----------
  test('validate: fresh install is clean', () => {
    const { t } = newRepo();
    const r = t(['validate']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /0 errors, 0 warnings/);
  });

  test('validate: bad config values, unknown tool, missing pack ref are errors', () => {
    const { t, cfg } = newRepo();
    cfg((s) => s.replace('audience: engineer', 'audience: manager')
      .replace('max_changed_lines: 200', 'max_changed_lines: -5')
      .replace(/^tools:.*$/m, 'tools: [agents-md, vscode]')
      .replace(/^packs:.*$/m, 'packs: [team/missing.md]')
      .replace('size: error', 'size: maybe') + '\nmystery: 1\n');
    const r = t(['validate']);
    assert.equal(r.code, 1);
    for (const re of [/audience: "manager"/, /max_changed_lines: must be a positive/, /unknown tool "vscode"/, /"team\/missing.md" not found/, /checks.size: "maybe"/, /mystery: unknown setting/])
      assert.match(r.out, re);
  });

  test('validate: applies_when structure and priority are checked', () => {
    const { t, w } = newRepo();
    w('.tips/packs/team/a.md', '---\nname: a\nkind: team\ndescription: d\napplies_when: [src/**]\npriority: urgent\n---\n\n## Conventions\n- c\n');
    w('.tips/packs/team/b.md', '---\nname: b\nkind: team\ndescription: d\napplies_when:\n  paths: src/**\n  files: ["x"]\n---\n\n## Conventions\n- c\n');
    const r = t(['validate']);
    assert.equal(r.code, 1);
    assert.match(r.out, /a\.md: applies_when must be/);
    assert.match(r.out, /a\.md: priority "urgent"/);
    assert.match(r.out, /b\.md: applies_when\.paths: must be a list/);
    assert.match(r.out, /b\.md: applies_when\.files: unknown key/);
  });

  test('validate --strict fails on warnings only', () => {
    const { t } = newRepo();
    t(['pack', 'new', 'team', 'demo']);
    assert.equal(t(['validate']).code, 0);
    assert.equal(t(['validate', '--strict']).code, 1);
  });

  // ---------- plan check ----------
  test('plan check: the shipped example is complete', () => {
    const { t } = newRepo();
    const r = t(['plan', 'check', '--file', path.join(PKG, 'examples/add-coupon-codes/plan.md')]);
    assert.equal(r.code, 0, r.out);
  });

  test('plan check: missing owner, over-budget slice, unknown decision, missing prompt', () => {
    const { repo, t } = newRepo();
    const dir = copyExample(repo, 'SHOP-482-coupon-codes');
    const p = path.join(dir, 'plan.md');
    let s = fs.readFileSync(p, 'utf8');
    s = s.replace('| integer cents + currency, same as orders | A. Engineer |', '| integer cents + currency, same as orders |  |')
      .replace('| Wire coupon into `quote()` behind flag | The behaviour change, dark-launched | 110 |', '| Wire coupon into `quote()` behind flag | The behaviour change, dark-launched | 260 |')
      .replace('- **Implements:** D1, D3', '- **Implements:** D1, D9');
    fs.writeFileSync(p, s);
    fs.rmSync(path.join(dir, 'slice-06-receipt-and-flag.md'));
    const r = t(['plan', 'check']);
    assert.equal(r.code, 1);
    for (const re of [/Decision D1: no "Decided by"/, /Slice 5: estimated 260 lines exceeds the budget of 200/, /Slice 4: implements D9/, /Slice 6: prompt file .* not found/])
      assert.match(r.out, re);
  });

  test('plan check: requirements depend on status; checks.plan: warn does not fail', () => {
    const { repo, t, cfg } = newRepo();
    const dir = path.join(repo, '.tips/plans/early');
    fs.mkdirSync(dir, { recursive: true });
    const early = '| | |\n|---|---|\n| Status | clarifying |\n\n## 1. Requirement\n\n## 2. Current state → Change\n\n## 3. Understanding check\n\n## 4. Decision log\n\n## 5. Slices\n';
    fs.writeFileSync(path.join(dir, 'plan.md'), early);
    assert.equal(t(['plan', 'check', 'early']).code, 0);
    fs.writeFileSync(path.join(dir, 'plan.md'), early.replace('clarifying', 'decided'));
    const r = t(['plan', 'check', 'early']);
    assert.equal(r.code, 1);
    assert.match(r.out, /no acceptance criteria/);
    assert.match(r.out, /no decisions/);
    cfg((s) => s.replace('plan: error', 'plan: warn'));
    assert.equal(t(['plan', 'check', 'early']).code, 0);
  });

  // ---------- check: size ----------
  test('check: within budget passes; tests and lockfiles are not counted', () => {
    const { t, w } = newRepo({ git: true });
    w('src/a.ts', lines(150));
    w('src/__tests__/a.test.ts', lines(400));
    w('package-lock.json', lines(900));
    const r = t(['check', '--base', 'main']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /150 \/ 200 changed lines, 1 \/ 10 files/);
    assert.match(r.out, /\(1300 lines in 2 files/);
  });

  test('check: over budget fails; --warn-only and checks.size: warn do not', () => {
    const { t, w, g, cfg } = newRepo({ git: true });
    w('src/a.ts', lines(120)); g('add', '-A'); g('commit', '-q', '-m', 'a');
    w('src/b.ts', lines(120)); // uncommitted counts too
    const r = t(['check', '--base', 'main']);
    assert.equal(r.code, 1, r.out);
    assert.match(r.out, /240 \/ 200/);
    assert.equal(t(['check', '--base', 'main', '--warn-only']).code, 0);
    cfg((s) => s.replace('size: error', 'size: warn'));
    assert.equal(t(['check', '--base', 'main']).code, 0);
  });

  test('check: budget.exclude adds globs; --json is machine-readable', () => {
    const { t, w, cfg } = newRepo({ git: true });
    w('src/a.ts', lines(10));
    w('docs/big.md', lines(500));
    cfg((s) => s.replace('exclude: []', 'exclude: ["docs/**"]'));
    const r = t(['check', '--base', 'main', '--json']);
    assert.equal(r.code, 0, r.out);
    const j = JSON.parse(r.out);
    assert.equal(j.size.lines, 10);
    assert.ok(j.size.excludedLines >= 500, "docs/** and .tips/** edits are not counted");
  });

  // ---------- check: scope ----------
  test('check: slice from PR body; must-not-touch fails when scope is error', () => {
    const { repo, t, w, cfg } = newRepo({ git: true });
    copyExample(repo, 'SHOP-482-coupon-codes');
    w('api/services/checkout.ts', lines(30));
    w('api/jobs/revenue-report.ts', lines(5));       // must not touch (slice 5)
    w('api/util/money.ts', lines(5));                // not in Files expected
    const env = { TIPS_PR_BODY: 'Adds coupons.\n\nTIPS-Slice: SHOP-482-coupon-codes#5\n' };
    let r = t(['check', '--base', 'main'], env);
    assert.equal(r.code, 0, 'scope defaults to warn');
    assert.match(r.out, /SHOP-482-coupon-codes#5/);
    assert.match(r.out, /changes files the slice must not touch\n\s+api\/jobs\/revenue-report\.ts/);
    assert.match(r.out, /not in "Files expected"[\s\S]*api\/util\/money\.ts/);
    cfg((s) => s.replace('scope: warn', 'scope: error'));
    r = t(['check', '--base', 'main'], env);
    assert.equal(r.code, 1);
    assert.match(r.out, /scope — changes files the slice must not touch/);
  });

  test('check: clean slice passes scope; unknown slice is reported', () => {
    const { repo, t, w, cfg } = newRepo({ git: true });
    copyExample(repo, 'SHOP-482-coupon-codes');
    cfg((s) => s.replace('scope: warn', 'scope: error'));
    w('api/domain/coupons.ts', lines(60));
    w('api/domain/__tests__/coupons.test.ts', lines(80));
    let r = t(['check', '--base', 'main', '--plan', 'SHOP-482-coupon-codes', '--slice', '4']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /every changed file is in "Files expected"/);
    r = t(['check', '--base', 'main'], { TIPS_SLICE: 'SHOP-482-coupon-codes#9' });
    assert.equal(r.code, 1);
    assert.match(r.out, /slice 9 not found/);
  });

  test('check: missing base gives a clear error', () => {
    const { t } = newRepo({ git: true });
    const r = t(['check', '--base', 'nope/branch']);
    assert.equal(r.code, 1);
  });

  // ---------- ci ----------
  test('ci github: workflow runs all checks; PR body only via env', () => {
    const { repo, t } = newRepo();
    assert.equal(t(['ci', 'github']).code, 0);
    const y = fs.readFileSync(path.join(repo, '.github/workflows/tips.yml'), 'utf8');
    for (const s of ['validate', 'plan check', 'check', 'fetch-depth: 0', 'TIPS_PR_BODY: ${{ github.event.pull_request.body }}']) assert.ok(y.includes(s), s);
    for (const line of y.split('\n').filter((l) => /^\s+run:/.test(l))) assert.ok(!line.includes('${{'), `expression in run: ${line}`);
    fs.writeFileSync(path.join(repo, '.github/workflows/tips.yml'), 'mine');
    assert.equal(t(['ci', 'github']).code, 1, 'must not overwrite a user workflow');
  });

  console.log(`\nall ${n} check tests passed`);
} finally {
  for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true });
}
