import { AppError } from '../lib/http.js';
import { hashPassword, verifyPassword, createToken } from '../lib/crypto.js';
import { assertEmailDomainExists } from '../lib/email-domain.js';
import { requiredString, normalizeEmail, passwordValue, optionalString } from '../lib/validation.js';

export function publicUser(row, tipo_usuario) {
  const isAdmin = tipo_usuario === 'administrador';
  const user = isAdmin
    ? { id_admin: row.id_admin, nombre: row.nombre, nombre_completo: row.nombre, email: row.email }
    : { id_cliente: row.id_cliente, nombre: row.nombre_completo, nombre_completo: row.nombre_completo, correo: row.correo, email: row.correo };
  user.tipo_usuario = tipo_usuario;
  user.rol = isAdmin ? 'admin' : 'cliente';
  return user;
}

export async function registerClient(env, input = {}) {
  const nombre = requiredString(input.nombre_completo ?? input.nombre, 'nombre_completo', 150);
  const correo = normalizeEmail(input.correo ?? input.email);
  await assertEmailDomainExists(correo);
  const password = passwordValue(input.contrasena ?? input.password, { strong: true });
  const confirmacion = input.confirmar_contrasena ?? input.confirmPassword;
  if (confirmacion !== undefined && confirmacion !== password) throw new AppError('Las contraseñas no coinciden', 400);
  const direccion = optionalString(input.direccion, 'direccion', 255) || '';
  const telefono = optionalString(input.telefono, 'telefono', 30);

  const client = await env.DB.prepare('SELECT id_cliente FROM cliente WHERE correo = ?').bind(correo).first();
  const admin = await env.DB.prepare('SELECT id_admin FROM administrador WHERE email = ?').bind(correo).first();
  if (client || admin) throw new AppError('Ya existe una cuenta con ese correo', 409);

  const hash = await hashPassword(password);
  const statements = [
    env.DB.prepare('INSERT INTO cliente (nombre_completo, correo, hash_contrasena, direccion) VALUES (?, ?, ?, ?)').bind(nombre, correo, hash, direccion)
  ];
  if (telefono) {
    statements.push(
      env.DB.prepare('INSERT INTO telefono (id_cliente, telefono) SELECT id_cliente, ? FROM cliente WHERE correo = ?').bind(telefono, correo)
    );
  }
  const results = await env.DB.batch(statements);
  return {
    id_cliente: results[0].meta.last_row_id,
    nombre_completo: nombre,
    correo,
    tipo_usuario: 'cliente',
    rol: 'cliente'
  };
}

export async function loginUser(env, input = {}) {
  let correo;
  try { correo = normalizeEmail(input.correo ?? input.email); }
  catch (error) {
    // Vacío sigue siendo 400; un correo mal escrito recibe el mismo mensaje genérico que unas credenciales erróneas.
    if (/obligatorio/.test(error.message)) throw error;
    throw new AppError('Correo o contraseña incorrectos', 401);
  }
  const password = passwordValue(input.contrasena ?? input.password, { minLength: 1 });
  const tipo = input.tipo_usuario;
  if (tipo && !['cliente', 'administrador', 'admin'].includes(tipo)) {
    throw new AppError('tipo_usuario debe ser cliente o administrador', 400);
  }

  let client = null;
  let admin = null;
  if (!tipo || tipo === 'cliente') {
    client = await env.DB.prepare('SELECT id_cliente, nombre_completo, correo, hash_contrasena, activo FROM cliente WHERE correo = ? LIMIT 1').bind(correo).first();
  }
  if (!tipo || tipo === 'administrador' || tipo === 'admin') {
    admin = await env.DB.prepare('SELECT id_admin, nombre, email, hash_contrasena, activo FROM administrador WHERE email = ? AND revocado = 0 LIMIT 1').bind(correo).first();
  }
  // Sin tipo_usuario (lo normal: el login ya no pide elegir el tipo de cuenta) se prueba primero la
  // cuenta de administrador y después la de cliente; se entra con la que coincida la contraseña.
  const candidates = [];
  if (admin) candidates.push({ row: admin, tipoEncontrado: 'administrador' });
  if (client) candidates.push({ row: client, tipoEncontrado: 'cliente' });
  let match = null;
  for (const candidate of candidates) {
    if (candidate.row.hash_contrasena && await verifyPassword(password, candidate.row.hash_contrasena)) {
      match = candidate;
      break;
    }
  }
  if (!match) throw new AppError('Correo o contraseña incorrectos', 401);
  const { row, tipoEncontrado } = match;
  // Se avisa de la suspensión solo después de verificar la contraseña, para no revelar qué correos existen.
  if (Number(row.activo) === 0) throw new AppError('Tu cuenta está inactiva. Contacta al administrador.', 403);
  const user = publicUser(row, tipoEncontrado);
  return { user, token: await createToken({ ...row, ...user, tipo_usuario: tipoEncontrado }, env) };
}

