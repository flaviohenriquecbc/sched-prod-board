import { fetchIncidents, ack } from './api.js';

const list = document.querySelector('[data-testid="incident-list"]');
const board = document.querySelector('[data-testid="board"]');
const loader = document.querySelector('[data-testid="loader"]');
const empty = document.querySelector('[data-testid="empty"]');
const status = document.querySelector('.status');
const panel = document.querySelector('[data-testid="incident-panel"]');
const panelAck = document.querySelector('[data-testid="panel-ack"]');
const panelNote = panel.querySelector('.panel-note');

const REFRESH_MS = 2000;
const incidents = new Map();
const rows = new Map();
const acked = new Set();
let selectedId = null;

const timeFmt = new Intl.DateTimeFormat(undefined, {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZoneName: 'short',
});

function ackedMark() {
  const mark = document.createElement('span');
  mark.dataset.testid = 'acked';
  mark.className = 'acked';
  mark.textContent = 'Acked';
  return mark;
}

function markRowAcked(id) {
  const action = rows.get(id)?.querySelector('.action');
  if (action && !action.firstChild) action.append(ackedMark());
}

function showPanel() {
  const i = incidents.get(selectedId);
  panel.hidden = !i;
  for (const [id, row] of rows) row.classList.toggle('selected', id === selectedId);
  if (!i) return;
  panel.dataset.id = i.id;
  panel.querySelector('.panel-id').textContent = i.id;
  panel.querySelector('.panel-sev').textContent = i.severity;
  panel.querySelector('.panel-what').textContent = `${i.service} · ${i.region} · ${i.summary}`;
  panel.querySelector('.panel-time').textContent = timeFmt.format(new Date(i.openedAt));
  const done = acked.has(i.id);
  panelAck.disabled = done;
  panelAck.textContent = done ? 'Acked' : `Ack ${i.id}`;
}

function select(id) {
  selectedId = id;
  panelNote.textContent = '';
  showPanel();
}

function makeRow(i) {
  const li = document.createElement('li');
  li.dataset.testid = 'incident-row';
  li.dataset.id = i.id;
  li.className = `row ${i.severity}`;
  li.tabIndex = 0;
  li.setAttribute('role', 'button');
  li.setAttribute('aria-label', `Open incident ${i.id}`);

  const id = document.createElement('span');
  id.className = 'id';
  id.textContent = i.id;

  const sev = document.createElement('span');
  sev.className = 'sev';
  sev.textContent = i.severity;

  const what = document.createElement('span');
  what.className = 'what';
  what.textContent = `${i.service} · ${i.region} · ${i.summary}`;

  const time = document.createElement('time');
  time.dateTime = i.openedAt;
  time.textContent = timeFmt.format(new Date(i.openedAt));

  const action = document.createElement('span');
  action.className = 'action';

  li.addEventListener('click', () => select(i.id));
  li.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      select(i.id);
    }
  });

  li.append(id, sev, what, time, action);
  return li;
}

panelAck.addEventListener('click', async () => {
  const id = selectedId;
  if (!id || acked.has(id)) return;
  panelAck.disabled = true;
  try {
    await ack(id);
    acked.add(id);
    markRowAcked(id);
  } catch (err) {
    console.error(err);
    panelNote.textContent = `Ack failed for ${id}: ${err.message}`;
  }
  if (selectedId === id) showPanel();
});

panel.querySelector('.panel-close').addEventListener('click', () => select(null));

function render() {
  const sorted = [...incidents.values()].sort(
    (a, b) => new Date(b.openedAt) - new Date(a.openedAt),
  );
  // Only new rows are inserted; existing rows are never detached, so the row under the pointer stays put.
  for (let k = sorted.length - 1; k >= 0; k--) {
    const i = sorted[k];
    if (rows.has(i.id)) continue;
    const row = makeRow(i);
    rows.set(i.id, row);
    if (acked.has(i.id)) markRowAcked(i.id);
    const next = k + 1 < sorted.length ? rows.get(sorted[k + 1].id) : null;
    list.insertBefore(row, next);
  }
  empty.hidden = sorted.length > 0;
  showPanel();
}

async function refresh() {
  try {
    const page = await fetchIncidents();
    for (const i of page.incidents) incidents.set(i.id, i);
    loader.remove();
    render();
    status.textContent = '';
  } catch (err) {
    console.error(err);
    status.textContent = `Could not refresh: ${err.message}`;
  }
}

board.setAttribute('aria-busy', 'true');
await refresh();
board.removeAttribute('aria-busy');
setInterval(refresh, REFRESH_MS);
