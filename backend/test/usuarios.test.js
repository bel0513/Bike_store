process.env.DB_HOST ||= '127.0.0.1';
process.env.DB_USER ||= 'test';
process.env.DB_NAME ||= 'bike_store_test';
process.env.GOOGLE_CLIENT_ID ||= 'test-client-id';
process.env.GOOGLE_CLIENT_SECRET ||= 'test-client-secret';
process.env.JWT_SECRET ||= 'test-secret-only-for-unit-tests-32-characters';

const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcrypt');
const pool = require('../src/config/db');
const { createToken } = require('../src/utils/jwt');
const app = require('../src/app');

const HASH_ANA = bcrypt.hashSync('ClaveAna123', 4);
const HASH_ADMIN = bcrypt.hashSync('ClaveAdmin123', 4);

const adminToken = createToken({ tipo_usuario: 'administrador', id_admin: 1, nombre: 'Admin', email: 'admin@test.local' });
const anaToken = createToken({ tipo_usuario: 'cliente', id_cliente: 1, nombre: 'Ana Cliente', email: 'ana@test.local' });

// Base de datos en memoria con las dos tablas de cuentas. Interpreta solo las consultas que usa el módulo.
function fakeDb() {
  const db = {
    cliente: [
      { id_cliente: 1, nombre_completo: 'Ana Cliente', correo: 'ana@test.local', hash_contrasena: HASH_ANA, activo: 1 },
      { id_cliente: 2, nombre_completo: 'Beto Cliente', correo: 'beto@test.local', hash_contrasena: HASH_ANA, activo: 1 },
      { id_cliente: 3, nombre_completo: 'Gina Google', correo: 'gina@test.local', hash_contrasena: '', activo: 1 }
    ],
    administrador: [
      { id_admin: 1, nombre: 'Admin', email: 'admin@test.local', hash_contrasena: HASH_ADMIN, activo: 1, revocado: 0 }
    ],
    writes: []
  };
  const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

  pool.execute = async (sql, p = []) => {
    const select = /^SELECT .* FROM (cliente|administrador)(?: WHERE (\w+) = \?)?( AND revocado = 0)?(?: LIMIT 1)?$/.exec(sql);
    if (select) {
      const [, table, column, onlyActive] = select;
      let rows = db[table];
      if (column) rows = rows.filter((r) => same(r[column], p[0]));
      if (onlyActive) rows = rows.filter((r) => Number(r.revocado) === 0);
      return [rows.map((r) => ({ ...r }))];
    }
    db.writes.push(sql);
    let m;
    if ((m = /^UPDATE cliente SET activo = \? WHERE correo = \?/.exec(sql))) {
      db.cliente.filter((r) => same(r.correo, p[1])).forEach((r) => { r.activo = p[0]; });
    } else if (/^UPDATE administrador SET activo = \? WHERE email = \?/.test(sql)) {
      db.administrador.filter((r) => same(r.email, p[1])).forEach((r) => { r.activo = p[0]; });
    } else if (/^UPDATE cliente SET activo = \? WHERE id_cliente = \?/.test(sql)) {
      db.cliente.filter((r) => r.id_cliente === p[1]).forEach((r) => { r.activo = p[0]; });
    } else if (/^UPDATE administrador SET nombre = \?, hash_contrasena = \?, activo = \?, revocado = 0 WHERE id_admin = \?/.test(sql)) {
      Object.assign(db.administrador.find((r) => r.id_admin === p[3]), { nombre: p[0], hash_contrasena: p[1], activo: p[2], revocado: 0 });
    } else if (/^UPDATE administrador SET revocado = 1 WHERE id_admin = \?/.test(sql)) {
      db.administrador.find((r) => r.id_admin === p[0]).revocado = 1;
    } else if (/^INSERT INTO administrador/.test(sql)) {
      db.administrador.push({ id_admin: db.administrador.length + 1, nombre: p[0], email: p[1], hash_contrasena: p[2], activo: p[3], revocado: 0 });
    } else if (/^INSERT INTO cliente/.test(sql)) {
      db.cliente.push({ id_cliente: db.cliente.length + 1, nombre_completo: p[0], correo: p[1], hash_contrasena: p[2], activo: p[3] });
    } else if ((m = /^(DELETE)/i.exec(sql))) {
      throw new Error('Gestionar usuarios nunca debe borrar filas');
    } else {
      throw new Error(`Consulta no prevista en el test: ${sql}`);
    }
    return [{ affectedRows: 1 }];
  };
  pool.getConnection = async () => ({
    execute: pool.execute,
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {}
  });
  return db;
}

async function withServer(fn) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const root = `http://127.0.0.1:${server.address().port}/api`;
  try { await fn(root); }
  finally { await new Promise((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))); }
}

const send = (url, method, token, body) => fetch(url, {
  method,
  headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
  body: body === undefined ? undefined : JSON.stringify(body)
});
const login = (root, email, password, tipo_usuario) => send(`${root}/auth/login`, 'POST', null, { email, password, tipo_usuario });

