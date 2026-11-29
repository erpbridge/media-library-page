// Parser for the library's pipe-delimited schema: Title | Media Type | Status | Detail
// Rules (from the framework SCHEMA.md): '#' lines are comments; one column-header row;
// 3 or 4 fields (Detail omitted when empty); Detail never contains a pipe.
export const STATUSES = ['Completed', 'Queue', 'In Progress', 'Snoozed', 'Blocked', 'Dropped'];

export function parseFile(text, file) {
  const rows = [];
  const problems = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (raw.trim() === '' || raw.startsWith('#')) continue;
    const parts = raw.split('|').map((s) => s.trim());
    if (parts[0] === 'Title' && parts[1] === 'Media Type') continue; // column row
    if (parts.length < 3 || parts.length > 4) {
      problems.push({ file, line: i + 1, issue: 'expected 3 or 4 fields, got ' + parts.length });
      continue;
    }
    const [title, type, status, detail = ''] = parts;
    if (!STATUSES.includes(status)) {
      problems.push({ file, line: i + 1, issue: 'unknown status' });
    }
    rows.push({ title, type, status, detail, file });
  }
  return { rows, problems };
}
