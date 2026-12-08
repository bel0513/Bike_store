process.env.DB_HOST ||= '127.0.0.1';
process.env.DB_USER ||= 'test';
process.env.DB_NAME ||= 'bike_store_test';
process.env.GOOGLE_CLIENT_ID ||= 'test-client-id';
process.env.GOOGLE_CLIENT_SECRET ||= 'test-client-secret';
process.env.JWT_SECRET ||= 'test-secret-only-for-unit-tests-32-characters';

const test = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../src/config/db');
const { createToken } = require('../src/utils/jwt');
const app = require('../src/app');

const adminToken = createToken({ tipo_usuario: 'administrador', id_admin: 1, nombre: 'Admin', email: 'admin@test.local' });
const clientToken = createToken({ tipo_usuario: 'cliente', id_cliente: 7, nombre: 'Cliente', email: 'cliente@test.local' });

// Pequeña "base de datos" en memoria que responde a las consultas del módulo de inventario.
function fakeDb(articles) {
  const queries = [];
  pool.execute = async (sql, params = []) => {
    queries.push({ sql, params });
    // Comprobación de cuenta activa que hace el middleware de autenticación.
    if (/FROM administrador WHERE id_admin = \?/.test(sql)) return [[{ activo: 1, revocado: 0 }]];
    if (/FROM cliente WHERE id_cliente = \?/.test(sql)) return [[{ activo: 1 }]];
    if (/FROM articulo_imagen/.test(sql) && /ORDER BY orden/.test(sql)) return [[]];
    if (/^SELECT .* FROM articulo ORDER BY/.test(sql)) return [articles];
    if (/^SELECT .* FROM articulo WHERE id_articulo = \? AND activo = 1/.test(sql)) {
      return [articles.filter((a) => a.id_articulo === params[0] && a.activo === 1)];
    }
    if (/^SELECT .* FROM articulo WHERE id_articulo = \?/.test(sql)) {
      return [articles.filter((a) => a.id_articulo === params[0])];
    }
    if (/^SELECT .* FROM articulo WHERE activo = 1/.test(sql)) return [articles.filter((a) => a.activo === 1)];
    if (/^UPDATE articulo SET activo = \?/.test(sql)) {
      const item = articles.find((a) => a.id_articulo === params[1]);
      if (item) item.activo = params[0];
      return [{ affectedRows: item ? 1 : 0 }];
    }
    if (/^UPDATE articulo SET nombre/.test(sql)) {
      const item = articles.find((a) => a.id_articulo === params[10]);
      if (item) Object.assign(item, { nombre: params[0], precio: params[7], descuento_porcentaje: params[8], unidades_disponibles: params[9] });
      return [{ affectedRows: item ? 1 : 0 }];
    }
    throw new Error(`Consulta no prevista en el test: ${sql}`);
  };
  return queries;
}

