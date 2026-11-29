// Run: node tests/search.test.mjs   (invented rows only)
import assert from 'node:assert/strict';
import { norm, yearOf, decadeOf, filterRows, sortByTitle } from '../js/search.js';

assert.equal(norm("Don't Look-Up: Part 2!"), 'don t look up part 2');
assert.equal(yearOf('Example Film (1999)'), 1999);
assert.equal(yearOf('Remake (2010) (2019)'), 2019, 'last year tag wins');
assert.equal(yearOf('Unreleased Thing'), null);
assert.equal(decadeOf(1999), 1990);
assert.equal(decadeOf(null), null);

const rows = [
  { title: 'Alpha Saga (1985)', type: 'Movie', status: 'Completed', detail: '' },
  { title: 'Beta Show (2004)', type: 'TV Series', status: 'Queue', detail: '' },
  { title: 'Gamma Comic (2011)', type: 'Comic', status: 'Queue', detail: 'Container: Alpha Omnibus' },
  { title: 'Delta Soon', type: 'Movie', status: 'Queue', detail: '' },
];
assert.equal(filterRows(rows, {}).length, 4);
assert.equal(filterRows(rows, { status: 'Queue' }).length, 3);
assert.equal(filterRows(rows, { status: 'Queue', type: 'Movie' }).length, 1);
assert.equal(filterRows(rows, { decade: '2000' }).length, 1);
assert.equal(filterRows(rows, { decade: 'none' }).length, 1);
assert.equal(filterRows(rows, { query: 'alpha' }).length, 2, 'matches title and detail');
assert.equal(filterRows(rows, { query: 'ALPHA omnibus' }).length, 1, 'all words must match');
assert.equal(filterRows(rows, { query: 'beta-show' }).length, 1, 'punctuation ignored');
assert.deepEqual(sortByTitle(rows).map((r) => r.title[0]), ['A', 'B', 'D', 'G']);
console.log('search tests passed');
