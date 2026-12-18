// 0.6: implement loop — tips next, Delivery log accountability checks, implement command in every adapter.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseDeps } from '../lib/validate.mjs';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'tips.mjs');
const cleanup = [];

function repo(tools = 'agents-md') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tips-impl-'));
  cleanup.push(dir);
  const t = (args) => {
    const r = spawnSync('node', [CLI, ...args, '--dir', dir], { encoding: 'utf8' });
    return { code: r.status, out: r.stdout + r.stderr, stdout: r.stdout };
  };
  const cfg = (fn) => { const p = path.join(dir, '.tips/config.yaml'); fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8'))); };
  t(['init', '--tools', tools, '--no-detect']);
  const addPlan = (slug = 'SHOP-482-coupon-codes') => {
    const d = path.join(dir, '.tips/plans', slug);
    fs.cpSync(path.join(PKG, 'examples/add-coupon-codes'), d, { recursive: true });
    const p = path.join(d, 'plan.md');
    return (fn) => fs.writeFileSync(p, fn(fs.readFileSync(p, 'utf8')));
  };
  return { dir, t, cfg, addPlan };
}
// Set a slice's status in the slices table (last cell of its row in "## 5. Slices").
const setStatus = (n, status) => (s) => s.replace(/(## 5\. Slices\n)([\s\S]*?)(?=\n### )/, (_, h, body) =>
  h + body.replace(new RegExp(`^(\\| ${n} \\|.*\\| )[^|]+( \\|)$`, 'm'), `$1${status}$2`));

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

try {
  test('parseDeps reads lists and ranges', () => {
    assert.deepEqual(parseDeps('1–4'), [1, 2, 3, 4]);
    assert.deepEqual(parseDeps('2-3, 5'), [2, 3, 5]);
    assert.deepEqual(parseDeps('—'), []);
    assert.deepEqual(parseDeps('1, 2, 3'), [1, 2, 3]);
  });

  test('tips next resumes the slice in progress, lists reviews and waiting slices', () => {
    const { t, addPlan } = repo();
    addPlan();
    const r = t(['next', '--json']);
    assert.equal(r.code, 0, r.out);
    const j = JSON.parse(r.stdout);
    assert.equal(j.next.n, 4);
    assert.equal(j.next.resume, true);
    assert.equal(j.next.branch, 'tips/SHOP-482-coupon-codes/04-apply-coupon-function');
    assert.equal(j.next.prompt, '.tips/plans/SHOP-482-coupon-codes/slice-04-apply-coupon-function.md');
    assert.deepEqual(j.inReview.map((x) => x.n), [3]);
    assert.match(j.inReview[0].pr, /pull\/104/);
    assert.deepEqual(j.waiting.map((x) => x.n), [5, 6]);
    assert.deepEqual(j.waiting[0].blockedBy, [{ n: 3, status: 'in review' }, { n: 4, status: 'in progress' }]);
    assert.equal(j.done, 2);
  });

  test('tips next picks the first todo whose dependencies are all done', () => {
    const { t, addPlan } = repo();
    const plan = addPlan();
    plan(setStatus(4, 'todo'));
    let j = JSON.parse(t(['next', '--json']).stdout);
    assert.equal(j.next.n, 4); // depends on nothing
    assert.equal(j.next.resume, false);
    plan(setStatus(4, 'done'));
    j = JSON.parse(t(['next', '--json']).stdout);
    assert.equal(j.next, null); // slice 5 still needs slice 3 (in review)
    assert.match(t(['next']).out, /No slice is ready yet[\s\S]*Waiting: slice 5/);
  });

  test('pr.branch_format is used; config validates pr.ai_disclosure', () => {
    const { t, cfg, addPlan } = repo();
    addPlan();
    cfg((s) => s.replace('branch_format: "tips/{slug}/{nn}-{name}"', 'branch_format: "feature/{slug}-{n}"'));
    assert.equal(JSON.parse(t(['next', '--json']).stdout).next.branch, 'feature/SHOP-482-coupon-codes-4');
    cfg((s) => s.replace('ai_disclosure: body', 'ai_disclosure: hidden'));
    const r = t(['validate']);
    assert.equal(r.code, 1);
    assert.match(r.out, /pr.ai_disclosure: "hidden" is not one of body \| trailer \| none/);
  });

  test('several open plans: tips next asks which one', () => {
    const { t, addPlan } = repo();
    addPlan('A-1-first');
    addPlan('B-2-second');
    const r = t(['next']);
    assert.equal(r.code, 1);
    assert.match(r.out, /Several plans have unfinished slices: A-1-first, B-2-second/);
    assert.equal(JSON.parse(t(['next', 'B-2-second', '--json']).stdout).plan, 'B-2-second');
  });

  test('Delivery log: in review or done needs a row with PR and Approved by', () => {
    const { t, addPlan } = repo();
    const plan = addPlan();
    assert.equal(t(['plan', 'check']).code, 0);
    plan((s) => s.replace(/^\| 3 \| `tips\/[^\n]*\n/m, ''));
    let r = t(['plan', 'check']);
    assert.equal(r.code, 1);
    assert.match(r.out, /Slice 3: status is "in review" but there is no Delivery log row/);
    plan((s) => s.replace('| tests ✅, tips check ✅ | A. Engineer | 2026-12-16 |\n| 2', '| tests ✅, tips check ✅ |  | 2026-12-16 |\n| 2'));
    r = t(['plan', 'check']);
    assert.match(r.out, /Slice 1: Delivery log has no "Approved by"/);
  });

  test('Delivery log: done with PR still pending is a warning; local is accepted', () => {
    const { t, addPlan } = repo();
    const plan = addPlan();
    plan((s) => s.replace('https://github.com/example/shop/pull/101', 'pending').replace('https://github.com/example/shop/pull/102', 'local'));
    const r = t(['plan', 'check']);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Slice 1: done, but the Delivery log PR is still "pending"/);
    assert.doesNotMatch(r.out, /Slice 2:/);
  });

  test('implement command generated for every tool; AGENTS.md, skill and bundle point to it', () => {
    const { dir } = repo('agents-md,claude,copilot,codex,cursor,gemini,windsurf,generic');
    const read = (p) => fs.readFileSync(path.join(dir, p), 'utf8');
    for (const p of ['.claude/commands/tips-implement.md', '.github/prompts/tips-implement.prompt.md', '.cursor/commands/tips-implement.md',
      '.gemini/commands/tips/implement.toml', '.windsurf/workflows/tips-implement.md']) {
      assert.match(read(p), /prompts\/implement\.md/, p);
      assert.match(read(p), /approval before starting, before committing, and before pushing/, p);
    }
    assert.doesNotMatch(read('.claude/commands/tips-implement.md'), /allowed-tools/);
    assert.match(read('AGENTS.md'), /tips implement[\s\S]*Never merge/);
    assert.match(read('.agents/skills/tips/SKILL.md'), /prompts\/implement\.md/);
    assert.match(read('.tips/TIPS-BUNDLE.md'), /=== FILE: \.tips\/workflow\/prompts\/implement\.md ===/);
    assert.match(read('.tips/workflow/prompts/implement.md'), /Never\*\* merge a PR/);
  });

  console.log(`\nall ${n} implement checks passed`);
} finally {
  for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true });
}
