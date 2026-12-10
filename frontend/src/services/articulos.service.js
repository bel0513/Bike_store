import { api } from './api';

export async function getArticulos() {
  const result = await api('/articulos');
  return result.data || [];
}

export async function getArticulo(id) {
  const result = await api(`/articulos/${encodeURIComponent(id)}`);
  return result.data;
}

export async function getComentarios(id) {
  const result = await api(`/articulos/${encodeURIComponent(id)}/comentarios`);
  return result.data || [];
}

export async function addComentario(id, comentario, calificacion) {
  const result = await api(`/articulos/${encodeURIComponent(id)}/comentarios`, {
    method: 'POST',
    body: JSON.stringify({ comentario, calificacion })
  });
  return result.data;
}

// Vistas de administrador: incluyen artículos inactivos.
export async function getArticulosAdmin() {
  const result = await api('/articulos/admin/todos');
  return result.data || [];
}

export async function getArticuloAdmin(id) {
  const result = await api(`/articulos/admin/${encodeURIComponent(id)}`);
  return result.data;
}

export async function setArticuloEstado(id, activo) {
  const result = await api(`/articulos/${encodeURIComponent(id)}/estado`, { method: 'PATCH', body: JSON.stringify({ activo }) });
  return result.data;
}

export async function createArticulo(data) {
  const result = await api('/articulos', { method: 'POST', body: JSON.stringify(data) });
  return result.data;
}

export async function updateArticulo(id, data) {
  const result = await api(`/articulos/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(data) });
  return result.data;
}

export function deleteArticulo(id) {
  return api(`/articulos/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function uploadArticuloImagen(id, file) {
  const result = await api(`/articulos/${encodeURIComponent(id)}/imagen`, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
  return result.data;
}

export async function deleteArticuloImagen(id) {
  const result = await api(`/articulos/${encodeURIComponent(id)}/imagen`, { method: 'DELETE' });
  return result.data;
}

export async function addArticuloImagen(id, file) {
  const result = await api(`/articulos/${encodeURIComponent(id)}/imagenes`, { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
  return result.data;
}

export async function addArticuloImagenUrl(id, url) {
  const result = await api(`/articulos/${encodeURIComponent(id)}/imagenes/url`, {
    method: 'POST',
    body: JSON.stringify({ url })
  });
  return result.data;
}

export async function deleteArticuloImagenById(id, imageId) {
  const result = await api(`/articulos/${encodeURIComponent(id)}/imagenes/${encodeURIComponent(imageId)}`, { method: 'DELETE' });
  return result.data;
}