test('Login sin elegir tipo de cuenta: el administrador entra como administrador y el cliente como cliente', async () => {
  fakeDb();
  await withServer(async (root) => {
    const admin = await login(root, 'admin@test.local', 'ClaveAdmin123');
    assert.equal(admin.status, 200);
    assert.equal((await admin.json()).user.tipo_usuario, 'administrador');

    const client = await login(root, 'beto@test.local', 'ClaveAna123');
    assert.equal(client.status, 200);
    assert.equal((await client.json()).user.tipo_usuario, 'cliente');

    assert.equal((await login(root, 'admin@test.local', 'clave-equivocada')).status, 401);
    assert.equal((await login(root, 'nadie@test.local', 'ClaveAdmin123')).status, 401);
  });
});

test('Login: si la persona es cliente y administrador, gana la cuenta cuya contraseña coincide', async () => {
  const db = fakeDb();
  await withServer(async (root) => {
    await send(`${root}/usuarios/cliente/1/rol`, 'PATCH', adminToken, { rol: 'administrador' });
    db.cliente.find((c) => c.id_cliente === 1).hash_contrasena = bcrypt.hashSync('ClaveNueva456', 4);
    const asClient = await login(root, 'ana@test.local', 'ClaveNueva456');
    assert.equal(asClient.status, 200);
    assert.equal((await asClient.json()).user.tipo_usuario, 'cliente');
    const asAdmin = await login(root, 'ana@test.local', 'ClaveAna123');
    assert.equal((await asAdmin.json()).user.tipo_usuario, 'administrador');
  });
});

test('Listado: muestra nombre, correo, rol y estado de cada usuario, sin exponer contraseñas', async () => {
  fakeDb();
  await withServer(async (root) => {
    const res = await send(`${root}/usuarios`, 'GET', adminToken);
    assert.equal(res.status, 200);
    const { data } = await res.json();
    assert.equal(data.length, 4);
    assert.deepEqual(data[0], { id: 1, tipo_usuario: 'administrador', rol: 'administrador', nombre: 'Admin', correo: 'admin@test.local', activo: 1 });
    assert.deepEqual(data.map((u) => u.rol), ['administrador', 'cliente', 'cliente', 'cliente']);
    assert.ok(data.every((u) => !('hash_contrasena' in u)));
  });
});

test('Escenario 1: cambiar el rol a Administrador otorga permisos sin perder el historial del cliente', async () => {
  const db = fakeDb();
  await withServer(async (root) => {
    const res = await send(`${root}/usuarios/cliente/1/rol`, 'PUT', adminToken, { rol: 'administrador' });
    assert.equal(res.status, 200);
    const { data } = await res.json();
    assert.equal(data.rol, 'administrador');

    assert.equal(db.administrador.length, 2);
    assert.equal(db.administrador[1].email, 'ana@test.local');
    assert.equal(db.administrador[1].hash_contrasena, HASH_ANA, 'conserva su misma contraseña');
    assert.equal(db.cliente.find((c) => c.id_cliente === 1).correo, 'ana@test.local', 'la fila de cliente (y sus pedidos) se conserva');

    // El login ya no pide el tipo de cuenta: con el correo y la contraseña basta.
    const asAdmin = await login(root, 'ana@test.local', 'ClaveAna123');
    assert.equal(asAdmin.status, 200);
    assert.equal((await asAdmin.json()).user.tipo_usuario, 'administrador', 'entra directamente como administrador');
  });
});

test('quitar el rol de administrador revoca los permisos de inmediato, incluso con sesión abierta', async () => {
  const db = fakeDb();
  db.administrador.push({ id_admin: 2, nombre: 'Segundo Admin', email: 'segundo@test.local', hash_contrasena: HASH_ADMIN, activo: 1, revocado: 0 });
  const secondToken = createToken({ tipo_usuario: 'administrador', id_admin: 2, nombre: 'Segundo Admin', email: 'segundo@test.local' });
  await withServer(async (root) => {
    assert.equal((await send(`${root}/usuarios`, 'GET', secondToken)).status, 200);

    const res = await send(`${root}/usuarios/administrador/2/rol`, 'PATCH', adminToken, { rol: 'cliente' });
    assert.equal(res.status, 200);
    const { data } = await res.json();
    assert.equal(data.rol, 'cliente');
    assert.equal(db.administrador.length, 2, 'la fila de administrador no se borra (articulo.id_admin la referencia)');
    assert.equal(db.cliente.some((c) => c.correo === 'segundo@test.local'), true, 'se crea su cuenta de cliente');

    assert.equal((await send(`${root}/usuarios`, 'GET', secondToken)).status, 401, 'su token de admin ya no sirve');
    const relogin = await login(root, 'segundo@test.local', 'ClaveAdmin123');
    assert.equal(relogin.status, 200);
    assert.equal((await relogin.json()).user.tipo_usuario, 'cliente', 'ahora entra como cliente');
  });
});

