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
      'INSERT INTO cliente (nombre_completo, correo, contrasena, direccion) VALUES (?, ?, ?, ?)',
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
      'SELECT id_cliente, nombre_completo, correo, contrasena, activo FROM cliente WHERE correo = ? LIMIT 1',
      [correo]
    );
  }
  if (!tipo || tipo === 'administrador' || tipo === 'admin') {
    [adminRows] = await pool.execute(
      'SELECT id_admin, nombre, correo, contrasena, activo, revocado FROM administrador WHERE correo = ? AND revocado = 0 LIMIT 1',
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
    if (candidate.row.contrasena && await bcrypt.compare(password, candidate.row.contrasena)) {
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
      'SELECT id_admin, nombre, correo FROM administrador WHERE id_admin = ? LIMIT 1',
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


async function forgotPassword(input = {}) {
  const { normalizeEmail } = require('../utils/validation');
  const correo = normalizeEmail(input.correo ?? input.email);
  const [clients] = await pool.execute('SELECT id_cliente FROM cliente WHERE correo = ? LIMIT 1', [correo]);
  if (!clients.length) {
    // Anti-enumeración: mismo mensaje aunque no exista
    return { message: 'Si ese correo tiene una cuenta, te enviamos un enlace para restablecer la contraseña. Revisa también la carpeta de spam.' };
  }
  const id_cliente = clients[0].id_cliente;
  const crypto = require('crypto');
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiraEn = Math.floor(Date.now() / 1000) + 3600; // 1 hora
  const ahora = Math.floor(Date.now() / 1000);
  // Limpiar tokens viejos y insertar nuevo
  await pool.execute('DELETE FROM password_reset WHERE id_cliente = ? OR expira_en < ?', [id_cliente, ahora]);
  await pool.execute('INSERT INTO password_reset (id_cliente, token_hash, expira_en, creado_en, usado) VALUES (?, ?, ?, ?, 0)', [id_cliente, tokenHash, expiraEn, ahora]);
  // En dev, loguear el enlace
  if (process.env.NODE_ENV !== 'production') {
    const base = process.env.FRONTEND_URL || 'http://localhost:5173';
    console.log(`[DEV] Enlace recuperación para ${correo}: ${base}/restablecer-contrasena?token=${token}`);
  }
  return { message: 'Si ese correo tiene una cuenta, te enviamos un enlace para restablecer la contraseña. Revisa también la carpeta de spam.' };
}

async function resetPassword(input = {}) {
  const { normalizeEmail, passwordValue } = require('../utils/validation');
  const token = typeof input.token === 'string' ? input.token.trim() : '';
  if (!/^[a-f0-9]{64}$/.test(token)) throw new AppError('El enlace no es válido o ya caducó. Solicita uno nuevo.', 400);
  const password = passwordValue(input.contrasena ?? input.password);
  const crypto = require('crypto');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const ahora = Math.floor(Date.now() / 1000);
  const [rows] = await pool.execute('SELECT id_reset, id_cliente FROM password_reset WHERE token_hash = ? AND usado = 0 AND expira_en > ? LIMIT 1', [tokenHash, ahora]);
  if (!rows.length) throw new AppError('El enlace no es válido o ya caducó. Solicita uno nuevo.', 400);
  const row = rows[0];
  // Quemar token
  await pool.execute('UPDATE password_reset SET usado = 1 WHERE id_reset = ?', [row.id_reset]);
  const bcrypt = require('bcrypt');
  const hash = await bcrypt.hash(password, 12);
  // Actualizar contraseña en cliente (y en administrador si mismo correo)
  await pool.execute('UPDATE cliente SET contrasena = ? WHERE id_cliente = ?', [hash, row.id_cliente]);
  const [admins] = await pool.execute('SELECT id_admin FROM administrador WHERE correo = (SELECT correo FROM cliente WHERE id_cliente = ?)', [row.id_cliente]);
  if (admins.length) {
    await pool.execute('UPDATE administrador SET contrasena = ? WHERE id_admin = ?', [hash, admins[0].id_admin]);
  }
  await pool.execute('DELETE FROM password_reset WHERE id_cliente = ?', [row.id_cliente]);
  return { message: 'Contraseña actualizada. Ya puedes iniciar sesión.' };
}

async function updateProfile(tokenUser, input = {}) {
  if (tokenUser.tipo_usuario !== 'cliente') throw new AppError('Solo las cuentas de cliente tienen perfil editable', 403);
  const { requiredString, optionalString } = require('../utils/validation');
  const nombre_completo = requiredString(input.nombre_completo ?? input.nombre, 'nombre_completo', 100);
  const direccion = requiredString(input.direccion, 'direccion', 150);
  const telefono = optionalString(input.telefono, 'telefono', 20);
  await pool.execute('UPDATE cliente SET nombre_completo = ?, direccion = ? WHERE id_cliente = ?', [nombre_completo, direccion, tokenUser.id]);
  if (telefono) {
    await pool.execute('INSERT INTO telefono (id_cliente, telefono) VALUES (?, ?) ON DUPLICATE KEY UPDATE telefono = VALUES(telefono)', [tokenUser.id, telefono]);
  }
  const [rows] = await pool.execute('SELECT c.id_cliente, c.nombre_completo, c.correo, c.direccion, t.telefono FROM cliente c LEFT JOIN telefono t ON t.id_cliente = c.id_cliente WHERE c.id_cliente = ? LIMIT 1', [tokenUser.id]);
  return rows[0] ? { ...rows[0], tipo_usuario: 'cliente', rol: 'cliente' } : null;
}

async function pagarPedidoSimulado(id_pedido, input = {}, user) {
  if (user.tipo_usuario !== 'cliente') throw new AppError('Solo una cuenta de cliente puede pagar pedidos', 403);
  const { positiveId } = require('../utils/validation');
  const id = positiveId(id_pedido, 'id_pedido');
  const metodo = input.metodo_pago_simulado;
  const metodosPermitidos = ['nequi','pse','bancolombia','visa','mastercard','paypal','paypak','otro'];
  if (!metodo || !metodosPermitidos.includes(metodo)) throw new AppError('Elige un método de pago de demostración', 400);
  const metodosMap = { nequi: 'Nequi (simulado)', pse: 'PSE (simulado)', bancolombia: 'Bancolombia (simulado)', visa: 'Visa (simulado)', mastercard: 'Mastercard (simulado)', paypal: 'PayPal (simulado)', paypak: 'PayPak (simulado)', otro: 'Otro método (simulado)' };
  const metodoLabel = metodosMap[metodo];
  // Verificar pedido pendiente del usuario
  const [orders] = await pool.execute('SELECT id_pedido, numero_orden, total, estado FROM pedido WHERE id_pedido = ? AND id_cliente = ? AND estado = ? LIMIT 1', [id, user.id, 'pendiente']);
  if (!orders.length) throw new AppError('Pedido no encontrado o no está pendiente', 404);
  const order = orders[0];
  const [existing] = await pool.execute('SELECT id_pago FROM pago WHERE id_pedido = ? LIMIT 1', [id]);
  if (existing.length) throw new AppError('El pedido ya tiene un pago registrado', 409);
  const referencia = `SIMULADO-${order.numero_orden}`;
  await pool.execute('INSERT INTO pago (id_pedido, importe, metodo_pago, referencia_transaccion) VALUES (?, ?, ?, ?)', [id, order.total, metodoLabel, referencia]);
  await pool.execute('UPDATE pedido SET estado = ? WHERE id_pedido = ? AND estado = ?', ['pagado', id, 'pendiente']);
  return { id_pedido: order.id_pedido, numero_orden: order.numero_orden, total: order.total, estado: 'pagado', pago: { metodo_pago: metodoLabel, referencia_transaccion: referencia }, pago_simulado: true };
}


async function updatePassword(tokenUser, currentPassword, newPassword) {
  if (tokenUser.tipo_usuario !== 'cliente') throw new AppError('Solo las cuentas de cliente tienen perfil editable', 403);
  const { passwordValue } = require('../utils/validation');
  const pwd = passwordValue(newPassword);
  const [rows] = await pool.execute('SELECT contrasena FROM cliente WHERE id_cliente = ? LIMIT 1', [tokenUser.id]);
  if (!rows.length) throw new AppError('La cuenta ya no existe', 401);
  const bcrypt = require('bcrypt');
  if (!rows[0].contrasena || !(await bcrypt.compare(currentPassword, rows[0].contrasena))) {
    throw new AppError('La contraseña actual ingresada no es correcta', 400);
  }
  const hash = await bcrypt.hash(pwd, 12);
  await pool.execute('UPDATE cliente SET contrasena = ? WHERE id_cliente = ?', [hash, tokenUser.id]);
  // Also update administrador if same email
  await pool.execute('UPDATE administrador SET contrasena = ? WHERE correo = (SELECT correo FROM cliente WHERE id_cliente = ?)', [hash, tokenUser.id]);
  return { message: 'Contraseña actualizada. Ya puedes iniciar sesión.' };
}

module.exports = { registerClient, loginUser, getCurrentUser, forgotPassword, resetPassword, updateProfile, updatePassword, pagarPedidoSimulado };
