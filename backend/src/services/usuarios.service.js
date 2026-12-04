const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { positiveId } = require('../utils/validation');

const ROLES = ['cliente', 'administrador'];

function tipoValue(value) {
  if (!ROLES.includes(value)) throw new AppError('tipo debe ser cliente o administrador', 400);
  return value;
}

const hasAdminRole = (admin) => Boolean(admin) && Number(admin.revocado) === 0;

function toUser(client, admin) {
  if (hasAdminRole(admin)) {
    return { id: admin.id_admin, tipo_usuario: 'administrador', rol: 'administrador', nombre: admin.nombre, correo: admin.correo, activo: Number(admin.activo) };
  }
  if (!client) return null;
  return { id: client.id_cliente, tipo_usuario: 'cliente', rol: 'cliente', nombre: client.nombre_completo, correo: client.correo, activo: Number(client.activo) };
}

async function listUsuarios() {
  const [clients] = await pool.execute('SELECT id_cliente, nombre_completo, correo, activo FROM cliente');
  const [admins] = await pool.execute('SELECT id_admin, nombre, correo, activo, revocado FROM administrador');
  const people = new Map();
  for (const client of clients) people.set(String(client.correo).toLowerCase(), { client });
  for (const admin of admins) {
    const key = String(admin.correo).toLowerCase();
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
    [[client = null]] = await pool.execute('SELECT id_cliente, nombre_completo, correo, contrasena, activo FROM cliente WHERE id_cliente = ? LIMIT 1', [id]);
    if (!client) throw new AppError('Usuario no encontrado', 404);
    [[admin = null]] = await pool.execute('SELECT id_admin, nombre, correo, contrasena, activo, revocado FROM administrador WHERE correo = ? LIMIT 1', [client.correo]);
  } else {
    [[admin = null]] = await pool.execute('SELECT id_admin, nombre, correo, contrasena, activo, revocado FROM administrador WHERE id_admin = ? LIMIT 1', [id]);
    if (!admin) throw new AppError('Usuario no encontrado', 404);
    [[client = null]] = await pool.execute('SELECT id_cliente, nombre_completo, correo, contrasena, activo FROM cliente WHERE correo = ? LIMIT 1', [admin.correo]);
  }
  return { email: String(client?.correo ?? admin.correo).toLowerCase(), client, admin };
}

function assertNotSelf(actor, person, message) {
  if (String(actor?.correo || '').toLowerCase() === person.email) throw new AppError(message, 409);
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
  await inTransaction(async (connection) => {
    await connection.execute('UPDATE cliente SET activo = ? WHERE correo = ?', [value, person.email]);
    await connection.execute('UPDATE administrador SET activo = ? WHERE correo = ?', [value, person.email]);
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
    if (!client.contrasena) {
      throw new AppError('Esta cuenta usa inicio de sesión con Google y no tiene contraseña, por eso no puede ser administradora', 409);
    }
    await inTransaction(async (connection) => {
      if (admin) {
        await connection.execute(
          'UPDATE administrador SET nombre = ?, contrasena = ?, activo = ?, revocado = 0 WHERE id_admin = ?',
          [client.nombre_completo, client.contrasena, Number(client.activo), admin.id_admin]
        );
      } else {
        await connection.execute(
          'INSERT INTO administrador (nombre, correo, contrasena, activo) VALUES (?, ?, ?, ?)',
          [client.nombre_completo, client.correo, client.contrasena, Number(client.activo)]
        );
      }
    });
  } else {
    await inTransaction(async (connection) => {
      if (client) {
        await connection.execute('UPDATE cliente SET activo = ? WHERE id_cliente = ?', [Number(admin.activo), client.id_cliente]);
      } else {
        await connection.execute(
          "INSERT INTO cliente (nombre_completo, correo, contrasena, direccion, activo) VALUES (?, ?, ?, '', ?)",
          [admin.nombre, admin.correo, admin.contrasena, Number(admin.activo)]
        );
      }
      await connection.execute('UPDATE administrador SET revocado = 1 WHERE id_admin = ?', [admin.id_admin]);
    });
  }
  return present(tipo, id);
}

module.exports = { listUsuarios, setUsuarioEstado, setUsuarioRol, ROLES };
