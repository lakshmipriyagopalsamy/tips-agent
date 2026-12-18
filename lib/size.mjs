// Deterministic PR checks from git: changed-line budget and slice scope.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { matchAny } from './glob.mjs';

// Not counted toward the size budget: tests, snapshots, lockfiles, generated and vendored code, TIPS plans.
export const DEFAULT_EXCLUDE = [
  '**/test/**', '**/tests/**', '**/__tests__/**', '**/spec/**', '**/testdata/**',
  '*.test.*', '*.spec.*', '*_test.*', 'test_*.py', '*Test.java', '*Tests.java', '*Test.kt', '*Tests.cs',
  '**/__snapshots__/**', '*.snap',
  'package-lock.json', 'npm-shrinkwrap.json', '*.lock', 'pnpm-lock.yaml', 'go.sum',
  '**/generated/**', '*.generated.*', '*.g.dart', '*.pb.go', '*_pb2.py', '*.min.js',
  '**/dist/**', '**/vendor/**', '**/node_modules/**',
  '.tips/**',
];

const git = (root, args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
const tryGit = (root, args) => { try { return git(root, args).trim(); } catch { return null; } };

// An explicitly requested base (--base or TIPS_BASE) must exist: never silently fall back to another branch.
export function resolveBase(root, explicit) {
  const asked = explicit || process.env.TIPS_BASE;
  if (asked) return tryGit(root, ['rev-parse', '--verify', '--quiet', `${asked}^{commit}`]) ? asked : { missing: asked };
  const cands = [process.env.GITHUB_BASE_REF && `origin/${process.env.GITHUB_BASE_REF}`].filter(Boolean);
  const originHead = tryGit(root, ['rev-parse', '--abbrev-ref', 'origin/HEAD']);
  if (originHead && originHead !== 'origin/HEAD') cands.push(originHead);
  cands.push('origin/main', 'origin/master', 'main', 'master');
  for (const c of cands) if (tryGit(root, ['rev-parse', '--verify', '--quiet', `${c}^{commit}`])) return c;
  return null;
}

// Facts the implement command checks before creating a slice branch. Local only: run `git fetch` first
// so remote-tracking refs are current. `problems` lists every reason to stop and ask instead of guessing.
export function branchPreflight(root, branch, { resume = false } = {}) {
  if (tryGit(root, ['rev-parse', '--is-inside-work-tree']) !== 'true') return { git: false, problems: ['not a git repository'] };
  const hasRemote = (tryGit(root, ['remote']) || '').split('\n').includes('origin');
  const originHead = hasRemote ? tryGit(root, ['symbolic-ref', '--quiet', '--short', 'refs/remotes/origin/HEAD']) : null;
  let base = null, baseSource = null;
  if (originHead) { base = originHead; baseSource = 'origin/HEAD'; }
  else {
    const cands = hasRemote ? ['origin/main', 'origin/master'] : ['main', 'master'];
    const found = cands.filter((c) => tryGit(root, ['rev-parse', '--verify', '--quiet', `${c}^{commit}`]));
    if (found.length === 1) { base = found[0]; baseSource = 'guessed'; }
    else if (found.length > 1) baseSource = 'ambiguous';
  }
  const status = tryGit(root, ['status', '--porcelain']);
  const clean = status === '';
  const current = tryGit(root, ['rev-parse', '--abbrev-ref', 'HEAD']);
  const existsLocal = !!tryGit(root, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`]);
  const existsRemote = hasRemote && !!tryGit(root, ['rev-parse', '--verify', '--quiet', `refs/remotes/origin/${branch}`]);
  const problems = [];
  if (!base) problems.push(baseSource === 'ambiguous' ? 'cannot tell the default branch: both main and master exist' : 'no default branch found (main or master)');
  else if (baseSource === 'guessed') problems.push(`default branch guessed as ${base} (${hasRemote ? 'origin/HEAD is not set: run git remote set-head origin --auto' : 'no remote'}) — confirm it`);
  if (!clean) problems.push('working tree has uncommitted or untracked changes');
  if (!resume && existsLocal) problems.push(`branch ${branch} already exists locally`);
  if (!resume && existsRemote) problems.push(`branch ${branch} already exists on origin`);
  if (resume && !existsLocal && !existsRemote) problems.push(`slice is in progress but branch ${branch} does not exist`);
  return { git: true, hasRemote, base, baseSource, clean, currentBranch: current, branch, existsLocal, existsRemote, resume, ok: !problems.length, problems };
}

// Slice reference from --plan/--slice, TIPS_SLICE, or a "TIPS-Slice:" line in TIPS_PR_BODY.
// Returns { plan, n } | { exempt: true, reason } for "TIPS-Slice: none <reason>" | { malformed } | null.
export function sliceRef(opt) {
  let raw = null, source = null;
  if (opt.plan && opt.slice) { raw = `${opt.plan}#${opt.slice}`; source = 'flags'; }
  else if (process.env.TIPS_SLICE) { raw = process.env.TIPS_SLICE; source = 'TIPS_SLICE'; }
  else {
    const m = (process.env.TIPS_PR_BODY || '').match(/^[ \t]*TIPS-Slice:[ \t]*(.*?)[ \t]*$/im);
    if (m) { raw = m[1]; source = 'PR description'; }
  }
  if (raw === null) return null;
  raw = String(raw).trim();
  const none = raw.match(/^none\b[\s:—–-]*(.*)$/i);
  if (none) return { exempt: true, reason: none[1].trim() || null, source };
  const m = raw.match(/^(\S+)#(\d+)$/);
  return m ? { plan: m[1], n: Number(m[2]), source } : { malformed: raw, source };
}

// All changes between the merge base and the working tree (committed + staged + unstaged + untracked).
// Uses NUL-separated output so file names with spaces, tabs, quotes or non-ASCII characters are exact.
// Renames are detected (-M): a moved file counts only the lines that changed, and both paths are kept for scope checks.
export function changedFiles(root, base) {
  const mergeBase = tryGit(root, ['merge-base', base, 'HEAD']);
  if (!mergeBase) throw new Error(`no common ancestor between ${base} and HEAD (in CI, check out with fetch-depth: 0)`);
  const files = [];
  const tokens = git(root, ['-c', 'core.quotePath=false', 'diff', '--numstat', '-z', '-M', mergeBase]).split('\0');
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (!t) continue;
    const [a, d, p = ''] = t.split('\t');
    const binary = a === '-';
    const entry = { added: binary ? 0 : Number(a), deleted: binary ? 0 : Number(d), binary };
    if (p === '') { entry.from = tokens[++i]; entry.file = tokens[++i]; entry.renamed = true; }
    else entry.file = p;
    files.push(entry);
  }
  for (const file of git(root, ['ls-files', '-z', '--others', '--exclude-standard']).split('\0').filter(Boolean)) {
    let added = 0, binary = false;
    try { const buf = fs.readFileSync(path.join(root, file)); binary = buf.includes(0); added = binary ? 0 : buf.toString('utf8').split('\n').filter((l, i, arr) => i < arr.length - 1 || l !== '').length; } catch { /* unreadable */ }
    files.push({ file, added, deleted: 0, binary, untracked: true });
  }
  return { mergeBase, files };
}

// budget: { max_changed_lines, max_files, max_excluded_lines, exclude, use_default_exclude }; slice: parsed slice or null
// Files that are never scope-checked: TIPS's own plan updates ride along with every slice PR.
export const SCOPE_ALWAYS_EXEMPT = ['.tips/**'];

// scopeCfg: { check_excluded: bool (default true), exempt: [globs] }
export function checkChange({ root, base, budget, slice, scopeCfg = {} }) {
  const { mergeBase, files } = changedFiles(root, base);
  const exclude = [...(budget.use_default_exclude === false ? [] : DEFAULT_EXCLUDE), ...(budget.exclude || [])];
  const counted = [], excluded = [];
  for (const f of files) (matchAny(f.file, exclude) ? excluded : counted).push(f);
  const sum = (arr) => arr.reduce((n, f) => n + f.added + f.deleted, 0);
  const size = {
    lines: sum(counted), files: counted.length, excludedLines: sum(excluded), excludedFiles: excluded.length,
    maxLines: budget.max_changed_lines, maxFiles: budget.max_files, maxExcludedLines: budget.max_excluded_lines || 0,
  };
  size.overLines = size.lines > size.maxLines;
  size.overFiles = size.files > size.maxFiles;
  size.overExcluded = size.maxExcludedLines > 0 && size.excludedLines > size.maxExcludedLines;
  let scope = null;
  const exempt = [...SCOPE_ALWAYS_EXEMPT, ...(scopeCfg.exempt || [])];
  const checkExcluded = scopeCfg.check_excluded !== false;
  if (slice) {
    const paths = (f) => [f.file, f.from].filter(Boolean);
    const all = files.flatMap(paths);
    scope = {
      mustNotTouch: slice.mustNotTouch.length ? [...new Set(all.filter((f) => matchAny(f, slice.mustNotTouch)))] : [],
      // Excluded files skip the size budget, not the scope check (unless check_excluded is false or they are exempt).
      unexpected: slice.expected.length ? counted.map((f) => f.file).filter((f) => !matchAny(f, slice.expected) && !matchAny(f, exempt)) : [],
      unexpectedExcluded: slice.expected.length && checkExcluded ? excluded.map((f) => f.file).filter((f) => !matchAny(f, slice.expected) && !matchAny(f, exempt)) : [],
      exempt: files.map((f) => f.file).filter((f) => matchAny(f, exempt)),
      checkExcluded,
      untouchedExpected: slice.expected.filter((g) => !/[*?]/.test(g) && !all.includes(g.replace(/^\.\//, ''))),
      estimateExceeded: slice.est && size.lines > slice.est * 1.5 ? slice.est : null,
    };
  }
  return { base, mergeBase, files, counted, excluded, size, scope };
}
