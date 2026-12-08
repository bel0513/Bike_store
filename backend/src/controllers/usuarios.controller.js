const usuariosService = require('../services/usuarios.service');

async function list(req, res, next) {
  try {
    return res.json({ ok: true, data: await usuariosService.listUsuarios() });
  } catch (error) {
    return next(error);
  }
}

async function setRol(req, res, next) {
  try {
    const data = await usuariosService.setUsuarioRol(req.user, req.params.tipo, req.params.id, req.body?.rol);
    const message = data.rol === 'administrador'
      ? 'Rol actualizado: la cuenta ahora tiene permisos de administrador (aplican en su próximo inicio de sesión)'
      : 'Rol actualizado a Cliente: la cuenta no tiene permisos administrativos';
    return res.json({ ok: true, message, data });
  } catch (error) {
    return next(error);
  }
}

async function setEstado(req, res, next) {
  try {
    const data = await usuariosService.setUsuarioEstado(req.user, req.params.tipo, req.params.id, req.body?.activo);
    const message = data.activo === 1
      ? 'Cuenta activada: el usuario puede volver a iniciar sesión'
      : 'Cuenta inactivada: el usuario ya no puede iniciar sesión y se conserva su historial';
    return res.json({ ok: true, message, data });
  } catch (error) {
    return next(error);
  }
}

module.exports = { list, setRol, setEstado };
