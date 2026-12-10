const express = require('express');
const { IMAGE_MIME_TYPES, MAX_IMAGE_BYTES } = require('../utils/image-upload');
const controller = require('../controllers/articulos.controller');
const { authenticate, requireAdmin } = require('../middlewares/auth.middleware');

const router = express.Router();

router.get('/', controller.list);
// Rutas de administrador: deben ir antes de '/:id' para que "admin" no se tome como un id.
router.get('/admin/todos', authenticate, requireAdmin, controller.listAdmin);
router.get('/admin/:id', authenticate, requireAdmin, controller.getByIdAdmin);
router.get('/:id/comentarios', controller.listComments);
router.post('/:id/comentarios', authenticate, controller.createComment);
router.get('/:id', controller.getById);
router.patch('/:id/estado', authenticate, requireAdmin, controller.setEstado);
router.post('/', authenticate, requireAdmin, controller.create);
router.put('/:id', authenticate, requireAdmin, controller.update);
router.put('/:id/imagen', authenticate, requireAdmin, express.raw({ type: IMAGE_MIME_TYPES, limit: MAX_IMAGE_BYTES }), controller.uploadImage);
router.post('/:id/imagenes/url', authenticate, requireAdmin, controller.addImageUrl);
router.post('/:id/imagenes', authenticate, requireAdmin, express.raw({ type: IMAGE_MIME_TYPES, limit: MAX_IMAGE_BYTES }), controller.addImage);
router.delete('/:id/imagenes/:imageId', authenticate, requireAdmin, controller.removeImageById);
router.delete('/:id/imagen', authenticate, requireAdmin, controller.removeImage);
router.delete('/:id', authenticate, requireAdmin, controller.remove);

module.exports = router;
