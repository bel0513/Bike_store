import { api } from './api';

export async function getDashboard(filters = {}) {
  const params = new URLSearchParams();
  if (filters.fecha_inicio) params.append('fecha_inicio', filters.fecha_inicio);
  if (filters.fecha_fin) params.append('fecha_fin', filters.fecha_fin);
  const result = await api('/admin/dashboard?' + params.toString());
  return result.data;
}

export async function exportReport(tipo, fecha_inicio, fecha_fin, formato) {
  const params = new URLSearchParams({ tipo: tipo, formato: formato });
  if (fecha_inicio) params.append('fecha_inicio', fecha_inicio);
  if (fecha_fin) params.append('fecha_fin', fecha_fin);
  const baseUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3000/api' : '/api');
  const response = await fetch(baseUrl + '/admin/reportes/exportar?' + params.toString(), {
    headers: { 'Authorization': 'Bearer ' + localStorage.getItem('bikego_token') }
  });
  if (!response.ok) {
    const err = await response.json().catch(function() { return { message: 'Error al generar informe' }; });
    throw new Error(err.message);
  }
  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const cd = response.headers.get('Content-Disposition');
  a.download = cd ? cd.split('filename=')[1].replace(/"/g, '') : ('informe_' + tipo + '.' + formato);
  a.click();
  window.URL.revokeObjectURL(url);
}
