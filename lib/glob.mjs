// Tiny glob matcher for repo-relative paths with forward slashes.
//   **  any number of path segments     *  anything except /     ?  one character except /
// A pattern without a slash matches the file name anywhere (like .gitignore): "*.lock" matches "a/b/c.lock".

const cache = new Map();
function toRegex(glob) {
  let g = glob.trim().replace(/^\.\//, '');
  if (!g.includes('/')) g = '**/' + g;
  if (g.endsWith('/')) g += '**';
  let re = '';
  for (let i = 0; i < g.length; i++) {
    const ch = g[i];
    if (ch === '*' && g[i + 1] === '*') {
      if (g[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
    } else if (ch === '*') re += '[^/]*';
    else if (ch === '?') re += '[^/]';
    else re += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}
export function matchGlob(file, glob) {
  if (!cache.has(glob)) cache.set(glob, toRegex(glob));
  return cache.get(glob).test(file.replace(/\\/g, '/').replace(/^\.\//, ''));
}
export const matchAny = (file, globs) => globs.some((g) => matchGlob(file, g));
