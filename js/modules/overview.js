import { el } from '../dom.js';
import { countBy } from '../library.js';

function list(counts) {
  const items = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  return el('ul', { class: 'plain' }, items.map(([k, v]) => el('li', {}, el('span', {}, k), el('b', {}, String(v)))));
}

export default {
  id: 'overview',
  title: 'Overview',
  render(container, ctx) {
    const lib = ctx.library;
    container.append(
      el('h2', {}, lib.rows.length + ' rows in ' + Object.keys(lib.byFile).length + ' files'),
      el('p', { class: 'muted' }, lib.syncedAt ? 'Last synced ' + new Date(lib.syncedAt).toLocaleString() : 'Never synced'),
      el('h3', {}, 'By status'), list(countBy(lib.rows, 'status')),
      el('h3', {}, 'By media type'), list(countBy(lib.rows, 'type')),
      el('h3', {}, 'By file'), list(lib.byFile),
      lib.problems.length
        ? el('p', { class: 'warn' }, lib.problems.length + ' row(s) did not parse. First: ' + lib.problems[0].file + ' line ' + lib.problems[0].line + ' (' + lib.problems[0].issue + ')')
        : el('p', { class: 'muted' }, 'All rows parsed cleanly.'),
    );
  },
};
