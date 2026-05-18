import express from 'express';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import './db.js';
import printersRouter from './routes/printers.js';
import suppliesRouter from './routes/supplies.js';
import jobsRouter from './routes/jobs.js';
import { HttpError } from './errors.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/printers', printersRouter);
  app.use('/api/supplies', suppliesRouter);
  app.use('/api/jobs', jobsRouter);

  app.use(express.static(join(__dirname, 'public')));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const port = Number(process.env.PORT) || 3000;
  createApp().listen(port, () => {
    console.log(`Printer Management System listening on http://localhost:${port}`);
  });
}
