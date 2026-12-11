const API_URL = 'https://api-colombia.com/api/v1';

async function getUbicaciones(endpoint) {
  const response = await fetch(`${API_URL}${endpoint}`);
  if (!response.ok) {
    throw new Error(`No fue posible cargar las ubicaciones (HTTP ${response.status}).`);
  }

  const locations = await response.json();
  if (!Array.isArray(locations) || !locations.length || !locations.every((location) =>
    location &&
    (typeof location.id === 'number' || typeof location.id === 'string') &&
    typeof location.name === 'string' &&
    location.name.trim()
  )) {
    throw new Error('La API de ubicaciones devolvió datos inválidos.');
  }

  return locations
    .map(({ id, name }) => ({ id, name }))
    .sort((first, second) => first.name.localeCompare(second.name, 'es'));
}

export function getDepartamentos() {
  return getUbicaciones('/Department');
}

export function getMunicipios(departmentId) {
  return getUbicaciones(`/Department/${encodeURIComponent(departmentId)}/cities`);
}
