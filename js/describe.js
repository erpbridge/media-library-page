// Short description for the detail panel, looked up on demand when a row is opened (never in bulk).
// Order: TMDB overview (screen types, needs the owner's key), the franchise Fandom wiki (comics), then Wikipedia.
// Result: { text, url, source } or null. Remembered for this visit only; network errors are not remembered.
import { SCREEN, TV, baseTitle, yearTag, wikiSearchTerm, matchWikiPage, fandomPlan, matchFandomPage, fandomQuery, tmdbPick, trimText } from './thumbmatch.js';
import { getJson, tmdb, getTmdbKey } from './thumbs.js';

const memo = new Map();
const keyOf = (row) => row.type + '|' + row.title;
const wikiUrl = (host, title) => 'https://' + host + '/wiki/' + encodeURIComponent(title.replace(/ /g, '_'));

async function viaTmdb(row) {
  if (!getTmdbKey() || !SCREEN.has(row.type)) return null;
  const isTv = TV.has(row.type);
  let hit = null;
  const imdb = row.ids && row.ids.IMDb;
  if (imdb) hit = tmdbPick(await tmdb('find/' + imdb, { external_source: 'imdb_id' }), row.type);
  if (!hit || !hit.overview) {
    const y = yearTag(row.title);
    const params = { query: baseTitle(row.title) };
    if (y) params[isTv ? 'first_air_date_year' : 'year'] = y;
    const found = tmdbPick(await tmdb('search/' + (isTv ? 'tv' : 'movie'), params), row.type, isTv ? 'tv' : 'movie');
    if (found && (found.overview || !hit)) hit = found;
  }
  if (!hit || !hit.overview) return null;
  return { text: trimText(hit.overview), url: 'https://www.themoviedb.org/' + hit.media + '/' + hit.id, source: 'TMDB' };
}

const EXTRACT = { prop: 'pageimages|extracts', piprop: 'thumbnail', pithumbsize: '200', exintro: '1', explaintext: '1', exlimit: 'max' };

// Fandom wikis have no "extracts" property, so read the top of the page itself (section 0 as HTML) and take the first
// real paragraph's text. The HTML is only parsed for its text (DOMParser runs no scripts) and is never inserted.
export function firstParagraph(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const p of doc.querySelectorAll('p')) {
    if (p.closest('aside, table, figure, .portable-infobox')) continue;
    const t = p.textContent.replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').trim();
    if (t.length >= 40) return t;
  }
  return '';
}

async function viaFandom(row) {
  const plan = fandomPlan(row);
  if (!plan) return null;
  const q = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: fandomQuery(plan), gsrlimit: '6', prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '200' });
  const j = await getJson('https://' + plan.wiki + '.fandom.com/api.php?' + q);
  const p = matchFandomPage(plan, j.query && j.query.pages, false);
  if (!p) return null;
  const pq = new URLSearchParams({ action: 'parse', format: 'json', origin: '*', page: p.title, prop: 'text', section: '0', redirects: '1', disableeditsection: '1' });
  const pj = await getJson('https://' + plan.wiki + '.fandom.com/api.php?' + pq);
  const text = firstParagraph(pj.parse && pj.parse.text && pj.parse.text['*'] || '');
  if (!text) return null;
  return { text: trimText(text), url: wikiUrl(plan.wiki + '.fandom.com', p.title), source: 'Fandom wiki' };
}

async function viaWikipedia(row) {
  const q = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: wikiSearchTerm(row), gsrlimit: '4', ...EXTRACT });
  const j = await getJson('https://en.wikipedia.org/w/api.php?' + q);
  const p = matchWikiPage(baseTitle(row.title), j.query && j.query.pages, false);
  if (!p || !p.extract) return null;
  return { text: trimText(p.extract), url: wikiUrl('en.wikipedia.org', p.title), source: 'Wikipedia' };
}

export async function describe(row) {
  const k = keyOf(row);
  if (memo.has(k)) return memo.get(k);
  let out = null;
  try { out = await viaTmdb(row); } catch (e) { if (e instanceof TypeError) throw e; }
  if (!out) { try { out = await viaFandom(row); } catch (e) { if (e instanceof TypeError) throw e; } }
  if (!out) out = await viaWikipedia(row);
  memo.set(k, out);
  return out;
}
