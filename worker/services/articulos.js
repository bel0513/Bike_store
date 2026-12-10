import { AppError } from '../lib/http.js';
import { positiveId, validateArticle, moneyOut } from '../lib/validation.js';

export const IMAGE_URL_PREFIX = '/uploads/articulos/';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES_PER_ARTICLE = 8;
const R2_PREFIX = 'articulos/';
export const IMAGE_CONTENT_TYPES = { jpg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp' };

const COLUMNS = 'id_articulo, id_admin, nombre, descripcion, categoria, marca, talla, colores_disponibles, tallas_disponibles, precio, descuento_porcentaje, unidades_disponibles, fecha_actualizacion';
const IMAGE_COLUMN = '(SELECT ai.ruta FROM articulo_imagen ai WHERE ai.id_articulo = articulo.id_articulo ORDER BY ai.orden, ai.id_imagen LIMIT 1) AS imagen';

const out = (row) => ({ ...row, precio: moneyOut(row.precio) });

// Se identifica el formato real por los primeros bytes (no se confía en Content-Type).
export function detectImageType(b) {
  if (!(b instanceof Uint8Array) || b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg' };
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((v, i) => b[i] === v)) return { ext: 'png' };
  const ascii = (from, to) => String.fromCharCode(...b.subarray(from, to));
  if (ascii(0, 6) === 'GIF87a' || ascii(0, 6) === 'GIF89a') return { ext: 'gif' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return { ext: 'webp' };
  return null;
}

function bucket(env) {
  if (!env.IMAGES) {
    throw new AppError('Las imágenes subidas requieren un bucket R2 (binding IMAGES) que aún no está configurado en este despliegue', 501);
  }
  return env.IMAGES;
}

async function removeFiles(env, rutas) {
  if (!env.IMAGES) return;
  for (const ruta of rutas) {
    if (typeof ruta !== 'string' || !ruta.startsWith(IMAGE_URL_PREFIX)) continue;
    await env.IMAGES.delete(R2_PREFIX + ruta.slice(IMAGE_URL_PREFIX.length).split('/').pop()).catch(() => {});
  }
}

async function readImage(request) {
  if (Number(request.headers.get('Content-Length') || 0) > MAX_IMAGE_BYTES) {
    throw new AppError('La imagen debe ser JPG, PNG, WebP o GIF (máximo 5 MB)', 413);
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX_IMAGE_BYTES) throw new AppError('La imagen debe ser JPG, PNG, WebP o GIF (máximo 5 MB)', 413);
  const type = detectImageType(bytes);
  if (!type) throw new AppError('La imagen debe ser JPG, PNG, WebP o GIF (máximo 5 MB)', 400);
  return { bytes, type };
}

export async function listArticulos(env) {
  const { results } = await env.DB.prepare(`SELECT ${COLUMNS}, ${IMAGE_COLUMN} FROM articulo WHERE activo = 1 ORDER BY id_articulo DESC`).all();
  return results.map(out);
}

export async function getArticuloById(env, value) {
  const id = positiveId(value, 'id_articulo');
  const row = await env.DB.prepare(`SELECT ${COLUMNS}, ${IMAGE_COLUMN} FROM articulo WHERE id_articulo = ? AND activo = 1 LIMIT 1`).bind(id).first();
  if (!row) throw new AppError('Artículo no encontrado', 404);
  const { results } = await env.DB.prepare('SELECT id_imagen, ruta, orden FROM articulo_imagen WHERE id_articulo = ? ORDER BY orden, id_imagen').bind(id).all();
  return { ...out(row), imagenes: results };
}

// --- Vistas de administrador: incluyen artículos inactivos y el campo "activo". ---
const ADMIN_COLUMNS = `${COLUMNS}, activo`;

export async function listArticulosAdmin(env) {
  const { results } = await env.DB.prepare(`SELECT ${ADMIN_COLUMNS}, ${IMAGE_COLUMN} FROM articulo ORDER BY activo DESC, id_articulo DESC`).all();
  return results.map(out);
}

export async function getArticuloAdminById(env, value) {
  const id = positiveId(value, 'id_articulo');
  const row = await env.DB.prepare(`SELECT ${ADMIN_COLUMNS}, ${IMAGE_COLUMN} FROM articulo WHERE id_articulo = ? LIMIT 1`).bind(id).first();
  if (!row) throw new AppError('Artículo no encontrado', 404);
  const { results } = await env.DB.prepare('SELECT id_imagen, ruta, orden FROM articulo_imagen WHERE id_articulo = ? ORDER BY orden, id_imagen').bind(id).all();
  return { ...out(row), imagenes: results };
}

// Cambia el estado sin borrar nada: el historial de pedidos y los datos se conservan.
export async function setArticuloEstado(env, value, activo) {
  const id = positiveId(value, 'id_articulo');
  if (typeof activo !== 'boolean') throw new AppError('activo debe ser true o false', 400);
  await getArticuloAdminById(env, id);
  await env.DB.prepare('UPDATE articulo SET activo = ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id_articulo = ?').bind(activo ? 1 : 0, id).run();
  return getArticuloAdminById(env, id);
}

export async function createArticulo(env, input, adminId) {
  const data = validateArticle(input);
  const id_admin = positiveId(adminId, 'id_admin');
  const result = await env.DB.prepare(
    'INSERT INTO articulo (id_admin, nombre, descripcion, categoria, marca, talla, colores_disponibles, tallas_disponibles, precio, descuento_porcentaje, unidades_disponibles) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id_admin, data.nombre, data.descripcion, data.categoria, data.marca, data.talla, data.colores_disponibles, data.tallas_disponibles, data.precio, data.descuento_porcentaje, data.unidades_disponibles).run();
  return getArticuloAdminById(env, result.meta.last_row_id);
}

export async function updateArticulo(env, value, input) {
  const id = positiveId(value, 'id_articulo');
  const data = validateArticle(input);
  await getArticuloAdminById(env, id);
  await env.DB.prepare(
    'UPDATE articulo SET nombre = ?, descripcion = ?, categoria = ?, marca = ?, talla = ?, colores_disponibles = ?, tallas_disponibles = ?, precio = ?, descuento_porcentaje = ?, unidades_disponibles = ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id_articulo = ?'
  ).bind(data.nombre, data.descripcion, data.categoria, data.marca, data.talla, data.colores_disponibles, data.tallas_disponibles, data.precio, data.descuento_porcentaje, data.unidades_disponibles, id).run();
  return getArticuloAdminById(env, id);
}

async function rutasOf(env, id) {
  const { results } = await env.DB.prepare('SELECT ruta FROM articulo_imagen WHERE id_articulo = ?').bind(id).all();
  return results.map((r) => r.ruta);
}

export async function setArticuloImagen(env, value, request) {
  const id = positiveId(value, 'id_articulo');
  await getArticuloAdminById(env, id);
  const store = bucket(env);
  const { bytes, type } = await readImage(request);
  const filename = `${id}-${crypto.randomUUID()}.${type.ext}`;
  await store.put(R2_PREFIX + filename, bytes, { httpMetadata: { contentType: IMAGE_CONTENT_TYPES[type.ext] } });
  try {
    const old = await rutasOf(env, id);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM articulo_imagen WHERE id_articulo = ?').bind(id),
      env.DB.prepare('INSERT INTO articulo_imagen (id_articulo, ruta, orden) VALUES (?, ?, 0)').bind(id, IMAGE_URL_PREFIX + filename)
    ]);
    await removeFiles(env, old);
  } catch (error) {
    await store.delete(R2_PREFIX + filename).catch(() => {});
    throw error;
  }
  return getArticuloAdminById(env, id);
}

export async function addArticuloImagen(env, value, request) {
  const id = positiveId(value, 'id_articulo');
  await getArticuloAdminById(env, id);
  const store = bucket(env);
  const { bytes, type } = await readImage(request);
  const count = await env.DB.prepare('SELECT COUNT(*) AS total, COALESCE(MAX(orden), -1) AS max_orden FROM articulo_imagen WHERE id_articulo = ?').bind(id).first();
  if (Number(count.total) >= MAX_IMAGES_PER_ARTICLE) throw new AppError(`Cada artículo admite máximo ${MAX_IMAGES_PER_ARTICLE} imágenes`, 400);
  const filename = `${id}-${crypto.randomUUID()}.${type.ext}`;
  await store.put(R2_PREFIX + filename, bytes, { httpMetadata: { contentType: IMAGE_CONTENT_TYPES[type.ext] } });
  try {
    await env.DB.prepare('INSERT INTO articulo_imagen (id_articulo, ruta, orden) VALUES (?, ?, ?)').bind(id, IMAGE_URL_PREFIX + filename, Number(count.max_orden) + 1).run();
  } catch (error) {
    await store.delete(R2_PREFIX + filename).catch(() => {});
    throw error;
  }
  return getArticuloAdminById(env, id);
}

function normalizeImageUrl(value) {
  if (typeof value !== 'string' || !value.trim()) throw new AppError('La URL de la imagen es obligatoria', 400);
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw new AppError('La URL de la imagen no es válida', 400);
  }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || value.trim().length > 2048) {
    throw new AppError('La URL de la imagen debe usar HTTP o HTTPS y no puede incluir credenciales', 400);
  }
  return url.toString();
}

