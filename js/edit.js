// Pure logic for stage 4a: changing the STATUS of one existing row, in place. No DOM, no network.
// Rules come from the private repo's procedures (WRITING 2, FILES 2, MEDIA_TYPES, CORE 4) and tools/check_data.py.
// Not handled here (an AI session must do these): Snoozed rows (they live in another file with identifier fields),
// Comics (containers; Detail is load-bearing), rows whose Queue/Completed Detail holds notes, and any new row.

export const FINITE = new Set(['Movie', 'TV Series', 'TV Mini-Series', 'Book', 'Audiobook', 'Video Game', 'Comic']);
export const ONGOING = new Set(['YouTube Channel', 'Webcomic', 'Podcast']);
export const EDITABLE = ['Queue', 'In Progress', 'Completed', 'Blocked', 'Dropped'];

export function canEdit(row) {
  if (row.status === 'Snoozed') return { ok: false, why: 'Snoozed rows move between files and carry identifier fields, so an AI session has to change them.' };
  if (row.type === 'Comic') return { ok: false, why: 'Comics can belong to containers, and finishing one may finish others, so an AI session has to change them.' };
  if (!EDITABLE.includes(row.status)) return { ok: false, why: 'Unknown status.' };
  if (row.detail && (row.status === 'Queue' || row.status === 'Completed')) {
    return { ok: false, why: 'This row has notes in Detail that need careful handling, so an AI session has to change it.' };
  }
  return { ok: true };
}

// text = position (In Progress) or reason (Blocked/Dropped). Returns { ok, status, detail, warnings, needsAck } or { ok:false, error }.
export function planChange(row, newStatus, text = '') {
  const can = canEdit(row);
  if (!can.ok) return { ok: false, error: can.why };
  if (!EDITABLE.includes(newStatus)) return { ok: false, error: 'Choose a new status.' };
  text = text.trim();
  if (text.includes('|')) return { ok: false, error: 'The note cannot contain the | character.' };
  if (text.length > 200) return { ok: false, error: 'Keep the note under 200 characters.' };

  let detail = '';
  if (newStatus === 'In Progress') {
    if (FINITE.has(row.type)) {
      if (!text) return { ok: false, error: 'In Progress needs a position. Write "Position unknown" if you do not know it.' };
      detail = text;
    } else if (!ONGOING.has(row.type)) detail = text;
  } else if (newStatus === 'Blocked' || newStatus === 'Dropped') detail = text;

  if (newStatus === row.status && detail === row.detail) return { ok: false, error: 'Nothing would change.' };

  const warnings = [];
  let needsAck = false;
  if (row.status === 'Blocked') warnings.push('This row is Blocked, which is usually a deliberate decision. Confirm you want to change it.');
  if (row.status === 'Completed') warnings.push('This reopens a Completed row.');
  if (newStatus === 'Completed' && ONGOING.has(row.type)) {
    warnings.push('Completed on an open-ended type (' + row.type + ') means the feed has concluded and is not producing more.');
    needsAck = true;
  }
  if (row.detail && detail !== row.detail) warnings.push('The current note "' + row.detail + '" will be replaced.');
  return { ok: true, status: newStatus, detail, warnings, needsAck };
}

export function lineFor(row, status, detail) {
  return row.title + ' | ' + row.type + ' | ' + status + (detail ? ' | ' + detail : '');
}

// Replace exactly one line in the file text. Fails if the row is missing, duplicated, or changed since it was loaded.
export function applyToFile(text, row, plan) {
  const lines = text.split('\n');
  const hits = [];
  lines.forEach((ln, i) => {
    if (ln.trim() === '' || ln.startsWith('#')) return;
    const p = ln.split('|').map((s) => s.trim());
    if (p[0] === row.title && p[1] === row.type) hits.push(i);
  });
  if (hits.length !== 1) return { error: 'Expected exactly one matching row in the file, found ' + hits.length + '.' };
  const i = hits[0];
  const p = lines[i].split('|').map((s) => s.trim());
  if (p[2] !== row.status || (p[3] || '') !== row.detail) return { error: 'This row changed since you loaded it. Sync and try again.' };
  const cr = lines[i].endsWith('\r') ? '\r' : '';
  lines[i] = lineFor(row, plan.status, plan.detail) + cr;
  return { text: lines.join('\n') };
}

export function commitMessage(row, plan) {
  return 'PAGE: ' + row.title + ' [' + row.type + ']: ' + row.status + ' -> ' + plan.status
    + (plan.detail ? ' (' + plan.detail + ')' : '') + " at Stephen's instruction (page-made)";
}