async function withServer(fn) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/articulos`;
  try { await fn(base); }
  finally { await new Promise((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))); }
}

const auth = (token) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });
const bike = (over) => ({ id_articulo: 1, nombre: 'Bici ruta', categoria: 'carretera', precio: '1500000.00', unidades_disponibles: 3, activo: 1, ...over });

test('Escenario 5: el administrador lista TODOS los artículos (activos e inactivos) con stock y estado', async () => {
  fakeDb([bike(), bike({ id_articulo: 2, nombre: 'Bici vieja', unidades_disponibles: 0, activo: 0 })]);
  await withServer(async (base) => {
    const res = await fetch(`${base}/admin/todos`, { headers: auth(adminToken) });
    assert.equal(res.status, 200);
    const { data } = await res.json();
    assert.equal(data.length, 2);
    assert.deepEqual(data.map((a) => a.activo), [1, 0]);
    assert.equal(data[1].unidades_disponibles, 0);
  });
});

test('el catálogo público solo muestra artículos activos', async () => {
  fakeDb([bike(), bike({ id_articulo: 2, activo: 0 })]);
  await withServer(async (base) => {
    const { data } = await (await fetch(base)).json();
    assert.deepEqual(data.map((a) => a.id_articulo), [1]);
    assert.equal((await fetch(`${base}/2`)).status, 404);
  });
});

test('Escenario 4: inactivar oculta el artículo del catálogo público y conserva los datos', async () => {
  const db = [bike({ unidades_disponibles: 0 })];
  const queries = fakeDb(db);
  await withServer(async (base) => {
    const res = await fetch(`${base}/1/estado`, { method: 'PATCH', headers: auth(adminToken), body: JSON.stringify({ activo: false }) });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).data.activo, 0);
    assert.equal((await fetch(`${base}/1`)).status, 404, 'ya no debe verse en la tienda');
    assert.equal(db.length, 1, 'el registro se conserva');
    assert.ok(!queries.some((q) => /DELETE/i.test(q.sql)), 'inactivar no debe borrar nada');

    const back = await fetch(`${base}/1/estado`, { method: 'PATCH', headers: auth(adminToken), body: JSON.stringify({ activo: true }) });
    assert.equal((await back.json()).data.activo, 1);
    assert.equal((await fetch(`${base}/1`)).status, 200, 'reactivado vuelve a la tienda');
  });
});

test('el estado exige un booleano y un artículo existente', async () => {
  fakeDb([bike()]);
  await withServer(async (base) => {
    const bad = await fetch(`${base}/1/estado`, { method: 'PATCH', headers: auth(adminToken), body: JSON.stringify({ activo: 'no' }) });
    assert.equal(bad.status, 400);
    const missing = await fetch(`${base}/99/estado`, { method: 'PATCH', headers: auth(adminToken), body: JSON.stringify({ activo: false }) });
    assert.equal(missing.status, 404);
  });
});

test('Escenario 2: se puede editar precio y stock, incluso de un artículo inactivo', async () => {
  const db = [bike({ activo: 0 })];
  fakeDb(db);
  await withServer(async (base) => {
    const body = { nombre: 'Bici ruta', categoria: 'carretera', precio: '1600000.00', descuento_porcentaje: 15, unidades_disponibles: 10 };
    const res = await fetch(`${base}/1`, { method: 'PUT', headers: auth(adminToken), body: JSON.stringify(body) });
    assert.equal(res.status, 200);
    assert.equal(db[0].unidades_disponibles, 10);
    assert.equal(db[0].precio, '1600000.00');
    assert.equal(db[0].descuento_porcentaje, 15);
  });
});

test('avisa cuando falta la migración de descuentos en la base de datos', async () => {
  pool.execute = async (sql) => {
    if (/FROM administrador WHERE id_admin = \?/.test(sql)) return [[{ activo: 1, revocado: 0 }]];
    const error = new Error("Unknown column 'descuento_porcentaje' in 'field list'");
    error.code = 'ER_BAD_FIELD_ERROR';
    error.sqlMessage = error.message;
    throw error;
  };
  await withServer(async (base) => {
    const res = await fetch(`${base}/admin/todos`, { headers: auth(adminToken) });
    const body = await res.json();
    assert.equal(res.status, 503);
    assert.match(body.message, /actualizar_bike_store\.sql/);
  });
});

test('avisa cuando falta la tabla de imágenes del catálogo', async () => {
  pool.execute = async (sql) => {
    if (/FROM administrador WHERE id_admin = \?/.test(sql)) return [[{ activo: 1, revocado: 0 }]];
    const error = new Error("Table 'bike_store.articulo_imagen' doesn't exist");
    error.code = 'ER_NO_SUCH_TABLE';
    error.sqlMessage = error.message;
    throw error;
  };
  await withServer(async (base) => {
    const res = await fetch(`${base}/admin/todos`, { headers: auth(adminToken) });
    const body = await res.json();
    assert.equal(res.status, 503);
    assert.match(body.message, /tabla de imágenes del catálogo/);
    assert.match(body.message, /actualizar_bike_store\.sql/);
  });
});

test('Escenario 3: precio <= 0 o stock negativo se rechazan con 400 y no se guarda nada', async () => {
  const db = [bike()];
  const queries = fakeDb(db);
  await withServer(async (base) => {
    for (const [body, message] of [
      [{ precio: 0, unidades_disponibles: 1 }, /precio debe ser mayor que 0/],
      [{ precio: -10, unidades_disponibles: 1 }, /precio debe ser mayor que 0/],
      [{ precio: 100, unidades_disponibles: -1 }, /unidades_disponibles no puede ser negativo/]
    ]) {
      const res = await fetch(`${base}/1`, { method: 'PUT', headers: auth(adminToken), body: JSON.stringify({ nombre: 'Bici', categoria: 'urbana', ...body }) });
      assert.equal(res.status, 400);
      assert.match((await res.json()).message, message);
    }
    const res = await fetch(base, { method: 'POST', headers: auth(adminToken), body: JSON.stringify({ nombre: 'Bici', precio: 100, unidades_disponibles: 1 }) });
    assert.equal(res.status, 400, 'la categoría es obligatoria al crear');
    assert.ok(!queries.some((q) => /^(UPDATE|INSERT)/.test(q.sql)), 'no se debe escribir en la base de datos');
  });
});

test('seguridad: sin token es 401 y un cliente no administrador recibe 403', async () => {
  fakeDb([bike()]);
  await withServer(async (base) => {
    assert.equal((await fetch(`${base}/admin/todos`)).status, 401);
    assert.equal((await fetch(`${base}/admin/todos`, { headers: auth(clientToken) })).status, 403);
    assert.equal((await fetch(`${base}/1/estado`, { method: 'PATCH', headers: auth(clientToken), body: '{"activo":false}' })).status, 403);
    assert.equal((await fetch(base, { method: 'POST', headers: auth(clientToken), body: '{}' })).status, 403);
  });
});

test.after(async () => { await pool.end(); });
