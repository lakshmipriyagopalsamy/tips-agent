// 0.9: planner/implementer split — models, tips handoff, agent files, provenance and the Mirror-read record.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { modelsOf, modelFor, parseModelField, shellArg } from '../lib/models.mjs';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'tips.mjs');
const SLUG = 'SHOP-482-coupon-codes';
const cleanup = [];

// A copy of the demo shop with its reference plan, so evidence and Mirror files are real.
function shop(tools = 'claude,copilot') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tips-handoff-'));
  cleanup.push(dir);
  fs.cpSync(path.join(PKG, 'examples/demo-shop/app'), dir, { recursive: true });
  const git = (...a) => spawnSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.com', ...a], { cwd: dir, encoding: 'utf8' });
  const t = (...args) => {
    const r = spawnSync('node', [CLI, ...args, '--dir', dir], { encoding: 'utf8' });
    return { code: r.status, out: r.stdout + r.stderr, json: () => JSON.parse(r.stdout) };
  };
  t('init', '--tools', tools, '--no-detect');
  fs.cpSync(path.join(dir, 'reference', SLUG), path.join(dir, '.tips/plans', SLUG), { recursive: true });
  const edit = (p, fn) => { const f = path.join(dir, p); const a = fs.readFileSync(f, 'utf8'); const b = fn(a); assert.notEqual(a, b, `edit of ${p} changed nothing`); fs.writeFileSync(f, b); };
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'start');
  return { dir, t, git, read: (p) => fs.readFileSync(path.join(dir, p), 'utf8'), plan: (fn) => edit(`.tips/plans/${SLUG}/plan.md`, fn), cfg: (fn) => edit('.tips/config.yaml', fn) };
}
const setStatus = (n, status) => (s) => s.replace(/(## 5\. Slices\n)([\s\S]*?)(?=\n### )/, (_, h, b) =>
  h + b.replace(new RegExp(`^(\\| ${n} \\|.*\\| )[^|]+( \\|)$`, 'm'), `$1${status}$2`));

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

try {
  test('model field, tier mapping and shell quoting', () => {
    assert.deepEqual(parseModelField('light — tests only'), { tier: 'light', reason: 'tests only', raw: 'light — tests only' });
    assert.equal(parseModelField('Strong').tier, 'strong');
    assert.equal(parseModelField('sonnet').tier, null);
    const m = modelsOf({ claude: { strong: 'claude-opus-5-5' } });
    assert.equal(modelFor(m, 'claude', 'strong'), 'claude-opus-5-5');
    assert.equal(modelFor(m, 'claude', 'light'), 'haiku');
    assert.equal(modelFor(m, 'copilot', 'light'), null);
    assert.equal(shellArg("a b'c"), `'a b'\\''c'`);
  });

  test('handoff: ready plan prints a launch for every installed tool', () => {
    const { t } = shop();
    const r = t('handoff', SLUG);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /claude --agent tips-implementer --model haiku 'Build slice 1 of SHOP-482-coupon-codes'/);
    assert.match(r.out, /Pick the "tips-implementer" agent/);
    assert.match(r.out, /Choose a light model/);
  });

  test('handoff: --to, --slice and --model (tier or name)', () => {
    const { t, cfg } = shop();
    cfg((s) => s.replace('  # codex:', '  copilot: { strong: "Big Model 5 (preview)" }\n  # codex:'));
    let j = t('handoff', SLUG, '--to', 'copilot', '--slice', '2', '--json').json();
    assert.equal(j.ready, true, JSON.stringify(j.problems));
    assert.equal(j.launch.length, 1);
    assert.equal(j.launch[0].model, 'Big Model 5 (preview)');
    j = t('handoff', SLUG, '--to', 'claude', '--model', 'strong', '--json').json();
    assert.match(j.launch[0].command, /--model opus /);
    j = t('handoff', SLUG, '--to', 'claude', '--model', 'claude-sonnet-5-5', '--json').json();
    assert.match(j.launch[0].command, /--model claude-sonnet-5-5 /);
    assert.match(t('handoff', SLUG, '--model', 'x; rm -rf /').out, /is not a model name/);
  });

  test('handoff refuses: unapproved decision, unsliced plan, missing prompt, open dependency, missing tool', () => {
    const refused = (change, args, re) => {
      const s = shop();
      if (change) change(s);
      const r = s.t('handoff', SLUG, ...args);
      assert.equal(r.code, 1, r.out);
      assert.match(r.out, re);
      assert.doesNotMatch(r.out, /claude --agent/);
    };
    refused((s) => s.plan((x) => x.replace(/^(\| D1 \|.*\| )yes( \|)/m, '$1$2')), [], /Decision D1: "Approved"/);
    refused((s) => s.plan((x) => x.replace(/^\| Status \|.*$/m, '| Status | decided |')), [], /plan status is "decided"/);
    refused((s) => fs.rmSync(path.join(s.dir, '.tips/plans', SLUG, 'slice-01-characterization-tests.md')), [], /prompt file .* not found/);
    refused(null, ['--slice', '4'], /slice 4 depends on slice 1, which is todo/);
    refused(null, ['--to', 'codex'], /codex is not set up .*tips build --tools claude,copilot,codex/);
    refused(null, ['--slice', '9'], /has no slice 9/);
  });

  test('handoff warns about uncommitted work and still says ready', () => {
    const { dir, t } = shop();
    fs.writeFileSync(path.join(dir, 'scratch.txt'), 'x');
    const j = t('handoff', SLUG, '--json').json();
    assert.equal(j.ready, true);
    assert.ok(j.warnings.length >= 1, JSON.stringify(j));
  });

  test('agents: planner pinned from config, implementer never pinned, read/write limits', () => {
    const { t, cfg, read } = shop();
    const p = read('.claude/agents/tips-planner.md');
    assert.match(p, /^model: opus$/m);
    assert.match(p, /^tools: .*Agent\(tips-codebase-mapper\)$/m);
    assert.doesNotMatch(read('.claude/agents/tips-implementer.md'), /^model:/m);
    assert.doesNotMatch(read('.github/agents/tips-implementer.agent.md'), /^model:/m);
    assert.match(read('.github/agents/tips-implementer.agent.md'), /'execute'/);
    assert.doesNotMatch(read('.github/agents/tips.agent.md'), /^model:/m);
    cfg((s) => s.replace('planner: strong', 'planner: standard').replace('  # codex:', '  copilot: { standard: "Some Model 4" }\n  # codex:'));
    t('build');
    assert.match(read('.claude/agents/tips-planner.md'), /^model: sonnet$/m);
    assert.match(read('.github/agents/tips.agent.md'), /^model: "Some Model 4"$/m);
    for (const f of ['planner', 'implementer']) assert.ok(read(`.tips/workflow/agents/${f}.md`).length > 100);
  });

  test('config: bad tier and unsafe model names are errors', () => {
    const { t, cfg } = shop();
    cfg((s) => s.replace('planner: strong', 'planner: huge').replace('light: haiku', 'light: "a`b"'));
    const r = t('validate');
    assert.equal(r.code, 1);
    assert.match(r.out, /models\.planner: "huge" is not one of light \| standard \| strong/);
    assert.match(r.out, /models\.claude\.light: .* is not a model name/);
  });

  test('plan check: Model missing, unknown, or light on a high-risk slice', () => {
    const { t, plan } = shop();
    assert.match(t('plan', 'check').out, /0 errors, 0 warnings/);
    plan((s) => s.replace('- **Model:** light — tests only, clear Mirror\n', '').replace('**Model:** standard — one stored', '**Model:** medium — one stored')
      .replace('**Model:** strong — changes what', '**Model:** light — changes what').replace(/^(\| 4 \| Accept.*)\| medium \|/m, '$1| high |'));
    const out = t('plan', 'check').out;
    assert.match(out, /Slice 1: no "- \*\*Model:\*\*"/);
    assert.match(out, /Slice 3: Model "medium/);
    assert.match(out, /Slice 4: suggests a light model, but the slice is high risk/);
  });

  test('plan check: Built with and Mirror read are recorded for committed slices', () => {
    const { t, plan } = shop();
    const row = (extra) => (s) => s.replace(/(## 6\. Delivery log[\s\S]*?\|---\|---\|---\|---\|---\|---\|---\|---\|\n)(\| 1 .*\n)?/, `$1| 1 | \`b\` | local | tests ✅ | A. Engineer | 2026-12-18 | ${extra} |\n`);
    plan((s) => row(' | ')(setStatus(1, 'in review')(s)));
    t('plan', 'graph', SLUG, '--write');
    let out = t('plan', 'check').out;
    assert.match(out, /Slice 1: Delivery log has no "Built with"/);
    assert.match(out, /Slice 1: Delivery log has no "Mirror read"/);
    plan(row('Copilot, unknown | not read'));
    out = t('plan', 'check').out;
    assert.match(out, /Slice 1: "Mirror read" does not mention `test\/tax\.test\.js`/);
    plan(row('Copilot, unknown | `test/tax.test.js`: one assert per case'));
    assert.match(t('plan', 'check').out, /0 errors, 0 warnings/);
  });

  test('plan check: missing Planned with warns; merged slices from older plans do not', () => {
    const { t, plan } = shop();
    plan((s) => setStatus(1, 'done')(s).replace(/^\| Planned with .*\n/m, '')
      .replace(/(## 6\. Delivery log\n)[\s\S]*$/, '$1| Slice | Branch | PR | Checks | Approved by | Date |\n|---|---|---|---|---|---|\n| 1 | `b` | local | ok | A. Engineer | 2026-12-01 |\n'));
    const out = t('plan', 'check').out;
    assert.match(out, /no "\| Planned with/);
    assert.doesNotMatch(out, /Built with|Mirror read/);
  });

  console.log(`\n${n} handoff tests passed.`);
} finally {
  for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true });
}
