import { parseFile } from './parse.js';

// Turns cached files ({path: {sha, text}}) into one library object the modules read.
export function buildLibrary(cache) {
  const rows = [];
  const problems = [];
  const byFile = {};
  for (const path of Object.keys(cache.files).sort()) {
    const name = path.split('/').pop().replace(/\.txt$/, '');
    const { rows: r, problems: p } = parseFile(cache.files[path].text, name);
    byFile[name] = r.length;
    rows.push(...r);
    problems.push(...p);
  }
  return { rows, problems, byFile, syncedAt: cache.syncedAt || null };
}

export function countBy(rows, key) {
  const out = {};
  for (const r of rows) out[r[key]] = (out[r[key]] || 0) + 1;
  return out;
}
