import { api } from './api';

export async function getPedidos() {
  const result = await api('/orders');
  return result.data || [];
}

export async function getPedido(id) {
  const result = await api(`/orders/${encodeURIComponent(id)}`);
  return result.data;
}

export async function createPedido(data) {
  const result = await api('/orders', { method: 'POST', body: JSON.stringify(data) });
  return result.data;
}

export async function cancelPedido(id) {
  const result = await api(`/orders/${encodeURIComponent(id)}/cancel`, { method: 'PATCH' });
  return result.data;
}

export async function confirmPayment(id, data) {
  return api(`/orders/${encodeURIComponent(id)}/payments`, { method: 'POST', body: JSON.stringify(data) });
}

export async function payPedidoSimulado(id, data) {
  const result = await api(`/orders/${encodeURIComponent(id)}/simulated-payment`, { method: 'POST', body: JSON.stringify(data) });
  return result.data;
}
