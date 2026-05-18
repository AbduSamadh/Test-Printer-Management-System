import { Router } from 'express';
import db from '../db.js';
import { badRequest, notFound, asyncHandler } from '../errors.js';

const router = Router();

const selectSupplies = db.prepare('SELECT * FROM supplies WHERE printer_id = ?');
const printerExists = db.prepare('SELECT 1 FROM printers WHERE id = ?');

router.get('/:printerId', asyncHandler((req, res) => {
  const row = selectSupplies.get(Number(req.params.printerId));
  if (!row) throw notFound('Supplies not found for this printer');
  res.json(row);
}));

function validateLevel(name, value) {
  if (!Number.isInteger(value) || value < 0 || value > 100) {
    throw badRequest(`${name} must be an integer between 0 and 100`);
  }
}

router.patch('/:printerId', asyncHandler((req, res) => {
  const printerId = Number(req.params.printerId);
  if (!printerExists.get(printerId)) throw notFound('Printer not found');

  const body = req.body || {};
  const updates = [];
  const params = { printerId };

  if (Object.prototype.hasOwnProperty.call(body, 'toner_level')) {
    validateLevel('toner_level', body.toner_level);
    updates.push('toner_level = @toner_level');
    params.toner_level = body.toner_level;
  }
  if (Object.prototype.hasOwnProperty.call(body, 'paper_level')) {
    validateLevel('paper_level', body.paper_level);
    updates.push('paper_level = @paper_level');
    params.paper_level = body.paper_level;
  }
  if (updates.length === 0) throw badRequest('Provide toner_level and/or paper_level');

  updates.push("updated_at = datetime('now')");
  db.prepare(`UPDATE supplies SET ${updates.join(', ')} WHERE printer_id = @printerId`).run(params);
  res.json(selectSupplies.get(printerId));
}));

export default router;
