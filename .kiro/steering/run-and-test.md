# Running & Testing

## Install

```bash
npm install
```

## Run (dev)

```bash
npm start
```

Server listens on `http://localhost:3000`. The SQLite file is created automatically at `data/printers.sqlite` on first run, and the schema is applied idempotently.

## Smoke check

```bash
curl http://localhost:3000/api/health
# => {"status":"ok"}
```

## Reset database

```bash
rm -f data/printers.sqlite
```
The schema will be recreated on next start.

## Notes for the agent

- Do **not** start the server with a blocking shell command. Use `control_bash_process` (start/stop) when a running server is needed for a smoke test, then stop it.
- For one-shot validation, prefer `node -e` to require modules rather than launching the full server.
