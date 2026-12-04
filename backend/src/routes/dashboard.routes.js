const express = require('express');
const controller = require('../controllers/dashboard.controller');
const { authenticate, requireAdmin } = require('../middlewares/auth.middleware');

const router = express.Router();
router.use(authenticate, requireAdmin);
router.get('/', controller.getDashboard);

module.exports = router;
