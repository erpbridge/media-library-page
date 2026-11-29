import { el } from '../dom.js';
import { filterRows, sortByTitle, yearOf, decadeOf } from '../search.js';

const PAGE = 100;
// Filter state lives at module level so it survives tab switches and background syncs.
const f = { query: '', status: '', type: '', decade: '', shown: PAGE };

function options(values, label) {
  return [el('option', { value: '' }, label), ...values.map(([v, text]) => el('option', { value: String(v) }, text))];
}

const mod = {
  id: 'browse',
  title: 'Browse',
  render(container, ctx) {
    const rows = ctx.library.rows;
    const statuses = [...new Set(rows.map((r) => r.status))].sort();
    const types = [...new Set(rows.map((r) => r.type))].sort();
    const decades = [...new Set(rows.map((r) => decadeOf(yearOf(r.title))).filter((d) => d !== null))].sort((a, b) => a - b);

    const results = el('ul', { class: 'plain results' });
    const count = el('p', { class: 'muted' });
    const more = el('p', {});

    function update() {
      const found = sortByTitle(filterRows(rows, f));
      const slice = found.slice(0, f.shown);
      results.replaceChildren(...slice.map((r) =>
        el('li', { class: 'row' },
          el('span', { class: 'title' }, r.title),
          el('span', { class: 'meta' }, r.type + ' · ' + r.status + (r.detail ? ' · ' + (r.detail.length > 120 ? r.detail.slice(0, 120) + '...' : r.detail) : '')))));
      count.textContent = found.length === 0 ? 'No matches.' : 'Showing ' + slice.length + ' of ' + found.length;
      more.replaceChildren(found.length > slice.length
        ? el('button', { class: 'primary', onclick: () => { f.shown += PAGE; update(); } }, 'Show ' + Math.min(PAGE, found.length - slice.length) + ' more')
        : '');
    }
    const reset = () => { f.shown = PAGE; update(); };

    const search = el('input', { type: 'search', placeholder: 'Search titles and details', value: f.query, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
    search.addEventListener('input', () => { f.query = search.value; reset(); });

    function select(key, opts) {
      const s = el('select', {}, opts);
      s.value = f[key];
      s.addEventListener('change', () => { f[key] = s.value; reset(); });
      return s;
    }

    container.append(
      search,
      el('div', { class: 'filters' },
        select('status', options(statuses.map((s) => [s, s]), 'Any status')),
        select('type', options(types.map((t) => [t, t]), 'Any type')),
        select('decade', [...options(decades.map((d) => [d, d + 's']), 'Any decade'), el('option', { value: 'none' }, 'No year')])),
      el('p', {}, el('button', { class: 'link', onclick: () => { Object.assign(f, { query: '', status: '', type: '', decade: '', shown: PAGE }); container.replaceChildren(); mod.render(container, ctx); } }, 'Clear filters')),
      count, results, more);
    update();
  },
};
export default mod;
