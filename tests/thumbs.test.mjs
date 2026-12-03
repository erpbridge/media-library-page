// Run: node tests/thumbs.test.mjs   (invented values only)
import assert from 'node:assert/strict';
import { baseTitle, yearTag, wikiSearchTerm, pickWikiPage, tmdbPosterFromFind, tmdbPosterFromSearch } from '../js/thumbmatch.js';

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
console.log('thumbs tests passed');
