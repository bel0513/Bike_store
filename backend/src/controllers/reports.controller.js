const reportsService = require('../services/reports.service');

async function generateReport(req, res, next) {
  try {
    const { tipo, fecha_inicio, fecha_fin, formato } = req.query;
    const result = await reportsService.generateReport(tipo, fecha_inicio, fecha_fin, formato);
    
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Content-Disposition', 'attachment; filename="' + result.filename + '"');
    res.send(result.buffer);
  } catch (error) {
    return next(error);
  }
}

module.exports = { generateReport };
