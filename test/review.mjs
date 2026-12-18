// 0.6.1 (external review): excluded files are scope-checked, branch preflight in tips next,
// compatibility matrix version matches the package.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'tips.mjs');
const VERSION = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8')).version;
const cleanup = [];
const tmp = (p) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), p)); cleanup.push(d); return d; };

function repo() {
  const dir = tmp('tips-rev-');
  const env = { ...process.env, TIPS_BASE: '', TIPS_SLICE: '', TIPS_PR_BODY: '', GITHUB_BASE_REF: '' };
  const t = (args) => { const r = spawnSync('node', [CLI, ...args, '--dir', dir], { encoding: 'utf8', env }); return { code: r.status, out: r.stdout + r.stderr, stdout: r.stdout }; };
  const w = (p, s) => { fs.mkdirSync(path.dirname(path.join(dir, p)), { recursive: true }); fs.writeFileSync(path.join(dir, p), s); };
  const cfg = (fn) => { const p = path.join(dir, '.tips/config.yaml'); fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8'))); };
  const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { cwd: dir, stdio: 'pipe' });
  t(['init', '--tools', 'agents-md', '--no-detect']);
  fs.cpSync(path.join(PKG, 'examples/add-coupon-codes'), path.join(dir, '.tips/plans/SHOP-482-coupon-codes'), { recursive: true });
  g('init', '-q', '-b', 'main'); g('add', '-A'); g('commit', '-q', '-m', 'base');
  return { dir, t, w, cfg, g };
}
// Slice 4 of the example expects api/domain/coupons.ts and api/domain/__tests__/coupons.test.ts.
const check = (t) => t(['check', '--base', 'main', '--plan', 'SHOP-482-coupon-codes', '--slice', '4']);

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

