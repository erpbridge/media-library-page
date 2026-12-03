import { el } from './dom.js';

// One result row: title on top, small grey line below. `meta` overrides the default "Type · Status · Detail" line.
export function rowItem(r, meta, ctx) {
  const text = meta !== undefined ? meta
    : r.type + ' · ' + r.status + (r.detail ? ' · ' + (r.detail.length > 120 ? r.detail.slice(0, 120) + '...' : r.detail) : '');
  const li = el('li', { class: 'row' }, el('span', { class: 'title' }, r.title), el('span', { class: 'meta' }, text));
  if (ctx && ctx.editRow) li.append(el('button', { class: 'link small', onclick: () => ctx.editRow(r, li) }, 'Change'));
  return li;
}
