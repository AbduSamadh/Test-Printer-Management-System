// Smoke test: start the app on an ephemeral port, hit a few endpoints, exit.
import { createApp } from '../src/server.js';

const app = createApp();
const server = app.listen(0, async () => {
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  const checks = [];

  const hit = async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, body: json };
  };

  try {
    checks.push(['GET /api/health', await hit('GET', '/api/health')]);
    const created = await hit('POST', '/api/printers', {
      name: 'Smoke Printer', model: 'Test-1', location: 'QA', ip_address: '127.0.0.1',
    });
    checks.push(['POST /api/printers', created]);
    const printerId = created.body.id;
    checks.push(['GET /api/printers', await hit('GET', '/api/printers')]);
    checks.push(['PATCH /api/supplies', await hit('PATCH', `/api/supplies/${printerId}`, { toner_level: 42 })]);
    checks.push(['POST /api/jobs', await hit('POST', '/api/jobs', {
      printer_id: printerId, document_name: 'smoke.pdf', owner: 'qa',
    })]);
    checks.push(['GET /api/jobs', await hit('GET', `/api/jobs?printerId=${printerId}`)]);
    checks.push(['DELETE /api/printers', await hit('DELETE', `/api/printers/${printerId}`)]);

    let ok = true;
    for (const [label, { status, body }] of checks) {
      const pass = status >= 200 && status < 300;
      ok = ok && pass;
      console.log(`${pass ? 'PASS' : 'FAIL'}  ${label}  -> ${status}  ${pass ? '' : JSON.stringify(body)}`);
    }
    server.close();
    process.exit(ok ? 0 : 1);
  } catch (e) {
    console.error('Smoke test crashed:', e);
    server.close();
    process.exit(2);
  }
});
