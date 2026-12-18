// Deterministic checks for TIPS config, skill packs and plans.
// Every check returns { errors: string[], warnings: string[] }. Nothing here calls an AI model.

import fs from 'node:fs';
import path from 'node:path';
import { parseYaml, frontmatterData } from './yaml.mjs';
import { MERMAID_TYPES, graphBlock, mermaidBlocks, sliceGraph } from './diagram.mjs';
import { checkEvidence, conventions, resolveCited, visibleLines } from './grounding.mjs';
import { MODEL_NAME, MODEL_TOOLS, TIERS, modelsOf, parseModelField } from './models.mjs';

export const KIND_DIRS = {
  core: 'core', language: 'languages', framework: 'frameworks', domain: 'domains',
  practice: 'practices', team: 'team', org: 'org',
};
export const PRIORITIES = ['high', 'normal', 'low'];
export const CHECK_LEVELS = ['error', 'warn', 'off'];
export const PLAN_STATUSES = ['clarifying', 'mapped', 'understood', 'decided', 'sliced', 'in progress', 'done'];
export const SLICE_STATUSES = ['todo', 'in progress', 'in review', 'done', 'blocked'];
export const DEFAULT_CHECKS = { size: 'error', scope: 'warn', plan: 'error', slice_reference: 'warn', understanding: 'warn', evidence: 'warn' };
// `builder` is a non-technical person building an app; `non-technical` is the older name for it.
export const AUDIENCES = ['engineer', 'builder', 'non-technical'];
export const isBuilder = (audience) => audience === 'builder' || audience === 'non-technical';

const result = () => ({ errors: [], warnings: [] });
const isStrList = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
const isPosInt = (v) => Number.isInteger(v) && v > 0;

// ---------------- config ----------------
const CONFIG_SCHEMA = {
  audience: { enum: AUDIENCES },
  gates: { enum: ['strict', 'advisory'] },
  budget: {
    map: {
      max_changed_lines: { posInt: true },
      max_files: { posInt: true },
      review_minutes: { posInt: true },
      max_excluded_lines: { nonNegInt: true },
      exclude: { strList: true },
      use_default_exclude: { bool: true },
    },
  },
  scope: { map: { check_excluded: { bool: true }, exempt: { strList: true } } },
  plans_dir: { relPath: true },
  packs: { strList: true },
  tools: { strList: true },
  pack_sources: { strList: true },
  checks: { map: { size: { enum: CHECK_LEVELS }, scope: { enum: CHECK_LEVELS }, plan: { enum: CHECK_LEVELS }, slice_reference: { enum: CHECK_LEVELS }, understanding: { enum: CHECK_LEVELS }, evidence: { enum: CHECK_LEVELS } } },
  models: {
    map: {
      planner: { enum: TIERS },
      ...Object.fromEntries(MODEL_TOOLS.map((t) => [t, { map: Object.fromEntries(TIERS.map((k) => [k, { model: true }])) }])),
    },
  },
  pr: { map: { title_format: { str: true }, branch_format: { str: true }, ai_disclosure: { enum: ['body', 'trailer', 'none'] }, require_feature_flag_for_user_facing: { bool: true }, template: { str: true } } },
};

