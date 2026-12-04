const express = require('express');
const controller = require('../controllers/pedidos.controller');
const { authenticate, requireAdmin } = require('../middlewares/auth.middleware');

const router = express.Router();
router.use(authenticate);

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', controller.create);
router.patch('/:id/cancelar', controller.cancel);
router.post('/:id/pago-simulado', controller.pagarSimulado);  // Cliente paga (simulado)
router.post('/:id/pagos', requireAdmin, controller.confirmPayment);  // Admin confirma pago real

module.exports = router;
