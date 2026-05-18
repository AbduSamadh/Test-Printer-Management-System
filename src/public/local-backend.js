// Browser-side stand-in for the real /api backend.
// Used when no server is reachable (e.g. when hosted on GitHub Pages).
// Persists state to localStorage and mirrors the server's REST contract.

const KEY = 'pms.v1';

const VALID_PRINTER_STATUSES = new Set(['online', 'offline', 'maintenance']);
const VALID_JOB_STATUSES = new Set(['queued', 'printing', 'completed', 'failed']);
const TERMINAL_JOB_STATUSES = new Set(['completed', 'failed']);

const DEMO_PRINTERS = [
  { name: 'Lobby HP LaserJet',     model: 'LaserJet Pro M404dn',      location: 'Lobby',       ip_address: '10.0.0.21', status: 'online',      toner: 78, paper: 92 },
  { name: 'Finance Brother',       model: 'Brother HL-L2350DW',       location: 'Finance, 3F', ip_address: '10.0.0.34', status: 'online',      toner: 45, paper: 60 },
  { name: 'Engineering Color',     model: 'HP Color LaserJet M255dw', location: 'Eng., 4F',    ip_address: '10.0.0.55', status: 'maintenance', toner: 12, paper: 20 },
  { name: 'Warehouse Workhorse',   model: 'Xerox VersaLink B405',     location: 'Warehouse',   ip_address: '10.0.0.71', status: 'offline',     toner: 8,  paper: 0  },
];

const DEMO_JOBS = [
  { printer: 0, document_name: 'Q3-financial-summary.pdf', owner: 'a.morgan',    status: 'completed' },
  { printer: 0, document_name: 'office-floorplan.pdf',     owner: 'r.lee',       status: 'queued' },
  { printer: 1, document_name: 'invoice-2026-0481.pdf',    owner: 'finance-bot', status: 'completed' },
  { printer: 1, document_name: 'expense-report-may.xlsx',  owner: 'p.kowalski',  status: 'printing' },
  { printer: 2, document_name: 'design-spec-v3.pdf',       owner: 'eng-team',    status: 'failed' },
  { printer: 2, document_name: 'sprint-board.png',         owner: 's.patel',     status: 'queued' },
  { printer: 3, document_name: 'shipping-labels.pdf',      owner: 'warehouse',   status: 'failed' },
];

class HttpErr extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const nowSql = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

function seedFresh() {
  const state = { printers: [], supplies: {}, jobs: [], nextPrinterId: 1, nextJobId: 1, startedAt: Date.now() };
  for (const p of DEMO_PRINTERS) {
    const id = state.nextPrinterId++;
    state.printers.push({
      id, name: p.name, model: p.model, location: p.location,
      ip_address: p.ip_address, status: p.status,
      created_at: nowSql(),
    });
    state.supplies[id] = { printer_id: id, toner_level: p.toner, paper_level: p.paper, updated_at: nowSql() };
  }
  for (const j of DEMO_JOBS) {
    const id = state.nextJobId++;
    state.jobs.push({
      id,
      printer_id: state.printers[j.printer].id,
      document_name: j.document_name,
      owner: j.owner,
      status: j.status,
      created_at: nowSql(),
      completed_at: TERMINAL_JOB_STATUSES.has(j.status) ? nowSql() : null,
    });
  }
  return state;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.printers)) return parsed;
    }
  } catch { /* fall through */ }
  const fresh = seedFresh();
  save(fresh);
  return fresh;
}

function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota etc. */ }
}

function joinSupplies(printer, supplies) {
  const s = supplies[printer.id] || {};
  return {
    ...printer,
    toner_level: s.toner_level ?? null,
    paper_level: s.paper_level ?? null,
    supplies_updated_at: s.updated_at ?? null,
  };
}

