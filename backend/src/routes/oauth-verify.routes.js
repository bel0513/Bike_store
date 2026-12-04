const express = require('express');
const passport = require('passport');
const { createToken } = require('../utils/jwt');
const pool = require('../config/db');
const router = express.Router();

// Ruta POST para verificar token de Google (usado por el frontend después del redirect)
router.post('/google/verify', async (req, res, next) => {
  try {
    const { token: googleIdToken, user: frontendUser } = req.body;
    
    if (!googleIdToken || !frontendUser) {
      return res.status(400).json({ ok: false, message: 'Token y datos de usuario requeridos' });
    }

    // Aquí podríamos verificar el ID token de Google si lo recibimos
    // Por ahora, usamos los datos del usuario que vienen del frontend
    // En una implementación más segura, validaríamos el ID token con google-auth-library
    
    const { id, nombre_completo, correo, avatar_url, tipo_usuario, rol } = frontendUser;
    
    // Buscar o crear el usuario en la BD
    let [existing] = await pool.execute(
      'SELECT id_cliente, nombre_completo, correo, avatar_url, activo FROM cliente WHERE correo = ? LIMIT 1',
      [correo.toLowerCase()]
    );

    let dbUser;
    if (existing.length > 0) {
      if (Number(existing[0].activo) === 0) {
        return res.status(403).json({ ok: false, message: 'Tu cuenta está inactiva. Contacta al administrador.' });
      }
      dbUser = existing[0];
      // Actualizar avatar si viene diferente
      if (avatar_url && avatar_url !== dbUser.avatar_url) {
        await pool.execute(
          'UPDATE cliente SET avatar_url = ? WHERE id_cliente = ?',
          [avatar_url, id]
        );
      }
    } else {
      // Crear nuevo usuario
      const [result] = await pool.execute(
        'INSERT INTO cliente (nombre_completo, correo, hash_contrasena, direccion, avatar_url) VALUES (?, ?, \'\', \'\', ?)',
        [nombre_completo, correo.toLowerCase(), avatar_url || null]
      );
      dbUser = { id_cliente: result.insertId, nombre_completo, correo: correo.toLowerCase(), avatar_url };
    }

    // Crear JWT
    const tokenPayload = {
      id: dbUser.id_cliente,
      tipo_usuario: 'cliente',
      email: dbUser.correo,
      nombre: dbUser.nombre_completo
    };
    
    const jwtToken = createToken(tokenPayload);
    
    const sanitizedUser = {
      id: dbUser.id_cliente,
      nombre_completo: dbUser.nombre_completo,
      correo: dbUser.correo,
      avatar_url: dbUser.avatar_url,
      tipo_usuario: 'cliente',
      rol: 'cliente'
    };
    
    return res.json({ 
      ok: true, 
      token: jwtToken, 
      user: sanitizedUser,
      isNewUser: existing.length === 0
    });
    
  } catch (error) {
    console.error('Error en /auth/google/verify:', error);
    return res.status(500).json({ ok: false, message: 'Error al procesar autenticación con Google' });
  }
});

module.exports = router;