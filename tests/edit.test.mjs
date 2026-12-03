// Run: node tests/edit.test.mjs   (invented rows only)
import assert from 'node:assert/strict';
import { canEdit, planChange, applyToFile, lineFor, commitMessage } from '../js/edit.js';

const R = (title, type, status, detail = '') => ({ title, type, status, detail, file: 'sample' });

// Who may be edited
assert.equal(canEdit(R('A (2000)', 'Movie', 'Queue')).ok, true);
assert.equal(canEdit(R('A (2000)', 'Movie', 'Snoozed')).ok, false);
assert.equal(canEdit(R('A (2000)', 'Comic', 'Queue')).ok, false);
assert.equal(canEdit(R('A (2000)', 'Book', 'Queue', 'dedup pointer')).ok, false, 'Queue notes are load-bearing');
assert.equal(canEdit(R('A (2000)', 'Movie', 'Completed', 'old note')).ok, false);
assert.equal(canEdit(R('A (2000)', 'TV Series', 'In Progress', 'Season 1 Episode 2')).ok, true);

// Detail by status
let p = planChange(R('A (2000)', 'Movie', 'Queue'), 'Completed');
assert.equal(p.ok, true); assert.equal(p.detail, '');
p = planChange(R('A (2000)', 'TV Series', 'Queue'), 'In Progress', '');
assert.equal(p.ok, false, 'finite In Progress needs a position');
p = planChange(R('A (2000)', 'TV Series', 'Queue'), 'In Progress', 'Season 1 Episode 3');
assert.equal(p.ok, true); assert.equal(p.detail, 'Season 1 Episode 3');
p = planChange(R('Chan (2010)', 'YouTube Channel', 'Queue'), 'In Progress', 'ignored text');
assert.equal(p.ok, true); assert.equal(p.detail, '', 'ongoing feeds carry no position');
p = planChange(R('Chan (2010)', 'YouTube Channel', 'In Progress'), 'Completed');
assert.equal(p.needsAck, true, 'Completed on an open-ended type needs explicit confirmation');
p = planChange(R('A (2000)', 'Movie', 'Queue'), 'Dropped', 'boring');
assert.equal(p.detail, 'boring');
p = planChange(R('A (2000)', 'Movie', 'Blocked', 'old reason'), 'Queue');
assert.equal(p.ok, true); assert.equal(p.detail, '');
assert.ok(p.warnings.some((w) => w.includes('Blocked')) && p.warnings.some((w) => w.includes('old reason')));
p = planChange(R('A (2000)', 'TV Series', 'In Progress', 'Season 1 Episode 2'), 'In Progress', 'Season 1 Episode 3');
assert.equal(p.ok, true, 'updating a position is allowed');
assert.equal(planChange(R('A (2000)', 'Movie', 'Queue'), 'Queue').ok, false, 'no-op rejected');
assert.equal(planChange(R('A (2000)', 'Movie', 'Queue'), 'Snoozed').ok, false, 'snoozing is not a page action');
assert.equal(planChange(R('A (2000)', 'Movie', 'Queue'), 'Dropped', 'a | b').ok, false, 'pipe rejected');
assert.equal(planChange(R('A (2000)', 'Movie', 'Queue'), 'Completed').warnings.length, 0);

// One-line replacement
const file = ['# comment', 'Title | Media Type | Status | Detail', 'Alpha (2000) | Movie | Queue', 'Beta (2001) | Movie | Queue', 'Beta (2001) | Book | Queue', 'Gamma (2002) | Movie | Queue', ''].join('\n');
const plan = planChange(R('Beta (2001)', 'Movie', 'Queue'), 'Completed');
const out = applyToFile(file, R('Beta (2001)', 'Movie', 'Queue'), plan);
assert.equal(out.text.split('\n').length, file.split('\n').length);
const before = file.split('\n'), after = out.text.split('\n');
const changed = before.map((l, i) => (l === after[i] ? null : i)).filter((i) => i !== null);
assert.deepEqual(changed, [3], 'exactly one line changed; same title with another media type untouched');
assert.equal(after[3], 'Beta (2001) | Movie | Completed');
assert.ok(out.text.endsWith('\n'), 'trailing newline kept');
assert.ok(applyToFile(file, R('Beta (2001)', 'Movie', 'Completed'), plan).error, 'stale status refused');
assert.ok(applyToFile(file, R('Nope (1999)', 'Movie', 'Queue'), plan).error, 'missing row refused');
assert.equal(lineFor(R('X (1)', 'Movie', 'Queue'), 'In Progress', 'p'), 'X (1) | Movie | In Progress | p');
assert.equal(commitMessage(R('Beta (2001)', 'Movie', 'Queue'), plan), "PAGE: Beta (2001) [Movie]: Queue -> Completed at Stephen's instruction (page-made)");
console.log('edit tests passed');
