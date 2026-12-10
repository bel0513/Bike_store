const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { positiveId, requiredString, nonNegativeInteger } = require('../utils/validation');

async function articleExists(id) {
  const [rows] = await pool.execute('SELECT id_articulo FROM articulo WHERE id_articulo = ? AND activo = 1 LIMIT 1', [id]);
  if (!rows.length) throw new AppError('Artículo no encontrado', 404);
}

async function getComentarioById(id) {
  const [rows] = await pool.execute(
    `SELECT c.id_comentario, c.comentario, c.calificacion, c.fecha_creacion, cl.nombre_completo AS nombre
     FROM comentario_articulo c
     JOIN cliente cl ON cl.id_cliente = c.id_cliente
     WHERE c.id_comentario = ? LIMIT 1`,
    [id]
  );
  return rows[0] || null;
}

async function listComentarios(value) {
  const id = positiveId(value, 'id_articulo');
  await articleExists(id);
  const [rows] = await pool.execute(
    `SELECT c.id_comentario, c.comentario, c.calificacion, c.fecha_creacion, cl.nombre_completo AS nombre
     FROM comentario_articulo c
     JOIN cliente cl ON cl.id_cliente = c.id_cliente
     WHERE c.id_articulo = ?
     ORDER BY c.fecha_creacion DESC, c.id_comentario DESC`,
    [id]
  );
  return rows;
}

async function createComentario(value, input, user) {
  const id = positiveId(value, 'id_articulo');
  if (user?.tipo_usuario !== 'cliente') {
    throw new AppError('Solo las cuentas de cliente pueden agregar comentarios', 403);
  }
  const comentario = requiredString(input?.comentario, 'comentario', 1000);
  const calificacion = nonNegativeInteger(input?.calificacion, 'calificacion', { min: 1, max: 5 });
  await articleExists(id);
  const [clients] = await pool.execute('SELECT nombre_completo FROM cliente WHERE id_cliente = ? AND activo = 1 LIMIT 1', [user.id]);
  if (!clients.length) throw new AppError('Cuenta de cliente no encontrada', 404);
  const [result] = await pool.execute(
    'INSERT INTO comentario_articulo (id_articulo, id_cliente, comentario, calificacion) VALUES (?, ?, ?, ?)',
    [id, user.id, comentario, calificacion]
  );
  return getComentarioById(result.insertId);
}

module.exports = { listComentarios, createComentario };
