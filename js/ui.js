import { el } from './dom.js';

// One result row: title on top, small grey line below. `meta` overrides the default "Type · Status · Detail" line.
export function rowItem(r, meta) {
  const text = meta !== undefined ? meta
    : r.type + ' · ' + r.status + (r.detail ? ' · ' + (r.detail.length > 120 ? r.detail.slice(0, 120) + '...' : r.detail) : '');
  return el('li', { class: 'row' }, el('span', { class: 'title' }, r.title), el('span', { class: 'meta' }, text));
}
