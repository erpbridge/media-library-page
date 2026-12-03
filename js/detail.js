// Detail panel under a row: status, bigger cover, short description with a source link, and the Change button.
import { el } from './dom.js';
import { thumbUrl } from './thumbs.js';
import { describe } from './describe.js';
import { snoozeOf, revisitDate, localToday } from './status.js';

function statusLine(row) {
  const parts = [row.status];
  if (row.status === 'Snoozed') {
    const sn = snoozeOf(row, localToday());
    const rd = revisitDate(sn);
    parts.push(rd ? 'revisit ' + rd : 'no revisit date');
    if (sn.count) parts.push('snoozed ' + sn.count + 'x');
  } else if (row.detail) parts.push(row.detail);
  return parts.join(' · ');
}

export function openDetail(row, host, ctx) {
  const old = host.querySelector(':scope > .detail');
  if (old) { old.remove(); return; }
  const panel = el('div', { class: 'detail' });
  host.append(panel);

  const img = thumbUrl(row);
  const facts = el('div', { class: 'facts' },
    el('p', { class: 'status' }, statusLine(row)),
    el('p', { class: 'muted' }, row.type + (row.ids && row.ids.Author ? ' · ' + row.ids.Author : '')));
  const desc = el('p', { class: 'desc muted' }, 'Looking up a description...');
  const src = el('p', { class: 'small' });
  facts.append(desc, src);
  if (ctx && ctx.editRow) facts.append(el('button', { class: 'link small', onclick: () => ctx.editRow(row, host) }, 'Change status'));
  if (img) panel.append(el('img', { class: 'big', src: img, alt: '', width: '120', decoding: 'async', referrerpolicy: 'no-referrer' }));
  panel.append(facts);

  describe(row).then((d) => {
    if (!d) { desc.textContent = 'No description found for this title.'; return; }
    desc.textContent = d.text;
    desc.className = 'desc';
    src.append('Source: ', el('a', { href: d.url, target: '_blank', rel: 'noopener noreferrer' }, d.source));
  }).catch(() => { desc.textContent = 'Could not look up a description (offline or blocked).'; });
}
