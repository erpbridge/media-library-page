// Thumbnails: poster/cover next to a row. Lookup chain: TMDB by IMDb ID (needs the owner's key), TMDB title search,
// then (comics) the franchise's Fandom wiki, then Wikipedia's page image. Results are remembered on this device. Lookups run only for rows on screen.
import { el } from './dom.js';
import { SCREEN, TV, baseTitle, yearTag, wikiSearchTerm, pickWikiPage, fandomPlan, fandomQuery, pickFandomPage, tmdbPosterFromFind, tmdbPosterFromSearch, isStale } from './thumbmatch.js';

const KEY_TMDB = 'ml.tmdbkey', KEY_ON = 'ml.thumbs.on', KEY_CACHE = 'ml.thumbs.v2';

const ls = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* storage full or unavailable */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* ignore */ } },
};

export const getTmdbKey = () => (ls.get(KEY_TMDB) || '').trim();
export const setTmdbKey = (k) => (k.trim() ? ls.set(KEY_TMDB, k.trim()) : ls.del(KEY_TMDB));
export const thumbsEnabled = () => ls.get(KEY_ON) !== '0';
export const setThumbsEnabled = (on) => ls.set(KEY_ON, on ? '1' : '0');
export function clearThumbCache() { cache = {}; ls.del(KEY_CACHE); }

try { localStorage.removeItem('ml.thumbs.v1'); } catch { /* ignore */ } // v1 held comic misses made before fandom wikis were added
let cache = null;
let saveTimer = null;
function load() { if (!cache) { try { cache = JSON.parse(ls.get(KEY_CACHE) || '{}'); } catch { cache = {}; } } return cache; }
function remember(key, url) {
  load()[key] = { u: url, t: Date.now(), k: getTmdbKey() ? 1 : 0 }; // k: a TMDB key existed when this was looked up
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => ls.set(KEY_CACHE, JSON.stringify(cache)), 500);
}
const keyOf = (row) => row.type + '|' + row.title;
function cached(row) {
  const c = load()[keyOf(row)];
  if (!c) return undefined;
  return isStale(c, Date.now(), Boolean(getTmdbKey()), SCREEN.has(row.type)) ? undefined : c;
}

export async function getJson(url, headers) {
  const res = await fetch(url, headers ? { headers } : undefined);
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

export async function tmdb(path, params) {
  const k = getTmdbKey();
  const q = new URLSearchParams(params);
  let headers;
  if (k.length > 40) headers = { Authorization: 'Bearer ' + k }; // v4 read token; a v3 key is 32 characters
  else q.set('api_key', k);
  return getJson('https://api.themoviedb.org/3/' + path + '?' + q, headers);
}

async function viaTmdb(row) {
  if (!getTmdbKey() || !SCREEN.has(row.type)) return null;
  const imdb = row.ids && row.ids.IMDb;
  if (imdb) {
    const url = tmdbPosterFromFind(await tmdb('find/' + imdb, { external_source: 'imdb_id' }), row.type);
    if (url) return url;
  }
  const y = yearTag(row.title);
  const isTv = TV.has(row.type);
  const params = { query: baseTitle(row.title) };
  if (y) params[isTv ? 'first_air_date_year' : 'year'] = y;
  return tmdbPosterFromSearch(await tmdb('search/' + (isTv ? 'tv' : 'movie'), params));
}

async function viaWikipedia(row) {
  const q = new URLSearchParams({
    action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: wikiSearchTerm(row), gsrlimit: '4',
    prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '200',
  });
  const j = await getJson('https://en.wikipedia.org/w/api.php?' + q);
  return pickWikiPage(baseTitle(row.title), j.query && j.query.pages);
}

async function viaFandom(row) {
  const plan = fandomPlan(row);
  if (!plan) return null;
  const q = new URLSearchParams({
    action: 'query', format: 'json', origin: '*', generator: 'search', gsrsearch: fandomQuery(plan), gsrlimit: '6',
    prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '200',
  });
  const j = await getJson('https://' + plan.wiki + '.fandom.com/api.php?' + q);
  return pickFandomPage(plan, j.query && j.query.pages);
}

// null = looked and found nothing. A thrown error (offline, rate limit) is not remembered, so it is retried later.
async function lookup(row) {
  let url = null;
  try { url = await viaTmdb(row); } catch (e) { if (e instanceof TypeError) throw e; }
  if (!url) url = await viaFandom(row);
  if (!url) url = await viaWikipedia(row);
  return url;
}

// Small pool so scrolling a long list does not fire hundreds of requests at once.
const queue = [];
let running = 0;
function enqueue(job) { queue.push(job); pump(); }
function pump() {
  while (running < 4 && queue.length) {
    const job = queue.shift();
    running++;
    job().catch(() => {}).finally(() => { running--; pump(); });
  }
}

function show(box, url) {
  if (!url) return;
  const img = el('img', { src: url, alt: '', width: '46', height: '68', decoding: 'async', referrerpolicy: 'no-referrer' });
  img.addEventListener('error', () => img.remove());
  box.replaceChildren(img);
}

const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    observer.unobserve(e.target);
    const { row, box } = pending.get(e.target) || {};
    pending.delete(e.target);
    if (row) enqueue(async () => { const url = await lookup(row); remember(keyOf(row), url); show(box, url); });
  }
}, { rootMargin: '300px' });
const pending = new WeakMap();

// A thumbnail box for a row, or null when thumbnails are switched off.
export function thumb(row) {
  if (!thumbsEnabled()) return null;
  const box = el('div', { class: 'thumb' });
  const c = cached(row);
  if (c) { show(box, c.u); return box; }
  if (observer) { pending.set(box, { row, box }); observer.observe(box); }
  return box;
}

// The remembered thumbnail URL for a row, if one has been found already.
export function thumbUrl(row) { const c = cached(row); return c && c.u ? c.u : null; }
