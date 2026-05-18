import { Router } from 'express';
import db from '../db.js';
import { badRequest, notFound, asyncHandler } from '../errors.js';

const router = Router();

const VALID_STATUSES = new Set(['queued', 'printing', 'completed', 'failed']);
const TERMINAL_STATUSES = new Set(['completed', 'failed']);

const printerExists = db.prepare('SELECT 1 FROM printers WHERE id = ?');
const selectOne = db.prepare('SELECT * FROM jobs WHERE id = ?');
const insertJob = db.prepare(`
  INSERT INTO jobs (printer_id, document_name, owner, status)
  VALUES (@printer_id, @document_name, @owner, @status)
`);
const deleteJob = db.prepare('DELETE FROM jobs WHERE id = ?');

router.get('/', asyncHandler((req, res) => {
  const { printerId, status } = req.query;
  const clauses = [];
  const params = {};
  if (printerId) {
    clauses.push('printer_id = @printerId');
    params.printerId = Number(printerId);
  }
  if (status) {
    if (!VALID_STATUSES.has(status)) throw badRequest('Invalid status filter');
    clauses.push('status = @status');
    params.status = status;
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const rows = db.prepare(`SELECT * FROM jobs ${where} ORDER BY id DESC`).all(params);
  res.json(rows);
}));

router.post('/', asyncHandler((req, res) => {
  const { printer_id, document_name, owner, status = 'queued' } = req.body || {};
  if (!Number.isInteger(printer_id)) throw badRequest('printer_id must be an integer');
  if (!document_name || typeof document_name !== 'string') throw badRequest('document_name is required');
  if (!owner || typeof owner !== 'string') throw badRequest('owner is required');
  if (!VALID_STATUSES.has(status)) throw badRequest(`status must be one of ${[...VALID_STATUSES].join(', ')}`);
  if (!printerExists.get(printer_id)) throw notFound('Printer not found');

  const info = insertJob.run({ printer_id, document_name, owner, status });
  res.status(201).json(selectOne.get(info.lastInsertRowid));
}));

router.patch('/:id', asyncHandler((req, res) => {
  const id = Number(req.params.id);
  const existing = selectOne.get(id);
  if (!existing) throw notFound('Job not found');

  const { status } = req.body || {};
  if (!VALID_STATUSES.has(status)) throw badRequest(`status must be one of ${[...VALID_STATUSES].join(', ')}`);

  const completed = TERMINAL_STATUSES.has(status) ? "datetime('now')" : 'NULL';
  db.prepare(`UPDATE jobs SET status = @status, completed_at = ${completed} WHERE id = @id`)
    .run({ status, id });
  res.json(selectOne.get(id));
}));

router.delete('/:id', asyncHandler((req, res) => {
  const info = deleteJob.run(Number(req.params.id));
  if (info.changes === 0) throw notFound('Job not found');
  res.status(204).end();
}));

export default router;
