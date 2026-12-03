// Pure helpers for thumbnails (no DOM, no network): how to ask Wikipedia/TMDB, and how to accept an answer.
import { norm } from './search.js';

export const SCREEN = new Set(['Movie', 'TV Series', 'TV Mini-Series', 'Interactive Film', 'Documentary', 'Filmed Stage Production', 'Stand-up Comedy Special']);
export const TV = new Set(['TV Series', 'TV Mini-Series']);
export const TMDB_IMG = 'https://image.tmdb.org/t/p/w154';

const HINT = {
  'Video Game': 'video game', Comic: 'comic', Webcomic: 'webcomic', Podcast: 'podcast', Book: 'novel', Audiobook: 'novel',
  'Audio Drama': 'audio drama', 'YouTube Channel': 'YouTube channel', Movie: 'film', 'TV Series': 'television series',
  'TV Mini-Series': 'miniseries', Documentary: 'documentary', 'Interactive Film': 'film', 'Filmed Stage Production': 'film',
  'Stand-up Comedy Special': 'comedy special', Soundtrack: 'soundtrack', 'Music Artist': 'musician',
};

export function baseTitle(title) { return title.replace(/\s*\(\d{4}\)\s*$/, '').trim(); }
export function yearTag(title) { const m = title.match(/\((\d{4})\)\s*$/); return m ? m[1] : ''; }
export function wikiSearchTerm(row) { return '"' + baseTitle(row.title) + '" ' + (HINT[row.type] || ''); }

// Accept the best-ranked page that has a thumbnail AND whose title contains every word of the row's base title.
// ("Batman" the game must not take the page "Batman"; "Batman: Arkham City" needs a page with all those words.)
export function pickWikiPage(base, pagesObj) {
  const want = norm(base).split(' ').filter(Boolean);
  const pages = Object.values(pagesObj || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
  for (const p of pages) {
    if (!p.thumbnail || !p.thumbnail.source) continue;
    const have = new Set(norm(p.title).split(' '));
    if (want.every((w) => have.has(w))) return p.thumbnail.source;
  }
  return null;
}

// TMDB /find/{imdb_id} answer -> full poster URL or null. TV types prefer tv_results; others prefer movie_results.
export function tmdbPosterFromFind(json, type) {
  const order = TV.has(type) ? ['tv_results', 'movie_results'] : ['movie_results', 'tv_results'];
  for (const k of order) {
    const hit = (json && json[k] || []).find((r) => r.poster_path);
    if (hit) return TMDB_IMG + hit.poster_path;
  }
  return null;
}
// TMDB /search/movie or /search/tv answer -> poster URL or null (first result with a poster).
export function tmdbPosterFromSearch(json) {
  const hit = (json && json.results || []).find((r) => r.poster_path);
  return hit ? TMDB_IMG + hit.poster_path : null;
}

// Is a remembered answer too old to trust? A "nothing found" answer is retried after a week, and also as soon as a
// TMDB key exists if the answer was given without one (a screen title may have a poster that Wikipedia lacked).
export const RETRY_MS = 7 * 86400000;
export function isStale(entry, now, hasKey, isScreen) {
  if (entry.u) return false;
  if (now - entry.t > RETRY_MS) return true;
  return Boolean(hasKey && isScreen && !entry.k);
}
