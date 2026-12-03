// Row editor UI (stage 4a): change one row's status, saved as one commit to the data repo.
import { el } from './dom.js';
import { canEdit, planChange, applyToFile, commitMessage, EDITABLE, FINITE, ONGOING } from './edit.js';
import { readFile, writeFile } from './github.js';
import { CONFIG } from './config.js';

async function save(row, plan) {
  const path = CONFIG.dataDir + '/' + row.file + '.txt';
  for (let attempt = 0; attempt < 2; attempt++) {
    const { sha, text } = await readFile(path); // always fresh, never the cache
    const res = applyToFile(text, row, plan);
    if (res.error) throw new Error(res.error);
    try {
      const out = await writeFile(path, res.text, sha, commitMessage(row, plan));
      return { path, sha: out.sha, text: res.text };
    } catch (e) {
      if (e.code === 'conflict' && attempt === 0) continue; // someone else committed; re-read and re-check once
      throw e;
    }
  }
  throw new Error('Could not save after retrying');
}

export function openEditor(row, host, ctx) {
  const old = host.querySelector(':scope > .edit');
  if (old) { old.remove(); return; }
  const panel = el('div', { class: 'edit' });
  host.append(panel);
  const can = canEdit(row);
  if (!can.ok) { panel.append(el('p', { class: 'warn' }, can.why)); return; }

  const select = el('select', {}, [el('option', { value: '' }, 'Change status to...'), ...EDITABLE.map((s) => el('option', { value: s }, s))]);
  const label = el('label', { class: 'muted' }, '');
  const note = el('input', { type: 'text', autocomplete: 'off', spellcheck: 'false', value: row.detail });
  const review = el('div', {});
  const msg = el('p', { class: 'warn' }, '');

  function syncNote() {
    const st = select.value;
    const show = (st === 'In Progress' && !ONGOING.has(row.type)) || st === 'Blocked' || st === 'Dropped';
    label.textContent = st === 'In Progress' ? (FINITE.has(row.type) ? 'Position (for example "Season 2 Episode 1")' : 'Note (optional)') : 'Reason (optional)';
    label.hidden = note.hidden = !show;
    if (st === 'In Progress' && FINITE.has(row.type) && !note.value) note.value = 'Position unknown';
    review.replaceChildren(); msg.textContent = '';
  }
  select.addEventListener('change', syncNote);
  syncNote();

  const go = el('button', { class: 'primary', onclick: () => {
    const plan = planChange(row, select.value, note.hidden ? '' : note.value);
    review.replaceChildren(); msg.textContent = '';
    if (!plan.ok) { msg.textContent = plan.error; return; }
    const ack = plan.needsAck ? el('input', { type: 'checkbox' }) : null;
    const confirm = el('button', { class: 'primary', onclick: async () => {
      if (ack && !ack.checked) { msg.textContent = 'Tick the box to confirm.'; return; }
      confirm.disabled = true; msg.textContent = 'Saving...';
      try {
        const r = await save(row, plan);
        ctx.updateFile(r.path, r.sha, r.text);
        ctx.say('Saved: ' + row.title + ' is now ' + plan.status, 'ok');
      } catch (e) {
        confirm.disabled = false;
        if (e.code === 'auth') ctx.say(e.message, 'warn');
        msg.textContent = e.message;
      }
    } }, 'Save to library');
    review.append(
      el('p', {}, el('b', {}, row.title), ' · ' + row.status + ' → ' + plan.status + (plan.detail ? ' · ' + plan.detail : '')),
      el('p', { class: 'muted' }, 'One row changes in place. Nothing else moves. It is saved as one commit to your library.'),
      plan.warnings.map((w) => el('p', { class: 'warn' }, w)),
      ack ? el('p', {}, ack, ' I confirm') : null,
      confirm);
  } }, 'Review change');

  panel.append(select, label, note, el('p', {}, go), review, msg);
}
