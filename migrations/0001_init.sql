-- Esquema BikeGo para Cloudflare D1 (SQLite). Seguro de repetir: usa IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS cliente (
  id_cliente INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre_completo TEXT NOT NULL,
  correo TEXT NOT NULL UNIQUE,
  hash_contrasena TEXT NOT NULL,
  google_id TEXT UNIQUE,
  avatar_url TEXT,
  direccion TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS telefono (
  id_cliente INTEGER PRIMARY KEY,
  telefono TEXT NOT NULL,
  FOREIGN KEY (id_cliente) REFERENCES cliente(id_cliente) ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS administrador (
  id_admin INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  hash_contrasena TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS articulo (
  id_articulo INTEGER PRIMARY KEY AUTOINCREMENT,
  id_admin INTEGER NOT NULL,
  nombre TEXT NOT NULL,
  descripcion TEXT,
  categoria TEXT NOT NULL DEFAULT 'urbana',
  marca TEXT,
  talla TEXT,
  colores_disponibles TEXT,
  tallas_disponibles TEXT,
  precio REAL NOT NULL,
  unidades_disponibles INTEGER NOT NULL DEFAULT 0,
  activo INTEGER NOT NULL DEFAULT 1,
  fecha_actualizacion TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_articulo_precio CHECK (precio > 0),
  -- Este CHECK es el que impide vender más unidades de las existentes (pedidos simultáneos).
  CONSTRAINT chk_articulo_stock CHECK (unidades_disponibles >= 0),
  CONSTRAINT chk_articulo_categoria CHECK (categoria IN (
    'carretera', 'urbana', 'eléctrica', 'montaña',
    'cascos', 'guantes', 'luces', 'candados', 'herramientas',
    'bolsos-y-alforjas', 'portabotellas-y-botellas', 'ropa-ciclista'
  )),
  FOREIGN KEY (id_admin) REFERENCES administrador(id_admin) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_articulo_admin ON articulo(id_admin);

CREATE TABLE IF NOT EXISTS articulo_imagen (
  id_imagen INTEGER PRIMARY KEY AUTOINCREMENT,
  id_articulo INTEGER NOT NULL,
  ruta TEXT NOT NULL,
  orden INTEGER NOT NULL DEFAULT 0,
  fecha_creacion TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_articulo) REFERENCES articulo(id_articulo) ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_articulo_imagen_articulo_orden ON articulo_imagen(id_articulo, orden, id_imagen);

CREATE TABLE IF NOT EXISTS pedido (
  id_pedido INTEGER PRIMARY KEY AUTOINCREMENT,
  id_cliente INTEGER NOT NULL,
  numero_orden TEXT NOT NULL UNIQUE,
  subtotal REAL NOT NULL,
  total REAL NOT NULL,
  departamento_envio TEXT NOT NULL,
  ciudad_envio TEXT NOT NULL,
  telefono_envio TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente',
  CONSTRAINT chk_pedido_totales CHECK (subtotal >= 0 AND total >= 0),
  CONSTRAINT chk_pedido_estado CHECK (estado IN ('pendiente', 'pagado', 'cancelado')),
  FOREIGN KEY (id_cliente) REFERENCES cliente(id_cliente) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_pedido_cliente_estado ON pedido(id_cliente, estado);

CREATE TABLE IF NOT EXISTS pago (
  id_pago INTEGER PRIMARY KEY AUTOINCREMENT,
  id_pedido INTEGER NOT NULL UNIQUE,
  importe REAL NOT NULL,
  metodo_pago TEXT NOT NULL,
  referencia_transaccion TEXT,
  CONSTRAINT chk_pago_importe CHECK (importe >= 0),
  FOREIGN KEY (id_pedido) REFERENCES pedido(id_pedido) ON UPDATE CASCADE ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS detalle_pedido (
  id_detalle_pedido INTEGER PRIMARY KEY AUTOINCREMENT,
  id_pedido INTEGER NOT NULL,
  id_articulo INTEGER NOT NULL,
  nombre_producto TEXT NOT NULL,
  color_seleccionado TEXT,
  talla_seleccionada TEXT,
  cantidad INTEGER NOT NULL,
  precio_unitario REAL NOT NULL,
  subtotal REAL NOT NULL,
  CONSTRAINT chk_detalle_cantidad CHECK (cantidad > 0),
  CONSTRAINT chk_detalle_importes CHECK (precio_unitario >= 0 AND subtotal >= 0),
  FOREIGN KEY (id_pedido) REFERENCES pedido(id_pedido) ON UPDATE CASCADE ON DELETE CASCADE,
  FOREIGN KEY (id_articulo) REFERENCES articulo(id_articulo) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_detalle_pedido ON detalle_pedido(id_pedido);
CREATE INDEX IF NOT EXISTS idx_detalle_articulo ON detalle_pedido(id_articulo);
