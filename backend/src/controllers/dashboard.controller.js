const dashboardService = require('../services/dashboard.service');

async function getDashboard(req, res, next) {
  try {
    return res.json({ ok: true, data: await dashboardService.getDashboard(req.query) });
  } catch (error) {
    return next(error);
  }
}

async function getReporte(req, res, next) {
  try {
    return res.json({ ok: true, data: await dashboardService.getReporte(req.query) });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getDashboard, getReporte };
