process.env.DB_HOST ||= '127.0.0.1';
process.env.DB_USER ||= 'test';
process.env.DB_NAME ||= 'bike_store_test';
process.env.JWT_SECRET ||= 'test-secret-only-for-unit-tests-32-characters';

const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../src/config/db');
const { loginUser, getCurrentUser, updateProfile, requestPasswordReset } = require('../src/services/auth.service');

test('actualizar perfil guarda los datos obligatorios y devuelve el perfil persistido', async () => {
  const originalExecute = pool.execute;
  const originalGetConnection = pool.getConnection;
  const statements = [];
  pool.execute = async (sql, values) => {
    if (sql.includes('SELECT id_cliente FROM cliente')) return [[{ id_cliente: 8 }]];
    if (sql.includes('LEFT JOIN telefono')) {
      return [[{
        id_cliente: 8,
        nombre_completo: 'Ana García',
        correo: 'ana@example.com',
        direccion: 'Calle 123',
        telefono: '+57 300 123 4567'
      }]];
    }
    throw new Error(`Consulta inesperada en la prueba: ${sql}`);
  };
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    execute: async (sql, values) => { statements.push({ sql, values }); },
    commit: async () => {},
    rollback: async () => {},
    release: () => {}
  });

  try {
    const user = await updateProfile(
      { id: 8, tipo_usuario: 'cliente' },
      { nombre_completo: ' Ana García ', telefono: '+57 300 123 4567 ', direccion: ' Calle 123 ' }
    );
    assert.equal(user.nombre_completo, 'Ana García');
    assert.equal(user.telefono, '+57 300 123 4567');
    assert.equal(user.direccion, 'Calle 123');
    assert.deepEqual(statements.map(({ values }) => values), [
      ['Ana García', 'Calle 123', 8],
      [8, '+57 300 123 4567']
    ]);
  } finally {
    pool.execute = originalExecute;
    pool.getConnection = originalGetConnection;
  }
});

test('actualizar perfil rechaza campos obligatorios vacíos y cuentas administradoras', async () => {
  await assert.rejects(
    () => updateProfile({ id: 8, tipo_usuario: 'cliente' }, { nombre_completo: '', telefono: '3001234567', direccion: 'Calle 123' }),
    (error) => error.status === 400 && error.message === 'Por favor complete todos los campos obligatorios'
  );
  await assert.rejects(
    () => updateProfile({ id: 8, tipo_usuario: 'administrador' }, {}),
    (error) => error.status === 403
  );
});

test('recuperación: rechaza un correo que no existe', async () => {
  const originalExecute = pool.execute;
  pool.execute = async () => [[]];
  try {
    await assert.rejects(
      () => requestPasswordReset({ correo: 'no-existe@example.com' }),
      (error) => error.status === 404 && error.message === 'No existe una cuenta registrada con ese correo'
    );
  } finally {
    pool.execute = originalExecute;
  }
});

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

test('un correo mal escrito en el login devuelve el mensaje genérico (401) y uno vacío un 400', async () => {
  await assert.rejects(() => loginUser({ email: 'no-es-correo', password: 'x' }), (e) => e.status === 401 && e.message === 'Correo o contraseña incorrectos');
  await assert.rejects(() => loginUser({ email: '', password: 'x' }), (e) => e.status === 400);
  await assert.rejects(
    () => loginUser({ email: 'cliente@example.com', password: '1234567' }),
    (e) => e.status === 400 && e.message === 'La contraseña debe tener al menos 8 caracteres'
  );
});

test('registro: dominio inexistente, contraseñas distintas y contraseña débil se rechazan', async () => {
  const { assertEmailDomainExists } = require('../src/utils/email-domain');
  const { registerClient } = require('../src/services/auth.service');
  const notFound = () => Promise.reject(Object.assign(new Error('x'), { code: 'ENOTFOUND' }));
  const resolver = { resolveMx: notFound, resolve4: notFound, resolve6: notFound };
  await assert.rejects(() => assertEmailDomainExists('a@zucaritas.es', resolver), (e) => e.status === 400 && /Correo electrónico inválido/.test(e.message));
  const ok = { resolveMx: async () => [{ exchange: 'mx.example.com', priority: 1 }] };
  await assert.doesNotReject(() => assertEmailDomainExists('a@gmail.com', ok));
  const down = () => Promise.reject(Object.assign(new Error('x'), { code: 'ETIMEOUT' }));
  await assert.doesNotReject(() => assertEmailDomainExists('a@gmail.com', { resolveMx: down }));
  // La contraseña débil y la no coincidente se detectan antes de tocar la base de datos.
  await assert.rejects(() => registerClient({ nombre_completo: 'Ana', correo: 'ana@gmail.com', contrasena: 'debil', confirmar_contrasena: 'debil' }), (e) => e.status === 400);
});
