const express = require('express');
const { IMAGE_MIME_TYPES, MAX_IMAGE_BYTES } = require('../utils/image-upload');
const controller = require('../controllers/articulos.controller');
const { authenticate, requireAdmin } = require('../middlewares/auth.middleware');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', authenticate, requireAdmin, controller.create);
router.put('/:id', authenticate, requireAdmin, controller.update);
router.put('/:id/imagen', authenticate, requireAdmin, express.raw({ type: IMAGE_MIME_TYPES, limit: MAX_IMAGE_BYTES }), controller.uploadImage);
router.post('/:id/imagenes', authenticate, requireAdmin, express.raw({ type: IMAGE_MIME_TYPES, limit: MAX_IMAGE_BYTES }), controller.addImage);
router.delete('/:id/imagenes/:imageId', authenticate, requireAdmin, controller.removeImageById);
router.delete('/:id/imagen', authenticate, requireAdmin, controller.removeImage);
router.delete('/:id', authenticate, requireAdmin, controller.remove);

module.exports = router;
