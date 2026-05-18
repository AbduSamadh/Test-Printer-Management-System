# Project Conventions

## Stack

- **Runtime:** Node.js >= 18
- **Backend:** Express 4.x
- **Database:** SQLite via `better-sqlite3` (synchronous, file-based)
- **Frontend:** Vanilla HTML/CSS/JS served as static assets from `src/public/`. No bundler.
- **Test runner:** Jest (only when explicitly requested)

## Structure

```
src/
  server.js            # Express bootstrap and middleware wiring
  db.js                # SQLite connection + schema migration
  routes/
    printers.js        # /api/printers
    jobs.js            # /api/jobs
    supplies.js        # /api/supplies
  public/              # Static frontend (index.html, app.js, styles.css)
data/                  # SQLite file lives here (gitignored)
```

## Coding Style

- ES Modules (`"type": "module"` in `package.json`).
- Use `const` by default; `let` only when reassignment is required.
- Route handlers stay thin: validate input, call DB, return JSON. No business logic in `server.js`.
- All persistence flows through `db.js` — routes never open their own DB handle.
- Errors: throw with a clear message; a single error-handling middleware in `server.js` formats responses as `{ error: string }`.
- HTTP status codes: 200 (OK), 201 (Created), 204 (No Content), 400 (validation), 404 (not found), 500 (server error).

## API Conventions

- All API routes live under `/api/*` and return JSON.
- Resource routes follow REST: `GET /api/printers`, `POST /api/printers`, `GET /api/printers/:id`, `PATCH /api/printers/:id`, `DELETE /api/printers/:id`.
- IDs are integer primary keys.
- Timestamps are ISO 8601 strings in responses, stored as TEXT in SQLite.

## Commit & PR

- Branches: `feat/<short-slug>`, `fix/<short-slug>`, `chore/<short-slug>`.
- Commit subject: imperative mood, <= 70 chars (e.g., "Add printer CRUD routes").
- Never commit `data/*.sqlite` or `node_modules/`.
