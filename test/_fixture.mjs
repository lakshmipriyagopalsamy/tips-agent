// Test helper: the add-coupon-codes example cites a fictional code base. Create stand-in files for every
// `path:line` and Mirror path it cites, long enough for the cited lines, so tests run it as if in its repository.
import fs from 'node:fs';
import path from 'node:path';
import { citations } from '../lib/grounding.mjs';

export function stubCitedCode(repoDir, planText) {
  const need = new Map();
  for (const c of citations(planText)) need.set(c.file, Math.max(need.get(c.file) || 1, c.to));
  for (const m of planText.matchAll(/^- \*\*Mirror:\*\*(.*)$/gm))
    for (const r of m[1].matchAll(/`([^`\s]+?)(?::(\d+))?`/g)) if (/[/.]/.test(r[1])) need.set(r[1], Math.max(need.get(r[1]) || 1, Number(r[2] || 1)));
  for (const [file, lines] of need) {
    const p = path.join(repoDir, file);
    if (fs.existsSync(p)) continue;
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, Array.from({ length: lines }, (_, i) => `// line ${i + 1}`).join('\n') + '\n');
  }
}
