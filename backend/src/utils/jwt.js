const jwt = require('jsonwebtoken');
const env = require('../config/env');

function createToken(user) {
  const isAdmin = user.tipo_usuario === 'administrador';
  const id = isAdmin ? user.id_admin : user.id_cliente;
  return jwt.sign(
    {
      tipo_usuario: user.tipo_usuario,
      rol: isAdmin ? 'admin' : 'cliente',
      nombre: user.nombre_completo || user.nombre,
      email: user.correo || user.email,
      ...(isAdmin ? { id_admin: id } : { id_cliente: id })
    },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn, subject: `${user.tipo_usuario}:${id}` }
  );
}

module.exports = { createToken };
