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
export function matchWikiPage(base, pagesObj, needImg = true) {
  const want = norm(base).split(' ').filter(Boolean);
  const pages = Object.values(pagesObj || {}).sort((a, b) => (a.index || 0) - (b.index || 0));
  for (const p of pages) {
    if (needImg && !(p.thumbnail && p.thumbnail.source)) continue;
    const have = new Set(norm(p.title).split(' '));
    if (want.every((w) => have.has(w))) return p;
  }
  return null;
}
export function pickWikiPage(base, pagesObj) {
  const p = matchWikiPage(base, pagesObj, true);
  return p ? p.thumbnail.source : null;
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

// Fandom wikis (comics only). Each franchise has its own wiki; the franchise is read from the start of the title.
// `strip` removes the franchise name from the search words (the wiki's page for "Star Wars: X" is titled "X").
const FANDOM = [
  [/^(the )?star wars\b/i, 'starwars', /^(the )?star wars\b[:\s]*/i],
  [/^star trek\b/i, 'memory-alpha', null],
  [/^(world of warcraft|warcraft)\b/i, 'wowpedia', /^(world of warcraft|warcraft)\b[:\s]*/i],
  [/^(buffy|angel|spike|fray|giles|willow|faith|tales of the (slayers|vampires))\b/i, 'buffy', null],
  [/^(firefly|serenity|all-new firefly)\b/i, 'firefly', null],
  [/^mass effect\b/i, 'masseffect', null],
  [/^starcraft\b/i, 'starcraft', null],
  [/^stargate\b/i, 'stargate', null],
  [/^the expanse\b/i, 'expanse', null],
  [/^overwatch\b/i, 'overwatch', null],
  [/^ghostbusters\b/i, 'ghostbusters', null],
  [/^babylon 5\b/i, 'babylon5', null],
  [/^diablo\b/i, 'diablo', null],
  [/^dollhouse\b/i, 'dollhouse', null],
  [/^(fantastic four|iron man|x-men|spider-man|avengers|captain america|thor|hulk|daredevil|deadpool|wolverine)\b/i, 'marvel', null],
  [/^(watchmen|batman|superman|wonder woman|justice league|green lantern|the flash)\b/i, 'dc', null],
];
const withoutParens = (t) => t.replace(/\s*\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();

// -> { wiki, words } or null. `words` is the title the wiki's page should contain (franchise name removed when it
// leaves something; years and (Season 9)-style tags removed).
export function fandomPlan(row) {
  if (row.type !== 'Comic') return null;
  const t = withoutParens(row.title);
  for (const [re, wiki, strip] of FANDOM) {
    if (!re.test(t)) continue;
    const rest = strip ? t.replace(strip, '').trim() : '';
    const words = rest || t;
    const alt = (words.split(/\s*(?::| - )\s*/).slice(1).join(' ')).trim(); // "Angel: Barbary Coast" -> "Barbary Coast"
    return { wiki, words, alt, full: t, year: yearTag(row.title) };
  }
  return null;
}

// What to type into the wiki search: the title plus its year, so "Buffy the Vampire Slayer (2019)" finds that volume.
export const fandomQuery = (plan) => plan.words + (plan.year ? ' ' + plan.year : '');

// Pick the best page from a fandom search answer. Every word of the wanted title must be in the page title.
// Preference: exact title (ignoring /Legends and (...) tags), then pages not ending in an issue number, then shorter.
const NUMWORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const numWords = (t) => t.replace(/\b(\d|1[0-2])\b/g, (d) => NUMWORD[Number(d)]); // "Season 9" matches "Season Nine"
export function matchFandomPage(plan, pagesObj, needImg = true) {
  return pickFandom(plan, plan.words, pagesObj, needImg) || (plan.alt ? pickFandom(plan, plan.alt, pagesObj, needImg) : null);
}
export function pickFandomPage(plan, pagesObj) {
  const p = matchFandomPage(plan, pagesObj, true);
  return p ? p.thumbnail.source : null;
}
function pickFandom(plan, words, pagesObj, needImg) {
  const { full, year } = plan;
  const want = numWords(norm(words)).split(' ').filter(Boolean);
  const ok = Object.values(pagesObj || {}).filter((p) => !needImg || (p.thumbnail && p.thumbnail.source)).map((p) => {
    // A parenthetical like (Earth-616) marks a character or place; only comic-ish ones are acceptable.
    const tag = (p.title.match(/\(([^)]*)\)/) || [])[1];
    if (tag && !/trade|comic|series|volume|vol|mini|one-shot|graphic|\d{4}/i.test(tag)) return null;
    const clean = withoutParens(p.title.replace(/\/legends$/i, ''));
    const have = new Set(numWords(norm(clean)).split(' '));
    return want.every((w) => have.has(w)) ? { p, clean } : null;
  }).filter(Boolean);
  if (!ok.length) return null;
  const rank = (x) => [
    norm(x.clean) === norm(full) ? 0 : norm(x.clean) === norm(words) ? 1 : 2,
    year && x.p.title.includes(year) ? 0 : 1,
    /\d$/.test(x.clean) ? 1 : 0, x.clean.length, x.p.index || 0];
  ok.sort((a, b) => { const ra = rank(a), rb = rank(b); for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i]; return 0; });
  return ok[0].p;
}

// TMDB /find or /search answer -> { id, media, overview, poster } for the first usable hit, or null.
// A /find answer has movie_results and tv_results; a /search answer has results (media says which kind was searched).
export function tmdbPick(json, type, searchedAs) {
  if (!json) return null;
  const fmt = (r, media) => ({ id: r.id, media, overview: r.overview || '', poster: r.poster_path ? TMDB_IMG + r.poster_path : null });
  if (searchedAs) { const r = (json.results || [])[0]; return r ? fmt(r, searchedAs) : null; }
  const order = TV.has(type) ? ['tv_results', 'movie_results'] : ['movie_results', 'tv_results'];
  for (const k of order) { const r = (json[k] || [])[0]; if (r) return fmt(r, k === 'tv_results' ? 'tv' : 'movie'); }
  return null;
}

// Shorten a description to about `max` characters, ending on a sentence when there is one.
export function trimText(text, max = 450) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return end > max * 0.5 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '') + '...';
}
