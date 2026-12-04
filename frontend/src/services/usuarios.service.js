import { api } from './api';

export async function getUsuarios() {
  const result = await api('/usuarios');
  return result.data || [];
}

// tipo_usuario e id identifican la cuenta tal como la devuelve getUsuarios().
export async function cambiarRolUsuario(tipo, id, rol) {
  return api(`/usuarios/${encodeURIComponent(tipo)}/${encodeURIComponent(id)}/rol`, { method: 'PATCH', body: JSON.stringify({ rol }) });
}

export async function cambiarEstadoUsuario(tipo, id, activo) {
  return api(`/usuarios/${encodeURIComponent(tipo)}/${encodeURIComponent(id)}/estado`, { method: 'PATCH', body: JSON.stringify({ activo }) });
}
