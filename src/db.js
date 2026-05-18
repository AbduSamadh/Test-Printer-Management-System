import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = process.env.DB_PATH || join(__dirname, '..', 'data', 'printers.sqlite');

mkdirSync(dirname(DB_PATH), { recursive: true });

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS printers (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    model       TEXT,
    location    TEXT,
    ip_address  TEXT,
    status      TEXT    NOT NULL DEFAULT 'online'
                        CHECK (status IN ('online','offline','maintenance')),
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS supplies (
    printer_id   INTEGER PRIMARY KEY,
    toner_level  INTEGER NOT NULL DEFAULT 100 CHECK (toner_level BETWEEN 0 AND 100),
    paper_level  INTEGER NOT NULL DEFAULT 100 CHECK (paper_level BETWEEN 0 AND 100),
    updated_at   TEXT    NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (printer_id) REFERENCES printers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS jobs (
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

  CREATE INDEX IF NOT EXISTS idx_jobs_printer ON jobs(printer_id);
  CREATE INDEX IF NOT EXISTS idx_jobs_status  ON jobs(status);
`);

export default db;
