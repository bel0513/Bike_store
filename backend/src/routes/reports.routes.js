const express = require('express');
const controller = require('../controllers/reports.controller');
const { authenticate, requireAdmin } = require('../middlewares/auth.middleware');

const router = express.Router();
router.use(authenticate, requireAdmin);
router.get('/exportar', controller.generateReport);

module.exports = router;
