// Run: node tests/status.test.mjs   (invented values only)
import assert from 'node:assert/strict';
import { addDays, localToday, parseSnooze, snoozeOf, revisitDate, isDue, pick } from '../js/status.js';

assert.equal(addDays('2026-01-01', 30), '2026-01-31');
assert.equal(addDays('2026-02-01', 28), '2026-03-01');
assert.equal(addDays('2026-12-15', 30), '2027-01-14');
assert.equal(addDays('2026-03-01', 30 * 2 ** 2), '2026-06-29', 'count 3 = 120 days');
assert.equal(localToday(new Date(2026, 10, 28, 21, 30)), '2026-11-28', 'evening stays on the local date');

const ok = parseSnooze('Date Snoozed: 2026-01-01; Count: 1; Revisit: 2026-01-31');
assert.deepEqual(ok.problems, []);
assert.equal(ok.wasQueue, false);
assert.equal(isDue(ok, '2026-01-31'), true);
assert.equal(isDue(ok, '2026-01-30'), false);

const wq = parseSnooze('Date Snoozed: 2026-01-01; Count: 2; Revisit: 2026-03-02; Was Queue');
assert.equal(wq.wasQueue, true);
assert.deepEqual(wq.problems, [], '60 days from Jan 1 is Mar 2');

const wrong = parseSnooze('Date Snoozed: 2026-01-01; Count: 2; Revisit: 2026-01-31');
assert.equal(wrong.problems.length, 1, 'stored revisit disagrees with the formula');
assert.equal(revisitDate(wrong), '2026-03-02', 'computed value wins');

const empty = parseSnooze('');
assert.equal(empty.problems.length, 3);
assert.equal(revisitDate(empty), null);
assert.equal(isDue(empty, '2030-01-01'), false);

assert.equal(pick([], () => 0.5), null);
assert.equal(pick(['a', 'b', 'c'], () => 0.99), 'c');
// Field-based snooze (current format: facts live in identifiers, Detail is empty)
const f1 = snoozeOf({ detail: '', ids: { SnoozedOn: '2026-08-02', SnoozeCount: '2' } }, '2026-11-28');
assert.deepEqual(f1.problems, []);
assert.equal(revisitDate(f1), '2026-10-01', '60 days after Aug 2');
assert.equal(isDue(f1, '2026-11-28'), true);
assert.equal(f1.wasQueue, false);
const f2 = snoozeOf({ detail: '', ids: { SnoozedOn: '2026-11-01', SnoozeCount: '1', WasQueue: 'Yes' } }, '2026-11-28');
assert.equal(f2.wasQueue, true);
assert.equal(isDue(f2, '2026-11-28'), false);
assert.equal(snoozeOf({ detail: '', ids: { SnoozedOn: '2027-01-01', SnoozeCount: '1' } }, '2026-11-28').problems[0], 'SnoozedOn is in the future');
assert.equal(snoozeOf({ detail: '', ids: {} }, '2026-11-28').problems.length, 2, 'missing fields flagged');
const legacy = snoozeOf({ detail: 'Date Snoozed: 2026-01-01; Count: 1; Revisit: 2026-01-31', ids: {} }, '2026-11-28');
assert.deepEqual(legacy.problems, [], 'old Detail format still understood');
console.log('status tests passed');
