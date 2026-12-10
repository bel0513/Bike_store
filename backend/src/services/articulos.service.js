const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { positiveId } = require('../utils/validation');
const { validateArticle } = require('../utils/article-validation');
const fs = require('fs/promises');
const path = require('path');
const { randomUUID } = require('crypto');
const { IMAGE_DIR, IMAGE_URL_PREFIX, detectImageType } = require('../utils/image-upload');

const IMAGE_COLUMN = '(SELECT ai.ruta FROM articulo_imagen ai WHERE ai.id_articulo = articulo.id_articulo ORDER BY ai.orden, ai.id_imagen LIMIT 1) AS imagen';

async function listArticulos() {
  const [rows] = await pool.execute(
    'SELECT id_articulo, id_admin, nombre, descripcion, categoria, marca, talla, colores_disponibles, tallas_disponibles, precio, descuento_porcentaje, unidades_disponibles, fecha_actualizacion, ' + IMAGE_COLUMN + ' FROM articulo WHERE activo = 1 ORDER BY id_articulo DESC'
  );
  return rows;
}

async function getArticuloById(value) {
  const id = positiveId(value, 'id_articulo');
  const [rows] = await pool.execute(
    'SELECT id_articulo, id_admin, nombre, descripcion, categoria, marca, talla, colores_disponibles, tallas_disponibles, precio, descuento_porcentaje, unidades_disponibles, fecha_actualizacion, ' + IMAGE_COLUMN + ' FROM articulo WHERE id_articulo = ? AND activo = 1 LIMIT 1',
    [id]
  );
  if (!rows.length) throw new AppError('Artículo no encontrado', 404);
  const [images] = await pool.execute(
    'SELECT id_imagen, ruta, orden FROM articulo_imagen WHERE id_articulo = ? ORDER BY orden, id_imagen',
    [id]
  );
  return { ...rows[0], imagenes: images };
}

// --- Vistas de administrador: incluyen artículos inactivos y el campo "activo". ---
const ADMIN_COLUMNS = 'id_articulo, id_admin, nombre, descripcion, categoria, marca, talla, colores_disponibles, tallas_disponibles, precio, descuento_porcentaje, unidades_disponibles, activo, fecha_actualizacion, ';

async function listArticulosAdmin() {
  const [rows] = await pool.execute(
    'SELECT ' + ADMIN_COLUMNS + IMAGE_COLUMN + ' FROM articulo ORDER BY activo DESC, id_articulo DESC'
  );
  return rows;
}

async function getArticuloAdminById(value) {
  const id = positiveId(value, 'id_articulo');
  const [rows] = await pool.execute(
    'SELECT ' + ADMIN_COLUMNS + IMAGE_COLUMN + ' FROM articulo WHERE id_articulo = ? LIMIT 1',
    [id]
  );
  if (!rows.length) throw new AppError('Artículo no encontrado', 404);
  const [images] = await pool.execute(
    'SELECT id_imagen, ruta, orden FROM articulo_imagen WHERE id_articulo = ? ORDER BY orden, id_imagen',
    [id]
  );
  return { ...rows[0], imagenes: images };
}

// Cambia el estado sin borrar nada: el historial de pedidos y los datos se conservan.
async function setArticuloEstado(value, activo) {
  const id = positiveId(value, 'id_articulo');
  if (typeof activo !== 'boolean') throw new AppError('activo debe ser true o false', 400);
  await getArticuloAdminById(id);
  await pool.execute(
    'UPDATE articulo SET activo = ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id_articulo = ?',
    [activo ? 1 : 0, id]
  );
  return getArticuloAdminById(id);
}

async function createArticulo(input, adminId) {
  const data = validateArticle(input);
  const id_admin = positiveId(adminId, 'id_admin');
  const [result] = await pool.execute(
    'INSERT INTO articulo (id_admin, nombre, descripcion, categoria, marca, talla, colores_disponibles, tallas_disponibles, precio, descuento_porcentaje, unidades_disponibles) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id_admin, data.nombre, data.descripcion, data.categoria, data.marca, data.talla, data.colores_disponibles, data.tallas_disponibles, data.precio, data.descuento_porcentaje, data.unidades_disponibles]
  );
  return getArticuloAdminById(result.insertId);
}

async function updateArticulo(value, input) {
  const id = positiveId(value, 'id_articulo');
  const data = validateArticle(input);
  await getArticuloAdminById(id);
  await pool.execute(
    'UPDATE articulo SET nombre = ?, descripcion = ?, categoria = ?, marca = ?, talla = ?, colores_disponibles = ?, tallas_disponibles = ?, precio = ?, descuento_porcentaje = ?, unidades_disponibles = ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id_articulo = ?',
    [data.nombre, data.descripcion, data.categoria, data.marca, data.talla, data.colores_disponibles, data.tallas_disponibles, data.precio, data.descuento_porcentaje, data.unidades_disponibles, id]
  );
  return getArticuloAdminById(id);
}


async function removeFiles(rutas) {
  for (const ruta of rutas) {
    if (typeof ruta !== 'string' || !ruta.startsWith(IMAGE_URL_PREFIX)) continue;
    await fs.unlink(path.join(IMAGE_DIR, path.basename(ruta))).catch(() => {});
  }
}

async function clearImages(id) {
  const [rows] = await pool.execute('SELECT ruta FROM articulo_imagen WHERE id_articulo = ?', [id]);
  await pool.execute('DELETE FROM articulo_imagen WHERE id_articulo = ?', [id]);
  await removeFiles(rows.map((row) => row.ruta));
}

