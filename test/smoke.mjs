// End-to-end smoke test: installs TIPS into a temporary repo and exercises every command.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ADAPTERS, TOOL_IDS } from '../lib/adapters.mjs';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'tips.mjs');
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'tips-smoke-'));
const run = (...args) => execFileSync('node', [CLI, ...args, '--dir', repo], { encoding: 'utf8' });
const has = (p) => fs.existsSync(path.join(repo, p));
const read = (p) => fs.readFileSync(path.join(repo, p), 'utf8');
let n = 0;
const step = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

try {
  fs.writeFileSync(path.join(repo, 'package.json'), '{}');
  fs.writeFileSync(path.join(repo, 'AGENTS.md'), '# Existing agent notes\n\nKeep me.\n');

  step('init with every tool', () => run('init', '--tools', TOOL_IDS.join(','), '--packs', 'payments'));

  step('core workflow and packs installed', () => {
    for (const p of ['.tips/config.yaml', '.tips/workflow/WORKFLOW.md', '.tips/workflow/prompts/plan.md',
      '.tips/workflow/prompts/walkthrough.md', '.tips/workflow/prompts/implement.md', '.tips/workflow/agents/codebase-mapper.md',
      '.tips/packs/core/design-basics.md', '.tips/packs/domains/payments.md', '.tips/packs/languages/typescript-node.md'])
      assert.ok(has(p), `missing ${p}`);
  });

  step('every adapter file generated', () => {
    for (const id of TOOL_IDS) {
      for (const f of ADAPTERS[id].files) assert.ok(has(f.path), `missing ${f.path}`);
      for (const b of ADAPTERS[id].blocks) assert.ok(read(b.path).includes('TIPS:BEGIN'), `no block in ${b.path}`);
    }
    assert.ok(has('.tips/TIPS-BUNDLE.md'));
  });

  step('AGENTS.md keeps existing content, block is idempotent', () => {
    run('build');
    const a = read('AGENTS.md');
    assert.ok(a.includes('Keep me.'));
    assert.equal(a.split('TIPS:BEGIN').length - 1, 1);
  });

  step('every pointer references a real workflow file', () => {
    const all = TOOL_IDS.flatMap((id) => ADAPTERS[id].files.map((f) => read(f.path)));
    for (const text of all) for (const m of text.matchAll(/`(\.tips\/workflow\/[^`]+)`/g)) assert.ok(has(m[1]), `dangling ${m[1]}`);
  });

  step('gemini TOML has description and prompt', () => {
    const t = read('.gemini/commands/tips/plan.toml');
    assert.match(t, /^description = ".+"$/m);
    assert.match(t, /^prompt = """\n[\s\S]+\{\{args\}\}\n"""$/m);
  });

  step('user-owned files are not overwritten without --force', () => {
    fs.writeFileSync(path.join(repo, '.cursor/rules/tips.mdc'), 'mine');
    run('build');
    assert.equal(read('.cursor/rules/tips.mdc'), 'mine');
  });

  step('pack new / add / list', () => {
    run('pack', 'new', 'team', 'Backend Guild');
    run('pack', 'new', 'domain', 'claims');
    run('pack', 'new', 'practice', 'release-train');
    run('pack', 'add', 'tdd', 'feature-flags');
    assert.ok(has('.tips/packs/team/backend-guild.md'));
    assert.match(read('.tips/packs/team/backend-guild.md'), /^name: backend-guild$/m);
    assert.ok(has('.tips/packs/domains/claims.md'));
    assert.ok(has('.tips/packs/practices/tdd.md'));
    assert.match(run('pack', 'list'), /backend-guild/);
  });

  step('validate passes (placeholders are warnings) and catches errors', () => {
    assert.match(run('validate'), /0 errors/);
    fs.writeFileSync(path.join(repo, '.tips/packs/team/bad.md'), '---\nname: tdd\nkind: nope\n---\n');
    assert.throws(() => run('validate'));
    fs.rmSync(path.join(repo, '.tips/packs/team/bad.md'));
  });

  step('source add + sync from a local org pack repo', () => {
    const org = fs.mkdtempSync(path.join(os.tmpdir(), 'tips-org-'));
    fs.mkdirSync(path.join(org, 'packs'));
    fs.writeFileSync(path.join(org, 'packs', 'security.md'), '---\nname: org-security\nkind: org\ndescription: x\n---\n\n## Conventions\n- y\n');
    fs.writeFileSync(path.join(org, 'packs', 'notes.md'), 'not a pack');
    run('source', 'add', org);
    run('sync');
    const prefix = path.basename(org).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const dir = fs.readdirSync(path.join(repo, '.tips/packs/org')).find((d) => d.startsWith(prefix + '-'));
    assert.ok(dir, 'org folder not created');
    const dst = `.tips/packs/org/${dir}`;
    assert.ok(has(`${dst}/security.md`));
    assert.ok(!has(`${dst}/notes.md`));
    fs.rmSync(org, { recursive: true, force: true });
  });

  step('bundle contains workflow and packs', () => {
    run('bundle');
    const b = read('.tips/TIPS-BUNDLE.md');
    for (const s of ['.tips/workflow/WORKFLOW.md', 'backend-guild', 'org-security']) assert.ok(b.includes(s), `bundle missing ${s}`);
  });

  step('upgrade keeps config, packs and plans', () => {
    fs.writeFileSync(path.join(repo, '.tips/plans/keep.md'), 'x');
    run('init');
    assert.ok(has('.tips/plans/keep.md') && has('.tips/packs/team/backend-guild.md'));
    assert.match(read('.tips/config.yaml'), /^tools: \[agents-md, claude, copilot/m);
  });

  console.log(`\nall ${n} checks passed`);
} finally {
  fs.rmSync(repo, { recursive: true, force: true });
}