export function createLocalClient() {
  let state = load();

  function dispatch(method, path, body) {
    if (method === 'GET' && path === '/api/health') {
      return {
        status: 'ok',
        uptime_seconds: Math.round((Date.now() - state.startedAt) / 1000),
        version: 'demo',
        mode: 'local',
      };
    }

    if (path === '/api/printers') {
      if (method === 'GET') return state.printers.map((p) => joinSupplies(p, state.supplies));
      if (method === 'POST') {
        const { name, model = null, location = null, ip_address = null, status = 'online' } = body || {};
        if (!name || typeof name !== 'string') throw new HttpErr(400, 'name is required');
        if (!VALID_PRINTER_STATUSES.has(status)) {
          throw new HttpErr(400, `status must be one of ${[...VALID_PRINTER_STATUSES].join(', ')}`);
        }
        const id = state.nextPrinterId++;
        const printer = { id, name, model, location, ip_address, status, created_at: nowSql() };
        state.printers.push(printer);
        state.supplies[id] = { printer_id: id, toner_level: 100, paper_level: 100, updated_at: nowSql() };
        save(state);
        return joinSupplies(printer, state.supplies);
      }
    }

    let m;
    if ((m = path.match(/^\/api\/printers\/(\d+)$/))) {
      const id = Number(m[1]);
      const printer = state.printers.find((p) => p.id === id);
      if (!printer) throw new HttpErr(404, 'Printer not found');
      if (method === 'GET') return joinSupplies(printer, state.supplies);
      if (method === 'PATCH') {
        let touched = false;
        for (const f of ['name', 'model', 'location', 'ip_address', 'status']) {
          if (body && Object.prototype.hasOwnProperty.call(body, f)) {
            if (f === 'status' && !VALID_PRINTER_STATUSES.has(body[f])) {
              throw new HttpErr(400, `status must be one of ${[...VALID_PRINTER_STATUSES].join(', ')}`);
            }
            printer[f] = body[f];
            touched = true;
          }
        }
        if (!touched) throw new HttpErr(400, 'No updatable fields supplied');
        save(state);
        return joinSupplies(printer, state.supplies);
      }
      if (method === 'DELETE') {
        state.printers = state.printers.filter((p) => p.id !== id);
        delete state.supplies[id];
        state.jobs = state.jobs.filter((j) => j.printer_id !== id);
        save(state);
        return null;
      }
    }

    if ((m = path.match(/^\/api\/supplies\/(\d+)$/))) {
      const printerId = Number(m[1]);
      if (!state.printers.find((p) => p.id === printerId)) throw new HttpErr(404, 'Printer not found');
      const sup = state.supplies[printerId];
      if (method === 'GET') {
        if (!sup) throw new HttpErr(404, 'Supplies not found for this printer');
        return sup;
      }
      if (method === 'PATCH') {
        const upd = body || {};
        let touched = false;
        for (const f of ['toner_level', 'paper_level']) {
          if (Object.prototype.hasOwnProperty.call(upd, f)) {
            const v = upd[f];
            if (!Number.isInteger(v) || v < 0 || v > 100) {
              throw new HttpErr(400, `${f} must be an integer between 0 and 100`);
            }
            sup[f] = v;
            touched = true;
          }
        }
        if (!touched) throw new HttpErr(400, 'Provide toner_level and/or paper_level');
        sup.updated_at = nowSql();
        save(state);
        return sup;
      }
    }

    if (path === '/api/jobs' || path.startsWith('/api/jobs?')) {
      if (method === 'GET') {
        const url = new URL(path, 'http://local');
        const printerId = url.searchParams.get('printerId');
        const statusQ = url.searchParams.get('status');
        let jobs = state.jobs.slice().sort((a, b) => b.id - a.id);
        if (printerId) jobs = jobs.filter((j) => j.printer_id === Number(printerId));
        if (statusQ) {
          if (!VALID_JOB_STATUSES.has(statusQ)) throw new HttpErr(400, 'Invalid status filter');
          jobs = jobs.filter((j) => j.status === statusQ);
        }
        return jobs;
      }
      if (method === 'POST') {
        const { printer_id, document_name, owner, status = 'queued' } = body || {};
        if (!Number.isInteger(printer_id)) throw new HttpErr(400, 'printer_id must be an integer');
        if (!document_name || typeof document_name !== 'string') throw new HttpErr(400, 'document_name is required');
        if (!owner || typeof owner !== 'string') throw new HttpErr(400, 'owner is required');
        if (!VALID_JOB_STATUSES.has(status)) {
          throw new HttpErr(400, `status must be one of ${[...VALID_JOB_STATUSES].join(', ')}`);
        }
        if (!state.printers.find((p) => p.id === printer_id)) throw new HttpErr(404, 'Printer not found');
        const job = {
          id: state.nextJobId++,
          printer_id, document_name, owner, status,
          created_at: nowSql(),
          completed_at: TERMINAL_JOB_STATUSES.has(status) ? nowSql() : null,
        };
        state.jobs.push(job);
        save(state);
        return job;
      }
    }

    if ((m = path.match(/^\/api\/jobs\/(\d+)$/))) {
      const id = Number(m[1]);
      const idx = state.jobs.findIndex((j) => j.id === id);
      if (idx < 0) throw new HttpErr(404, 'Job not found');
      const job = state.jobs[idx];
      if (method === 'PATCH') {
        const { status } = body || {};
        if (!VALID_JOB_STATUSES.has(status)) {
          throw new HttpErr(400, `status must be one of ${[...VALID_JOB_STATUSES].join(', ')}`);
        }
        job.status = status;
        job.completed_at = TERMINAL_JOB_STATUSES.has(status) ? nowSql() : null;
        save(state);
        return job;
      }
      if (method === 'DELETE') {
        state.jobs.splice(idx, 1);
        save(state);
        return null;
      }
    }

    throw new HttpErr(404, 'Not found');
  }

  return {
    isLocal: true,
    request(method, path, body) {
      try { return Promise.resolve(dispatch(method, path, body)); }
      catch (e) { return Promise.reject(e); }
    },
    reset() {
      localStorage.removeItem(KEY);
      state = load();
    },
  };
}
