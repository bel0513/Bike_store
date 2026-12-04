const jwt = require('jsonwebtoken');
const env = require('../config/env');
const pool = require('../config/db');

// El token solo prueba quién inició sesión. Se consulta la base de datos en cada petición para que
// inactivar una cuenta o quitarle el rol de administrador surta efecto de inmediato, sin esperar a
// que el token expire.
async function accountIsActive(payload) {
  if (payload.tipo_usuario === 'administrador') {
    const [rows] = await pool.execute('SELECT activo, revocado FROM administrador WHERE id_admin = ? LIMIT 1', [payload.id_admin]);
    return rows.length > 0 && Number(rows[0].activo) === 1 && Number(rows[0].revocado) === 0;
  }
  const [rows] = await pool.execute('SELECT activo FROM cliente WHERE id_cliente = ? LIMIT 1', [payload.id_cliente]);
  return rows.length > 0 && Number(rows[0].activo) === 1;
}

async function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ ok: false, message: 'Se requiere un token Bearer' });
  }

  let payload;
  try {
    payload = jwt.verify(header.slice(7), env.jwt.secret);
  } catch {
    return res.status(401).json({ ok: false, message: 'Token inválido o expirado' });
  }
  if (!['cliente', 'administrador'].includes(payload.tipo_usuario)) {
    return res.status(401).json({ ok: false, message: 'El token no corresponde a un usuario válido' });
  }

  try {
    if (!(await accountIsActive(payload))) {
      return res.status(401).json({ ok: false, message: 'Tu cuenta está inactiva o ya no tiene acceso' });
    }
  } catch (error) {
    return next(error);
  }

  req.user = {
    id: payload.tipo_usuario === 'administrador' ? payload.id_admin : payload.id_cliente,
    tipo_usuario: payload.tipo_usuario,
    rol: payload.tipo_usuario === 'administrador' ? 'admin' : 'cliente',
    nombre: payload.nombre,
    email: payload.email
  };
  return next();
}

function requireAdmin(req, res, next) {
  if (req.user?.tipo_usuario !== 'administrador') {
    return res.status(403).json({ ok: false, message: 'Esta operación requiere una cuenta de administrador' });
  }
  return next();
}

module.exports = { authenticate, requireAdmin };
