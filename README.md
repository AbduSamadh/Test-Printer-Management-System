# Test Printer Management System

A self-contained web app for tracking office printers, their supplies, and print jobs.

- **Backend:** Node.js + Express + SQLite (`better-sqlite3`)
- **Frontend:** Static HTML/CSS/JS (no framework, no bundler)
- **Persistence:** A single SQLite file (defaults to `data/printers.sqlite`)
- **Production:** helmet (CSP), gzip, request logging, graceful shutdown, health check

## Quick start (local)

```bash
npm install
npm start
```

Open http://localhost:3000. On first run the DB is created and seeded with demo printers and jobs (set `SEED_DEMO_DATA=false` to skip).

## Deploy

### Render (one-click)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/AbduSamadh/Test-Printer-Management-System)

Render reads [`render.yaml`](./render.yaml), provisions a 1 GB persistent disk at `/var/data`, points `DB_PATH` at it, and uses `/api/health` for the health check. Free plan works.

### Docker

```bash
docker build -t printer-mgmt .
docker run --rm -p 3000:3000 -v $(pwd)/data:/data printer-mgmt
```

The image runs as a non-root user, exposes port 3000, declares `/data` as a volume, and ships a `HEALTHCHECK` that probes `/api/health`.

### Any Node host (Fly.io, Railway, EC2, etc.)

```bash
npm ci --omit=dev
NODE_ENV=production DB_PATH=/var/data/printers.sqlite node src/server.js
```

Persist whatever directory `DB_PATH` lives in, expose `$PORT`, and you're done.

## Environment

| Variable          | Default                          | Purpose                                          |
|-------------------|----------------------------------|--------------------------------------------------|
| `PORT`            | `3000`                           | HTTP port                                        |
| `HOST`            | `0.0.0.0`                        | Bind address                                     |
| `DB_PATH`         | `./data/printers.sqlite`         | SQLite file location                             |
| `NODE_ENV`        | -                                | Set to `production` for combined logs + caching  |
| `SEED_DEMO_DATA`  | `true`                           | Seed demo data on first run if DB is empty       |

## API

All endpoints return JSON. Base path: `/api`.

| Method | Path                          | Description                        |
|--------|-------------------------------|------------------------------------|
| GET    | `/api/health`                 | Liveness + uptime + version        |
| GET    | `/api/printers`               | List printers (with supplies)      |
| POST   | `/api/printers`               | Create printer                     |
| GET    | `/api/printers/:id`           | Get one printer                    |
| PATCH  | `/api/printers/:id`           | Update printer fields              |
| DELETE | `/api/printers/:id`           | Delete printer (cascades)          |
| GET    | `/api/supplies/:printerId`    | Get supplies                       |
| PATCH  | `/api/supplies/:printerId`    | Update toner / paper levels        |
| GET    | `/api/jobs`                   | List jobs (`?printerId=&status=`)  |
| POST   | `/api/jobs`                   | Create a job                       |
| PATCH  | `/api/jobs/:id`               | Update job status                  |
| DELETE | `/api/jobs/:id`               | Delete a job                       |

### Example

```bash
curl -X POST http://localhost:3000/api/printers \
  -H 'Content-Type: application/json' \
  -d '{"name":"Lobby HP","model":"LaserJet Pro","location":"Lobby","ip_address":"10.0.0.21"}'
```

## Project layout

```
src/
  server.js            Express bootstrap (helmet, compression, logging, graceful shutdown)
  db.js                SQLite connection + idempotent schema
  seed.js              Demo data (idempotent: only runs when DB is empty)
  errors.js            HttpError + asyncHandler
  routes/              REST routers (printers, supplies, jobs)
  public/              Static frontend (no bundler)
scripts/
  seed.js              Manual seed CLI (npm run seed)
  smoke.js             7-endpoint smoke test (npm run smoke)
data/                  SQLite file (gitignored)
.kiro/
  steering/            Project conventions for the agent
  specs/               Feature spec (requirements, design, tasks)
Dockerfile             Multi-stage build, non-root user, healthcheck
render.yaml            One-click Render blueprint with persistent disk
```

## Reset the database

```bash
rm -f data/printers.sqlite
```

The schema and demo data will be recreated on next start.
