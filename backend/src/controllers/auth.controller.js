const authService = require('../services/auth.service');

async function register(req, res, next) {
  try {
    const user = await authService.registerClient(req.body);
    return res.status(201).json({ ok: true, message: 'Cuenta de cliente creada', user });
  } catch (error) {
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.loginUser(req.body);
    return res.json({ ok: true, user: result.user, token: result.token });
  } catch (error) {
    return next(error);
  }
}

async function me(req, res, next) {
  try {
    const user = await authService.getCurrentUser(req.user);
    return res.json({ ok: true, user });
  } catch (error) {
    return next(error);
  }
}

async function updateMe(req, res, next) {
  try {
    const user = await authService.updateProfile(req.user, req.body);
    return res.json({ ok: true, message: 'Perfil actualizado correctamente', user });
  } catch (error) {
    return next(error);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const result = await authService.requestPasswordReset(req.body);
    return res.json({ ok: true, ...result });
  } catch (error) {
    return next(error);
  }
}

async function resetPassword(req, res, next) {
  try {
    const result = await authService.resetPassword(req.body);
    return res.json({ ok: true, ...result });
  } catch (error) {
    return next(error);
  }
}

module.exports = { register, login, me, updateMe, forgotPassword, resetPassword };
