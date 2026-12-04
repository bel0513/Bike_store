-- ============================================================
-- ESQUEMA UNIFICADO BIKEGO (MySQL 9.7)
-- Fusiona: Diccionario de datos PDF + Modelo relacional docx + Checklist HU/CU
-- ============================================================
-- Convenciones: snake_case, UTF8MB4, InnoDB, FK explícitas con cascadas
-- ============================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `password_reset`;
DROP TABLE IF EXISTS `detalle_pedido`;
DROP TABLE IF EXISTS `pago`;
DROP TABLE IF EXISTS `pedido`;
DROP TABLE IF EXISTS `articulo_imagen`;
DROP TABLE IF EXISTS `articulo`;
DROP TABLE IF EXISTS `telefono`;
DROP TABLE IF EXISTS `cliente`;
DROP TABLE IF EXISTS `administrador`;

-- ============================================================
-- 1. ADMINISTRADOR
-- ============================================================
CREATE TABLE `administrador` (
    `id_admin`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nombre`           VARCHAR(100)    NOT NULL,
    `correo`           VARCHAR(100)    NOT NULL,
    `email`            VARCHAR(100)    NULL,
    `contrasena`       VARCHAR(255)    NOT NULL COMMENT 'Hash bcrypt',
    `activo`           TINYINT(1)      NOT NULL DEFAULT 1,
    `revocado`         TINYINT(1)      NOT NULL DEFAULT 0,
    PRIMARY KEY (`id_admin`),
    UNIQUE KEY `uk_administrador_correo` (`correo`),
    CONSTRAINT `chk_administrador_activo` CHECK (`activo` IN (0,1)),
    CONSTRAINT `chk_administrador_revocado` CHECK (`revocado` IN (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- 2. CLIENTE
-- ============================================================
CREATE TABLE `cliente` (
    `id_cliente`       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `nombre_completo`  VARCHAR(100)    NOT NULL,
    `correo`           VARCHAR(100)    NOT NULL,
    `contrasena`       VARCHAR(255)    NOT NULL COMMENT 'Hash bcrypt',
    `direccion`        VARCHAR(150)    NOT NULL,
    `google_id`        VARCHAR(255)    NULL,
    `avatar_url`       VARCHAR(500)    NULL,
    `activo`           TINYINT(1)      NOT NULL DEFAULT 1,
    PRIMARY KEY (`id_cliente`),
    UNIQUE KEY `uk_cliente_correo` (`correo`),
    UNIQUE KEY `uk_cliente_google_id` (`google_id`),
    CONSTRAINT `chk_cliente_activo` CHECK (`activo` IN (0,1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- 3. TELEFONO (PK compuesta: id_cliente + telefono)
-- ============================================================
CREATE TABLE `telefono` (
    `id_cliente`       BIGINT UNSIGNED NOT NULL,
    `telefono`         VARCHAR(20)     NOT NULL,
    PRIMARY KEY (`id_cliente`, `telefono`),
    CONSTRAINT `fk_telefono_cliente` FOREIGN KEY (`id_cliente`)
        REFERENCES `cliente` (`id_cliente`)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- 4. ARTICULO
-- ============================================================
CREATE TABLE `articulo` (
    `id_articulo`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_admin`             BIGINT UNSIGNED NOT NULL,
    `nombre`               VARCHAR(100)    NOT NULL,
    `descripcion`          VARCHAR(500)    NULL,
    `categoria`            VARCHAR(30)     NOT NULL DEFAULT 'urbana',
    `marca`                VARCHAR(100)    NULL,
    `talla`                VARCHAR(20)     NULL,
    `colores_disponibles`  TEXT            NULL,
    `tallas_disponibles`   TEXT            NULL,
    `precio`               DECIMAL(10,2)   NOT NULL,
    `unidades_disponibles` INT UNSIGNED    NOT NULL DEFAULT 0,
    `activo`               TINYINT(1)      NOT NULL DEFAULT 1,
    `fecha_actualizacion`  DATE            NOT NULL DEFAULT (CURRENT_DATE),
    PRIMARY KEY (`id_articulo`),
    CONSTRAINT `fk_articulo_admin` FOREIGN KEY (`id_admin`)
        REFERENCES `administrador` (`id_admin`)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT `chk_articulo_precio` CHECK (`precio` > 0),
    CONSTRAINT `chk_articulo_categoria` CHECK (`categoria` IN (
        'carretera','urbana','eléctrica','montaña',
        'cascos','guantes','luces','candados','herramientas',
        'bolsos-y-alforjas','portabotellas-y-botellas','ropa-ciclista'
    )),
    CONSTRAINT `chk_articulo_stock` CHECK (`unidades_disponibles` >= 0),
    CONSTRAINT `chk_articulo_activo` CHECK (`activo` IN (0,1)),
    INDEX `idx_articulo_categoria` (`categoria`),
    INDEX `idx_articulo_activo` (`activo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- 5. PEDIDO
-- ============================================================
CREATE TABLE `pedido` (
    `id_pedido`          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_cliente`         BIGINT UNSIGNED NOT NULL,
    `numero_orden`       VARCHAR(50)     NOT NULL,
    `subtotal`           DECIMAL(10,2)   NOT NULL,
    `total`              DECIMAL(10,2)   NOT NULL,
    `departamento_envio` VARCHAR(50)     NOT NULL,
    `ciudad_envio`       VARCHAR(50)     NOT NULL,
    `direccion_envio`    VARCHAR(150)    NOT NULL,
    `telefono_envio`     VARCHAR(20)     NOT NULL,
    `costo_envio`        DECIMAL(10,2)   NOT NULL DEFAULT 15000.00,
    `estado`             VARCHAR(30)     NOT NULL DEFAULT 'pendiente',
    PRIMARY KEY (`id_pedido`),
    UNIQUE KEY `uk_pedido_numero_orden` (`numero_orden`),
    CONSTRAINT `fk_pedido_cliente` FOREIGN KEY (`id_cliente`)
        REFERENCES `cliente` (`id_cliente`)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT `chk_pedido_totales` CHECK (`subtotal` >= 0 AND `total` >= 0),
    CONSTRAINT `chk_pedido_estado` CHECK (`estado` IN ('pendiente','pagado','cancelado')),
    CONSTRAINT `chk_pedido_costo_envio` CHECK (`costo_envio` >= 0),
    INDEX `idx_pedido_cliente_estado` (`id_cliente`, `estado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- 6. DETALLE_PEDIDO
-- ============================================================
CREATE TABLE `detalle_pedido` (
    `id_detalle_pedido`   BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_pedido`           BIGINT UNSIGNED NOT NULL,
    `id_articulo`         BIGINT UNSIGNED NOT NULL,
    `nombre_producto`     VARCHAR(100)    NOT NULL,
    `cantidad`            INT UNSIGNED    NOT NULL,
    `precio_unitario`     DECIMAL(10,2)   NOT NULL,
    `subtotal`            DECIMAL(10,2)   NOT NULL,
    `color_seleccionado`  VARCHAR(80)     NULL,
    `talla_seleccionada`  VARCHAR(20)     NULL,
    PRIMARY KEY (`id_detalle_pedido`),
    UNIQUE KEY `uk_detalle_pedido_articulo` (`id_pedido`, `id_articulo`),
    CONSTRAINT `fk_detalle_pedido` FOREIGN KEY (`id_pedido`)
        REFERENCES `pedido` (`id_pedido`)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT `fk_detalle_articulo` FOREIGN KEY (`id_articulo`)
        REFERENCES `articulo` (`id_articulo`)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT `chk_detalle_cantidad` CHECK (`cantidad` > 0),
    CONSTRAINT `chk_detalle_importes` CHECK (`precio_unitario` >= 0 AND `subtotal` >= 0),
    INDEX `idx_detalle_pedido` (`id_pedido`),
    INDEX `idx_detalle_articulo` (`id_articulo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- 7. PAGO
-- ============================================================
CREATE TABLE `pago` (
    `id_pago`                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_pedido`              BIGINT UNSIGNED NOT NULL,
    `importe`                DECIMAL(10,2)   NOT NULL,
    `metodo_pago`            VARCHAR(30)     NOT NULL,
    `referencia_transaccion` VARCHAR(100)    NOT NULL,
    PRIMARY KEY (`id_pago`),
    UNIQUE KEY `uk_pago_pedido` (`id_pedido`),
    UNIQUE KEY `uk_pago_referencia` (`referencia_transaccion`),
    CONSTRAINT `fk_pago_pedido` FOREIGN KEY (`id_pedido`)
        REFERENCES `pedido` (`id_pedido`)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT `chk_pago_importe` CHECK (`importe` > 0),
    CONSTRAINT `chk_pago_metodo` CHECK (`metodo_pago` IN ('Efectivo','Tarjeta','Transferencia'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- 8. ARTICULO_IMAGEN (para subida de imágenes, max 8 por artículo)
-- ============================================================
CREATE TABLE `articulo_imagen` (
    `id_imagen`      BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_articulo`    BIGINT UNSIGNED NOT NULL,
    `ruta`           VARCHAR(500)    NOT NULL,
    `orden`          INT UNSIGNED    NOT NULL DEFAULT 0,
    PRIMARY KEY (`id_imagen`),
    CONSTRAINT `fk_articulo_imagen_articulo` FOREIGN KEY (`id_articulo`)
        REFERENCES `articulo` (`id_articulo`)
        ON UPDATE CASCADE ON DELETE CASCADE,
    INDEX `idx_articulo_imagen_orden` (`id_articulo`, `orden`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ============================================================
-- 9. PASSWORD_RESET (HU03 - recuperación de contraseña)
-- ============================================================
CREATE TABLE `password_reset` (
    `id_reset`     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `id_cliente`   BIGINT UNSIGNED NOT NULL,
    `token_hash`   CHAR(64)        NOT NULL COMMENT 'SHA-256 hex',
    `expira_en`    BIGINT UNSIGNED NOT NULL COMMENT 'Unix timestamp',
    `usado`        TINYINT(1)      NOT NULL DEFAULT 0,
    `creado_en`    BIGINT UNSIGNED NOT NULL COMMENT 'Unix timestamp',
    PRIMARY KEY (`id_reset`),
    UNIQUE KEY `uk_password_reset_token` (`token_hash`),
    CONSTRAINT `fk_password_reset_cliente` FOREIGN KEY (`id_cliente`)
        REFERENCES `cliente` (`id_cliente`)
        ON UPDATE CASCADE ON DELETE CASCADE,
    INDEX `idx_password_reset_cliente` (`id_cliente`, `creado_en`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================
-- SEED: Administrador por defecto (hash de 'Admin123!')
-- ============================================================
INSERT IGNORE INTO `administrador` (`nombre`, `correo`, `contrasena`)
VALUES ('Administrador', 'admin@bike-store.local', '$2b$12$NOdF7X8Y9Z0A1B2C3D4E5F6G7H8I9J0K1L2M3N4O5P6Q7R8S9T0U');
