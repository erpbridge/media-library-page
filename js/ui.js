import { el } from './dom.js';
import { thumb } from './thumbs.js';

// One result row: title on top, small grey line below. `meta` overrides the default "Type · Status · Detail" line.
export function rowItem(r, meta, ctx) {
  const text = meta !== undefined ? meta
    : r.type + ' · ' + r.status + (r.detail ? ' · ' + (r.detail.length > 120 ? r.detail.slice(0, 120) + '...' : r.detail) : '');
  const body = el('div', { class: 'body' }, el('span', { class: 'title' }, r.title), el('span', { class: 'meta' }, text));
  const li = el('li', { class: 'row' }, thumb(r), body);
  if (ctx && ctx.editRow) body.append(el('button', { class: 'link small', onclick: () => ctx.editRow(r, li) }, 'Change'));
  return li;
}
