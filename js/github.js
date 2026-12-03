// Read-only access to the private data repo through the GitHub API.
// The token is entered by the owner on this device, kept in localStorage, and only ever sent to api.github.com.
import { CONFIG } from './config.js';

const API = 'https://api.github.com';
const TOKEN_KEY = 'ml.token';
const CACHE_KEY = 'ml.cache.v1';

export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
}
export function setToken(t) {
  try { localStorage.setItem(TOKEN_KEY, t.trim()); } catch { /* storage unavailable */ }
}
export function clearToken() {
  try { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(CACHE_KEY); } catch { /* ignore */ }
}

function headers(accept) {
  return {
    Authorization: 'Bearer ' + getToken(),
    Accept: accept || 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
}

export function loadCache() {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    return c && c.files ? c : null;
  } catch { return null; }
}
function saveCache(c) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); return true; } catch { return false; }
}

async function gh(path, accept) {
  const res = await fetch(API + path, { headers: headers(accept) });
  if (res.status === 401) throw Object.assign(new Error('Token rejected (expired or wrong)'), { code: 'auth' });
  if (res.status === 403 || res.status === 429) throw Object.assign(new Error('GitHub rate limit or permission problem'), { code: 'limit' });
  if (res.status === 404) throw Object.assign(new Error('Repo or file not found (check token scope)'), { code: 'notfound' });
  if (!res.ok) throw new Error('GitHub error ' + res.status);
  return res;
}

// Pulls the tree, then downloads only files whose blob sha changed since the last sync.
// Returns { files: {path: {sha, text}}, syncedAt, downloaded, saved }.
export async function sync() {
  const { owner, repo, branch, dataDir } = CONFIG;
  const treeRes = await gh(`/repos/${owner}/${repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
  const tree = await treeRes.json();
  if (tree.truncated) throw new Error('Repo tree too large for one request');
  const re = new RegExp('^' + dataDir + '/[^/]+\\.txt$');
  const wanted = tree.tree.filter((e) => e.type === 'blob' && (re.test(e.path) || CONFIG.extraFiles.includes(e.path)));

  const old = (loadCache() || { files: {} }).files;
  const files = {};
  let downloaded = 0;
  for (const e of wanted) {
    if (old[e.path] && old[e.path].sha === e.sha) {
      files[e.path] = old[e.path];
      continue;
    }
    const r = await gh(`/repos/${owner}/${repo}/git/blobs/${e.sha}`, 'application/vnd.github.raw+json');
    files[e.path] = { sha: e.sha, text: await r.text() };
    downloaded++;
  }
  const cache = { files, syncedAt: new Date().toISOString(), treeSha: tree.sha };
  const saved = saveCache(cache);
  return { ...cache, downloaded, saved };
}

// ---- Writing (stage 4). Needs a token with Contents: Read and write on the data repo. ----

function b64decode(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
function b64encode(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// Fresh copy of one file straight from GitHub (never the cache), with the sha needed to write it back.
export async function readFile(path) {
  const { owner, repo, branch } = CONFIG;
  const res = await gh(`/repos/${owner}/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`);
  const j = await res.json();
  return { sha: j.sha, text: b64decode(j.content) };
}

// One commit that replaces one file. Throws code 'conflict' if the file changed since `sha`, 'nowrite' if the token cannot write.
export async function writeFile(path, text, sha, message) {
  const { owner, repo, branch } = CONFIG;
  const res = await fetch(`${API}/repos/${owner}/${repo}/contents/${path}`, {
    method: 'PUT',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, content: b64encode(text), sha, branch }),
  });
  if (res.status === 401) throw Object.assign(new Error('Token rejected (expired or wrong)'), { code: 'auth' });
  if (res.status === 403 || res.status === 404) throw Object.assign(new Error('This token can read but not write. Make a token with Contents set to Read and write on the media-library repo, then use Forget token and paste it.'), { code: 'nowrite' });
  if (res.status === 409 || res.status === 422) throw Object.assign(new Error('The file changed while saving'), { code: 'conflict' });
  if (!res.ok) throw new Error('GitHub error ' + res.status);
  const j = await res.json();
  return { sha: j.content.sha };
}

export function updateCachedFile(path, sha, text) {
  const cache = loadCache() || { files: {} };
  cache.files[path] = { sha, text };
  saveCache(cache);
  return cache;
}
