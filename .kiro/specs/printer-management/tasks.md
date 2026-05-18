# Printer Management System — Tasks

## Phase 1 — Skeleton (this PR)

- [x] Repo conventions in `.kiro/steering/`
- [x] Spec docs (`requirements.md`, `design.md`, `tasks.md`)
- [x] `package.json`, `.gitignore`, `README.md`
- [x] `src/db.js` with schema bootstrap
- [x] `src/server.js` with health route and error middleware
- [x] Route modules: `printers.js`, `supplies.js`, `jobs.js`
- [x] Static frontend: list printers, add printer, update supplies, list/add jobs
- [x] Smoke test: server boots and `/api/health` responds

## Phase 2 — Hardening (future PRs)

- [ ] Input validation library (e.g., `zod`) replacing ad-hoc checks
- [ ] Jest tests for routes and DB layer
- [ ] Pagination + search on printers and jobs
- [ ] Auth (single admin password / session cookie)
- [ ] Low-supply alerts on the dashboard

## Phase 3 — Integration (later)

- [ ] CUPS/IPP discovery for real printers
- [ ] Background worker to poll printer SNMP for live status
- [ ] CSV export of jobs
