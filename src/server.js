import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import db from './db.js';
import { maybeSeedDemoData } from './seed.js';
import printersRouter from './routes/printers.js';
import suppliesRouter from './routes/supplies.js';
import jobsRouter from './routes/jobs.js';
import { HttpError } from './errors.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        // The frontend is fully static; no inline scripts, no external CDNs.
        'script-src': ["'self'"],
        'style-src': ["'self'", "'unsafe-inline'"],
        'img-src': ["'self'", 'data:'],
        'connect-src': ["'self'"],
        'object-src': ["'none'"],
        'base-uri': ["'self'"],
        'frame-ancestors': ["'none'"],
      },
    },
  }));
  app.use(compression());
  if (process.env.NODE_ENV !== 'test') {
    app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      uptime_seconds: Math.round(process.uptime()),
      version: process.env.npm_package_version || '0.0.0',
    });
  });

  app.use('/api/printers', printersRouter);
  app.use('/api/supplies', suppliesRouter);
  app.use('/api/jobs', jobsRouter);

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  app.use(express.static(join(__dirname, 'public'), {
    extensions: ['html'],
    maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0,
  }));

  // SPA-ish fallback: any non-API GET returns index.html.
  app.get(/^(?!\/api\/).*/, (_req, res) => {
    res.sendFile(join(__dirname, 'public', 'index.html'));
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: err.message });
    }
    if (err && err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';

  if (process.env.SEED_DEMO_DATA !== 'false') {
    try { maybeSeedDemoData(); } catch (e) { console.warn('Demo seed skipped:', e.message); }
  }

  const server = createApp().listen(port, host, () => {
    console.log(`Printer Management System listening on http://${host}:${port}`);
  });

  const shutdown = (signal) => {
    console.log(`Received ${signal}, shutting down...`);
    server.close((err) => {
      if (err) { console.error('Error closing server:', err); process.exit(1); }
      try { db.close(); } catch { /* ignore */ }
      process.exit(0);
    });
    // Hard exit if not graceful within 10s.
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
