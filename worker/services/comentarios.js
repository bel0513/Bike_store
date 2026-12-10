import { AppError } from '../lib/http.js';
import { positiveId, requiredString, nonNegativeInteger } from '../lib/validation.js';

async function articleExists(env, id) {
  const row = await env.DB.prepare('SELECT id_articulo FROM articulo WHERE id_articulo = ? AND activo = 1 LIMIT 1').bind(id).first();
  if (!row) throw new AppError('Artículo no encontrado', 404);
}

async function getComentarioById(env, id) {
  return env.DB.prepare(
    `SELECT c.id_comentario, c.comentario, c.calificacion, c.fecha_creacion, cl.nombre_completo AS nombre
     FROM comentario_articulo c
     JOIN cliente cl ON cl.id_cliente = c.id_cliente
     WHERE c.id_comentario = ? LIMIT 1`
  ).bind(id).first();
}

export async function listComentarios(env, value) {
  const id = positiveId(value, 'id_articulo');
  await articleExists(env, id);
  const { results } = await env.DB.prepare(
    `SELECT c.id_comentario, c.comentario, c.calificacion, c.fecha_creacion, cl.nombre_completo AS nombre
     FROM comentario_articulo c
     JOIN cliente cl ON cl.id_cliente = c.id_cliente
     WHERE c.id_articulo = ?
     ORDER BY c.fecha_creacion DESC, c.id_comentario DESC`
  ).bind(id).all();
  return results;
}

export async function createComentario(env, value, input, user) {
  const id = positiveId(value, 'id_articulo');
  if (user?.tipo_usuario !== 'cliente') {
    throw new AppError('Solo las cuentas de cliente pueden agregar comentarios', 403);
  }
  const comentario = requiredString(input?.comentario, 'comentario', 1000);
  const calificacion = nonNegativeInteger(input?.calificacion, 'calificacion', { min: 1, max: 5 });
  await articleExists(env, id);
  const client = await env.DB.prepare('SELECT nombre_completo FROM cliente WHERE id_cliente = ? AND activo = 1 LIMIT 1').bind(user.id).first();
  if (!client) throw new AppError('Cuenta de cliente no encontrada', 404);
  const result = await env.DB.prepare(
    'INSERT INTO comentario_articulo (id_articulo, id_cliente, comentario, calificacion) VALUES (?, ?, ?, ?)'
  ).bind(id, user.id, comentario, calificacion).run();
  return getComentarioById(env, result.meta.last_row_id);
}
