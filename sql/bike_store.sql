CREATE DATABASE bike_store CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE bike_store;
SET NAMES utf8mb4;

CREATE TABLE cliente (
 id_cliente BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 nombre_completo VARCHAR(150) NOT NULL,
 correo VARCHAR(254) NOT NULL UNIQUE,
 hash_contrasena VARCHAR(255) NOT NULL DEFAULT '',
 google_id VARCHAR(255) NULL UNIQUE,
 avatar_url VARCHAR(500) NULL,
 direccion VARCHAR(255) NOT NULL DEFAULT '',
 activo TINYINT(1) NOT NULL DEFAULT 1,
 CONSTRAINT chk_cliente_activo CHECK (activo IN (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE telefono (
 id_cliente BIGINT UNSIGNED PRIMARY KEY,
 telefono VARCHAR(30) NOT NULL,
 CONSTRAINT fk_telefono_cliente FOREIGN KEY (id_cliente)
  REFERENCES cliente(id_cliente) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE administrador (
 id_admin BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 nombre VARCHAR(150) NOT NULL,
 email VARCHAR(254) NOT NULL UNIQUE,
 hash_contrasena VARCHAR(255) NOT NULL,
 activo TINYINT(1) NOT NULL DEFAULT 1,
 revocado TINYINT(1) NOT NULL DEFAULT 0,
 CONSTRAINT chk_admin_activo CHECK (activo IN (0,1)),
 CONSTRAINT chk_admin_revocado CHECK (revocado IN (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE articulo (
 id_articulo BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 id_admin BIGINT UNSIGNED NOT NULL,
 nombre VARCHAR(150) NOT NULL,
 descripcion TEXT NULL,
 categoria VARCHAR(40) NOT NULL DEFAULT 'urbana',
 marca VARCHAR(100) NULL,
 talla VARCHAR(20) NULL,
 colores_disponibles TEXT NULL,
 tallas_disponibles TEXT NULL,
 precio DECIMAL(10,2) NOT NULL,
 unidades_disponibles INT UNSIGNED NOT NULL DEFAULT 0,
 activo TINYINT(1) NOT NULL DEFAULT 1,
 fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT chk_articulo_precio CHECK (precio > 0),
 CONSTRAINT chk_articulo_stock CHECK (unidades_disponibles >= 0),
 CONSTRAINT chk_articulo_activo CHECK (activo IN (0,1)),
 CONSTRAINT chk_articulo_categoria CHECK (categoria IN (
  'carretera','urbana','eléctrica','montaña','cascos','guantes','luces',
  'candados','herramientas','bolsos-y-alforjas','portabotellas-y-botellas','ropa-ciclista'
 )),
 CONSTRAINT fk_articulo_administrador FOREIGN KEY (id_admin)
  REFERENCES administrador(id_admin) ON UPDATE CASCADE ON DELETE RESTRICT,
 INDEX idx_articulo_admin (id_admin)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE articulo_imagen (
 id_imagen BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 id_articulo BIGINT UNSIGNED NOT NULL,
 ruta VARCHAR(2048) NOT NULL,
 orden INT NOT NULL DEFAULT 0,
 fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT fk_articulo_imagen_articulo FOREIGN KEY (id_articulo)
  REFERENCES articulo(id_articulo) ON UPDATE CASCADE ON DELETE CASCADE,
 INDEX idx_articulo_imagen_articulo_orden (id_articulo,orden,id_imagen)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pedido (
 id_pedido BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 id_cliente BIGINT UNSIGNED NOT NULL,
 numero_orden VARCHAR(50) NOT NULL UNIQUE,
 subtotal DECIMAL(10,2) NOT NULL,
 total DECIMAL(10,2) NOT NULL,
 departamento_envio VARCHAR(100) NOT NULL,
 ciudad_envio VARCHAR(100) NOT NULL,
 telefono_envio VARCHAR(30) NULL,
 direccion_envio VARCHAR(500) NOT NULL DEFAULT '',
 costo_envio DECIMAL(10,2) NOT NULL DEFAULT 0,
 estado VARCHAR(30) NOT NULL DEFAULT 'pendiente',
 fecha_creacion DATETIME NULL,
 CONSTRAINT chk_pedido_totales CHECK (subtotal >= 0 AND total >= 0),
 CONSTRAINT chk_pedido_envio CHECK (costo_envio >= 0),
 CONSTRAINT chk_pedido_estado CHECK (estado IN ('pendiente','pagado','cancelado')),
 CONSTRAINT fk_pedido_cliente FOREIGN KEY (id_cliente)
  REFERENCES cliente(id_cliente) ON UPDATE CASCADE ON DELETE RESTRICT,
 INDEX idx_pedido_cliente_estado (id_cliente,estado),
 INDEX idx_pedido_fecha (fecha_creacion)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE pago (
 id_pago BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 id_pedido BIGINT UNSIGNED NOT NULL UNIQUE,
 importe DECIMAL(10,2) NOT NULL,
 metodo_pago VARCHAR(80) NOT NULL,
 referencia_transaccion VARCHAR(150) NULL,
 CONSTRAINT chk_pago_importe CHECK (importe >= 0),
 CONSTRAINT fk_pago_pedido FOREIGN KEY (id_pedido)
  REFERENCES pedido(id_pedido) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE detalle_pedido (
 id_detalle_pedido BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 id_pedido BIGINT UNSIGNED NOT NULL,
 id_articulo BIGINT UNSIGNED NOT NULL,
 nombre_producto VARCHAR(150) NOT NULL,
 color_seleccionado VARCHAR(80) NULL,
 talla_seleccionada VARCHAR(20) NULL,
 cantidad INT UNSIGNED NOT NULL,
 precio_unitario DECIMAL(10,2) NOT NULL,
 subtotal DECIMAL(10,2) NOT NULL,
 CONSTRAINT chk_detalle_cantidad CHECK (cantidad > 0),
 CONSTRAINT chk_detalle_importes CHECK (precio_unitario >= 0 AND subtotal >= 0),
 CONSTRAINT fk_detalle_pedido FOREIGN KEY (id_pedido)
  REFERENCES pedido(id_pedido) ON UPDATE CASCADE ON DELETE CASCADE,
 CONSTRAINT fk_detalle_articulo FOREIGN KEY (id_articulo)
  REFERENCES articulo(id_articulo) ON UPDATE CASCADE ON DELETE RESTRICT,
 INDEX idx_detalle_pedido (id_pedido),
 INDEX idx_detalle_articulo (id_articulo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE password_reset (
 id_reset BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 id_cliente BIGINT UNSIGNED NOT NULL,
 token_hash VARCHAR(255) NOT NULL UNIQUE,
 expira_en BIGINT NOT NULL,
 usado TINYINT(1) NOT NULL DEFAULT 0,
 creado_en BIGINT NOT NULL,
 CONSTRAINT chk_password_reset_usado CHECK (usado IN (0,1)),
 CONSTRAINT fk_password_reset_cliente FOREIGN KEY (id_cliente)
  REFERENCES cliente(id_cliente) ON UPDATE CASCADE ON DELETE CASCADE,
 INDEX idx_password_reset_cliente (id_cliente,creado_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
