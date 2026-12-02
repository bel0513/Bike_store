const jwt = require('jsonwebtoken');
const env = require('../config/env');

function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ ok: false, message: 'Se requiere un token Bearer' });
  }

  try {
    const payload = jwt.verify(header.slice(7), env.jwt.secret);
    if (!['cliente', 'administrador'].includes(payload.tipo_usuario)) {
      return res.status(401).json({ ok: false, message: 'El token no corresponde a un usuario válido' });
    }
    req.user = {
      id: payload.tipo_usuario === 'administrador' ? payload.id_admin : payload.id_cliente,
      tipo_usuario: payload.tipo_usuario,
      rol: payload.tipo_usuario === 'administrador' ? 'admin' : 'cliente',
      nombre: payload.nombre,
      email: payload.email
    };
    return next();
  } catch {
    return res.status(401).json({ ok: false, message: 'Token inválido o expirado' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user?.tipo_usuario !== 'administrador') {
    return res.status(403).json({ ok: false, message: 'Esta operación requiere una cuenta de administrador' });
  }
  return next();
}

module.exports = { authenticate, requireAdmin };
