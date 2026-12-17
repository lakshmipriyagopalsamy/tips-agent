// Regression tests for defects found in review of 0.2.0. Each test names the issue it guards.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'tips.mjs');
const tmp = (p) => fs.mkdtempSync(path.join(os.tmpdir(), `tips-${p}-`));
const cleanup = [];

function newRepo() {
  const repo = tmp('repo');
  cleanup.push(repo);
  const t = (...a) => {
    const r = spawnSync('node', [CLI, ...a, '--dir', repo], { encoding: 'utf8' });
    return { code: r.status, out: r.stdout + r.stderr };
  };
  t('init', '--tools', 'agents-md', '--no-detect');
  const has = (p) => fs.existsSync(path.join(repo, p));
  const read = (p) => fs.readFileSync(path.join(repo, p), 'utf8');
  const orgDirs = () => (has('.tips/packs/org') ? fs.readdirSync(path.join(repo, '.tips/packs/org')) : []);
  return { repo, t, has, read, orgDirs };
}
function packRepo(packs) {
  const d = tmp('org');
  cleanup.push(d);
  fs.mkdirSync(path.join(d, 'packs'), { recursive: true });
  for (const [name, body] of Object.entries(packs)) fs.writeFileSync(path.join(d, 'packs', `${name}.md`), body);
  return d;
}
const pack = (name, kind = 'org') => `---\nname: ${name}\nkind: ${kind}\ndescription: test\n---\n\n## Conventions\n- rule\n`;
const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { cwd, stdio: 'ignore' });

