'use strict';

// ---------------------------------------------------------------------------
// Backend client. Two implementations share the same shape:
//   client.request(method, path, body) -> Promise<json | null>
//   client.isLocal: boolean
// At startup we probe /api/health. If a real backend answers, use the remote
// client; otherwise, dynamically import the localStorage-backed stand-in so
// the same UI works on a static host like GitHub Pages.
// ---------------------------------------------------------------------------

const remoteClient = {
  isLocal: false,
  async request(method, path, body) {
    const res = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (res.status === 204) return null;
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  },
};

async function detectClient() {
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json().catch(() => null);
      if (data && data.status === 'ok' && data.mode !== 'local') return remoteClient;
    }
  } catch { /* fall through to local */ }
  const mod = await import('./local-backend.js');
  return mod.createLocalClient();
}

let client = null;
const api = (method, path, body) => client.request(method, path, body);

// ---------------------------------------------------------------------------
// DOM helpers
// ---------------------------------------------------------------------------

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

const toast = (msg, kind = 'info') => {
  const root = $('#toasts');
  const t = el('div', { class: `toast ${kind}` }, msg);
  root.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 250); }, 3200);
};

const fmtDate = (s) => {
  if (!s) return '-';
  const iso = s.includes('T') ? s : s.replace(' ', 'T') + 'Z';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return s;
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return d.toLocaleDateString();
};

const isLow = (level) => typeof level === 'number' && level < 20;

// ---------------------------------------------------------------------------
// State + rendering
// ---------------------------------------------------------------------------

const state = { printers: [], selectedId: null };

async function refreshHealth() {
  const badge = $('#health');
  try {
    const h = await api('GET', '/api/health');
    if (h.mode === 'local') {
      badge.textContent = 'Demo mode';
      badge.className = 'badge';
    } else {
      badge.textContent = `API: ok (v${h.version || '?'})`;
      badge.className = 'badge ok';
    }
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
  const summary = $('#summary');

  const total = state.printers.length;
  const online = state.printers.filter((p) => p.status === 'online').length;
  const lowSupply = state.printers.filter((p) => isLow(p.toner_level) || isLow(p.paper_level)).length;
  summary.replaceChildren(
    el('span', {}, `${total} printer${total === 1 ? '' : 's'}`),
    el('span', { class: 'sep' }, '|'),
    el('span', { class: online === total ? 'ok' : 'warn' }, `${online} online`),
    el('span', { class: 'sep' }, '|'),
    el('span', { class: lowSupply ? 'bad' : '' }, `${lowSupply} low`),
  );

  list.replaceChildren(
    ...state.printers.map((p) =>
      el('li', {
        class: p.id === state.selectedId ? 'selected' : '',
        on: { click: () => { state.selectedId = p.id; renderPrinterList(); renderDetail(); } },
      },
        el('div', {},
          el('div', { class: 'name' },
            p.name,
            (isLow(p.toner_level) || isLow(p.paper_level))
              ? el('span', { class: 'pill bad', title: 'Low supply' }, 'LOW')
              : null,
          ),
          el('div', { class: 'meta' }, [p.model, p.location].filter(Boolean).join(' - ') || '-'),
        ),
        el('span', { class: `status-${p.status}` }, p.status),
      ),
    ),
  );
  if (state.printers.length === 0) {
    list.appendChild(el('li', { class: 'meta empty-row' }, 'No printers yet. Click "+ Add" to create one.'));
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

  const tonerInput = el('input', { type: 'number', min: 0, max: 100, value: p.toner_level ?? 100, style: 'width:80px' });
  const paperInput = el('input', { type: 'number', min: 0, max: 100, value: p.paper_level ?? 100, style: 'width:80px' });

  const docInput = el('input', { name: 'document_name', placeholder: 'Document name *', required: true });
  const ownerInput = el('input', { name: 'owner', placeholder: 'Owner *', required: true });

  panel.replaceChildren(
    el('div', { class: 'panel-header' },
      el('div', {},
        el('h2', {}, p.name),
        el('div', { class: 'meta' }, [
          p.model && `Model: ${p.model}`,
          p.location && `Location: ${p.location}`,
          p.ip_address && `IP: ${p.ip_address}`,
          `Status: ${p.status}`,
        ].filter(Boolean).join(' | ')),
      ),
      el('button', {
        class: 'danger',
        on: { click: async () => {
          if (!confirm(`Delete printer "${p.name}"? Jobs and supplies will be removed.`)) return;
          try {
            await api('DELETE', `/api/printers/${p.id}`);
            state.selectedId = null;
            await refreshPrinters();
            toast(`Deleted "${p.name}"`, 'info');
          } catch (e) { toast(e.message, 'error'); }
        } },
      }, 'Delete printer'),
    ),

    el('h3', {}, 'Supplies'),
    el('div', { class: 'bars' }, bar('Toner', p.toner_level), bar('Paper', p.paper_level)),
    el('div', { class: 'meta' }, `Last updated ${fmtDate(p.supplies_updated_at)}`),
    el('div', { class: 'row' },
      el('label', {}, 'Toner ', tonerInput),
      el('label', {}, 'Paper ', paperInput),
      el('button', {
        class: 'primary',
        on: { click: async () => {
          try {
            await api('PATCH', `/api/supplies/${p.id}`, {
              toner_level: Number(tonerInput.value),
              paper_level: Number(paperInput.value),
            });
            await refreshPrinters();
            toast('Supplies updated', 'success');
          } catch (e) { toast(e.message, 'error'); }
        } },
      }, 'Save supplies'),
    ),

    el('h3', {}, 'Jobs'),
    el('form', { class: 'inline-form',
      on: { submit: async (e) => {
        e.preventDefault();
        try {
          await api('POST', '/api/jobs', {
            printer_id: p.id,
            document_name: docInput.value.trim(),
            owner: ownerInput.value.trim(),
          });
          docInput.value = ''; ownerInput.value = '';
          await renderDetail();
          toast('Job queued', 'success');
        } catch (err) { toast(err.message, 'error'); }
      } },
    },
      docInput, ownerInput,
      el('button', { type: 'submit', class: 'primary' }, 'Add job'),
    ),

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
            el('td', { class: 'meta' }, `#${j.id}`),
            el('td', {}, j.document_name),
            el('td', {}, j.owner),
            el('td', {}, jobStatusSelect(j)),
            el('td', { class: 'meta', title: j.created_at }, fmtDate(j.created_at)),
            el('td', {}, el('button', {
              class: 'danger small',
              title: 'Delete job',
              on: { click: async () => {
                try {
                  await api('DELETE', `/api/jobs/${j.id}`);
                  await renderDetail();
                  toast('Job deleted', 'info');
                } catch (e) { toast(e.message, 'error'); }
              } },
            }, '×')),
          ))),
        ),
  );
}