function checkValue(key, v, rule, r) {
  if (v === null || v === undefined) return;
  if (rule.enum && !rule.enum.includes(v)) r.errors.push(`${key}: "${v}" is not one of ${rule.enum.join(' | ')}`);
  if (rule.posInt && !isPosInt(v)) r.errors.push(`${key}: must be a positive whole number, got ${JSON.stringify(v)}`);
  if (rule.nonNegInt && !(Number.isInteger(v) && v >= 0)) r.errors.push(`${key}: must be 0 or a positive whole number, got ${JSON.stringify(v)}`);
  if (rule.strList && !isStrList(v)) r.errors.push(`${key}: must be a list of strings, e.g. [a, b]`);
  if (rule.bool && typeof v !== 'boolean') r.errors.push(`${key}: must be true or false`);
  if (rule.str && typeof v !== 'string') r.errors.push(`${key}: must be a string`);
  if (rule.model && (typeof v !== 'string' || !MODEL_NAME.test(v))) r.errors.push(`${key}: ${JSON.stringify(v)} is not a model name (letters, numbers, spaces and . : / ( ) [ ] @ + - _)`);
  if (rule.relPath && (typeof v !== 'string' || path.isAbsolute(v) || v.split(/[\\/]/).includes('..')))
    r.errors.push(`${key}: must be a path inside the repository (relative, no "..")`);
  if (rule.map) {
    if (typeof v !== 'object' || Array.isArray(v)) { r.errors.push(`${key}: must be a mapping of keys`); return; }
    for (const [k, sub] of Object.entries(v)) {
      if (!rule.map[k]) r.warnings.push(`${key}.${k}: unknown setting (ignored)`);
      else checkValue(`${key}.${k}`, sub, rule.map[k], r);
    }
  }
}

