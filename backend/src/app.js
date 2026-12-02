const express = require('express');
const cors = require('cors');
const pool = require('./config/db');
const authRoutes = require('./routes/auth.routes');
const articulosRoutes = require('./routes/articulos.routes');
const pedidosRoutes = require('./routes/pedidos.routes');
const { UPLOAD_ROOT } = require('./utils/image-upload');
const errorHandler = require('./middlewares/error.middleware');

const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    return res.json({ ok: true, database: 'connected', service: 'bike_store_api' });
  } catch {
    return res.status(503).json({ ok: false, database: 'unavailable', service: 'bike_store_api' });
  }
});

app.use('/uploads', express.static(UPLOAD_ROOT, {
  index: false,
  maxAge: '1h',
  setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff')
}));

app.use('/api/auth', authRoutes);
app.use('/api/articulos', articulosRoutes);
app.use('/api/pedidos', pedidosRoutes);

app.use((req, res) => {
  res.status(404).json({ ok: false, message: 'Ruta no encontrada' });
});
app.use(errorHandler);

module.exports = app;
