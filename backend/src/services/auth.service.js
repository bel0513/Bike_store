const bcrypt = require('bcrypt');
const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { createToken } = require('../utils/jwt');
const {
  requiredString,
  normalizeEmail,
  passwordValue,
  optionalString
} = require('../utils/validation');

function publicUser(row, tipo_usuario) {
  const isAdmin = tipo_usuario === 'administrador';
  const user = isAdmin
    ? {
        id_admin: row.id_admin,
        nombre: row.nombre,
        nombre_completo: row.nombre,
        email: row.email
      }
    : {
        id_cliente: row.id_cliente,
        nombre: row.nombre_completo,
        nombre_completo: row.nombre_completo,
        correo: row.correo,
        email: row.correo
      };
  user.tipo_usuario = tipo_usuario;
  user.rol = isAdmin ? 'admin' : 'cliente';
  return user;
}

async function registerClient(input = {}) {
  const nombre = requiredString(input.nombre_completo ?? input.nombre, 'nombre_completo', 150);
  const correo = normalizeEmail(input.correo ?? input.email);
  const password = passwordValue(input.contrasena ?? input.password);
  const direccion = optionalString(input.direccion, 'direccion', 255) || '';
  const telefono = optionalString(input.telefono, 'telefono', 30);

  const [clients] = await pool.execute(
    'SELECT id_cliente FROM cliente WHERE correo = ?',
    [correo]
  );
  const [admins] = await pool.execute(
    'SELECT id_admin FROM administrador WHERE email = ?',
    [correo]
  );
  if (clients.length || admins.length) {
    throw new AppError('Ya existe una cuenta con ese correo', 409);
  }

  const hash = await bcrypt.hash(password, 12);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [result] = await connection.execute(
      'INSERT INTO cliente (nombre_completo, correo, hash_contrasena, direccion) VALUES (?, ?, ?, ?)',
      [nombre, correo, hash, direccion]
    );
    if (telefono) {
      await connection.execute(
        'INSERT INTO telefono (id_cliente, telefono) VALUES (?, ?)',
        [result.insertId, telefono]
      );
    }
    await connection.commit();
    return {
      id_cliente: result.insertId,
      nombre_completo: nombre,
      correo,
      tipo_usuario: 'cliente',
      rol: 'cliente'
    };
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError('Ya existe una cuenta con ese correo', 409);
    }
    throw error;
  } finally {
    connection.release();
  }
}

async function loginUser(input = {}) {
  const correo = normalizeEmail(input.correo ?? input.email);
  const password = passwordValue(input.contrasena ?? input.password, { minLength: 1 });
  const tipo = input.tipo_usuario;
  if (tipo && !['cliente', 'administrador', 'admin'].includes(tipo)) {
    throw new AppError('tipo_usuario debe ser cliente o administrador', 400);
  }

  let clientRows = [];
  let adminRows = [];
  if (!tipo || tipo === 'cliente') {
    [clientRows] = await pool.execute(
      'SELECT id_cliente, nombre_completo, correo, hash_contrasena, activo FROM cliente WHERE correo = ? LIMIT 1',
      [correo]
    );
  }
  if (!tipo || tipo === 'administrador' || tipo === 'admin') {
    [adminRows] = await pool.execute(
      'SELECT id_admin, nombre, email, hash_contrasena, activo FROM administrador WHERE email = ? AND revocado = 0 LIMIT 1',
      [correo]
    );
  }

  // Sin tipo_usuario (lo normal: el login ya no pide elegir el tipo de cuenta) se prueba primero la
  // cuenta de administrador y después la de cliente; se entra con la que coincida la contraseña.
  const candidates = [];
  if (adminRows.length) candidates.push({ row: adminRows[0], tipoEncontrado: 'administrador' });
  if (clientRows.length) candidates.push({ row: clientRows[0], tipoEncontrado: 'cliente' });
  let match = null;
  for (const candidate of candidates) {
    if (candidate.row.hash_contrasena && await bcrypt.compare(password, candidate.row.hash_contrasena)) {
      match = candidate;
      break;
    }
  }
  if (!match) {
    throw new AppError('Correo o contraseña incorrectos', 401);
  }
  const { row, tipoEncontrado } = match;
  // Se avisa de la suspensión solo después de verificar la contraseña, para no revelar qué correos existen.
  if (Number(row.activo) === 0) {
    throw new AppError('Tu cuenta está inactiva. Contacta al administrador.', 403);
  }

  const user = publicUser(row, tipoEncontrado);
  return { user, token: createToken({ ...row, ...user, tipo_usuario: tipoEncontrado }) };
}

async function getCurrentUser(tokenUser) {
  if (tokenUser.tipo_usuario === 'administrador') {
    const [rows] = await pool.execute(
      'SELECT id_admin, nombre, email FROM administrador WHERE id_admin = ? LIMIT 1',
      [tokenUser.id]
    );
    if (!rows.length) throw new AppError('La cuenta ya no existe', 401);
    return publicUser(rows[0], 'administrador');
  }

  const [rows] = await pool.execute(
    'SELECT c.id_cliente, c.nombre_completo, c.correo, c.direccion, t.telefono FROM cliente c LEFT JOIN telefono t ON t.id_cliente = c.id_cliente WHERE c.id_cliente = ? LIMIT 1',
    [tokenUser.id]
  );
  if (!rows.length) throw new AppError('La cuenta ya no existe', 401);
  return { ...publicUser(rows[0], 'cliente'), direccion: rows[0].direccion, telefono: rows[0].telefono };
}

module.exports = { registerClient, loginUser, getCurrentUser };
