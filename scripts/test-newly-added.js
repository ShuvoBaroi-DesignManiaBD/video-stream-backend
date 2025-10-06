/*
 * Manual Test Harness for Newly Added Videos Endpoints
 * Runs the Express app on an ephemeral port, calls endpoints,
 * and prints structured results. Safe to run locally.
 */

const http = require('http');
const { createApp, setupRoutes } = require('../server');

function request(method, url, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method, headers: { 'Content-Type': 'application/json' } }, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data || '{}');
          resolve({ status: res.statusCode, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, data: data });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function main() {
  const app = createApp();
  setupRoutes(app);
  // Listen on ephemeral port to avoid conflicts
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));

  const address = server.address();
  const host = address.address === '::' ? '127.0.0.1' : address.address;
  const base = `http://${host}:${address.port}`;

  console.log('\n== Testing /videos/maintenance/refresh-new (POST) ==');
  const refresh = await request('POST', `${base}/videos/maintenance/refresh-new`);
  console.log(refresh);

  console.log('\n== Testing /videos/newly-added?quantity=all (GET) ==');
  const all = await request('GET', `${base}/videos/newly-added?quantity=all`);
  console.log(all);

  console.log('\n== Testing /videos/newly-added?quantity=5 (GET) ==');
  const five = await request('GET', `${base}/videos/newly-added?quantity=5`);
  console.log(five);

  server.close();
}

main().catch((err) => {
  console.error('Test harness error:', err);
  process.exit(1);
});
