import db from './db.js';

const DEMO_PRINTERS = [
  { name: 'Lobby HP LaserJet',     model: 'LaserJet Pro M404dn', location: 'Lobby',          ip_address: '10.0.0.21', status: 'online',      toner: 78, paper: 92 },
  { name: 'Finance Brother',       model: 'Brother HL-L2350DW',   location: 'Finance, 3F',    ip_address: '10.0.0.34', status: 'online',      toner: 45, paper: 60 },
  { name: 'Engineering Color',     model: 'HP Color LaserJet M255dw', location: 'Eng., 4F',    ip_address: '10.0.0.55', status: 'maintenance', toner: 12, paper: 20 },
  { name: 'Warehouse Workhorse',   model: 'Xerox VersaLink B405', location: 'Warehouse',      ip_address: '10.0.0.71', status: 'offline',     toner: 8,  paper: 0  },
];

const DEMO_JOBS = [
  { printer: 0, document_name: 'Q3-financial-summary.pdf', owner: 'a.morgan',   status: 'completed' },
  { printer: 0, document_name: 'office-floorplan.pdf',     owner: 'r.lee',      status: 'queued' },
  { printer: 1, document_name: 'invoice-2026-0481.pdf',    owner: 'finance-bot', status: 'completed' },
  { printer: 1, document_name: 'expense-report-may.xlsx',  owner: 'p.kowalski', status: 'printing' },
  { printer: 2, document_name: 'design-spec-v3.pdf',       owner: 'eng-team',   status: 'failed' },
  { printer: 2, document_name: 'sprint-board.png',         owner: 's.patel',    status: 'queued' },
  { printer: 3, document_name: 'shipping-labels.pdf',      owner: 'warehouse',  status: 'failed' },
];

export function maybeSeedDemoData() {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM printers').get();
  if (count > 0) return { seeded: false, reason: 'database already populated' };

  const insertPrinter = db.prepare(`
    INSERT INTO printers (name, model, location, ip_address, status)
    VALUES (@name, @model, @location, @ip_address, @status)
  `);
  const insertSupplies = db.prepare(`
    INSERT INTO supplies (printer_id, toner_level, paper_level)
    VALUES (?, ?, ?)
  `);
  const insertJob = db.prepare(`
    INSERT INTO jobs (printer_id, document_name, owner, status, completed_at)
    VALUES (@printer_id, @document_name, @owner, @status, @completed_at)
  `);

  const seed = db.transaction(() => {
    const ids = DEMO_PRINTERS.map((p) => {
      const info = insertPrinter.run(p);
      insertSupplies.run(info.lastInsertRowid, p.toner, p.paper);
      return info.lastInsertRowid;
    });
    for (const j of DEMO_JOBS) {
      insertJob.run({
        printer_id: ids[j.printer],
        document_name: j.document_name,
        owner: j.owner,
        status: j.status,
        completed_at: (j.status === 'completed' || j.status === 'failed')
          ? new Date().toISOString().replace('T', ' ').slice(0, 19)
          : null,
      });
    }
  });
  seed();
  console.log(`Seeded ${DEMO_PRINTERS.length} printers and ${DEMO_JOBS.length} jobs.`);
  return { seeded: true };
}
