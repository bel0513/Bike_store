process.env.DB_HOST ||= '127.0.0.1';
process.env.DB_USER ||= 'test';
process.env.DB_NAME ||= 'bike_store_test';
process.env.JWT_SECRET ||= 'test-secret-only-for-unit-tests-32-characters';

const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../src/config/db');
const { loginUser, getCurrentUser } = require('../src/services/auth.service');

test('el administrador usa y expone solo `email` para su correo', async () => {
  const originalExecute = pool.execute;
  const hash = await bcrypt.hash('ClaveSegura123', 4);
  const queries = [];
  const adminRow = {
    id_admin: 7,
    nombre: 'Administradora',
    email: 'admin@example.com',
    hash_contrasena: hash
  };

  pool.execute = async (sql, values) => {
    queries.push({ sql, values });
    if (sql.includes('WHERE email = ?')) return [[adminRow]];
    if (sql.includes('WHERE id_admin = ?')) {
      return [[{ id_admin: 7, nombre: 'Administradora', email: 'admin@example.com' }]];
    }
    throw new Error(`Consulta inesperada en la prueba: ${sql}`);
  };

  try {
    const result = await loginUser({
      email: 'ADMIN@example.com',
      password: 'ClaveSegura123',
      tipo_usuario: 'administrador'
    });

    assert.equal(result.user.email, 'admin@example.com');
    assert.equal(Object.hasOwn(result.user, 'correo'), false);
    assert.match(queries[0].sql, /WHERE email = \? AND revocado = 0 LIMIT 1/);
    assert.doesNotMatch(queries[0].sql, /\bcorreo\b/);
    assert.deepEqual(queries[0].values, ['admin@example.com']);

    const tokenPayload = jwt.verify(result.token, process.env.JWT_SECRET);
    assert.equal(tokenPayload.email, 'admin@example.com');

    const currentUser = await getCurrentUser({ tipo_usuario: 'administrador', id: 7 });
    assert.equal(currentUser.email, 'admin@example.com');
    assert.equal(Object.hasOwn(currentUser, 'correo'), false);
    assert.doesNotMatch(queries[1].sql, /\bcorreo\b/);
  } finally {
    pool.execute = originalExecute;
    await pool.end();
  }
});
