// Grounding: is the plan tied to the real code, and is it short enough to read?
// - evidence: every `path:line` the plan cites must be a real file with that many lines.
// - conventions: the plan names how code looks here, each with a cited example.
// - mirror: each slice names an existing file the new code should look like.
// - visible length: what a reviewer sees without opening <details> stays short.
import fs from 'node:fs';
import path from 'node:path';

const CODE_FILE = /^[\w@.~-][\w@./~-]*\.[A-Za-z0-9]{1,6}$/;

// `src/a.js:12`, `src/a.js:12-20`, `src/a.js:12–20` (backticked only: prose is not evidence).
export function citations(text) {
  const out = [];
  const lines = text.split('\n');
  let fence = false;
  lines.forEach((l, i) => {
    if (/^```/.test(l)) { fence = !fence; return; }
    if (fence) return;
    for (const m of l.matchAll(/`([^`\s:]+):(\d+)(?:\s*[-–]\s*(\d+))?`/g))
      if (CODE_FILE.test(m[1])) out.push({ file: m[1], from: Number(m[2]), to: m[3] ? Number(m[3]) : Number(m[2]), line: i + 1 });
  });
  return out;
}

// A cited path is relative to the repository root. The plan lives somewhere below it, so try each ancestor.
export function resolveCited(planDir, file) {
  let dir = path.resolve(planDir);
  for (;;) {
    const p = path.join(dir, file);
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
    const up = path.dirname(dir);
    if (up === dir) return null;
    dir = up;
  }
}

const lineCount = (p) => { const t = fs.readFileSync(p, 'utf8'); return t.endsWith('\n') ? t.split('\n').length - 1 : t.split('\n').length; };

export function checkEvidence(text, planDir) {
  const cites = citations(text);
  const missing = [], beyond = [];
  const seen = new Map();
  for (const c of cites) {
    if (!seen.has(c.file)) seen.set(c.file, resolveCited(planDir, c.file));
    const p = seen.get(c.file);
    if (!p) { missing.push(c); continue; }
    const n = lineCount(p);
    if (c.to > n) beyond.push({ ...c, lines: n });
  }
  const files = [...seen.keys()];
  const found = files.filter((f) => seen.get(f));
  return { cites, files, found, missing, beyond };
}

// "**Conventions here**" (or "### Conventions") followed by a table: | Convention | Example |
export function conventions(sectionBody) {
  if (!sectionBody) return null;
  const lines = sectionBody.split('\n');
  const i = lines.findIndex((l) => /^(\*\*|###\s*)Conventions\b/i.test(l.trim()));
  if (i < 0) return null;
  const rows = [];
  for (let j = i + 1; j < lines.length; j++) {
    const l = lines[j].trim();
    if (!l) { if (rows.length) break; continue; }
    if (!l.startsWith('|')) { if (rows.length) break; continue; }
    const cells = l.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
    if (cells.every((c) => /^:?-+:?$/.test(c)) || /^convention$/i.test(cells[0])) continue;
    rows.push({ rule: cells[0], example: cells.slice(1).join(' | ') });
  }
  return rows;
}

// Lines a reviewer reads without opening anything: not diagrams, tables, <details>, comments or blank lines.
export function visibleLines(sectionBody) {
  if (!sectionBody) return 0;
  const body = sectionBody
    .replace(/^```[\s\S]*?^```\s*$/gm, '')
    .replace(/<details>[\s\S]*?<\/details>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  return body.split('\n').filter((l) => l.trim() && !l.trim().startsWith('|') && !/^#{3,}\s/.test(l.trim())).length;
}