function jobStatusSelect(job) {
  const sel = el('select', { class: `status-${job.status}` },
    ...['queued', 'printing', 'completed', 'failed'].map((s) =>
      el('option', { value: s, ...(s === job.status ? { selected: true } : {}) }, s),
    ),
  );
  sel.addEventListener('change', async () => {
    try {
      await api('PATCH', `/api/jobs/${job.id}`, { status: sel.value });
      await renderDetail();
      toast(`Job marked ${sel.value}`, 'success');
    } catch (e) { toast(e.message, 'error'); }
  });
  return sel;
}

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------

document.addEventListener('DOMContentLoaded', async () => {
  client = await detectClient();

  if (client.isLocal) {
    const banner = $('#demo-banner');
    if (banner) banner.hidden = false;
    const reset = $('#demo-reset');
    if (reset) reset.addEventListener('click', async () => {
      if (!confirm('Reset all demo data? This will restore the seed printers and jobs.')) return;
      client.reset();
      state.selectedId = null;
      await refreshPrinters();
      toast('Demo data reset', 'info');
    });
  }

  $('#toggle-add').addEventListener('click', () => {
    const f = $('#add-form');
    f.hidden = !f.hidden;
    if (!f.hidden) f.querySelector('input[name="name"]').focus();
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
      toast(`Added "${created.name}"`, 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  $('#refresh').addEventListener('click', async () => {
    await Promise.all([refreshHealth(), refreshPrinters()]);
  });

  refreshHealth();
  refreshPrinters().catch((e) => toast(e.message, 'error'));
  if (!client.isLocal) setInterval(refreshHealth, 30_000);
});