test('Escenario 2: inactivar una cuenta impide iniciar sesión y conserva el historial; reactivar lo restaura', async () => {
  const db = fakeDb();
  await withServer(async (root) => {
    assert.equal((await send(`${root}/usuarios`, 'GET', anaToken)).status, 403, 'antes: cliente activo, sin permisos de admin');

    const res = await send(`${root}/usuarios/cliente/1/estado`, 'PUT', adminToken, { activo: false });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).data.activo, 0);
    assert.equal(db.cliente.find((c) => c.id_cliente === 1).nombre_completo, 'Ana Cliente', 'la fila se conserva');

    const blocked = await login(root, 'ana@test.local', 'ClaveAna123');
    assert.equal(blocked.status, 403);
    assert.match((await blocked.json()).message, /inactiva/);
    const wrongPassword = await login(root, 'ana@test.local', 'otra-clave');
    assert.equal(wrongPassword.status, 401, 'con clave incorrecta no se revela que la cuenta existe');
    assert.equal((await send(`${root}/usuarios`, 'GET', anaToken)).status, 401, 'su sesión abierta también queda bloqueada');

    const back = await send(`${root}/usuarios/cliente/1/estado`, 'PUT', adminToken, { activo: true });
    assert.equal((await back.json()).data.activo, 1);
    assert.equal((await login(root, 'ana@test.local', 'ClaveAna123')).status, 200);
  });
});

test('inactivar a un administrador con cuenta de cliente cierra todas las puertas de acceso', async () => {
  const db = fakeDb();
  await withServer(async (root) => {
    await send(`${root}/usuarios/cliente/1/rol`, 'PATCH', adminToken, { rol: 'administrador' });
    const res = await send(`${root}/usuarios/administrador/2/estado`, 'PATCH', adminToken, { activo: false });
    assert.equal(res.status, 200);
    assert.equal(db.cliente.find((c) => c.id_cliente === 1).activo, 0);
    assert.equal(db.administrador.find((a) => a.id_admin === 2).activo, 0);
    assert.equal((await login(root, 'ana@test.local', 'ClaveAna123')).status, 403);
    assert.equal((await login(root, 'ana@test.local', 'ClaveAna123', 'cliente')).status, 403);
    assert.equal((await login(root, 'ana@test.local', 'ClaveAna123', 'administrador')).status, 403);
  });
});

test('un administrador no puede inactivarse ni cambiarse el rol a sí mismo', async () => {
  const db = fakeDb();
  await withServer(async (root) => {
    const estado = await send(`${root}/usuarios/administrador/1/estado`, 'PATCH', adminToken, { activo: false });
    assert.equal(estado.status, 409);
    assert.equal((await estado.json()).message, 'No puede modificar el estado o rol');
    const rol = await send(`${root}/usuarios/administrador/1/rol`, 'PATCH', adminToken, { rol: 'cliente' });
    assert.equal(rol.status, 409);
    assert.equal((await rol.json()).message, 'No puede modificar el estado o rol');
    assert.equal(db.administrador[0].activo, 1);
    assert.equal(db.administrador[0].revocado, 0);
  });
});

test('validaciones: rol/tipo/estado inválidos, usuario inexistente, mismo rol y cuenta de Google sin contraseña', async () => {
  fakeDb();
  await withServer(async (root) => {
    const patch = (path, body) => send(`${root}/usuarios/${path}`, 'PATCH', adminToken, body);
    assert.equal((await patch('cliente/2/rol', { rol: 'soporte' })).status, 400);
    assert.equal((await patch('cliente/2/rol', {})).status, 400);
    assert.equal((await patch('invitado/2/rol', { rol: 'cliente' })).status, 400);
    assert.equal((await patch('cliente/2/estado', { activo: 'no' })).status, 400);
    assert.equal((await patch('cliente/abc/estado', { activo: false })).status, 400);
    assert.equal((await patch('cliente/99/estado', { activo: false })).status, 404);
    assert.equal((await patch('cliente/2/rol', { rol: 'cliente' })).status, 409);
    const google = await patch('cliente/3/rol', { rol: 'administrador' });
    assert.equal(google.status, 409);
    assert.match((await google.json()).message, /Google/);
  });
});

test('seguridad: sin token es 401 y un cliente no administrador recibe 403 en todo el módulo', async () => {
  const db = fakeDb();
  await withServer(async (root) => {
    assert.equal((await send(`${root}/usuarios`, 'GET')).status, 401);
    assert.equal((await send(`${root}/usuarios`, 'GET', anaToken)).status, 403);
    assert.equal((await send(`${root}/usuarios/cliente/2/rol`, 'PATCH', anaToken, { rol: 'administrador' })).status, 403);
    assert.equal((await send(`${root}/usuarios/cliente/2/estado`, 'PATCH', anaToken, { activo: false })).status, 403);
    assert.equal(db.writes.length, 0, 'ninguna petición rechazada escribió en la base de datos');
  });
});

test.after(async () => { await pool.end(); });
