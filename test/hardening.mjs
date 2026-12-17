// 0.4.1 hardening: required slice reference, exact file names (-z), renames, binaries,
// excluded-lines cap, JSON exit codes, decision approval column, config validation.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'tips.mjs');
const cleanup = [];

function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tips-hard-'));
  cleanup.push(dir);
  const t = (args, env = {}) => {
    const r = spawnSync('node', [CLI, ...args, '--dir', dir], { encoding: 'utf8', env: { ...process.env, TIPS_BASE: '', TIPS_SLICE: '', TIPS_PR_BODY: '', GITHUB_BASE_REF: '', ...env } });
    return { code: r.status, out: r.stdout + r.stderr };
  };
  const w = (p, s) => { fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true }); fs.writeFileSync(path.join(dir, p), s); };
  const cfg = (fn) => { const p = path.join(dir, '.tips/config.yaml'); fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8'))); };
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { cwd: dir, stdio: 'ignore' });
  t(['init', '--tools', 'agents-md', '--no-detect']);
  return { dir, t, w, cfg, g };
}
function gitRepo(setup) {
  const r = repo();
  if (setup) setup(r);
  r.g('init', '-q', '-b', 'main'); r.g('add', '-A'); r.g('commit', '-q', '-m', 'base'); r.g('checkout', '-q', '-b', 'feature');
  return r;
}
const lines = (n, p = 'x') => Array.from({ length: n }, (_, i) => `${p}${i}`).join('\n') + '\n';
const addPlan = (dir) => fs.cpSync(path.join(PKG, 'examples/add-coupon-codes'), path.join(dir, '.tips/plans/SHOP-482-coupon-codes'), { recursive: true });

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

