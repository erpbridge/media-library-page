// Run: node tests/parse.test.mjs   (invented sample rows only; never put real library titles in this repo)
import assert from 'node:assert/strict';
import { parseFile } from '../js/parse.js';

const sample = [
  '# read-first comment',
  'Title | Media Type | Status | Detail',
  'Example Show (2001) | TV Series | Queue',
  'Example Film (1999) | Movie | Completed',
  'Example Serial (2010) | TV Series | In Progress | S2E4',
  'Example Snooze (2015) | Movie | Snoozed | Date Snoozed: 2026-01-01; Count: 1; Revisit: 2026-01-31',
  '',
  'Broken Row | Movie',
  'Weird (2000) | Movie | Mystery',
  'Too | Many | Fields | Here | Now',
].join('\n');

const { rows, problems } = parseFile(sample, 'sample');
assert.equal(rows.length, 5, 'four good rows plus the unknown-status row are kept');
assert.equal(rows[0].detail, '', 'three-field row has empty detail');
assert.equal(rows[2].detail, 'S2E4');
assert.equal(rows[3].status, 'Snoozed');
assert.equal(problems.length, 3, 'short row, unknown status, too many fields');
assert.deepEqual(problems.map((p) => p.line), [8, 9, 10]);
console.log('parse tests passed');