export async function addArticuloImagenUrl(env, value, input) {
  const id = positiveId(value, 'id_articulo');
  await getArticuloAdminById(env, id);
  const ruta = normalizeImageUrl(input?.url);
  const count = await env.DB.prepare('SELECT COUNT(*) AS total, COALESCE(MAX(orden), -1) AS max_orden FROM articulo_imagen WHERE id_articulo = ?').bind(id).first();
  if (Number(count.total) >= MAX_IMAGES_PER_ARTICLE) throw new AppError(`Cada artículo admite máximo ${MAX_IMAGES_PER_ARTICLE} imágenes`, 400);
  await env.DB.prepare('INSERT INTO articulo_imagen (id_articulo, ruta, orden) VALUES (?, ?, ?)').bind(id, ruta, Number(count.max_orden) + 1).run();
  return getArticuloAdminById(env, id);
}

export async function removeArticuloImagen(env, value) {
  const id = positiveId(value, 'id_articulo');
  await getArticuloAdminById(env, id);
  const old = await rutasOf(env, id);
  await env.DB.prepare('DELETE FROM articulo_imagen WHERE id_articulo = ?').bind(id).run();
  await removeFiles(env, old);
  return getArticuloAdminById(env, id);
}

export async function removeArticuloImagenById(env, articleValue, imageValue) {
  const id = positiveId(articleValue, 'id_articulo');
  const imageId = positiveId(imageValue, 'id_imagen');
  await getArticuloAdminById(env, id);
  const row = await env.DB.prepare('SELECT ruta FROM articulo_imagen WHERE id_imagen = ? AND id_articulo = ?').bind(imageId, id).first();
  if (!row) throw new AppError('Imagen no encontrada', 404);
  await env.DB.prepare('DELETE FROM articulo_imagen WHERE id_imagen = ? AND id_articulo = ?').bind(imageId, id).run();
  await removeFiles(env, [row.ruta]);
  return getArticuloAdminById(env, id);
}

