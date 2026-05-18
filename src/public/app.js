'use strict';

const api = async (method, path, body) => {
  const res = await fetch(path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
};

const $ = (sel, root = document) => root.querySelector(sel);
const el = (tag, attrs = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'on') for (const [evt, fn] of Object.entries(v)) node.addEventListener(evt, fn);
    else if (v === true) node.setAttribute(k, '');
    else if (v !== false && v != null) node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
};

const state = { printers: [], selectedId: null };

async function refreshHealth() {
  const badge = $('#health');
  try {
    await api('GET', '/api/health');
    badge.textContent = 'API: ok';
    badge.className = 'badge ok';
  } catch {
    badge.textContent = 'API: down';
    badge.className = 'badge bad';
  }
}

async function refreshPrinters() {
  state.printers = await api('GET', '/api/printers');
  renderPrinterList();
  if (state.selectedId && !state.printers.find((p) => p.id === state.selectedId)) {
    state.selectedId = null;
  }
  renderDetail();
}

function renderPrinterList() {
  const list = $('#printer-list');
  list.replaceChildren(
    ...state.printers.map((p) =>
      el('li', {
        class: p.id === state.selectedId ? 'selected' : '',
        on: { click: () => { state.selectedId = p.id; renderPrinterList(); renderDetail(); } },
      },
        el('div', {},
          el('div', {}, p.name),
          el('div', { class: 'meta' }, [p.model, p.location].filter(Boolean).join(' - ') || '-'),
        ),
        el('span', { class: `status-${p.status}` }, p.status),
      ),
    ),
  );
  if (state.printers.length === 0) {
    list.appendChild(el('li', { class: 'meta' }, 'No printers yet. Click "+ Add" to create one.'));
  }
}

function bar(label, level) {
  const pct = Math.max(0, Math.min(100, level ?? 0));
  return el('div', { class: `bar ${pct < 20 ? 'low' : ''}` },
    el('span', {}, label),
    el('div', { class: 'track' }, el('div', { class: 'fill', style: `width:${pct}%` })),
    el('span', {}, `${pct}%`),
  );
}

async function renderDetail() {
  const panel = $('#detail');
  if (!state.selectedId) {
    panel.replaceChildren(el('p', { class: 'empty' }, 'Select a printer to see details.'));
    return;
  }
  const p = state.printers.find((x) => x.id === state.selectedId);
  if (!p) return;

  let jobs = [];
  try { jobs = await api('GET', `/api/jobs?printerId=${p.id}`); } catch { /* ignore */ }

  const tonerInput = el('input', { type: 'number', min: 0, max: 100, value: p.toner_level ?? 100, style: 'width:70px' });
  const paperInput = el('input', { type: 'number', min: 0, max: 100, value: p.paper_level ?? 100, style: 'width:70px' });
  const supplyErr = el('div', { class: 'error' });

  const docInput = el('input', { name: 'document_name', placeholder: 'Document name *', required: true });
  const ownerInput = el('input', { name: 'owner', placeholder: 'Owner *', required: true });
  const jobErr = el('div', { class: 'error' });

  panel.replaceChildren(
    el('div', { class: 'panel-header' },
      el('h2', {}, p.name),
      el('button', {
        class: 'danger',
        on: { click: async () => {
          if (!confirm(`Delete printer "${p.name}"?`)) return;
          await api('DELETE', `/api/printers/${p.id}`);
          state.selectedId = null;
          await refreshPrinters();
        } },
      }, 'Delete'),
    ),
    el('div', { class: 'meta' }, [
      p.model && `Model: ${p.model}`,
      p.location && `Location: ${p.location}`,
      p.ip_address && `IP: ${p.ip_address}`,
      `Status: ${p.status}`,
    ].filter(Boolean).join(' | ')),

    el('h2', { style: 'margin-top:1rem' }, 'Supplies'),
    el('div', { class: 'bars' }, bar('Toner', p.toner_level), bar('Paper', p.paper_level)),
    el('div', { class: 'row' },
      el('label', {}, 'Toner ', tonerInput),
      el('label', {}, 'Paper ', paperInput),
      el('button', {
        class: 'primary',
        on: { click: async () => {
          supplyErr.textContent = '';
          try {
            await api('PATCH', `/api/supplies/${p.id}`, {
              toner_level: Number(tonerInput.value),
              paper_level: Number(paperInput.value),
            });
            await refreshPrinters();
          } catch (e) { supplyErr.textContent = e.message; }
        } },
      }, 'Save supplies'),
    ),
    supplyErr,

    el('h2', { style: 'margin-top:1rem' }, 'Jobs'),
    el('form', {
      on: { submit: async (e) => {
        e.preventDefault();
        jobErr.textContent = '';
        try {
          await api('POST', '/api/jobs', {
            printer_id: p.id,
            document_name: docInput.value.trim(),
            owner: ownerInput.value.trim(),
          });
          docInput.value = ''; ownerInput.value = '';
          await renderDetail();
        } catch (err) { jobErr.textContent = err.message; }
      } },
    },
      docInput, ownerInput,
      el('button', { type: 'submit', class: 'primary' }, 'Add job'),
    ),
    jobErr,

    jobs.length === 0
      ? el('p', { class: 'empty' }, 'No jobs for this printer.')
      : el('table', {},
          el('thead', {}, el('tr', {},
            el('th', {}, '#'),
            el('th', {}, 'Document'),
            el('th', {}, 'Owner'),
            el('th', {}, 'Status'),
            el('th', {}, 'Created'),
            el('th', {}, ''),
          )),
          el('tbody', {}, ...jobs.map((j) => el('tr', {},
            el('td', {}, String(j.id)),
            el('td', {}, j.document_name),
            el('td', {}, j.owner),
            el('td', {}, jobStatusSelect(j)),
            el('td', { class: 'meta' }, j.created_at),
            el('td', {}, el('button', {
              class: 'danger',
              on: { click: async () => { await api('DELETE', `/api/jobs/${j.id}`); await renderDetail(); } },
            }, 'X')),
          ))),
        ),
  );
}

function jobStatusSelect(job) {
  const sel = el('select', {},
    ...['queued', 'printing', 'completed', 'failed'].map((s) =>
      el('option', { value: s, ...(s === job.status ? { selected: true } : {}) }, s),
    ),
  );
  sel.addEventListener('change', async () => {
    try {
      await api('PATCH', `/api/jobs/${job.id}`, { status: sel.value });
      await renderDetail();
    } catch (e) { alert(e.message); }
  });
  return sel;
}

document.addEventListener('DOMContentLoaded', () => {
  $('#toggle-add').addEventListener('click', () => {
    const f = $('#add-form');
    f.hidden = !f.hidden;
  });

  $('#add-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const body = Object.fromEntries(fd.entries());
    for (const k of Object.keys(body)) if (body[k] === '') delete body[k];
    try {
      const created = await api('POST', '/api/printers', body);
      e.target.reset();
      e.target.hidden = true;
      state.selectedId = created.id;
      await refreshPrinters();
    } catch (err) {
      alert(err.message);
    }
  });

  refreshHealth();
  refreshPrinters().catch((e) => alert(e.message));
});
