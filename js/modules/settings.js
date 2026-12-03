import { el } from '../dom.js';
import { VERSION } from '../version.js';
import { getTmdbKey, setTmdbKey, thumbsEnabled, setThumbsEnabled, clearThumbCache } from '../thumbs.js';

export default {
  id: 'settings',
  title: 'Settings',
  render(container, ctx) {
    const on = el('input', { type: 'checkbox' });
    on.checked = thumbsEnabled();
    on.addEventListener('change', () => { setThumbsEnabled(on.checked); ctx.say('Thumbnails ' + (on.checked ? 'on' : 'off'), 'ok'); });

    const key = el('input', { type: 'password', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: getTmdbKey() ? 'TMDB key saved (paste a new one to replace)' : 'TMDB API key' });
    const note = el('p', { class: 'muted' }, '');

    container.append(
      el('p', { class: 'muted' }, 'Page version ' + VERSION),
      el('h2', {}, 'Thumbnails'),
      el('p', {}, el('label', {}, on, ' Show a poster or cover next to each row')),
      el('p', { class: 'muted' }, 'Movies and TV use TMDB when a key is saved, then fall back to Wikipedia. Comics try the Fandom wiki for their franchise first (Star Wars, Star Trek, Marvel, DC, Buffyverse and others), then Wikipedia. Books, games, podcasts and webcomics use Wikipedia. Lookups send only the title (or IMDb ID) and run for rows on screen.'),
      key,
      el('p', {}, el('button', { class: 'primary', onclick: () => {
        if (!key.value.trim()) { note.textContent = 'Paste a key first.'; return; }
        setTmdbKey(key.value); key.value = ''; key.placeholder = 'TMDB key saved (paste a new one to replace)';
        note.textContent = 'Saved on this device. Reload a list to see posters.';
      } }, 'Save TMDB key'), ' ', el('button', { class: 'link', onclick: () => { setTmdbKey(''); note.textContent = 'TMDB key removed.'; } }, 'Remove key')),
      note,
      el('p', {}, el('button', { class: 'link', onclick: () => { clearThumbCache(); note.textContent = 'Saved thumbnails cleared.'; } }, 'Clear saved thumbnails')),
      el('h3', {}, 'About'),
      el('p', { class: 'muted' }, 'This product uses the TMDB API but is not endorsed or certified by TMDB. Poster images from TMDB (themoviedb.org). Other images come from Wikipedia, Wikimedia Commons and Fandom wikis (text and images under their own licenses, mostly CC BY-SA).'));
  },
};
