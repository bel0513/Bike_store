import { api } from './api';

export async function getReporteVentas({ desde, hasta } = {}) {
  const params = new URLSearchParams();
  if (desde) params.set('desde', desde);
  if (hasta) params.set('hasta', hasta);
  const query = params.toString();
  const result = await api(`/dashboard/reporte${query ? `?${query}` : ''}`);
  return result.data;
}

// desde / hasta: 'AAAA-MM-DD' (ambos opcionales; sin ellos se consulta todo el historial)
export async function getDashboard({ desde, hasta } = {}) {
  const params = new URLSearchParams();
  if (desde) params.set('desde', desde);
  if (hasta) params.set('hasta', hasta);
  const query = params.toString();
  const result = await api(`/dashboard${query ? `?${query}` : ''}`);
  return result.data;
}