try {
  test('excluded files outside "Files expected" are scope findings, labelled as not counted', () => {
    const { t, w, g } = repo();
    g('checkout', '-q', '-b', 'feature');
    w('api/domain/coupons.ts', 'export const x = 1;\n');
    w('api/other/__tests__/unrelated.test.ts', 'test\n');
    const r = check(t);
    assert.match(r.out, /1 changed file\(s\) not in "Files expected"/);
    assert.match(r.out, /api\/other\/__tests__\/unrelated\.test\.ts {2}\(not counted toward size, still in scope\)/);
    const j = JSON.parse(t(['check', '--base', 'main', '--plan', 'SHOP-482-coupon-codes', '--slice', '4', '--json']).stdout);
    assert.deepEqual(j.scope.unexpectedExcluded, ['api/other/__tests__/unrelated.test.ts']);
    assert.deepEqual(j.scope.unexpected, []);
  });

  test('scope.check_excluded: false skips excluded files and says so; scope.exempt and .tips/** are listed, not flagged', () => {
    const { t, w, g, cfg } = repo();
    cfg((s) => s.replace('check_excluded: true', 'check_excluded: false'));
    g('commit', '-qam', 'cfg'); g('checkout', '-q', '-b', 'feature');
    w('api/domain/coupons.ts', 'export const x = 1;\n');
    w('api/other/__tests__/unrelated.test.ts', 'test\n');
    w('.tips/plans/SHOP-482-coupon-codes/notes.md', 'note\n');
    let r = check(t);
    assert.match(r.out, /every counted file is in "Files expected"/);
    assert.match(r.out, /scope\.check_excluded is false/);
    assert.match(r.out, /Not scope-checked \(exempt[^)]*\): \.tips\/plans\/SHOP-482-coupon-codes\/notes\.md/);
    cfg((s) => s.replace('check_excluded: false', 'check_excluded: true').replace('exempt: []', 'exempt: ["api/other/**"]'));
    r = check(t);
    assert.match(r.out, /every changed file is in "Files expected"/);
    assert.match(r.out, /Not scope-checked[^\n]*api\/other\/__tests__\/unrelated\.test\.ts/);
  });

  test('config validates scope keys', () => {
    const { t, cfg } = repo();
    cfg((s) => s.replace('check_excluded: true', 'check_excluded: maybe'));
    const r = t(['validate']);
    assert.equal(r.code, 1);
    assert.match(r.out, /scope.check_excluded: must be true or false/);
  });

  test('preflight: no remote means the default branch is a guess; dirty tree and existing branch are problems', () => {
    const { t, w, g } = repo();
    let j = JSON.parse(t(['next', '--json']).stdout);
    assert.equal(j.next.n, 4);
    assert.equal(j.preflight.base, 'main');
    assert.equal(j.preflight.baseSource, 'guessed');
    assert.equal(j.preflight.ok, false);
    // slice 4 is "in progress" in the example, so its branch must exist
    assert.match(j.preflight.problems.join('\n'), /in progress but branch tips\/SHOP-482-coupon-codes\/04-apply-coupon-function does not exist/);
    w('scratch.txt', 'x\n');
    j = JSON.parse(t(['next', '--json']).stdout);
    assert.equal(j.preflight.clean, false);
    assert.match(j.preflight.problems.join('\n'), /uncommitted or untracked/);
    assert.match(t(['next']).out, /Preflight: ✗ working tree has uncommitted or untracked changes/);
  });

  test('preflight: origin/HEAD set, clean tree, new branch → ok; an existing branch for a todo slice is a problem', () => {
    const { dir, t, g } = repo();
    const bare = tmp('tips-origin-');
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main', bare]);
    g('remote', 'add', 'origin', bare); g('push', '-q', 'origin', 'main'); g('remote', 'set-head', 'origin', 'main');
    // make slice 4 a todo so the branch is expected to be new
    const pf = path.join(dir, '.tips/plans/SHOP-482-coupon-codes/plan.md');
    fs.writeFileSync(pf, fs.readFileSync(pf, 'utf8').replace(/(\| 4 \| Pure `applyCoupon\(\)`[^\n]*\| )in progress( \|)/, '$1todo$2'));
    g('commit', '-qam', 'slice 4 todo'); g('push', '-q', 'origin', 'main');
    let j = JSON.parse(t(['next', '--json']).stdout);
    assert.equal(j.next.resume, false);
    assert.equal(j.preflight.base, 'origin/main');
    assert.equal(j.preflight.baseSource, 'origin/HEAD');
    assert.equal(j.preflight.ok, true, j.preflight.problems.join('; '));
    assert.match(t(['next']).out, /Preflight: ready — base origin\/main, working tree clean, branch is new/);
    g('branch', j.next.branch);
    j = JSON.parse(t(['next', '--json']).stdout);
    assert.equal(j.preflight.existsLocal, true);
    assert.match(j.preflight.problems.join('\n'), /already exists locally/);
  });

  test('compatibility matrix is labelled with the current package version', () => {
    const doc = fs.readFileSync(path.join(PKG, 'docs/COMPATIBILITY.md'), 'utf8');
    const m = doc.match(/^## Matrix \(TIPS ([\d.]+)\)/m);
    assert.ok(m, 'no "## Matrix (TIPS x.y.z)" heading');
    assert.equal(m[1], VERSION, `COMPATIBILITY.md says ${m[1]}, package.json says ${VERSION}: update the matrix label (and review the table)`);
    for (const cmd of ['/tips-implement', '/tips:implement', '/tips-plan', '/tips:plan']) assert.ok(doc.includes(cmd), `matrix is missing ${cmd}`);
  });

  test('citation files carry the current package version', () => {
    const cff = fs.readFileSync(path.join(PKG, 'CITATION.cff'), 'utf8');
    assert.equal(cff.match(/^version: (\S+)$/m)?.[1], VERSION, 'CITATION.cff version');
    assert.equal(JSON.parse(fs.readFileSync(path.join(PKG, '.zenodo.json'), 'utf8')).version, VERSION, '.zenodo.json version');
  });

  console.log(`\nall ${n} review checks passed`);
} finally {
  for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true });
}
