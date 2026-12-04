const dashboardService = require('../services/dashboard.service');

async function getDashboard(req, res, next) {
  try {
    const data = await dashboardService.getDashboardStats({});
    return res.json({ ok: true, data });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getDashboard };
