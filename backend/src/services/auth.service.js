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
const { assertEmailDomainExists } = require('../utils/email-domain');
const crypto = require('node:crypto');
const env = require('../config/env');

const TOKEN_TTL_SECONDS = 60 * 60;
const MIN_SECONDS_BETWEEN_REQUESTS = 60;
const GENERIC_RESET_MESSAGE = 'Si ese correo tiene una cuenta, te enviamos un enlace para restablecer la contraseña. Revisa también la carpeta de spam.';

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

function sha256Hex(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

async function sendResetMail(to, link, nombreCompleto) {
  const nombre = nombreCompleto.split(/\s+/)[0];
  const text = `Hola ${nombreCompleto}, usa este enlace para elegir una nueva contraseña (válido por 1 hora): ${link}\nSi no lo pediste, ignora este correo.`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#201d36">
    <h2>Hola ${nombre},</h2>
    <p>Recibimos una solicitud para restablecer tu contraseña de BikeGo.</p>
    <p><a href="${link}" style="display:inline-block;background:#6744e8;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Elegir nueva contraseña</a></p>
  </div>`;

  if (!env.mail.resendApiKey) {
    if (env.nodeEnv !== 'production') console.log(`[DEV] Enlace de recuperación para ${to}: ${link}`);
    return;
  }
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.mail.resendApiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.mail.from, to: [to], subject: 'Restablece tu contraseña de BikeGo', html, text })
  });
  if (!response.ok) console.error('Resend rechazó el correo, estado HTTP', response.status);
}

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
  await assertEmailDomainExists(correo);
  const password = passwordValue(input.contrasena ?? input.password, { strong: true });
  const confirmacion = input.confirmar_contrasena ?? input.confirmPassword;
  if (confirmacion !== undefined && confirmacion !== password) {
    throw new AppError('Las contraseñas no coinciden', 400);
  }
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
  let correo;
  try { correo = normalizeEmail(input.correo ?? input.email); }
  catch (error) {
    // Vacío sigue siendo 400; un correo mal escrito recibe el mismo mensaje genérico que unas credenciales erróneas.
    if (/obligatorio/.test(error.message)) throw error;
    throw new AppError('Correo o contraseña incorrectos', 401);
  }
  const password = passwordValue(input.contrasena ?? input.password, { minLength: 8 });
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

async function updateProfile(tokenUser, input = {}) {
  if (tokenUser.tipo_usuario !== 'cliente') {
    throw new AppError('Solo las cuentas de cliente tienen perfil editable', 403);
  }

  const clean = (value) => (typeof value === 'string' ? value.trim() : '');
  const nombre = clean(input.nombre_completo ?? input.nombre);
  const direccion = clean(input.direccion);
  const telefono = clean(input.telefono);

  if (!nombre || !direccion || !telefono) {
    throw new AppError('Por favor complete todos los campos obligatorios', 400);
  }
  if (nombre.length > 150) throw new AppError('El nombre no puede superar 150 caracteres', 400);
  if (direccion.length > 255) throw new AppError('La dirección no puede superar 255 caracteres', 400);
  const digits = telefono.replace(/\D/g, '');
  if (telefono.length > 30 || !/^[+\d\s().-]+$/.test(telefono) || digits.length < 7 || digits.length > 15) {
    throw new AppError('Ingresa un teléfono válido, de 7 a 15 dígitos', 400);
  }

  const [existing] = await pool.execute(
    'SELECT id_cliente FROM cliente WHERE id_cliente = ? LIMIT 1',
    [tokenUser.id]
  );
  if (!existing.length) throw new AppError('La cuenta ya no existe', 401);

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute(
      'UPDATE cliente SET nombre_completo = ?, direccion = ? WHERE id_cliente = ?',
      [nombre, direccion, tokenUser.id]
    );
    await connection.execute(
      'INSERT INTO telefono (id_cliente, telefono) VALUES (?, ?) ON DUPLICATE KEY UPDATE telefono = VALUES(telefono)',
      [tokenUser.id, telefono]
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  return getCurrentUser(tokenUser);
}

async function requestPasswordReset(input = {}) {
  const correo = normalizeEmail(input.correo ?? input.email);
  const [clients] = await pool.execute(
    'SELECT id_cliente, nombre_completo FROM cliente WHERE correo = ? LIMIT 1',
    [correo]
  );
  if (!clients.length) {
    throw new AppError('No existe una cuenta registrada con ese correo', 404);
  }

  const client = clients[0];
  const [recentRows] = await pool.execute(
    'SELECT creado_en FROM password_reset WHERE id_cliente = ? ORDER BY creado_en DESC LIMIT 1',
    [client.id_cliente]
  );
  if (recentRows.length && nowSeconds() - Number(recentRows[0].creado_en) < MIN_SECONDS_BETWEEN_REQUESTS) {
    return { message: GENERIC_RESET_MESSAGE };
  }

  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256Hex(token);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute(
      'DELETE FROM password_reset WHERE id_cliente = ? OR expira_en < ?',
      [client.id_cliente, nowSeconds()]
    );
    await connection.execute(
      'INSERT INTO password_reset (id_cliente, token_hash, expira_en, usado, creado_en) VALUES (?, ?, ?, 0, ?)',
      [client.id_cliente, tokenHash, nowSeconds() + TOKEN_TTL_SECONDS, nowSeconds()]
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  const base = env.mail.frontendUrl.replace(/\/$/, '');
  const link = `${base}/restablecer-contrasena?token=${token}`;
  await sendResetMail(correo, link, client.nombre_completo);
  return { message: GENERIC_RESET_MESSAGE };
}

async function resetPassword(input = {}) {
  const token = typeof input.token === 'string' ? input.token.trim() : '';
  if (!/^[a-f0-9]{64}$/.test(token)) {
    throw new AppError('El enlace no es válido o ya caducó. Solicita uno nuevo.', 400);
  }
  const password = passwordValue(input.contrasena ?? input.password, { strong: true });
  const tokenHash = sha256Hex(token);
  const [rows] = await pool.execute(
    'SELECT id_reset, id_cliente FROM password_reset WHERE token_hash = ? AND usado = 0 AND expira_en > ? LIMIT 1',
    [tokenHash, nowSeconds()]
  );
  if (!rows.length) {
    throw new AppError('El enlace no es válido o ya caducó. Solicita uno nuevo.', 400);
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [burn] = await connection.execute(
      'UPDATE password_reset SET usado = 1 WHERE id_reset = ? AND usado = 0',
      [rows[0].id_reset]
    );
    if (burn.affectedRows !== 1) {
      throw new AppError('El enlace no es válido o ya caducó. Solicita uno nuevo.', 400);
    }
    const hash = await bcrypt.hash(password, 12);
    await connection.execute(
      'UPDATE cliente SET hash_contrasena = ? WHERE id_cliente = ?',
      [hash, rows[0].id_cliente]
    );
    await connection.execute(
      'UPDATE administrador SET hash_contrasena = ? WHERE email = (SELECT correo FROM cliente WHERE id_cliente = ?)',
      [hash, rows[0].id_cliente]
    );
    await connection.execute(
      'DELETE FROM password_reset WHERE id_cliente = ?',
      [rows[0].id_cliente]
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  return { message: 'Contraseña actualizada. Ya puedes iniciar sesión.' };
}

module.exports = {
  registerClient,
  loginUser,
  getCurrentUser,
  updateProfile,
  requestPasswordReset,
  resetPassword
};