// ctx: { packsDir, root, toolIds }
export function checkConfig(text, ctx) {
  const r = result();
  const { data, errors } = parseYaml(text);
  errors.forEach((e) => r.errors.push(`config.yaml ${e}`));
  for (const [k, v] of Object.entries(data)) {
    if (!CONFIG_SCHEMA[k]) r.warnings.push(`${k}: unknown setting (ignored)`);
    else checkValue(k, v, CONFIG_SCHEMA[k], r);
  }
  if (isStrList(data.tools)) for (const t of data.tools) if (!ctx.toolIds.includes(t)) r.errors.push(`tools: unknown tool "${t}" (known: ${ctx.toolIds.join(', ')})`);
  if (isStrList(data.packs)) for (const p of data.packs) if (!fs.existsSync(path.join(ctx.packsDir, p))) r.errors.push(`packs: "${p}" not found in .tips/packs/`);
  if (isStrList(data.pack_sources))
    for (const s of data.pack_sources)
      if (!/^(https?:|git@|ssh:|file:)/.test(s) && !/\.git(#.*)?$/.test(s) && !fs.existsSync(path.resolve(ctx.root, s)))
        r.warnings.push(`pack_sources: local source "${s}" does not exist`);
  return { ...r, data };
}

export function configOf(text) {
  const { data } = parseYaml(text);
  return {
    ...data,
    budget: { max_changed_lines: 200, max_files: 10, max_excluded_lines: 0, exclude: [], use_default_exclude: true, ...(data.budget || {}) },
    checks: { ...DEFAULT_CHECKS, ...(data.checks || {}) },
    scope: { check_excluded: true, exempt: [], ...(data.scope || {}) },
    plans_dir: data.plans_dir || '.tips/plans',
    models: modelsOf(data.models),
  };
}

// ---------------- packs ----------------
const PACK_KEYS = ['name', 'kind', 'description', 'applies_when', 'priority', 'owner'];
const APPLIES_KEYS = ['paths', 'languages', 'keywords'];
const SECTIONS = ['Decisions this pack always raises', 'Conventions', 'Red flags for slicing', 'Review checklist'];

export function checkPack(text, relPath) {
  const r = result();
  const fmr = frontmatterData(text);
  if (!fmr) { r.errors.push('missing frontmatter (--- ... ---)'); return r; }
  fmr.errors.forEach((e) => r.errors.push(`frontmatter ${e}`));
  const fm = fmr.data;
  if (!fm.name) r.errors.push('missing `name`');
  else if (!/^[a-z0-9][a-z0-9-]*$/.test(String(fm.name))) r.warnings.push(`name "${fm.name}" should be kebab-case`);
  if (!fm.kind) r.errors.push('missing `kind`');
  else if (!KIND_DIRS[fm.kind]) r.errors.push(`unknown kind "${fm.kind}" (use ${Object.keys(KIND_DIRS).join(', ')})`);
  else if (relPath && !relPath.split(/[\\/]/).includes(KIND_DIRS[fm.kind])) r.warnings.push(`kind "${fm.kind}" but not in ${KIND_DIRS[fm.kind]}/`);
  if (!fm.description) r.warnings.push('missing `description`');
  if (fm.priority !== undefined && !PRIORITIES.includes(fm.priority)) r.errors.push(`priority "${fm.priority}" is not one of ${PRIORITIES.join(' | ')}`);
  for (const k of Object.keys(fm)) if (!PACK_KEYS.includes(k)) r.warnings.push(`unknown frontmatter key "${k}"`);
  const aw = fm.applies_when;
  if (aw !== undefined && aw !== null) {
    if (typeof aw !== 'object' || Array.isArray(aw)) r.errors.push('applies_when must be {} or a mapping with paths / languages / keywords');
    else for (const [k, v] of Object.entries(aw)) {
      if (!APPLIES_KEYS.includes(k)) r.errors.push(`applies_when.${k}: unknown key (use ${APPLIES_KEYS.join(', ')})`);
      else if (v !== null && !isStrList(v)) r.errors.push(`applies_when.${k}: must be a list of strings, e.g. ["a", "b"]`);
    }
  }
  if (/<e\.g\.|<placeholder|<Question>|<Rule |<Where slices|<What a reviewer/i.test(text)) r.warnings.push('still contains template placeholders');
  const lines = text.split('\n').length;
  if (lines > 150) r.warnings.push(`${lines} lines — keep packs under ~150 so they fit in context`);
  const headings = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
  if (!headings.some((h) => SECTIONS.includes(h))) r.warnings.push('none of the four standard sections found');
  for (const h of headings) if (!SECTIONS.includes(h)) r.warnings.push(`section "## ${h}" is not one TIPS uses (${SECTIONS.join(', ')})`);
  return { ...r, name: fm.name };
}

// ---------------- plans ----------------
function sectionText(text, re) {
  const lines = text.split('\n');
  const i = lines.findIndex((l) => /^## /.test(l) && re.test(l));
  if (i < 0) return null;
  let j = i + 1;
  while (j < lines.length && !/^## /.test(lines[j])) j++;
  return lines.slice(i + 1, j).join('\n');
}
function parseTable(text) {
  if (!text) return null;
  const lines = text.split('\n');
  const i = lines.findIndex((l) => l.trim().startsWith('|'));
  if (i < 0) return null;
  const rows = [];
  for (let j = i; j < lines.length && lines[j].trim().startsWith('|'); j++) rows.push(lines[j]);
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  const header = cells(rows[0]).map((h) => h.toLowerCase());
  const body = rows.slice(1).filter((l) => !/^\|?\s*:?-{2,}/.test(l.trim())).map(cells);
  return { header, rows: body };
}
const col = (t, name) => t.header.findIndex((h) => h.includes(name));
const blank = (v) => !v || /^(\.\.\.|…|—|-|tbd|todo|<.*>)$/i.test(v.trim());

// "1, 2", "1–4", "2-3, 5" → [1, 2, ...]; "—" → []
export function parseDeps(v) {
  const out = [];
  for (const m of (v || '').matchAll(/(\d+)\s*(?:[-–]\s*(\d+))?/g)) {
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    for (let i = a; i <= b && i - a < 100; i++) out.push(i);
  }
  return out;
}

// Files named in a Mirror field: `src/tax.js:12` → src/tax.js
const mirrorRefs = (v) => [...(v || '').matchAll(/`([^`\s]+?)(?::\d+(?:[-–]\d+)?)?`/g)].map((m) => m[1]).filter((f) => /[/.]/.test(f) && !f.includes('*'));

export function parsePlan(text) {
  const statusRow = text.match(/^\|\s*Status\s*\|\s*([^|]+?)\s*\|/m);
  const rawStatus = statusRow ? statusRow[1].trim().toLowerCase() : null;
  const status = rawStatus && PLAN_STATUSES.includes(rawStatus) ? rawStatus : null;

  const decisionsT = parseTable(sectionText(text, /Decision log/i));
  const decisions = [];
  if (decisionsT) {
    const [ci, cc, cb, ca] = [col(decisionsT, 'id'), col(decisionsT, 'chosen'), col(decisionsT, 'decided by'), col(decisionsT, 'approved')];
    for (const r of decisionsT.rows) if (/^D\d+$/.test(r[ci] || '')) decisions.push({ id: r[ci], chosen: r[cc], decidedBy: r[cb], approved: ca >= 0 ? r[ca] : undefined });
  }

  const slicesText = sectionText(text, /Slices/i);
  const slicesT = parseTable(slicesText);
  const slices = [];
  if (slicesT) {
    const [cn, ct, ce, cs, cd, cr] = [col(slicesT, '#'), col(slicesT, 'title'), col(slicesT, 'est'), col(slicesT, 'status'), col(slicesT, 'depends'), col(slicesT, 'risk')];
    for (const r of slicesT.rows) {
      const n = parseInt(r[cn], 10);
      if (!Number.isInteger(n)) continue;
      const est = (r[ce] || '').match(/\d+/);
      slices.push({ n, title: r[ct], estRaw: r[ce], est: est ? Number(est[0]) : null, status: cs >= 0 ? (r[cs] || '').toLowerCase() : null, risk: cr >= 0 ? (r[cr] || '').toLowerCase() : null, dependsOn: cd >= 0 ? parseDeps(r[cd]) : [], fields: null });
    }
  }
  const sections = [...(slicesText || '').matchAll(/^### Slice (\d+)\b[^\n]*\n([\s\S]*?)(?=^### |(?![\s\S]))/gm)];
  for (const [, num, body] of sections) {
    const fields = {};
    for (const m of body.matchAll(/^- \*\*([^*:]+):\*\*\s*(.*)$/gm)) fields[m[1].trim().toLowerCase().replace('behavior', 'behaviour')] = m[2].trim();
    const s = slices.find((x) => x.n === Number(num));
    if (s) s.fields = fields; else slices.push({ n: Number(num), title: null, est: null, status: null, fields, orphan: true });
  }
  for (const s of slices) {
    const paths = (v) => [...(v || '').matchAll(/`([^`]+)`/g)].map((m) => m[1].trim()).filter((p) => /[/.*]/.test(p));
    s.expected = paths(s.fields?.['files expected']);
    s.mustNotTouch = paths(s.fields?.['must not touch']);
    s.implements = [...(s.fields?.implements || '').matchAll(/\bD\d+\b/g)].map((m) => m[0]);
    const link = (s.fields?.prompt || '').match(/\]\(([^)]+)\)/) || (s.fields?.prompt || '').match(/`([^`]+\.md)`/);
    s.prompt = link ? link[1] : null;
    s.model = parseModelField(s.fields?.model);
    s.mirrors = mirrorRefs(s.fields?.mirror);
  }
  const ac = (sectionText(text, /Requirement/i) || '').match(/^- \[[ xX]\]/gm) || [];
  const understandingT = parseTable(sectionText(text, /Understanding check/i));
  const summary = sectionText(text, /^## (0\.\s*)?Summary\b/i);
  const deliveryT = parseTable(sectionText(text, /Delivery log/i));
  const delivery = [];
  if (deliveryT) {
    const [cs, cb, cp, ck, ca, cd, cw, cm] = ['slice', 'branch', 'pr', 'checks', 'approved', 'date', 'built with', 'mirror'].map((n) => col(deliveryT, n));
    for (const r of deliveryT.rows) {
      const n = parseInt(r[cs], 10);
      if (Number.isInteger(n)) delivery.push({ n, branch: r[cb], pr: r[cp], checks: r[ck], approvedBy: r[ca], date: r[cd], builtWith: cw >= 0 ? r[cw] || '' : undefined, mirrorRead: cm >= 0 ? r[cm] || '' : undefined });
    }
  }
  const planned = text.match(/^\|\s*Planned with\s*\|\s*([^|\n]*?)\s*\|/m);
  return { plannedWith: planned ? planned[1] : null, rawStatus, status, decisions, slices, acceptanceCriteria: ac.length, understanding: understandingT, summary, delivery };
}

const REQUIRED_SLICE_FIELDS = ['purpose', 'behaviour change', 'implements', 'files expected', 'must not touch', 'tests', 'verify', 'rollback', 'prompt'];

const SUMMARY_MAX_LINES = 40;
const CURRENT_STATE_MAX_VISIBLE = 15; // lines outside diagrams, tables and <details>
const DECISION_MAX_VISIBLE = 3;       // per decision, outside the table and <details>
const CONVENTIONS_MIN = 3;
const CHECKLIST_MAX_ITEMS = 7;

// opts: { budget: {max_changed_lines, max_files}, planDir, audience, understanding, evidence: 'error'|'warn'|'off' }
export function checkPlanFile(text, opts = {}) {
  const r = result();
  const builder = isBuilder(opts.audience);
  const understandingLevel = opts.understanding || DEFAULT_CHECKS.understanding;
  const evidenceLevel = opts.evidence || DEFAULT_CHECKS.evidence;
  const atLevel = (lv, msg) => { if (lv === 'error') r.errors.push(msg); else if (lv === 'warn') r.warnings.push(msg); };
  const p = parsePlan(text);
  const atLeast = (s) => PLAN_STATUSES.indexOf(p.status || 'clarifying') >= PLAN_STATUSES.indexOf(s);
  if (!p.rawStatus) r.warnings.push('no "| Status | ... |" row in the header table');
  else if (!p.status) r.warnings.push(`status "${p.rawStatus}" is not one of: ${PLAN_STATUSES.join(', ')}`);

  for (const [re, name] of [[/Requirement/i, 'Requirement'], [/Current state/i, 'Current state → Change'], [/Understanding check/i, 'Understanding check'], [/Decision log/i, 'Decision log'], [/Slices/i, 'Slices']])
    if (sectionText(text, re) === null) r.errors.push(`missing section "## ${name}"`);

  if (atLeast('mapped') && p.acceptanceCriteria === 0) r.errors.push('Requirement: no acceptance criteria ("- [ ] ...")');
  if (atLeast('understood')) {
    const t = p.understanding;
    const res = t ? col(t, 'result') : -1;
    if (!t || !t.rows.some((row) => !blank(row[res]))) r.errors.push('Understanding check: no answered questions recorded (Result column)');
    else {
      const results = t.rows.map((row) => (row[res] || '').trim()).filter((v) => !blank(v));
      const skipped = results.filter((v) => /\bskip/i.test(v));
      // The comprehension gate is the point of TIPS: skipping it is allowed, but never silently.
      if (skipped.length && skipped.length === results.length)
        atLevel(understandingLevel, `Understanding check: all ${results.length} questions were skipped — the comprehension gate was not passed (checks.understanding)`);
      const noReason = skipped.filter((v) => /^skipped(\s+by\s+(the\s+)?implementer)?\.?$/i.test(v)).length;
      if (noReason) r.warnings.push(`Understanding check: ${noReason} skipped question(s) with no reason — record "skipped: <reason>"`);
    }
  }
  if (atLeast('decided')) {
    if (!p.decisions.length) r.errors.push('Decision log: no decisions (rows with ID D1, D2, …)');
    for (const d of p.decisions) {
      if (blank(d.chosen)) r.errors.push(`Decision ${d.id}: no "Chosen" option`);
      if (blank(d.decidedBy)) r.errors.push(`Decision ${d.id}: no "Decided by" — a person must own each decision`);
      // Optional "Approved" column: when present, each decision needs an explicit yes. This records approval in the
      // plan; it does not prove who approved (see README, "Three levels of control").
      if (d.approved !== undefined && !/^(yes|y|approved|✅|true)\b/i.test(d.approved.trim()))
        r.errors.push(`Decision ${d.id}: "Approved" is "${d.approved || ''}" — record yes once the owner explicitly accepts it`);
    }
  }
  if (atLeast('decided')) {
    // The one-screen summary is what a person reads to approve. Everything below it is evidence.
    const lines = (p.summary || '').split('\n').filter((l) => l.trim());
    if (p.summary === null) r.warnings.push('no "## Summary" section — add the one-screen approval summary at the top of the plan');
    else if (!lines.length || lines.every((l) => /<[^>]+>/.test(l))) r.warnings.push('Summary: still the template placeholder — fill it in');
    else {
      if (lines.length > SUMMARY_MAX_LINES) r.warnings.push(`Summary: ${lines.length} lines — keep it to one screen (${SUMMARY_MAX_LINES} lines or fewer); details belong in the sections below`);
      // Diagrams are checked as plain words too, but their fences and <br/> line breaks are not code.
      const prose = p.summary.replace(/^```mermaid\s*$([\s\S]*?)^```\s*$/gm, (_, body) => body.replace(/<br\s*\/?>/gi, ' ').replace(/`/g, ''));
      if (builder && /`[^`]*[/.][^`]*`|\b[\w-]+\.(js|ts|py|java|go|rb|cs|mjs|tsx|jsx)\b/.test(prose))
        r.warnings.push('Summary: mentions files or code, but audience is builder — describe behaviour in plain language');
    }
  }
  // Diagrams: warnings only. A picture of the flow is easier to approve than paragraphs, but a plan without one still works.
  const diagrams = mermaidBlocks(text);
  for (const d of diagrams) {
    if (!d.type) r.warnings.push(`diagram at line ${d.line} is empty`);
    else if (!MERMAID_TYPES.includes(d.type)) r.warnings.push(`diagram at line ${d.line}: "${d.type}" is not a Mermaid diagram type (${MERMAID_TYPES.slice(0, 5).join(', ')}, …)`);
    else if (d.lines > 40) r.warnings.push(`diagram at line ${d.line} has ${d.lines} lines — keep diagrams small (about 12 boxes); split it or leave detail to the text`);
  }
  if (atLeast('mapped') && !diagrams.some((d) => /Current state/i.test(d.section || '')))
    r.warnings.push('Current state: no diagram — add a ```mermaid flow of how it works today and after the change');
  if (p.slices.length) {
    const block = graphBlock(text);
    if (block === null) { if (atLeast('sliced')) r.warnings.push('Slices: no slice map — run `tips plan graph --write`'); }
    else if (block !== sliceGraph(p, text, { audience: opts.audience })) r.warnings.push('Slices: slice map is out of date — run `tips plan graph --write`');
  }
  // Readability: what a reviewer sees without opening <details> stays short. Detail is folded, not deleted.
  const current = sectionText(text, /Current state/i);
  if (atLeast('mapped') && visibleLines(current) > CURRENT_STATE_MAX_VISIBLE)
    r.warnings.push(`Current state: ${visibleLines(current)} visible lines — keep ${CURRENT_STATE_MAX_VISIBLE} or fewer next to the diagrams; fold evidence into <details>`);
  const decisionText = sectionText(text, /Decision log/i);
  if (atLeast('decided') && p.decisions.length && visibleLines(decisionText) > DECISION_MAX_VISIBLE * p.decisions.length + 2)
    r.warnings.push(`Decision log: ${visibleLines(decisionText)} visible lines for ${p.decisions.length} decisions — keep about ${DECISION_MAX_VISIBLE} per decision; fold detail into <details>`);
  // Conventions: new code should look like the code around it, so the plan says what that looks like, with examples.
  if (atLeast('mapped')) {
    const conv = conventions(current);
    if (conv === null) r.warnings.push(`Current state: no "**Conventions here**" table — list ${CONVENTIONS_MIN}–5 ways code is written here, each with a \`path:line\` example`);
    else {
      if (conv.length < CONVENTIONS_MIN) r.warnings.push(`Conventions here: ${conv.length} listed — name at least ${CONVENTIONS_MIN} (errors, naming, data, tests…)`);
      const noEx = conv.filter((c) => !/`[^`]+:\d+/.test(c.example)).length;
      if (noEx) r.warnings.push(`Conventions here: ${noEx} without a \`path:line\` example — a convention is only useful if it points at real code`);
    }
  }
  // Provenance: which tool and model planned this, so combinations can be compared later. Self-reported.
  if (atLeast('sliced') && blank(p.plannedWith)) r.warnings.push('no "| Planned with | <tool, model> |" row in the header table — record what wrote this plan (or "unknown")');
  // Evidence: every `path:line` must exist. This catches a map of code that isn't there; it can't prove the map is right.
  let elsewhere = false; // checked away from its code: report that once, not per file
  if (opts.planDir && evidenceLevel !== 'off') {
    const ev = checkEvidence(text, opts.planDir);
    elsewhere = ev.files.length > 0 && !ev.found.length;
    if (ev.files.length && !ev.found.length)
      atLevel(evidenceLevel, `Evidence: none of the ${ev.files.length} cited files exist here (${ev.files.slice(0, 3).join(', ')}${ev.files.length > 3 ? ', …' : ''}) — run from the repository, or the map is not grounded in this code`);
    else {
      const files = [...new Set(ev.missing.map((c) => c.file))];
      for (const f of files) atLevel(evidenceLevel, `Evidence: \`${f}\` is cited (line ${ev.missing.find((c) => c.file === f).line}) but does not exist`);
      for (const c of ev.beyond) atLevel(evidenceLevel, `Evidence: \`${c.file}:${c.to}\` (line ${c.line}) is past the end of the file (${c.lines} lines)`);
    }
    if (atLeast('mapped') && !ev.cites.length) r.warnings.push('Evidence: no `path:line` references — cite the code the map is based on');
  }
  if (atLeast('sliced')) {
    if (!p.slices.length) r.errors.push('Slices: no slices in the table');
    const ids = new Set(p.decisions.map((d) => d.id));
    for (const s of p.slices) {
      const tag = `Slice ${s.n}`;
      if (s.orphan) r.errors.push(`${tag}: has a "### Slice ${s.n}" section but no row in the slices table`);
      if (!s.orphan && s.est === null) r.warnings.push(`${tag}: no numeric "Est. lines"`);
      if (s.est !== null && opts.budget && s.est > opts.budget.max_changed_lines)
        r.errors.push(`${tag}: estimated ${s.est} lines exceeds the budget of ${opts.budget.max_changed_lines} — split it`);
      if (s.status && !SLICE_STATUSES.includes(s.status)) r.warnings.push(`${tag}: status "${s.status}" is not one of ${SLICE_STATUSES.join(', ')}`);
      // Accountability: a slice that has been committed for review names its PR and who approved it.
      if (s.status === 'in review' || s.status === 'done') {
        const d = p.delivery.find((x) => x.n === s.n);
        if (!d) r.errors.push(`${tag}: status is "${s.status}" but there is no Delivery log row for it`);
        else {
          if (blank(d.approvedBy)) r.errors.push(`${tag}: Delivery log has no "Approved by" — record who approved the commit`);
          if (blank(d.pr)) r.errors.push(`${tag}: Delivery log has no PR (a link, "pending" or "local")`);
          else if (s.status === 'done' && /^pending$/i.test(d.pr.trim())) r.warnings.push(`${tag}: done, but the Delivery log PR is still "pending"`);
          // Merged slices from before 0.9 have neither column: leave them alone.
          const old = s.status === 'done' && d.builtWith === undefined && d.mirrorRead === undefined;
          if (!old && blank(d.builtWith)) r.warnings.push(`${tag}: Delivery log has no "Built with" — record the tool and model (or "unknown")`);
          // The Mirror is easy for a model to skip, so it has to say what it read. This is its claim, not proof:
          // the walkthrough's Fit list is where a person checks it.
          if (!old && s.mirrors.length) {
            if (blank(d.mirrorRead)) r.warnings.push(`${tag}: Delivery log has no "Mirror read" — name the Mirror file read and what was copied from it`);
            else {
              const unread = s.mirrors.filter((m) => !d.mirrorRead.includes(m));
              if (unread.length) r.warnings.push(`${tag}: "Mirror read" does not mention ${unread.map((m) => `\`${m}\``).join(', ')}`);
            }
          }
        }
      }
      for (const dep of s.dependsOn || []) if (!p.slices.some((x) => x.n === dep)) r.warnings.push(`${tag}: depends on slice ${dep}, which is not in the table`);
      if (!s.fields) { r.errors.push(`${tag}: no "### Slice ${s.n} — <title>" section with details`); continue; }
      // "Implements: none" (or —) is valid: preparatory slices often implement no decision.
      for (const f of REQUIRED_SLICE_FIELDS) if (f === 'implements' ? s.fields[f] === undefined || s.fields[f] === '' : blank(s.fields[f])) r.errors.push(`${tag}: missing "- **${f[0].toUpperCase() + f.slice(1)}:**"`);
      for (const id of s.implements) if (!ids.has(id)) r.errors.push(`${tag}: implements ${id}, which is not in the decision log`);
      // Shape and Mirror let a reviewer picture the code before it exists, and judge whether it fits.
      if (blank(s.fields.shape)) r.warnings.push(`${tag}: no "- **Shape:**" — the new or changed signatures, one line (or "none")`);
      if (blank(s.fields.mirror)) r.warnings.push(`${tag}: no "- **Mirror:**" — an existing file the new code should look like`);
      else if (opts.planDir && evidenceLevel !== 'off' && !elsewhere) {
        const refs = s.mirrors;
        if (!refs.length) r.warnings.push(`${tag}: Mirror names no \`path\` in backticks`);
        for (const f of refs) if (!resolveCited(opts.planDir, f)) atLevel(evidenceLevel, `${tag}: Mirror \`${f}\` does not exist — point at real code to copy`);
      }
      // Model is a suggestion by risk; the person running the slice decides.
      if (blank(s.fields.model)) r.warnings.push(`${tag}: no "- **Model:**" — ${TIERS.join(' | ')}, and why in a few words`);
      else if (!s.model.tier) r.warnings.push(`${tag}: Model "${s.fields.model}" should start with ${TIERS.join(', ')}`);
      else if (s.model.tier === 'light' && (/^high\b/.test(s.risk || '') || /^yes\b/i.test(s.fields['engineer review'] || '')))
        r.warnings.push(`${tag}: suggests a light model, but the slice is ${/^high\b/.test(s.risk || '') ? 'high risk' : 'marked for engineer review'} — use standard or strong`);
      if (s.fields['files expected'] && !s.expected.length) r.warnings.push(`${tag}: list "Files expected" as \`paths\` in backticks so \`tips check\` can verify scope`);
      // Builders review by trying the change, so every slice says what they can try.
      if (builder && blank(s.fields['try it'])) r.errors.push(`${tag}: missing "- **Try it:**" — audience is builder, so say what they can try after this step`);
      if (s.prompt && opts.planDir) {
        const pf = path.resolve(opts.planDir, s.prompt);
        if (!fs.existsSync(pf)) r.errors.push(`${tag}: prompt file "${s.prompt}" not found`);
        else {
          const ptext = fs.readFileSync(pf, 'utf8');
          const parts = ptext.split(/^.*\bchecklist\b.*$/im);
          const after = parts.length > 1 ? parts.slice(1).join('\n') : ptext;
          const items = (after.match(/^\s*- \[[ xX]\]/gm) || []).length;
          if (items > CHECKLIST_MAX_ITEMS) r.warnings.push(`${tag}: reviewer checklist has ${items} items — keep the ${CHECKLIST_MAX_ITEMS} or fewer most relevant to this slice`);
        }
      }
    }
  }
  return { ...r, plan: p };
}
