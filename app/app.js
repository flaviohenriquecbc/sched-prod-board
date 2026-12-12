import { fetchIncidents, ack } from './api.js';

const list = document.querySelector('[data-testid="incident-list"]');
const board = document.querySelector('[data-testid="board"]');
const loader = document.querySelector('[data-testid="loader"]');
const empty = document.querySelector('[data-testid="empty"]');
const status = document.querySelector('.status');

const REFRESH_MS = 2000;
const incidents = new Map();
const rows = new Map();

const timeFmt = new Intl.DateTimeFormat(undefined, {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZoneName: 'short',
});

function makeRow(i) {
  const li = document.createElement('li');
  li.dataset.testid = 'incident-row';
  li.dataset.id = i.id;
  li.className = `row ${i.severity}`;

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
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.dataset.testid = 'ack';
  btn.textContent = 'Ack';
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    try {
      await ack(i.id);
      const mark = document.createElement('span');
      mark.dataset.testid = 'acked';
      mark.className = 'acked';
      mark.textContent = 'Acked';
      action.replaceChildren(mark);
    } catch (err) {
      console.error(err);
      btn.disabled = false;
      status.textContent = `Ack failed for ${i.id}: ${err.message}`;
    }
  });
  action.append(btn);

  li.append(id, sev, what, time, action);
  return li;
}

function render() {
  const sorted = [...incidents.values()].sort(
    (a, b) => new Date(b.openedAt) - new Date(a.openedAt),
  );
  for (const i of sorted) if (!rows.has(i.id)) rows.set(i.id, makeRow(i));
  list.replaceChildren(...sorted.map((i) => rows.get(i.id)));
  empty.hidden = sorted.length > 0;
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
