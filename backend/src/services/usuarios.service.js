const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { positiveId } = require('../utils/validation');

// BikeGo guarda las cuentas en dos tablas: `cliente` (los pedidos apuntan a ella) y `administrador`
// (los artículos apuntan a ella). Por eso un cambio de rol NO mueve ni borra filas:
//   - Asignar "administrador": se crea (o se reactiva) la fila de `administrador` con el mismo correo
//     y contraseña. La fila de `cliente` y su historial de compras se conservan.
//   - Asignar "cliente": la fila de `administrador` se marca `revocado = 1` (no se borra porque
//     articulo.id_admin la referencia) y, si hace falta, se crea la fila de cliente.
// Rol vigente de una persona (identificada por su correo): administrador si tiene fila de
// administrador no revocada; en cualquier otro caso, cliente.
const ROLES = ['cliente', 'administrador'];

function tipoValue(value) {
  if (!ROLES.includes(value)) throw new AppError('tipo debe ser cliente o administrador', 400);
  return value;
}

const hasAdminRole = (admin) => Boolean(admin) && Number(admin.revocado) === 0;

function toUser(client, admin) {
  if (hasAdminRole(admin)) {
    return { id: admin.id_admin, tipo_usuario: 'administrador', rol: 'administrador', nombre: admin.nombre, correo: admin.email, activo: Number(admin.activo) };
  }
  if (!client) return null;
  return { id: client.id_cliente, tipo_usuario: 'cliente', rol: 'cliente', nombre: client.nombre_completo, correo: client.correo, activo: Number(client.activo) };
}

async function listUsuarios() {
  const [clients] = await pool.execute('SELECT id_cliente, nombre_completo, correo, activo FROM cliente');
  const [admins] = await pool.execute('SELECT id_admin, nombre, email, activo, revocado FROM administrador');
  const people = new Map();
  for (const client of clients) people.set(String(client.correo).toLowerCase(), { client });
  for (const admin of admins) {
    const key = String(admin.email).toLowerCase();
    people.set(key, { ...(people.get(key) || {}), admin });
  }
  return [...people.values()]
    .map(({ client, admin }) => toUser(client, admin))
    .filter(Boolean)
    .sort((a, b) => (a.rol === b.rol ? a.nombre.localeCompare(b.nombre, 'es') : a.rol === 'administrador' ? -1 : 1));
}

async function findPerson(tipo, id) {
  let client = null;
  let admin = null;
  if (tipo === 'cliente') {
    [[client = null]] = await pool.execute('SELECT id_cliente, nombre_completo, correo, hash_contrasena, activo FROM cliente WHERE id_cliente = ? LIMIT 1', [id]);
    if (!client) throw new AppError('Usuario no encontrado', 404);
    [[admin = null]] = await pool.execute('SELECT id_admin, nombre, email, hash_contrasena, activo, revocado FROM administrador WHERE email = ? LIMIT 1', [client.correo]);
  } else {
    [[admin = null]] = await pool.execute('SELECT id_admin, nombre, email, hash_contrasena, activo, revocado FROM administrador WHERE id_admin = ? LIMIT 1', [id]);
    if (!admin) throw new AppError('Usuario no encontrado', 404);
    [[client = null]] = await pool.execute('SELECT id_cliente, nombre_completo, correo, hash_contrasena, activo FROM cliente WHERE correo = ? LIMIT 1', [admin.email]);
  }
  return { email: String(client?.correo ?? admin.email).toLowerCase(), client, admin };
}

// Un administrador no puede cambiarse a sí mismo: así siempre queda al menos un administrador activo.
function assertNotSelf(actor, person, message) {
  if (String(actor?.email || '').toLowerCase() === person.email) throw new AppError(message, 409);
}

async function inTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await work(connection);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function present(tipo, id) {
  const { client, admin } = await findPerson(tipo, id);
  return toUser(client, admin);
}

async function setUsuarioEstado(actor, tipoValueRaw, idRaw, activo) {
  const tipo = tipoValue(tipoValueRaw);
  const id = positiveId(idRaw, 'id');
  if (typeof activo !== 'boolean') throw new AppError('activo debe ser true o false', 400);
  const person = await findPerson(tipo, id);
  assertNotSelf(actor, person, 'No puedes cambiar el estado de tu propia cuenta');
  const value = activo ? 1 : 0;
  // Se actualizan todas las filas de la persona para que no quede ninguna puerta de acceso abierta.
  await inTransaction(async (connection) => {
    await connection.execute('UPDATE cliente SET activo = ? WHERE correo = ?', [value, person.email]);
    await connection.execute('UPDATE administrador SET activo = ? WHERE email = ?', [value, person.email]);
  });
  return present(tipo, id);
}

async function setUsuarioRol(actor, tipoValueRaw, idRaw, rol) {
  const tipo = tipoValue(tipoValueRaw);
  const id = positiveId(idRaw, 'id');
  if (!ROLES.includes(rol)) throw new AppError('rol debe ser cliente o administrador', 400);
  const person = await findPerson(tipo, id);
  assertNotSelf(actor, person, 'No puedes cambiar tu propio rol');
  const { client, admin } = person;
  const current = hasAdminRole(admin) ? 'administrador' : 'cliente';
  if (current === rol) throw new AppError(`La cuenta ya tiene el rol ${rol}`, 409);

  if (rol === 'administrador') {
    if (!client) throw new AppError('Usuario no encontrado', 404);
    if (!client.hash_contrasena) {
      throw new AppError('Esta cuenta usa inicio de sesión con Google y no tiene contraseña, por eso no puede ser administradora', 409);
    }
    await inTransaction(async (connection) => {
      if (admin) {
        await connection.execute(
          'UPDATE administrador SET nombre = ?, hash_contrasena = ?, activo = ?, revocado = 0 WHERE id_admin = ?',
          [client.nombre_completo, client.hash_contrasena, Number(client.activo), admin.id_admin]
        );
      } else {
        await connection.execute(
          'INSERT INTO administrador (nombre, email, hash_contrasena, activo) VALUES (?, ?, ?, ?)',
          [client.nombre_completo, client.correo, client.hash_contrasena, Number(client.activo)]
        );
      }
    });
  } else if (hasAdminRole(admin)) {
    await inTransaction(async (connection) => {
      if (client) {
        await connection.execute('UPDATE cliente SET activo = ? WHERE id_cliente = ?', [Number(admin.activo), client.id_cliente]);
      } else {
        await connection.execute(
          "INSERT INTO cliente (nombre_completo, correo, hash_contrasena, direccion, activo) VALUES (?, ?, ?, '', ?)",
          [admin.nombre, admin.email, admin.hash_contrasena, Number(admin.activo)]
        );
      }
      await connection.execute('UPDATE administrador SET revocado = 1 WHERE id_admin = ?', [admin.id_admin]);
    });
  }
  return present(tipo, id);
}

module.exports = { listUsuarios, setUsuarioEstado, setUsuarioRol, ROLES };