async function setArticuloImagen(value, buffer) {
  const id = positiveId(value, 'id_articulo');
  await getArticuloAdminById(id);
  const type = detectImageType(buffer);
  if (!type) throw new AppError('La imagen debe ser JPG, PNG, WebP o GIF (máximo 5 MB)', 400);

  const filename = `${id}-${randomUUID()}.${type.ext}`;
  await fs.mkdir(IMAGE_DIR, { recursive: true });
  await fs.writeFile(path.join(IMAGE_DIR, filename), buffer);
  try {
    const [old] = await pool.execute('SELECT ruta FROM articulo_imagen WHERE id_articulo = ?', [id]);
    await pool.execute('DELETE FROM articulo_imagen WHERE id_articulo = ?', [id]);
    await pool.execute('INSERT INTO articulo_imagen (id_articulo, ruta, orden) VALUES (?, ?, 0)', [id, IMAGE_URL_PREFIX + filename]);
    await removeFiles(old.map((row) => row.ruta));
  } catch (error) {
    await fs.unlink(path.join(IMAGE_DIR, filename)).catch(() => {});
    throw error;
  }
  return getArticuloAdminById(id);
}

async function removeArticuloImagen(value) {
  const id = positiveId(value, 'id_articulo');
  await getArticuloAdminById(id);
  await clearImages(id);
  return getArticuloAdminById(id);
}

const MAX_IMAGES_PER_ARTICLE = 8;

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

async function addArticuloImagen(value, buffer) {
  const id = positiveId(value, 'id_articulo');
  await getArticuloAdminById(id);
  const type = detectImageType(buffer);
  if (!type) throw new AppError('La imagen debe ser JPG, PNG, WebP o GIF (máximo 5 MB)', 400);

  const [[count]] = await pool.execute('SELECT COUNT(*) AS total, COALESCE(MAX(orden), -1) AS max_orden FROM articulo_imagen WHERE id_articulo = ?', [id]);
  if (Number(count.total) >= MAX_IMAGES_PER_ARTICLE) throw new AppError(`Cada artículo admite máximo ${MAX_IMAGES_PER_ARTICLE} imágenes`, 400);

  const filename = `${id}-${randomUUID()}.${type.ext}`;
  await fs.mkdir(IMAGE_DIR, { recursive: true });
  await fs.writeFile(path.join(IMAGE_DIR, filename), buffer);
  try {
    await pool.execute('INSERT INTO articulo_imagen (id_articulo, ruta, orden) VALUES (?, ?, ?)', [id, IMAGE_URL_PREFIX + filename, Number(count.max_orden) + 1]);
  } catch (error) {
    await fs.unlink(path.join(IMAGE_DIR, filename)).catch(() => {});
    throw error;
  }
  return getArticuloAdminById(id);
}

async function addArticuloImagenUrl(value, input) {
  const id = positiveId(value, 'id_articulo');
  await getArticuloAdminById(id);
  const ruta = normalizeImageUrl(input?.url);
  const [[count]] = await pool.execute('SELECT COUNT(*) AS total, COALESCE(MAX(orden), -1) AS max_orden FROM articulo_imagen WHERE id_articulo = ?', [id]);
  if (Number(count.total) >= MAX_IMAGES_PER_ARTICLE) throw new AppError(`Cada artículo admite máximo ${MAX_IMAGES_PER_ARTICLE} imágenes`, 400);
  await pool.execute('INSERT INTO articulo_imagen (id_articulo, ruta, orden) VALUES (?, ?, ?)', [id, ruta, Number(count.max_orden) + 1]);
  return getArticuloAdminById(id);
}

async function removeArticuloImagenById(articleValue, imageValue) {
  const id = positiveId(articleValue, 'id_articulo');
  const imageId = positiveId(imageValue, 'id_imagen');
  await getArticuloAdminById(id);
  const [rows] = await pool.execute('SELECT ruta FROM articulo_imagen WHERE id_imagen = ? AND id_articulo = ?', [imageId, id]);
  if (!rows.length) throw new AppError('Imagen no encontrada', 404);
  await pool.execute('DELETE FROM articulo_imagen WHERE id_imagen = ? AND id_articulo = ?', [imageId, id]);
  await removeFiles(rows.map((row) => row.ruta));
  return getArticuloAdminById(id);
}

async function deleteArticulo(value) {
  const id = positiveId(value, 'id_articulo');
  try {
    const [result] = await pool.execute('DELETE FROM articulo WHERE id_articulo = ? AND activo = 1', [id]);
    if (!result.affectedRows) throw new AppError('Artículo no encontrado', 404);
    await clearImages(id).catch(() => {});
    return { id_articulo: id, archivado: false };
  } catch (error) {
    // Si el artículo ya aparece en pedidos, MySQL impide borrarlo para no perder el historial.
    // En ese caso se archiva: deja de mostrarse en la tienda pero los pedidos siguen intactos.
    if (error.code !== 'ER_ROW_IS_REFERENCED_2' && error.code !== 'ER_ROW_IS_REFERENCED') throw error;
    const [result] = await pool.execute(
      'UPDATE articulo SET activo = 0, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id_articulo = ? AND activo = 1',
      [id]
    );
    if (!result.affectedRows) throw new AppError('Artículo no encontrado', 404);
    return { id_articulo: id, archivado: true };
  }
}

module.exports = { listArticulos, getArticuloById, listArticulosAdmin, getArticuloAdminById, setArticuloEstado, createArticulo, updateArticulo, deleteArticulo, setArticuloImagen, addArticuloImagen, addArticuloImagenUrl, removeArticuloImagen, removeArticuloImagenById, validateArticle };
