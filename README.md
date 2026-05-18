# Test Printer Management System

A self-contained web app for tracking office printers, their supplies, and print jobs.

- **Backend:** Node.js + Express + SQLite (`better-sqlite3`)
- **Frontend:** Static HTML/CSS/JS (no framework, no bundler)
- **Persistence:** A single SQLite file (defaults to `data/printers.sqlite`)
- **Hardening:** helmet (CSP), gzip, request logging, graceful shutdown, health check
- **Demo mode:** when no backend is reachable, the frontend transparently falls back to a `localStorage`-backed in-browser API so the same UI works on a static host like GitHub Pages.

## Hosting options

| Option                          | What's deployed                  | Persistence | Cost  | Setup |
|---------------------------------|----------------------------------|-------------|-------|-------|
| **GitHub Pages**                | Frontend only (demo mode)        | Browser     | Free  | Already wired — see below |
| **GitHub Container Registry**   | Docker image of the full app     | -           | Free  | Already wired — pulls `ghcr.io/<you>/test-printer-management-system:latest` |
| **Fly.io**                      | Full stack + persistent volume   | 1 GB SQLite | Free tier | `flyctl launch` |
| **Render**                      | Full stack + persistent disk     | 1 GB SQLite | Free tier | One-click button |
| **Self-host with Docker**       | Full stack                       | Mount `/data` | Your infra | `docker run` |

### 1. GitHub Pages (frontend demo, zero infra)

The repo includes [`.github/workflows/pages.yml`](.github/workflows/pages.yml). To turn it on:

1. Go to the repo's **Settings** → **Pages**.
2. Under "Build and deployment", set **Source** to **GitHub Actions**.
3. Push to `main` (or run the workflow manually). The site appears at:
   `https://abdusamadh.github.io/Test-Printer-Management-System/`

The frontend probes `/api/health` on load. Because GitHub Pages has no backend, the probe fails, and the UI dynamically imports [`local-backend.js`](src/public/local-backend.js) — a `localStorage`-backed implementation of the same REST contract. A "Demo mode" banner appears, and a Reset button restores the seed data.

### 2. GitHub Container Registry (full app, anywhere Docker runs)

[`.github/workflows/container.yml`](.github/workflows/container.yml) builds and pushes a multi-arch image on every push to `main` and on every `v*` tag.

After the first successful run:

```bash
docker run --rm -p 3000:3000 -v $(pwd)/data:/data \
  ghcr.io/abdusamadh/test-printer-management-system:latest
```

Open http://localhost:3000.

> The package is **private by default**. Make it public under repo **Settings** → **Packages** if you want anonymous pulls.

### 3. Fly.io (full app, free tier, persistent volume)

```bash
curl -L https://fly.io/install.sh | sh
flyctl auth signup        # or: flyctl auth login
flyctl launch --copy-config --name <your-unique-app-name> --region iad
flyctl volumes create printer_data --size 1 --region iad
flyctl deploy
```

[`fly.toml`](fly.toml) already wires `DB_PATH=/data/printers.sqlite`, declares the volume mount, and uses `/api/health` for health checks. `flyctl deploy` handles re-deploys after that.

### 4. Render (one-click)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/AbduSamadh/Test-Printer-Management-System)

Render reads [`render.yaml`](./render.yaml), provisions a 1 GB persistent disk at `/var/data`, points `DB_PATH` at it, and uses `/api/health` for the health check.

### 5. Local Docker

```bash
docker build -t printer-mgmt .
docker run --rm -p 3000:3000 -v $(pwd)/data:/data printer-mgmt
```

The image runs as a non-root user, exposes port 3000, declares `/data` as a volume, and ships a `HEALTHCHECK` that probes `/api/health`.

### 6. Any Node host

```bash
npm ci --omit=dev
NODE_ENV=production DB_PATH=/var/data/printers.sqlite node src/server.js
```

Persist whatever directory `DB_PATH` lives in, expose `$PORT`, and you're done.

## Local development

```bash
npm install
npm start
```

Open http://localhost:3000. On first run the DB is created and seeded with demo printers and jobs (set `SEED_DEMO_DATA=false` to skip).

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
    app.js               Main UI; auto-detects backend vs demo mode
    local-backend.js     localStorage-backed API stand-in
scripts/
  seed.js              Manual seed CLI (npm run seed)
  smoke.js             7-endpoint smoke test (npm run smoke)
data/                  SQLite file (gitignored)
.kiro/
  steering/            Project conventions for the agent
  specs/               Feature spec (requirements, design, tasks)
.github/workflows/
  pages.yml            Auto-deploy frontend demo to GitHub Pages
  container.yml        Auto-build & publish Docker image to ghcr.io
Dockerfile             Multi-stage build, non-root user, healthcheck
render.yaml            One-click Render blueprint
fly.toml               Fly.io app config with persistent volume
```

## Reset the database

```bash
rm -f data/printers.sqlite
```

The schema and demo data will be recreated on next start.
