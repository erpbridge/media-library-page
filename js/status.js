// Pure helpers for the Status module (no DOM). Snooze rules follow the framework SCHEMA.md:
// Detail = "Date Snoozed: YYYY-MM-DD; Count: N; Revisit: YYYY-MM-DD" plus optional "; Was Queue".
// Date and count are the source of truth; revisit = date + 30 * 2^(count-1) days.

const DAY = 86400000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toUTC(s) {
  if (!DATE_RE.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  const t = Date.UTC(y, m - 1, d);
  return Number.isNaN(t) ? null : t;
}
function fmt(t) {
  const d = new Date(t);
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
}
export function addDays(dateStr, days) {
  const t = toUTC(dateStr);
  return t === null ? null : fmt(t + days * DAY);
}
// Today's date in the device's local time zone. Not toISOString(), which is UTC and flips to tomorrow in the evening.
export function localToday(now = new Date()) {
  return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
}

export function parseSnooze(detail) {
  const out = { dateSnoozed: null, count: null, revisit: null, computedRevisit: null, wasQueue: false, problems: [] };
  for (const part of detail.split(';').map((s) => s.trim()).filter(Boolean)) {
    if (part === 'Was Queue') out.wasQueue = true;
    else if (part.startsWith('Date Snoozed:')) out.dateSnoozed = part.slice(13).trim();
    else if (part.startsWith('Count:')) out.count = Number(part.slice(6).trim());
    else if (part.startsWith('Revisit:')) out.revisit = part.slice(8).trim();
  }
  if (toUTC(out.dateSnoozed || '') === null) out.problems.push('bad or missing Date Snoozed');
  if (!Number.isInteger(out.count) || out.count < 1) out.problems.push('bad or missing Count');
  if (toUTC(out.revisit || '') === null) out.problems.push('bad or missing Revisit');
  if (!out.problems.length) {
    out.computedRevisit = addDays(out.dateSnoozed, 30 * 2 ** (out.count - 1));
    if (out.computedRevisit !== out.revisit) out.problems.push('stored Revisit differs from date + 30 x 2^(count-1)');
  }
  return out;
}

// The date to treat as "revisit": computed one when valid, else the stored one.
export function revisitDate(s) {
  return s.computedRevisit || (toUTC(s.revisit || '') !== null ? s.revisit : null);
}
export function isDue(s, today) {
  const r = revisitDate(s);
  return r !== null && r <= today;
}
export function pick(items, rand = Math.random) {
  return items.length ? items[Math.floor(rand() * items.length)] : null;
}

// Snooze facts for a Snoozed row. Since 2026-11-10 they live in data/identifiers/identifiers.txt as the fields
// SnoozedOn, SnoozeCount and WasQueue (Detail is empty); older Detail text is still understood as a fallback.
// Revisit is never stored: it is computed as SnoozedOn + 30 * 2^(SnoozeCount-1) days.
export function snoozeOf(row, today) {
  const ids = row.ids || {};
  if (!('SnoozedOn' in ids) && !('SnoozeCount' in ids) && row.detail) return parseSnooze(row.detail);
  const out = { dateSnoozed: ids.SnoozedOn || null, count: ids.SnoozeCount ? Number(ids.SnoozeCount) : null, revisit: null, computedRevisit: null, wasQueue: ids.WasQueue === 'Yes', problems: [] };
  if (toUTC(out.dateSnoozed || '') === null) out.problems.push('bad or missing SnoozedOn');
  if (!Number.isInteger(out.count) || out.count < 1) out.problems.push('bad or missing SnoozeCount');
  if (!out.problems.length) {
    if (today && out.dateSnoozed > today) out.problems.push('SnoozedOn is in the future');
    out.computedRevisit = addDays(out.dateSnoozed, 30 * 2 ** (out.count - 1));
  }
  return out;
}
