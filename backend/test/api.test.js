process.env.DB_HOST ||= '127.0.0.1';
process.env.DB_USER ||= 'test';
process.env.DB_NAME ||= 'bike_store_test';
process.env.GOOGLE_CLIENT_ID ||= 'test-client-id';
process.env.GOOGLE_CLIENT_SECRET ||= 'test-client-secret';
process.env.JWT_SECRET ||= 'test-secret-only-for-unit-tests-32-characters';

const test = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../src/config/db');
const app = require('../src/app');

 test('la API monta health y artículos, y no publica las rutas viejas de equipos', async () => {
  pool.query = async () => [[{ connected: 1 }]];
  pool.execute = async () => [[]];
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  try {
    const health = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).database, 'connected');

    const catalog = await fetch(`http://127.0.0.1:${port}/api/articulos`);
    assert.equal(catalog.status, 200);
    assert.deepEqual((await catalog.json()).data, []);

    const legacy = await fetch(`http://127.0.0.1:${port}/api/equipos`);
    assert.equal(legacy.status, 404);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await pool.end();
  }
});