let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok ${n} - ${name}`); };

try {
  test('issue 1: #branch / #tag refs survive config round-trip', () => {
    const { t, read } = newRepo();
    t('source', 'add', 'https://github.com/org/packs.git#release-2026');
    t('source', 'add', 'git@github.com:org/other.git#v1.2.0');
    const list = t('source', 'list').out;
    assert.match(list, /packs\.git#release-2026/);
    assert.match(list, /other\.git#v1\.2\.0/);
    assert.match(read('.tips/config.yaml'), /release-2026/);
  });

  test('issue 1: real YAML comments are still stripped; quoted values parse', () => {
    const { repo, t } = newRepo();
    const cfgPath = path.join(repo, '.tips/config.yaml');
    const cfg = fs.readFileSync(cfgPath, 'utf8').replace(/^pack_sources:.*$/m,
      'pack_sources: ["https://x/a.git#main", https://x/b.git#v2]   # shared org packs');
    fs.writeFileSync(cfgPath, cfg);
    const list = t('source', 'list').out;
    assert.match(list, /a\.git#main/);
    assert.match(list, /b\.git#v2/);
    assert.doesNotMatch(list, /shared org packs/);
  });

  test('issue 1: git branch ref is actually checked out on sync', () => {
    const { t, read, orgDirs } = newRepo();
    const src = tmp('git');
    cleanup.push(src);
    git(src, 'init', '-q', '-b', 'main');
    fs.writeFileSync(path.join(src, 'main-only.md'), pack('main-only'));
    git(src, 'add', '.'); git(src, 'commit', '-q', '-m', 'main');
    git(src, 'checkout', '-q', '-b', 'release-2026');
    fs.rmSync(path.join(src, 'main-only.md'));
    fs.writeFileSync(path.join(src, 'release-pack.md'), pack('release-pack'));
    git(src, 'add', '-A'); git(src, 'commit', '-q', '-m', 'release');
    git(src, 'checkout', '-q', 'main');
    t('source', 'add', `file://${src}#release-2026`);
    const r = t('sync');
    assert.equal(r.code, 0, r.out);
    const [dir] = orgDirs();
    assert.ok(read(`.tips/packs/org/${dir}/release-pack.md`));
    const m = JSON.parse(read(`.tips/packs/org/${dir}/.tips-source.json`));
    assert.equal(m.ref, 'release-2026');
    assert.match(m.commit, /^[0-9a-f]{40}$/);
  });

  test('issue 2: missing source fails and keeps previously synced packs', () => {
    const { t, has, orgDirs } = newRepo();
    const org = packRepo({ security: pack('org-security') });
    t('source', 'add', org);
    assert.equal(t('sync').code, 0);
    const [dir] = orgDirs();
    fs.rmSync(org, { recursive: true, force: true });
    const r = t('sync');
    assert.notEqual(r.code, 0, 'sync must fail');
    assert.match(r.out, /source folder not found/);
    assert.ok(has(`.tips/packs/org/${dir}/security.md`), 'existing packs must survive');
  });

  test('issue 2: zero packs is a failure unless --allow-empty', () => {
    const { repo, t, has, orgDirs } = newRepo();
    const org = packRepo({ security: pack('org-security') });
    t('source', 'add', org);
    t('sync');
    const [dir] = orgDirs();
    fs.rmSync(path.join(org, 'packs', 'security.md'));
    fs.writeFileSync(path.join(org, 'packs', 'notes.md'), 'not a pack');
    const r = t('sync');
    assert.notEqual(r.code, 0);
    assert.match(r.out, /no packs found/);
    assert.ok(has(`.tips/packs/org/${dir}/security.md`));
    assert.equal(t('sync', '--allow-empty').code, 0);
    assert.ok(!fs.existsSync(path.join(repo, `.tips/packs/org/${dir}/security.md`)));
  });

  test('issue 2: invalid pack in source is rejected without changes', () => {
    const { t, has, read, orgDirs } = newRepo();
    const org = packRepo({ security: pack('org-security') });
    t('source', 'add', org);
    t('sync');
    const [dir] = orgDirs();
    fs.writeFileSync(path.join(org, 'packs', 'security.md'), pack('org-security-v2'));
    fs.writeFileSync(path.join(org, 'packs', 'broken.md'), '---\nname: broken\nkind: banana\n---\n');
    const r = t('sync');
    assert.notEqual(r.code, 0);
    assert.match(r.out, /unknown kind "banana"/);
    assert.match(read(`.tips/packs/org/${dir}/security.md`), /name: org-security\n/);
    assert.ok(!has(`.tips/packs/org/${dir}/broken.md`));
  });

  test('issue 2: one failing source does not affect the others', () => {
    const { t, orgDirs } = newRepo();
    const good = packRepo({ a: pack('pack-a') });
    t('source', 'add', good);
    t('source', 'add', 'https://invalid.invalid/nope.git');
    const r = t('sync');
    assert.notEqual(r.code, 0);
    assert.match(r.out, /git clone failed/);
    assert.equal(orgDirs().length, 1);
  });

  test('issue 2: same basename from different repos syncs to separate folders', () => {
    const { t, orgDirs } = newRepo();
    const a = packRepo({ x: pack('team-a-rules') });
    const b = packRepo({ x: pack('team-b-rules') });
    const pa = path.join(a, 'engineering-packs'); fs.renameSync(path.join(a, 'packs'), pa);
    const pb = path.join(b, 'engineering-packs'); fs.renameSync(path.join(b, 'packs'), pb);
    t('source', 'add', pa);
    t('source', 'add', pb);
    assert.equal(t('sync').code, 0);
    const dirs = orgDirs();
    assert.equal(dirs.length, 2);
    assert.ok(dirs.every((d) => d.startsWith('engineering-packs-')));
  });

  test('stale cleanup: source remove deletes its packs; sync prunes unknown synced folders', () => {
    const { repo, t, orgDirs } = newRepo();
    const a = packRepo({ a: pack('pack-a') });
    const b = packRepo({ b: pack('pack-b') });
    t('source', 'add', a); t('source', 'add', b); t('sync');
    assert.equal(orgDirs().length, 2);
    t('source', 'remove', a);
    assert.equal(orgDirs().length, 1);
    // Simulate a source removed by hand-editing config.
    const cfgPath = path.join(repo, '.tips/config.yaml');
    fs.writeFileSync(cfgPath, fs.readFileSync(cfgPath, 'utf8').replace(/^pack_sources:.*$/m, 'pack_sources: []'));
    fs.mkdirSync(path.join(repo, '.tips/packs/org/hand-made'));
    const r = t('sync');
    assert.match(r.out, /pruned/);
    assert.deepEqual(orgDirs(), ['hand-made'], 'folders without a manifest are left alone');
  });

  test('issue 3: Codex skill at .agents/skills; old .codex file removed on build', () => {
    const { repo, t, has } = newRepo();
    fs.mkdirSync(path.join(repo, '.codex/skills/tips'), { recursive: true });
    fs.writeFileSync(path.join(repo, '.codex/skills/tips/SKILL.md'), 'old\n<!-- Generated by TIPS (`tips build`) -->');
    t('build', '--tools', 'codex');
    assert.ok(has('.agents/skills/tips/SKILL.md'));
    assert.ok(!has('.codex/skills/tips/SKILL.md'));
  });

  test('issue 5: Copilot and Claude agents declare restricted tools', () => {
    const { t, read } = newRepo();
    t('build', '--tools', 'copilot,claude');
    const planner = read('.github/agents/tips.agent.md');
    const mapper = read('.github/agents/tips-mapper.agent.md');
    assert.match(planner, /^tools: \['read', 'search', 'edit', 'agent'\]$/m);
    assert.doesNotMatch(planner, /execute|shell/);
    assert.match(mapper, /^tools: \['read', 'search'\]$/m);
    assert.match(read('.claude/agents/tips-codebase-mapper.md'), /^tools: Read, Grep, Glob$/m);
  });

  test('frontmatter: trailing comments do not leak into values', () => {
    const { repo, t } = newRepo();
    fs.writeFileSync(path.join(repo, '.tips/packs/team/x.md'),
      '---\nname: x   # the name\nkind: team        # team pack\ndescription: d\n---\n\n## Conventions\n- c\n');
    assert.match(t('validate').out, /0 errors/);
  });

  console.log(`\nall ${n} regression checks passed`);
} finally {
  for (const d of cleanup) fs.rmSync(d, { recursive: true, force: true });
}