export async function deleteArticulo(env, value) {
  const id = positiveId(value, 'id_articulo');
  const exists = await env.DB.prepare('SELECT id_articulo FROM articulo WHERE id_articulo = ? AND activo = 1').bind(id).first();
  if (!exists) throw new AppError('Artículo no encontrado', 404);
  const rutas = await rutasOf(env, id);
  try {
    await env.DB.prepare('DELETE FROM articulo WHERE id_articulo = ? AND activo = 1').bind(id).run();
    await removeFiles(env, rutas);
    return { id_articulo: id, archivado: false };
  } catch (error) {
    // Si el artículo ya aparece en pedidos, la clave foránea impide borrarlo: se archiva.
    if (!/FOREIGN KEY/i.test(String(error?.message))) throw error;
    await env.DB.prepare('UPDATE articulo SET activo = 0, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id_articulo = ? AND activo = 1').bind(id).run();
    return { id_articulo: id, archivado: true };
  }
}

export async function serveImage(env, filename) {
  if (!env.IMAGES || !/^[\w.-]+$/.test(filename)) return new Response('No encontrado', { status: 404 });
  const object = await env.IMAGES.get(R2_PREFIX + filename);
  if (!object) return new Response('No encontrado', { status: 404 });
  const ext = filename.split('.').pop();
  return new Response(object.body, {
    headers: {
      'Content-Type': IMAGE_CONTENT_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff'
    }
  });
}
