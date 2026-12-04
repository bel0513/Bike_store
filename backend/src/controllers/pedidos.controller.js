const pedidosService = require('../services/pedidos.service');

async function list(req, res, next) {
  try {
    return res.json({ ok: true, data: await pedidosService.listPedidos(req.user) });
  } catch (error) {
    return next(error);
  }
}

async function getById(req, res, next) {
  try {
    return res.json({ ok: true, data: await pedidosService.getPedido(req.params.id, req.user) });
  } catch (error) {
    return next(error);
  }
}

async function create(req, res, next) {
  try {
    const data = await pedidosService.createPedido(req.body, req.user);
    return res.status(201).json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

async function cancel(req, res, next) {
  try {
    const data = await pedidosService.cancelPedido(req.params.id, req.user);
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

async function confirmPayment(req, res, next) {
  try {
    const data = await pedidosService.confirmarPago(req.params.id, req.body);
    return res.status(201).json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

async function pagarSimulado(req, res, next) {
  try {
    const result = await pedidosService.pagarPedidoSimulado(req.params.id, req.body, req.user);
    return res.json({ ok: true, message: 'Pago simulado procesado', data: result });
  } catch (error) {
    return next(error);
  }
}

module.exports = { list, getById, create, cancel, confirmPayment, pagarSimulado };
