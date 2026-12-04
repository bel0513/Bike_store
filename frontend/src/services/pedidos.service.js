import { api } from './api';

export async function getPedidos() {
  const result = await api('/pedidos');
  return result.data || [];
}

export async function getPedido(id) {
  const result = await api(`/pedidos/${encodeURIComponent(id)}`);
  return result.data;
}

export async function createPedido(data) {
  const result = await api('/pedidos', { method: 'POST', body: JSON.stringify(data) });
  return result.data;
}

export async function cancelPedido(id) {
  return api(`/pedidos/${encodeURIComponent(id)}/cancelar`, { method: 'PATCH' });
}

export async function confirmPayment(id, data) {
  return api(`/pedidos/${encodeURIComponent(id)}/pagos`, { method: 'POST', body: JSON.stringify(data) });
}

export async function payPedidoSimulado(id, data) {
  const result = await api(`/pedidos/${encodeURIComponent(id)}/pago-simulado`, { method: 'POST', body: JSON.stringify(data) });
  return result.data;
}
