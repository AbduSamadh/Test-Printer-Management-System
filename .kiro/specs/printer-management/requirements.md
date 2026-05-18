# Printer Management System — Requirements

## Goal

A minimal, self-contained web application that lets an office administrator track printers, monitor consumables, and review print jobs.

## Personas

- **Admin** — manages printer inventory and supplies.
- **User** — submits print jobs (in this MVP, jobs are recorded manually; no spooling integration).

## Functional Requirements

### FR-1 Printer Inventory
- Create, read, update, delete printers.
- Each printer has: `name`, `model`, `location`, `ip_address`, `status` (`online` | `offline` | `maintenance`).

### FR-2 Supplies Tracking
- Each printer has one supplies record: `toner_level` (0–100), `paper_level` (0–100), `updated_at`.
- Supplies record is auto-created with default `100/100` when a printer is created.
- Admin can update supply levels via `PATCH /api/supplies/:printerId`.

### FR-3 Print Jobs
- Record print jobs against a printer: `printer_id`, `document_name`, `owner`, `status` (`queued` | `printing` | `completed` | `failed`), `created_at`, `completed_at`.
- List jobs, optionally filter by `printer_id` or `status`.
- Update job status (transitions are not enforced strictly in MVP).

### FR-4 Dashboard UI
- Single-page UI listing printers with their status and supply levels.
- Form to add a new printer.
- Per-printer panel: update supplies, view recent jobs, add a job.

## Non-Functional Requirements

- Runs locally with `npm install && npm start` — no external services.
- All persistence is a single SQLite file in `data/`.
- Backend is JSON-only under `/api/*`. Frontend is static and consumes the same API.

## Out of Scope (MVP)

- Authentication / multi-user accounts.
- Real driver/spooler integration (CUPS, IPP).
- Email / push notifications.
- Pagination (lists are small in MVP).
