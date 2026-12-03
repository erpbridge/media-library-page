import { el } from '../dom.js';
import { filterRows, sortByTitle, yearOf, decadeOf } from '../search.js';
import { snoozeOf, revisitDate, isDue, localToday, pick } from '../status.js';
import { rowItem } from '../ui.js';
import { thumb } from '../thumbs.js';

const PAGE = 100;
// State survives tab switches and syncs.
const s = { view: 'queue', type: '', decade: '', shown: PAGE, picked: null };

const mod = {
  id: 'status',
  title: 'Status',
  render(container, ctx) {
    const rows = ctx.library.rows;
    const body = el('div', {});
    const views = [['queue', 'Queue'], ['progress', 'In progress'], ['snoozed', 'Snoozed']];
    const bar = el('div', { class: 'seg' }, views.map(([id, label]) =>
      el('button', { class: 'tab' + (s.view === id ? ' on' : ''), onclick: () => { s.view = id; s.type = ''; s.decade = ''; s.shown = PAGE; s.picked = null; container.replaceChildren(); mod.render(container, ctx); } }, label)));
    container.append(bar, body);

    function typeAndDecadeFilters(pool, onChange) {
      const types = [...new Set(pool.map((r) => r.type))].sort();
      const decades = [...new Set(pool.map((r) => decadeOf(yearOf(r.title))).filter((d) => d !== null))].sort((a, b) => a - b);
      const mk = (key, first, opts) => {
        const sel = el('select', {}, [el('option', { value: '' }, first), ...opts]);
        sel.value = s[key];
        sel.addEventListener('change', () => { s[key] = sel.value; s.shown = PAGE; s.picked = null; onChange(); });
        return sel;
      };
      return el('div', { class: 'filters' },
        mk('type', 'Any type', types.map((t) => el('option', { value: t }, t))),
        mk('decade', 'Any decade', decades.map((d) => el('option', { value: String(d) }, d + 's'))));
    }

    function pagedList(found, metaFn) {
      const list = el('ul', { class: 'plain results' }, found.slice(0, s.shown).map((r) => rowItem(r, metaFn ? metaFn(r) : undefined, ctx)));
      const more = found.length > s.shown
        ? el('p', {}, el('button', { class: 'primary', onclick: () => { s.shown += PAGE; draw(); } }, 'Show ' + Math.min(PAGE, found.length - s.shown) + ' more'))
        : null;
      return [el('p', { class: 'muted' }, found.length ? 'Showing ' + Math.min(s.shown, found.length) + ' of ' + found.length : 'Nothing here.'), list, more];
    }

    function draw() {
      body.replaceChildren();
      if (s.view === 'queue') {
        const pool = rows.filter((r) => r.status === 'Queue');
        const found = sortByTitle(filterRows(pool, { type: s.type, decade: s.decade }));
        const card = el('div', { class: 'card' });
        const showPick = () => {
          card.replaceChildren(...(s.picked
            ? [thumb(s.picked), el('div', {}, el('b', {}, s.picked.title), el('div', { class: 'muted' }, s.picked.type + (s.picked.detail ? ' · ' + s.picked.detail : '')))]
            : [el('span', { class: 'muted' }, 'Tap the button for a random pick from the list below.')]));
        };
        showPick();
        body.append(
          typeAndDecadeFilters(pool, draw),
          el('p', {}, el('button', { class: 'primary', onclick: () => { s.picked = pick(found); showPick(); } }, 'Pick one for me')),
          card, ...pagedList(found));
      } else if (s.view === 'progress') {
        const pool = rows.filter((r) => r.status === 'In Progress');
        const found = sortByTitle(filterRows(pool, { type: s.type, decade: s.decade }));
        body.append(typeAndDecadeFilters(pool, draw), ...pagedList(found, (r) => r.type + (r.detail ? ' · ' + r.detail : ' · ongoing')));
      } else {
        const today = localToday();
        const items = rows.filter((r) => r.status === 'Snoozed').map((r) => ({ r, sn: snoozeOf(r, today) }));
        items.sort((a, b) => (revisitDate(a.sn) || '9999') < (revisitDate(b.sn) || '9999') ? -1 : 1);
        const due = items.filter((x) => isDue(x.sn, today)).length;
        const wq = items.filter((x) => x.sn.wasQueue && isDue(x.sn, today)).length;
        const bad = items.filter((x) => x.sn.problems.length).length;
        body.append(
          el('p', {}, items.length + ' snoozed. ' + due + ' past their revisit date (today is ' + today + '). ' + wq + ' of those carry "Was Queue" and return to the queue at the monthly check; the rest simply become eligible for suggestions again.'),
          bad ? el('p', { class: 'warn' }, bad + ' row(s) have snooze details that look wrong; marked with "check".') : null,
          el('ul', { class: 'plain results' }, items.map(({ r, sn }) => {
            const rd = revisitDate(sn);
            const label = (rd ? (isDue(sn, today) ? 'due since ' + rd : 'revisit ' + rd) : 'no revisit date')
              + (sn.count ? ' · snoozed ' + sn.count + 'x' : '') + (sn.wasQueue ? ' · was queue' : '')
              + (sn.problems.length ? ' · check: ' + sn.problems[0] : '');
            return rowItem(r, r.type + ' · ' + label);
          })));
      }
    }
    draw();
  },
};
export default mod;
