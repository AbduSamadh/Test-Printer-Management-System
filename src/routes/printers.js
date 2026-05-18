import { Router } from 'express';
import db from '../db.js';
import { badRequest, notFound, asyncHandler } from '../errors.js';

const router = Router();

const VALID_STATUSES = new Set(['online', 'offline', 'maintenance']);

const selectAll = db.prepare(`
  SELECT p.id, p.name, p.model, p.location, p.ip_address, p.status, p.created_at,
         s.toner_level, s.paper_level, s.updated_at AS supplies_updated_at
  FROM printers p
  LEFT JOIN supplies s ON s.printer_id = p.id
  ORDER BY p.id ASC
`);

const selectOne = db.prepare(`
  SELECT p.id, p.name, p.model, p.location, p.ip_address, p.status, p.created_at,
         s.toner_level, s.paper_level, s.updated_at AS supplies_updated_at
  FROM printers p
  LEFT JOIN supplies s ON s.printer_id = p.id
  WHERE p.id = ?
`);

const insertPrinter = db.prepare(`
  INSERT INTO printers (name, model, location, ip_address, status)
  VALUES (@name, @model, @location, @ip_address, @status)
`);

const insertSupplies = db.prepare(`
  INSERT INTO supplies (printer_id) VALUES (?)
`);

const deletePrinter = db.prepare('DELETE FROM printers WHERE id = ?');

const createPrinterTx = db.transaction((data) => {
  const info = insertPrinter.run(data);
  insertSupplies.run(info.lastInsertRowid);
  return info.lastInsertRowid;
});

router.get('/', asyncHandler((_req, res) => {
  res.json(selectAll.all());
}));

router.get('/:id', asyncHandler((req, res) => {
  const row = selectOne.get(Number(req.params.id));
  if (!row) throw notFound('Printer not found');
  res.json(row);
}));

router.post('/', asyncHandler((req, res) => {
  const { name, model = null, location = null, ip_address = null, status = 'online' } = req.body || {};
  if (!name || typeof name !== 'string') throw badRequest('name is required');
  if (!VALID_STATUSES.has(status)) throw badRequest(`status must be one of ${[...VALID_STATUSES].join(', ')}`);

  const id = createPrinterTx({ name, model, location, ip_address, status });
  res.status(201).json(selectOne.get(id));
}));

router.patch('/:id', asyncHandler((req, res) => {
  const id = Number(req.params.id);
  const existing = selectOne.get(id);
  if (!existing) throw notFound('Printer not found');

  const fields = ['name', 'model', 'location', 'ip_address', 'status'];
  const updates = [];
  const params = { id };
  for (const f of fields) {
    if (req.body && Object.prototype.hasOwnProperty.call(req.body, f)) {
      if (f === 'status' && !VALID_STATUSES.has(req.body[f])) {
        throw badRequest(`status must be one of ${[...VALID_STATUSES].join(', ')}`);
      }
      updates.push(`${f} = @${f}`);
      params[f] = req.body[f];
    }
  }
  if (updates.length === 0) throw badRequest('No updatable fields supplied');

  db.prepare(`UPDATE printers SET ${updates.join(', ')} WHERE id = @id`).run(params);
  res.json(selectOne.get(id));
}));

router.delete('/:id', asyncHandler((req, res) => {
  const info = deletePrinter.run(Number(req.params.id));
  if (info.changes === 0) throw notFound('Printer not found');
  res.status(204).end();
}));

export default router;
