-- Migración aditiva y repetible: permite "archivar" artículos que ya tienen pedidos.
-- Conserva todos los datos. Los artículos existentes quedan activos (activo = 1).
USE bike_store;

SET @has_activo := (
  SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'articulo' AND column_name = 'activo'
);
SET @ddl := IF(
  @has_activo = 0,
  'ALTER TABLE articulo ADD COLUMN activo TINYINT(1) NOT NULL DEFAULT 1',
  'SELECT 1'
);
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Tabla de imágenes subidas manualmente desde el panel (una ruta por artículo).
CREATE TABLE IF NOT EXISTS articulo_imagen (
  id_imagen BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_articulo BIGINT UNSIGNED NOT NULL,
  ruta VARCHAR(500) NOT NULL,
  orden SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_imagen),
  KEY idx_articulo_imagen_articulo_orden (id_articulo, orden, id_imagen)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SELECT id_articulo, nombre, activo FROM articulo;
