// Minimal YAML subset used by TIPS config files and pack frontmatter.
// Supports: comments, scalars (strings, ints, booleans), quoted strings, flow lists [a, b],
// empty/flat flow maps {} / {a: b}, block lists, and nested maps by indentation.
// It is deliberately small (zero dependencies). It is not a general YAML parser.

export function frontmatter(text) {
  if (!text.startsWith('---\n')) return null;
  const end = text.indexOf('\n---', 4);
  if (end < 0) return null;
  const fm = {};
  for (const line of text.slice(4, end).split('\n')) {
    const m = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (m) fm[m[1]] = unquote(stripComment(m[2]));
  }
  return fm;
}
// YAML comments start at a `#` that is at the start of the value or preceded by whitespace,
// and is not inside quotes. A `#` inside a URL (repo.git#release-2026) is data, not a comment.
export function stripComment(s) {
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") q = ch;
    else if (ch === '#' && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i).trimEnd();
  }
  return s.trimEnd();
}
export const unquote = (s) => s.trim().replace(/^"(.*)"$|^'(.*)'$/, (_, a, b) => a ?? b);
export function splitFlow(s) {
  const out = []; let cur = ''; let q = null;
  for (const ch of s) {
    if (q) { cur += ch; if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; } else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out.map(unquote).filter(Boolean);
}
export function readListKey(yaml, key) {
  const lines = yaml.split('\n');
  const i = lines.findIndex((l) => l.startsWith(`${key}:`));
  if (i < 0) return [];
  const inline = stripComment(lines[i].slice(key.length + 1)).trim();
  if (inline.startsWith('[') && inline.endsWith(']')) return splitFlow(inline.slice(1, -1));
  const out = [];
  for (let j = i + 1; j < lines.length && /^\s+-\s/.test(lines[j]); j++) out.push(unquote(stripComment(lines[j].replace(/^\s+-\s+/, ''))));
  return out.filter(Boolean);
}
export const yamlValue = (v) => (/^[\w./@-]+$/.test(v) ? v : JSON.stringify(v));
export function setListKey(yaml, key, values) {
  const lines = yaml.split('\n');
  const i = lines.findIndex((l) => l.startsWith(`${key}:`));
  const line = `${key}: [${values.map(yamlValue).join(', ')}]`;
  if (i < 0) return yaml.replace(/\n*$/, '\n') + line + '\n';
  let j = i + 1;
  while (j < lines.length && /^\s+-\s/.test(lines[j])) j++;
  lines.splice(i, j - i, line);
  return lines.join('\n');
}
export function setScalarKey(yaml, key, value) {
  const re = new RegExp(`^${key}:.*$`, 'm');
  return re.test(yaml) ? yaml.replace(re, (l) => `${key}: ${value}${l.includes('#') ? '   ' + l.slice(l.indexOf('#')) : ''}`) : yaml + `\n${key}: ${value}\n`;
}


function scalar(raw) {
  const v = stripComment(raw).trim();
  if (v === '') return null;
  if (v === '{}') return {};
  if (v.startsWith('[') && v.endsWith(']')) return splitFlow(v.slice(1, -1)).map(typed);
  if (v.startsWith('{') && v.endsWith('}')) {
    const o = {};
    for (const part of splitFlow(v.slice(1, -1))) { const i = part.indexOf(':'); if (i > 0) o[part.slice(0, i).trim()] = typed(unquote(part.slice(i + 1))); }
    return o;
  }
  return typed(unquote(v));
}
function typed(v) {
  if (typeof v !== 'string') return v;
  if (/^-?\d+$/.test(v)) return Number(v);
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v === 'null' || v === '~') return null;
  return v;
}

// Returns { data, errors }. errors are human-readable strings with line numbers.
export function parseYaml(text) {
  const errors = [];
  const lines = text.split('\n').map((raw, n) => ({ raw, n: n + 1, indent: raw.match(/^ */)[0].length, body: stripComment(raw).trim() }))
    .filter((l) => l.body !== '');
  for (const l of lines) if (/^\t/.test(l.raw)) errors.push(`line ${l.n}: tabs are not allowed for indentation`);
  let i = 0;
  function block(indent) {
    if (i >= lines.length || lines[i].indent < indent) return null;
    const ind = lines[i].indent;
    if (lines[i].body.startsWith('- ') || lines[i].body === '-') {
      const arr = [];
      while (i < lines.length && lines[i].indent === ind && lines[i].body.startsWith('-')) { arr.push(scalar(lines[i].body.slice(1))); i++; }
      return arr;
    }
    const obj = {};
    while (i < lines.length && lines[i].indent === ind) {
      const l = lines[i];
      const m = l.body.match(/^([A-Za-z_][\w.-]*)\s*:(?:\s+(.*))?$/) || l.body.match(/^([A-Za-z_][\w.-]*):()$/);
      if (!m) { errors.push(`line ${l.n}: expected "key: value", got "${l.body}"`); i++; continue; }
      if (m[1] in obj) errors.push(`line ${l.n}: duplicate key "${m[1]}"`);
      i++;
      const rest = (m[2] ?? '').trim();
      obj[m[1]] = rest !== '' ? scalar(rest) : (i < lines.length && lines[i].indent > ind ? block(lines[i].indent) : null);
    }
    if (i < lines.length && lines[i].indent > ind) { errors.push(`line ${lines[i].n}: unexpected indentation`); i++; }
    return obj;
  }
  const data = lines.length ? block(lines[0].indent) : {};
  while (i < lines.length) { errors.push(`line ${lines[i].n}: could not parse "${lines[i].body}"`); i++; }
  return { data: data || {}, errors };
}

// Structured frontmatter: { data, errors } or null when the file has none.
export function frontmatterData(text) {
  if (!text.startsWith('---\n')) return null;
  const end = text.indexOf('\n---', 4);
  if (end < 0) return null;
  return parseYaml(text.slice(4, end));
}
