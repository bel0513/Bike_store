const passport = require('passport');
const { Strategy: GoogleStrategy } = require('passport-google-oauth20');
const pool = require('../config/db');
const { createToken } = require('../utils/jwt');
const AppError = require('../utils/AppError');
const env = require('../config/env');

// Configurar estrategia de Google SOLO si hay credenciales
if (env.google.clientId && env.google.clientSecret) {
  passport.use(new GoogleStrategy({
    clientID: env.google.clientId,
    clientSecret: env.google.clientSecret,
    callbackURL: env.google.callbackUrl,
    scope: ['profile', 'email'],
  }, async (accessToken, refreshToken, profile, done) => {
    try {
      const { id, emails, name, photos } = profile;
      const email = emails[0].value.toLowerCase();
      const nombreCompleto = name.givenName + (name.familyName ? ' ' + name.familyName : '');
      const avatarUrl = photos[0]?.value || null;

      // Buscar si ya existe cliente con ese correo
      let [[client = null]] = await pool.execute('SELECT id_cliente, nombre_completo, correo, google_id, avatar_url, activo FROM cliente WHERE correo = ? LIMIT 1', [email]);
      if (!client) {
        // Crear nuevo cliente con Google
        const [result] = await pool.execute(
          'INSERT INTO cliente (nombre_completo, correo, google_id, avatar_url, direccion, activo) VALUES (?, ?, ?, ?, \'\', 1)',
          [nombreCompleto, email, id, avatarUrl]
        );
        client = { id_cliente: result.insertId, nombre_completo, correo: email, google_id: id, avatar_url: avatarUrl, activo: 1 };
      } else if (!client.google_id) {
        // Vincular cuenta existente a Google
        await pool.execute('UPDATE cliente SET google_id = ?, avatar_url = ? WHERE id_cliente = ?', [id, avatarUrl, client.id_cliente]);
        client.google_id = id;
        client.avatar_url = avatarUrl;
      }

      if (Number(client.activo) === 0) {
        return done(new AppError('Tu cuenta está inactiva. Contacta al administrador.', 403));
      }

      const user = {
        id_cliente: client.id_cliente,
        nombre_completo: client.nombre_completo,
        correo: client.correo,
        google_id: client.google_id,
        avatar_url: client.avatar_url,
        tipo_usuario: 'cliente',
        rol: 'cliente'
      };
      return done(null, user);
    } catch (error) {
      return done(error);
    }
  }));
}

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

async function googleVerify(input = {}) {
  return { ok: false, message: 'Verificación de token Google no implementada en backend Express' };
}

// Exportar la instancia de passport YA CONFIGURADA
module.exports = { passport, googleVerify };