export async function getCurrentUser(env, tokenUser) {
  if (tokenUser.tipo_usuario === 'administrador') {
    const row = await env.DB.prepare('SELECT id_admin, nombre, email FROM administrador WHERE id_admin = ? LIMIT 1').bind(tokenUser.id).first();
    if (!row) throw new AppError('La cuenta ya no existe', 401);
    return publicUser(row, 'administrador');
  }
  const row = await env.DB.prepare(
    'SELECT c.id_cliente, c.nombre_completo, c.correo, c.direccion, c.avatar_url, t.telefono FROM cliente c LEFT JOIN telefono t ON t.id_cliente = c.id_cliente WHERE c.id_cliente = ? LIMIT 1'
  ).bind(tokenUser.id).first();
  if (!row) throw new AppError('La cuenta ya no existe', 401);
  return { ...publicUser(row, 'cliente'), direccion: row.direccion, telefono: row.telefono, avatar_url: row.avatar_url };
}

// Actualiza nombre, teléfono y dirección del cliente autenticado (HU "Mi perfil").
// El correo no se modifica desde aquí: es el identificador de la cuenta.
export async function updateProfile(env, tokenUser, input = {}) {
  if (tokenUser.tipo_usuario !== 'cliente') throw new AppError('Solo las cuentas de cliente tienen perfil editable', 403);
  const clean = (value) => (typeof value === 'string' ? value.trim() : '');
  const nombre = clean(input.nombre_completo ?? input.nombre);
  const direccion = clean(input.direccion);
  const telefono = clean(input.telefono);

  if (!nombre || !direccion || !telefono) throw new AppError('Por favor complete todos los campos obligatorios', 400);
  if (nombre.length > 150) throw new AppError('El nombre no puede superar 150 caracteres', 400);
  if (direccion.length > 255) throw new AppError('La dirección no puede superar 255 caracteres', 400);
  const digits = telefono.replace(/\D/g, '');
  if (telefono.length > 30 || !/^[+\d\s().-]+$/.test(telefono) || digits.length < 7 || digits.length > 15) {
    throw new AppError('Ingresa un teléfono válido, de 7 a 15 dígitos', 400);
  }

  const exists = await env.DB.prepare('SELECT id_cliente FROM cliente WHERE id_cliente = ? LIMIT 1').bind(tokenUser.id).first();
  if (!exists) throw new AppError('La cuenta ya no existe', 401);

  await env.DB.batch([
    env.DB.prepare('UPDATE cliente SET nombre_completo = ?, direccion = ? WHERE id_cliente = ?').bind(nombre, direccion, tokenUser.id),
    env.DB.prepare('INSERT INTO telefono (id_cliente, telefono) VALUES (?, ?) ON CONFLICT(id_cliente) DO UPDATE SET telefono = excluded.telefono')
      .bind(tokenUser.id, telefono)
  ]);
  return getCurrentUser(env, tokenUser);
}

// Crea el administrador inicial (equivale a startup/seedAdmin.js) si hay ADMIN_* configurados.
let seeded = false;
export async function ensureAdmin(env) {
  if (seeded) return;
  const { ADMIN_NAME: name, ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = env;
  if (!name || !email || !password) { seeded = true; return; }
  try {
    const normalized = String(email).trim().toLowerCase();
    const existing = await env.DB.prepare('SELECT id_admin FROM administrador WHERE email = ? LIMIT 1').bind(normalized).first();
    if (!existing) {
      await env.DB.prepare('INSERT INTO administrador (nombre, email, hash_contrasena) VALUES (?, ?, ?)')
        .bind(String(name).trim(), normalized, await hashPassword(String(password))).run();
    }
    seeded = true;
  } catch (error) {
    console.error('No se pudo crear el administrador inicial:', error?.message || error);
  }
}
