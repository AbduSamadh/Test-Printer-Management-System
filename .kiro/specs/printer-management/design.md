# Printer Management System — Design

## Architecture

```
Browser (static SPA)  <-- HTTP/JSON -->  Express server  <-- better-sqlite3 -->  SQLite file
```

Single-process, single-file DB. No queues, no caches, no external services.

## Data Model

```sql
CREATE TABLE printers (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT    NOT NULL,
  model       TEXT,
  location    TEXT,
  ip_address  TEXT,
  status      TEXT    NOT NULL DEFAULT 'online'
                      CHECK (status IN ('online','offline','maintenance')),
  created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE supplies (
  printer_id   INTEGER PRIMARY KEY,
  toner_level  INTEGER NOT NULL DEFAULT 100 CHECK (toner_level BETWEEN 0 AND 100),
  paper_level  INTEGER NOT NULL DEFAULT 100 CHECK (paper_level BETWEEN 0 AND 100),
  updated_at   TEXT    NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (printer_id) REFERENCES printers(id) ON DELETE CASCADE
);

CREATE TABLE jobs (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  printer_id    INTEGER NOT NULL,
  document_name TEXT    NOT NULL,
  owner         TEXT    NOT NULL,
  status        TEXT    NOT NULL DEFAULT 'queued'
                        CHECK (status IN ('queued','printing','completed','failed')),
  created_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  completed_at  TEXT,
  FOREIGN KEY (printer_id) REFERENCES printers(id) ON DELETE CASCADE
);
```

A trigger (or application logic) creates a `supplies` row whenever a `printers` row is inserted. We use application logic in `db.js` for clarity.

## API

| Method | Path                          | Purpose                          |
|--------|-------------------------------|----------------------------------|
| GET    | `/api/health`                 | Liveness probe                   |
| GET    | `/api/printers`               | List printers (with supplies)    |
| POST   | `/api/printers`               | Create printer                   |
| GET    | `/api/printers/:id`           | Get one printer                  |
| PATCH  | `/api/printers/:id`           | Update printer fields            |
| DELETE | `/api/printers/:id`           | Delete printer (cascades)        |
| GET    | `/api/supplies/:printerId`    | Get supplies for a printer       |
| PATCH  | `/api/supplies/:printerId`    | Update toner/paper levels        |
| GET    | `/api/jobs`                   | List jobs (filter by printer/status) |
| POST   | `/api/jobs`                   | Create a job                     |
| PATCH  | `/api/jobs/:id`               | Update job status                |
| DELETE | `/api/jobs/:id`               | Delete a job                     |

## Frontend

- `index.html` — single page, two columns: printer list (left), selected-printer detail with supplies and jobs (right).
- `app.js` — vanilla JS, `fetch` against `/api/*`, no framework.
- `styles.css` — minimal, readable defaults.

## Errors

A single error middleware in `server.js`:
- Validation errors throw `Error` with a known message prefix → mapped to 400.
- Unknown route → 404 JSON.
- Anything else → 500 JSON `{ error: "Internal server error" }`, logged to stderr.
