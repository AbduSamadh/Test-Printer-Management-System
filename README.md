# Test Printer Management System

A minimal, self-contained web app for tracking office printers, their supplies, and print jobs.

- **Backend:** Node.js + Express + SQLite (`better-sqlite3`)
- **Frontend:** Static HTML/CSS/JS (no framework, no bundler)
- **Persistence:** A single SQLite file under `data/`

## Quick start

```bash
npm install
npm start
```

Open http://localhost:3000 in your browser.

The SQLite file is created on first run at `data/printers.sqlite` and the schema is applied automatically.

## API

All endpoints return JSON. Base path: `/api`.

| Method | Path                          | Description                        |
|--------|-------------------------------|------------------------------------|
| GET    | `/api/health`                 | Liveness probe                     |
| GET    | `/api/printers`               | List printers (with supplies)      |
| POST   | `/api/printers`               | Create printer                     |
| GET    | `/api/printers/:id`           | Get one printer                    |
| PATCH  | `/api/printers/:id`           | Update printer fields              |
| DELETE | `/api/printers/:id`           | Delete printer                     |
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
  server.js            Express bootstrap
  db.js                SQLite connection + schema
  routes/              REST routers
  public/              Static frontend
data/                  SQLite file (gitignored)
.kiro/
  steering/            Project conventions
  specs/               Feature spec (requirements, design, tasks)
```

## Reset the database

```bash
rm -f data/printers.sqlite
```
The schema will be recreated on next start.

## License

Unlicensed — internal/test project.
