import { AppError } from '../lib/http.js';
import { positiveId } from '../lib/validation.js';

// BikeGo guarda las cuentas en dos tablas: `cliente` (los pedidos apuntan a ella) y `administrador`
// (los artículos apuntan a ella). Por eso un cambio de rol NO mueve ni borra filas:
//   - Asignar "administrador": se crea (o se reactiva) la fila de `administrador` con el mismo correo
//     y contraseña. La fila de `cliente` y su historial de compras se conservan.
//   - Asignar "cliente": la fila de `administrador` se marca `revocado = 1` (no se borra porque
//     articulo.id_admin la referencia) y, si hace falta, se crea la fila de cliente.
// Rol vigente de una persona (identificada por su correo): administrador si tiene fila de
// administrador no revocada; en cualquier otro caso, cliente.
export const ROLES = ['cliente', 'administrador'];

const CLIENT_COLS = 'id_cliente, nombre_completo, correo, hash_contrasena, activo';
const ADMIN_COLS = 'id_admin, nombre, email, hash_contrasena, activo, revocado';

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

export async function listUsuarios(env) {
  const { results: clients } = await env.DB.prepare('SELECT id_cliente, nombre_completo, correo, activo FROM cliente').all();
  const { results: admins } = await env.DB.prepare('SELECT id_admin, nombre, email, activo, revocado FROM administrador').all();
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

async function findPerson(env, tipo, id) {
  let client = null;
  let admin = null;
  if (tipo === 'cliente') {
    client = await env.DB.prepare(`SELECT ${CLIENT_COLS} FROM cliente WHERE id_cliente = ? LIMIT 1`).bind(id).first();
    if (!client) throw new AppError('Usuario no encontrado', 404);
    admin = await env.DB.prepare(`SELECT ${ADMIN_COLS} FROM administrador WHERE email = ? LIMIT 1`).bind(client.correo).first();
  } else {
    admin = await env.DB.prepare(`SELECT ${ADMIN_COLS} FROM administrador WHERE id_admin = ? LIMIT 1`).bind(id).first();
    if (!admin) throw new AppError('Usuario no encontrado', 404);
    client = await env.DB.prepare(`SELECT ${CLIENT_COLS} FROM cliente WHERE correo = ? LIMIT 1`).bind(admin.email).first();
  }
  return { email: String(client?.correo ?? admin.email).toLowerCase(), client: client || null, admin: admin || null };
}

// Un administrador no puede cambiarse a sí mismo: así siempre queda al menos un administrador activo.
function assertNotSelf(actor, person, message) {
  if (String(actor?.email || '').toLowerCase() === person.email) throw new AppError(message, 409);
}

async function present(env, tipo, id) {
  const { client, admin } = await findPerson(env, tipo, id);
  return toUser(client, admin);
}

export async function setUsuarioEstado(env, actor, tipoRaw, idRaw, activo) {
  const tipo = tipoValue(tipoRaw);
  const id = positiveId(idRaw, 'id');
  if (typeof activo !== 'boolean') throw new AppError('activo debe ser true o false', 400);
  const person = await findPerson(env, tipo, id);
  assertNotSelf(actor, person, 'No puedes cambiar el estado de tu propia cuenta');
  const value = activo ? 1 : 0;
  // Se actualizan todas las filas de la persona para que no quede ninguna puerta de acceso abierta.
  await env.DB.batch([
    env.DB.prepare('UPDATE cliente SET activo = ? WHERE correo = ?').bind(value, person.email),
    env.DB.prepare('UPDATE administrador SET activo = ? WHERE email = ?').bind(value, person.email)
  ]);
  return present(env, tipo, id);
}

export async function setUsuarioRol(env, actor, tipoRaw, idRaw, rol) {
  const tipo = tipoValue(tipoRaw);
  const id = positiveId(idRaw, 'id');
  if (!ROLES.includes(rol)) throw new AppError('rol debe ser cliente o administrador', 400);
  const person = await findPerson(env, tipo, id);
  assertNotSelf(actor, person, 'No puedes cambiar tu propio rol');
  const { client, admin } = person;
  const current = hasAdminRole(admin) ? 'administrador' : 'cliente';
  if (current === rol) throw new AppError(`La cuenta ya tiene el rol ${rol}`, 409);

  if (rol === 'administrador') {
    if (!client) throw new AppError('Usuario no encontrado', 404);
    if (!client.hash_contrasena) {
      throw new AppError('Esta cuenta usa inicio de sesión con Google y no tiene contraseña, por eso no puede ser administradora', 409);
    }
    await env.DB.batch([
      admin
        ? env.DB.prepare('UPDATE administrador SET nombre = ?, hash_contrasena = ?, activo = ?, revocado = 0 WHERE id_admin = ?')
            .bind(client.nombre_completo, client.hash_contrasena, Number(client.activo), admin.id_admin)
        : env.DB.prepare('INSERT INTO administrador (nombre, email, hash_contrasena, activo) VALUES (?, ?, ?, ?)')
            .bind(client.nombre_completo, client.correo, client.hash_contrasena, Number(client.activo))
    ]);
  } else if (hasAdminRole(admin)) {
    await env.DB.batch([
      client
        ? env.DB.prepare('UPDATE cliente SET activo = ? WHERE id_cliente = ?').bind(Number(admin.activo), client.id_cliente)
        : env.DB.prepare("INSERT INTO cliente (nombre_completo, correo, hash_contrasena, direccion, activo) VALUES (?, ?, ?, '', ?)")
            .bind(admin.nombre, admin.email, admin.hash_contrasena, Number(admin.activo)),
      env.DB.prepare('UPDATE administrador SET revocado = 1 WHERE id_admin = ?').bind(admin.id_admin)
    ]);
  }
  return present(env, tipo, id);
}
