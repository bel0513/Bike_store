const AppError = require('../utils/AppError');

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error instanceof AppError) {
    return res.status(error.status).json({ ok: false, message: error.message });
  }

  if (error.type === 'entity.too.large') {
    return res.status(413).json({ ok: false, message: 'La solicitud supera el tamaño permitido' });
  }
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({ ok: false, message: 'El cuerpo JSON no es válido' });
  }
  if (error.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({ ok: false, message: 'Ya existe un registro con esos datos' });
  }
  if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.code === 'ER_ROW_IS_REFERENCED') {
    return res.status(409).json({ ok: false, message: 'No se puede eliminar: el registro está relacionado con pedidos u otros datos' });
  }
  if (error.code === 'ER_NO_REFERENCED_ROW_2' || error.code === 'ER_NO_REFERENCED_ROW') {
    return res.status(400).json({ ok: false, message: 'La referencia indicada no existe' });
  }

  if (process.env.NODE_ENV !== 'production') console.error(error);
  return res.status(500).json({ ok: false, message: 'Error interno del servidor' });
}

module.exports = errorHandler;
