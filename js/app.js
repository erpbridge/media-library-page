// App shell: token setup, sync, tab navigation, module loading. Feature code lives in js/modules/.
import { el } from './dom.js';
import { getToken, setToken, clearToken, loadCache, sync, updateCachedFile } from './github.js';
import { openEditor } from './actions.js';
import { buildLibrary } from './library.js';
import { MODULES } from './modules/registry.js';

const main = document.getElementById('main');
const nav = document.getElementById('nav');
const status = document.getElementById('status');

const state = { library: null, modules: [], current: 0, syncing: false };

function setStatus(msg, kind) {
  status.textContent = msg || '';
  status.className = 'status ' + (kind || '');
}

async function loadModules() {
  for (const file of MODULES) {
    try {
      const m = (await import('./modules/' + file)).default;
      state.modules.push(m);
    } catch (e) {
      setStatus('Module ' + file + ' failed to load: ' + e.message, 'warn');
    }
  }
}

function drawNav() {
  nav.replaceChildren(
    ...state.modules.map((m, i) =>
      el('button', { class: 'tab' + (i === state.current ? ' on' : ''), onclick: () => { state.current = i; draw(); } }, m.title)),
    el('button', { class: 'tab', onclick: doSync }, state.syncing ? 'Syncing...' : 'Sync'),
  );
}

function draw() {
  drawNav();
  main.replaceChildren();
  if (!state.library) { main.append(el('p', { class: 'muted' }, 'No data yet.')); return; }
  const m = state.modules[state.current];
  if (!m) return;
  const box = el('section', {});
  main.append(box, el('p', {}, el('button', { class: 'link', onclick: forget }, 'Forget token on this device')));
  m.render(box, { library: state.library, resync: doSync, say: setStatus, editRow: (row, host) => openEditor(row, host, ctx()), updateFile });
}

const ctx = () => ({ say: setStatus, updateFile });

// After a successful write: put the new file text in the cache, rebuild the library, redraw.
function updateFile(path, sha, text) {
  state.library = buildLibrary(updateCachedFile(path, sha, text));
  draw();
}

function forget() {
  clearToken();
  state.library = null;
  showSetup('Token and cached data removed from this device.');
}

async function doSync() {
  if (state.syncing) return;
  state.syncing = true; drawNav();
  setStatus('Syncing...');
  try {
    const result = await sync();
    state.library = buildLibrary(result);
    setStatus(result.downloaded + ' file(s) updated' + (result.saved ? '' : ' (could not cache offline)'), result.saved ? 'ok' : 'warn');
  } catch (e) {
    if (e.code === 'auth') { state.syncing = false; showSetup(e.message + '. Enter a new token.'); return; }
    const offline = e instanceof TypeError; // fetch network failure
    setStatus(offline ? 'Offline: showing saved copy' : e.message, 'warn');
  }
  state.syncing = false;
  draw();
}

function showSetup(message) {
  nav.replaceChildren();
  const input = el('input', { type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: 'GitHub token' });
  main.replaceChildren(
    el('h2', {}, 'Connect your library'),
    el('p', {}, 'Paste your fine-grained GitHub token for the media-library repo. Contents: Read lets you browse; Contents: Read and write also lets you change a row\'s status. It stays on this device and is only sent to api.github.com.'),
    message ? el('p', { class: 'warn' }, message) : null,
    input,
    el('p', {}, el('button', { class: 'primary', onclick: () => {
      if (!input.value.trim()) return;
      setToken(input.value);
      boot();
    } }, 'Save and load')),
  );
}

async function boot() {
  if (!getToken()) { showSetup(); return; }
  if (!state.modules.length) await loadModules();
  const cached = loadCache();
  if (cached) { state.library = buildLibrary(cached); draw(); }
  await doSync();
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => { /* app still works without offline shell */ });
}
boot();
