const express = require('express');
const controller = require('../controllers/usuarios.controller');
const { authenticate, requireAdmin } = require('../middlewares/auth.middleware');

const router = express.Router();

// Todo el módulo es exclusivo del administrador.
router.use(authenticate, requireAdmin);
router.get('/', controller.list);
router.put('/:tipo/:id/rol', controller.setRol);
router.put('/:tipo/:id/estado', controller.setEstado);
router.patch('/:tipo/:id/rol', controller.setRol);
router.patch('/:tipo/:id/estado', controller.setEstado);

module.exports = router;
