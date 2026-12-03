// Run: node tests/thumbs.test.mjs   (invented values only)
import assert from 'node:assert/strict';
import { baseTitle, yearTag, wikiSearchTerm, pickWikiPage, tmdbPosterFromFind, tmdbPosterFromSearch, isStale, RETRY_MS, fandomPlan, pickFandomPage, matchFandomPage, matchWikiPage, tmdbPick, trimText } from '../js/thumbmatch.js';

assert.equal(baseTitle('Example Game (2015)'), 'Example Game');
assert.equal(baseTitle('No Year Here'), 'No Year Here');
assert.equal(baseTitle('Odd (Title) (1999)'), 'Odd (Title)');
assert.equal(yearTag('Example Game (2015)'), '2015');
assert.equal(wikiSearchTerm({ title: 'Example Game (2015)', type: 'Video Game' }), '"Example Game" video game');
assert.equal(wikiSearchTerm({ title: 'Thing (2001)', type: 'Mystery Type' }), '"Thing" ');

const T = (source) => ({ source, width: 200, height: 300 });
const pages = {
  11: { title: 'Example Game 2', index: 2, thumbnail: T('https://upload.wikimedia.org/two.jpg') },
  12: { title: 'Example Game', index: 1 },                                  // best rank but no image
  13: { title: 'The Example Game (video game)', index: 3, thumbnail: T('https://upload.wikimedia.org/three.jpg') },
  14: { title: 'Unrelated Page', index: 4, thumbnail: T('https://upload.wikimedia.org/four.jpg') },
};
assert.equal(pickWikiPage('Example Game', pages), 'https://upload.wikimedia.org/two.jpg', 'ranked order, skips the page without an image');
assert.equal(pickWikiPage('Example Game: Origins', pages), null, 'a longer title must not match a shorter page');
assert.equal(pickWikiPage('Missing', pages), null);
assert.equal(pickWikiPage('Anything', undefined), null);

const find = { movie_results: [{ poster_path: '/m.jpg' }], tv_results: [{ poster_path: '/t.jpg' }] };
assert.equal(tmdbPosterFromFind(find, 'Movie'), 'https://image.tmdb.org/t/p/w154/m.jpg');
assert.equal(tmdbPosterFromFind(find, 'TV Series'), 'https://image.tmdb.org/t/p/w154/t.jpg');
assert.equal(tmdbPosterFromFind({ movie_results: [{ poster_path: null }], tv_results: [] }, 'Movie'), null);
assert.equal(tmdbPosterFromFind({}, 'Movie'), null);
assert.equal(tmdbPosterFromSearch({ results: [{ poster_path: null }, { poster_path: '/s.jpg' }] }), 'https://image.tmdb.org/t/p/w154/s.jpg');
assert.equal(tmdbPosterFromSearch({ results: [] }), null);
// Staleness of remembered answers
const now = 1_000_000_000_000;
assert.equal(isStale({ u: 'x', t: 0, k: 0 }, now, true, true), false, 'a found image never goes stale');
assert.equal(isStale({ u: null, t: now - 1000, k: 1 }, now, true, true), false, 'fresh miss that already had a key');
assert.equal(isStale({ u: null, t: now - 1000, k: 0 }, now, true, true), true, 'miss without a key is retried once a key exists');
assert.equal(isStale({ u: null, t: now - 1000, k: 0 }, now, true, false), false, 'a game miss is not helped by a TMDB key');
assert.equal(isStale({ u: null, t: now - 1000, k: 0 }, now, false, true), false, 'still no key: nothing new to try');
assert.equal(isStale({ u: null, t: now - RETRY_MS - 1, k: 1 }, now, false, false), true, 'old miss retried after a week');
// Fandom wikis for comics (invented titles)
const sw = fandomPlan({ type: 'Comic', title: 'Star Wars: Invented Saga - Part Two (2019)' });
assert.deepEqual([sw.wiki, sw.words, sw.year], ['starwars', 'Invented Saga - Part Two', '2019']);
assert.equal(fandomPlan({ type: 'Comic', title: 'Star Trek: Made Up Voyage (2020)' }).wiki, 'memory-alpha');
assert.equal(fandomPlan({ type: 'Comic', title: 'Angel & Faith (2011) (Season 9)' }).words, 'Angel & Faith');
assert.equal(fandomPlan({ type: 'Comic', title: 'Unknown Franchise Tales (2001)' }), null, 'no wiki known');
assert.equal(fandomPlan({ type: 'Movie', title: 'Star Wars: A New Hope (1977)' }), null, 'comics only');
const pg = (title, index, img = true) => ({ title, index, thumbnail: img ? { source: 'https://static.wikia.nocookie.net/' + index } : undefined });
const plan = fandomPlan({ type: 'Comic', title: 'Star Wars: Invented Saga (2019)' });
assert.equal(pickFandomPage(plan, { a: pg('Invented Saga 1', 1), b: pg('Star Wars: Invented Saga', 2) }), 'https://static.wikia.nocookie.net/2', 'exact full title beats an issue page');
assert.equal(pickFandomPage(plan, { a: pg('Invented Saga (Earth-616)', 1) }), null, 'character-style parenthetical rejected');
assert.equal(pickFandomPage(plan, { a: pg('Invented Saga (trade paperback)', 1) }), 'https://static.wikia.nocookie.net/1', 'trade paperback accepted');
assert.equal(pickFandomPage(plan, { a: pg('Something Else', 1) }), null, 'title must contain all words');
assert.equal(pickFandomPage(plan, { a: pg('Invented Saga', 1, false) }), null, 'no image, no match');
assert.equal(pickFandomPage(fandomPlan({ type: 'Comic', title: 'Buffy the Vampire Slayer Season 9 (2011)' }), { a: pg('Buffy the Vampire Slayer Season Nine', 1) }), 'https://static.wikia.nocookie.net/1', 'digits match number words');
assert.equal(pickFandomPage(fandomPlan({ type: 'Comic', title: 'Angel: Invented Case (2010)' }), { a: pg('Invented Case', 1) }), 'https://static.wikia.nocookie.net/1', 'franchise prefix before a colon may be missing on the wiki');
// Detail panel helpers
assert.equal(matchFandomPage(plan, { a: pg('Invented Saga', 1, false) }, false).title, 'Invented Saga', 'description does not need an image');
assert.equal(matchWikiPage('Invented Show', { a: pg('Invented Show', 1, false) }, false).title, 'Invented Show');
assert.equal(matchWikiPage('Invented Show', { a: pg('Invented Show', 1, false) }, true), null);
const tm = tmdbPick({ movie_results: [], tv_results: [{ id: 7, overview: 'A made-up plot.', poster_path: '/p.jpg' }] }, 'Movie');
assert.deepEqual([tm.id, tm.media, tm.overview], [7, 'tv', 'A made-up plot.']);
assert.equal(tmdbPick({ results: [{ id: 3, overview: 'x' }] }, 'Movie', 'movie').media, 'movie');
assert.equal(tmdbPick({ results: [] }, 'Movie', 'movie'), null);
assert.equal(trimText('Short text.'), 'Short text.');
const long = 'Sentence one is here. '.repeat(40);
assert.ok(trimText(long, 100).length <= 100 && trimText(long, 100).endsWith('.'), 'cuts on a sentence');
console.log('thumbs tests passed');
