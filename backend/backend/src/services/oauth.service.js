const passport = require('passport');
const { Strategy: GoogleStrategy } = require('passport-google-oauth20');
const pool = require('../config/db');
const { createToken } = require('../utils/jwt');
const AppError = require('../utils/AppError');
const env = require('../config/env');

// Configurar estrategia de Google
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

    // Buscar si ya existe un cliente con ese correo o google_id
    let [existingClient] = await pool.execute(
      'SELECT id_cliente, nombre_completo, correo, activo FROM cliente WHERE correo = ? LIMIT 1',
      [email]
    );

    if (existingClient.length > 0) {
      if (Number(existingClient[0].activo) === 0) return done(new Error('Tu cuenta está inactiva. Contacta al administrador.'));
      // Usuario ya registrado con este correo (autenticación tradicional)
      return done(null, {
        id: existingClient[0].id_cliente,
        tipo_usuario: 'cliente',
        email,
        nombreCompleto: existingClient[0].nombre_completo,
        avatarUrl: existingClient[0].avatar_url || avatarUrl,
        isSocialLogin: true
      });
    }

    // Verificar si ya tiene google_id asociado (cuenta mixta)
    const [withGoogleId] = await pool.execute(
      'SELECT id_cliente, nombre_completo, correo, activo FROM cliente WHERE google_id = ? LIMIT 1',
      [id]
    );

    if (withGoogleId.length > 0) {
      if (Number(withGoogleId[0].activo) === 0) return done(new Error('Tu cuenta está inactiva. Contacta al administrador.'));
      return done(null, {
        id: withGoogleId[0].id_cliente,
        tipo_usuario: 'cliente',
        email: withGoogleId[0].correo,
        nombreCompleto: withGoogleId[0].nombre_completo,
        avatarUrl: withGoogleId[0].avatar_url || avatarUrl,
        isSocialLogin: true
      });
    }

    // Crear nueva cuenta de cliente con datos de Google
    const [result] = await pool.execute(
      `INSERT INTO cliente (nombre_completo, correo, hash_contrasena, direccion, google_id, avatar_url) 
       VALUES (?, ?, '', '', ?, ?)`,
      [nombreCompleto, email, id, avatarUrl]
    );

    return done(null, {
      id: result.insertId,
      tipo_usuario: 'cliente',
      email,
      nombreCompleto,
      avatarUrl,
      isSocialLogin: true
    });
  } catch (error) {
    console.error('Error en Google OAuth strategy:', error);
    return done(error, null);
  }
}));

// Serializar y deserializar para Passport
passport.serializeUser((user, done) => {
  done(null, user);
});

passport.deserializeUser((user, done) => {
  done(null, user);
});

module.exports = passport;