try {
  // ---- Issue 1: slice reference ----
  test('slice reference: missing warns by default, fails at checks.slice_reference: error', () => {
    const { t, w, cfg } = gitRepo();
    w('src/a.js', lines(5));
    let r = t(['check', '--base', 'main']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /! Slice +no slice given/);
    cfg((s) => s.replace('slice_reference: warn', 'slice_reference: error'));
    r = t(['check', '--base', 'main']);
    assert.equal(r.code, 1);
    assert.match(r.out, /Failed: slice — no slice given/);
  });

  test('slice reference: "none <reason>" is an explicit, visible opt-out', () => {
    const { t, w, cfg } = gitRepo();
    cfg((s) => s.replace('slice_reference: warn', 'slice_reference: error'));
    w('README.md', 'typo fixed\n');
    const r = t(['check', '--base', 'main'], { TIPS_PR_BODY: 'Fix typo\n\nTIPS-Slice: none — typo in README\n' });
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /exempt: "TIPS-Slice: none" — typo in README/);
  });

  test('slice reference: malformed value is reported, not treated as absent', () => {
    const { t, w, cfg } = gitRepo();
    cfg((s) => s.replace('slice_reference: warn', 'slice_reference: error'));
    w('src/a.js', lines(3));
    const r = t(['check', '--base', 'main'], { TIPS_PR_BODY: 'TIPS-Slice: SHOP-482\n' });
    assert.equal(r.code, 1);
    assert.match(r.out, /malformed slice reference "SHOP-482"/);
  });

  test('--json exits non-zero on failure, same as text output', () => {
    const { t, w } = gitRepo();
    w('src/a.js', lines(300));
    const r = t(['check', '--base', 'main', '--json']);
    assert.equal(r.code, 1);
    const j = JSON.parse(r.out);
    assert.equal(j.passed, false);
    assert.ok(j.findings.some((f) => f.check === 'size' && !f.ok));
  });

  // ---- Issue 2: exact counting ----
  test('file names with spaces, quotes and non-ASCII are counted and matched exactly', () => {
    const { dir, t, w, cfg } = gitRepo((r) => { addPlan(r.dir); });
    cfg((s) => s.replace('scope: warn', 'scope: error'));
    w('api/jobs/revenue report "v2" ü.ts', lines(4));
    const plan = path.join(dir, '.tips/plans/SHOP-482-coupon-codes/plan.md');
    fs.writeFileSync(plan, fs.readFileSync(plan, 'utf8').replace('- **Must not touch:** `api/jobs/revenue-report.ts`, `api/services/tax.ts`, `db/**`', '- **Must not touch:** `api/jobs/**`, `api/services/tax.ts`, `db/**`'));
    const r = t(['check', '--base', 'main', '--plan', 'SHOP-482-coupon-codes', '--slice', '5', '--json']);
    const j = JSON.parse(r.out);
    assert.equal(j.size.lines, 4);
    assert.deepEqual(j.scope.mustNotTouch, ['api/jobs/revenue report "v2" ü.ts']);
    assert.equal(r.code, 1);
  });

  test('renamed file counts only edited lines; old path still triggers must-not-touch', () => {
    const { t, g, dir } = gitRepo((r) => { r.w('legacy/big.js', lines(300)); addPlan(r.dir); });
    fs.mkdirSync(path.join(dir, 'api/services'), { recursive: true });
    g('mv', 'legacy/big.js', 'api/services/big.js');
    fs.appendFileSync(path.join(dir, 'api/services/big.js'), 'one more line\n');
    g('add', '-A'); g('commit', '-q', '-m', 'move');
    const plan = path.join(dir, '.tips/plans/SHOP-482-coupon-codes/plan.md');
    fs.writeFileSync(plan, fs.readFileSync(plan, 'utf8').replace('- **Must not touch:** `api/jobs/revenue-report.ts`, `api/services/tax.ts`, `db/**`', '- **Must not touch:** `legacy/**`'));
    g('add', '-A'); g('commit', '-q', '-m', 'plan');
    const j = JSON.parse(t(['check', '--base', 'main', '--plan', 'SHOP-482-coupon-codes', '--slice', '5', '--json']).out);
    assert.ok(j.size.lines <= 2, `rename counted ${j.size.lines} lines`);
    assert.deepEqual(j.scope.mustNotTouch, ['legacy/big.js']);
  });

  test('binary files count as a file with 0 lines', () => {
    const { t, w, dir } = gitRepo();
    fs.mkdirSync(path.join(dir, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'assets/logo.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 3, 0]));
    w('src/a.js', lines(2));
    const j = JSON.parse(t(['check', '--base', 'main', '--json']).out);
    assert.equal(j.size.files, 2);
    assert.equal(j.size.lines, 2);
  });

  test('excluded files are listed, and budget.max_excluded_lines caps them', () => {
    const { t, w, cfg } = gitRepo();
    w('src/a.js', lines(10));
    w('test/huge.test.js', lines(600));
    let r = t(['check', '--base', 'main']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Not counted toward the budget \(600 lines in 1 files/);
    assert.match(r.out, /600  test\/huge\.test\.js/);
    cfg((s) => s.replace('max_excluded_lines: 0', 'max_excluded_lines: 500'));
    r = t(['check', '--base', 'main']);
    assert.equal(r.code, 1);
    assert.match(r.out, /60\d \/ 500 lines in files not counted/); // 600 test lines + the config edit under .tips/
  });

  // ---- Issue 3: approval column ----
  test('Approved column: required yes when present; plans without it still pass', () => {
    const { dir, t } = repo();
    addPlan(dir);
    const p = path.join(dir, '.tips/plans/SHOP-482-coupon-codes/plan.md');
    assert.equal(t(['plan', 'check']).code, 0);
    fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/(\| D3 \|[^\n]*\| )yes( \|[^\n]*\|)$/m, '$1 $2'));
    const r = t(['plan', 'check']);
    assert.equal(r.code, 1);
    assert.match(r.out, /Decision D3: "Approved" is ""/);
    const noCol = fs.readFileSync(p, 'utf8').replace('| Decided by | Approved | Slice |', '| Decided by | Slice |').replace('|---|---|---|---|---|---|---|', '|---|---|---|---|---|---|').replace(/ \| (yes|\s*) \| ([^|\n]*) \|$/gm, ' | $2 |');
    fs.writeFileSync(p, noCol);
    assert.equal(t(['plan', 'check']).code, 0, t(['plan', 'check']).out);
  });

  // ---- config ----
  test('config: new keys validated', () => {
    const { t, cfg } = repo();
    cfg((s) => s.replace('max_excluded_lines: 0', 'max_excluded_lines: -1').replace('slice_reference: warn', 'slice_reference: always'));
    const r = t(['validate']);
    assert.equal(r.code, 1);
    assert.match(r.out, /max_excluded_lines: must be 0 or a positive/);
    assert.match(r.out, /checks.slice_reference: "always"/);
  });

  console.log(`\nall ${n} hardening checks passed`);
} finally {
  for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true });
}
