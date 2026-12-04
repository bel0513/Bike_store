const express = require('express');
const passport = require('passport');
const { createToken } = require('../utils/jwt');
const router = express.Router();

// Configuración de Google OAuth desde env
const { google } = require('../config/env');

// Ruta 1: Redirigir a Google para autenticación
router.get('/google', (req, res, next) => {
  // Usar session: false porque no necesitamos sessión de passport, solo el token
  passport.authenticate('google', { 
    scope: ['profile', 'email'],
    session: false,
    prompt: 'select_account' // Forzar selección de cuenta
  })(req, res, next);
});

// Ruta 2: Callback de Google OAuth
router.get('/google/callback', (req, res, next) => {
  passport.authenticate('google', { 
    session: false,
    failureRedirect: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/login?error=auth_failed`
  }, async (err, user, info) => {
    if (err) {
      return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/login?error=${encodeURIComponent(err.message)}`);
    }
    
    if (!user) {
      return res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/login?error=no_user`);
    }

    try {
      // Crear JWT con los datos del usuario
      const tokenPayload = {
        id: user.id,
        tipo_usuario: 'cliente',
        email: user.email,
        nombre: user.nombreCompleto
      };
      
      const token = createToken(tokenPayload);
      
      // Construir URL de redirección con el token
      const redirectUrl = new URL(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/auth/google/callback`);
      redirectUrl.searchParams.set('token', token);
      redirectUrl.searchParams.set('user', JSON.stringify({
        id: user.id,
        nombre_completo: user.nombreCompleto,
        correo: user.email,
        avatar_url: user.avatarUrl,
        tipo_usuario: 'cliente',
        rol: 'cliente'
      }));
      
      // Redirigir al frontend con el token en la URL
      res.redirect(redirectUrl.toString());
    } catch (error) {
      console.error('Error creating JWT:', error);
      res.redirect(`${process.env.FRONTEND_URL || 'http://localhost:5173'}/login?error=${encodeURIComponent('Error creando sesión')}`);
    }
  })(req, res, next);
});

module.exports = router;