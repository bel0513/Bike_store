const express = require('express');
const cors = require('cors');
const session = require('express-session');
const { passport } = require('./services/oauth.service');
const pool = require('./config/db');
const authRoutes = require('./routes/auth.routes');
const articulosRoutes = require('./routes/articulos.routes');
const pedidosRoutes = require('./routes/pedidos.routes');
const usuariosRoutes = require('./routes/usuarios.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const reportsRoutes = require('./routes/reports.routes');
const oauthRoutes = require('./routes/oauth.routes');
const oauthVerifyRoutes = require('./routes/oauth-verify.routes');
const { UPLOAD_ROOT } = require('./utils/image-upload');
const errorHandler = require('./middlewares/error.middleware');
const env = require('./config/env');

const app = express();
app.disable('x-powered-by');

// Configuración de CORS
app.use(cors({
  origin: env.frontend.url,
  credentials: true
}));

app.use(express.json({ limit: '1mb' }));

// Configurar Passport con sesión (requerido para OAuth)
app.use(session({
  secret: env.sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: env.nodeEnv === 'production',
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000 // 24 horas
  }
}));

// Inicializar Passport
app.use(passport.initialize());
app.use(passport.session());

// Health check
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    return res.json({ ok: true, database: 'connected', service: 'bike_store_api' });
  } catch {
    return res.status(503).json({ ok: false, database: 'unavailable', service: 'bike_store_api' });
  }
});

// Servir uploads estáticos
app.use('/uploads', express.static(UPLOAD_ROOT, {
  index: false,
  maxAge: '1h',
  setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff')
}));

// Rutas de la API
app.use('/api/auth', authRoutes);
app.use('/api/articulos', articulosRoutes);
app.use('/api/pedidos', pedidosRoutes);
app.use('/api/usuarios', usuariosRoutes);
app.use('/api/admin/dashboard', dashboardRoutes);
app.use('/api/admin/reportes', reportsRoutes);
app.use('/auth', oauthRoutes);        // OAuth en /auth (no /api/auth)
app.use('/api/auth', oauthVerifyRoutes); // Verificación POST de token Google

// 404 handler
app.use((req, res) => {
  res.status(404).json({ ok: false, message: 'Ruta no encontrada' });
});

// Error handler
app.use(errorHandler);

module.exports = app;
