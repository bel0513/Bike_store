-- Migración aditiva y repetible para guardar opciones y variantes en bike_store.
-- No elimina ni reemplaza artículos, pedidos ni detalles existentes.
-- Ejecuta primero las migraciones de categoria y marca/talla si aún no existen.
USE bike_store;

SET @has_colores_disponibles := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'articulo'
    AND column_name = 'colores_disponibles'
);
SET @add_colores_disponibles_sql := IF(
  @has_colores_disponibles = 0,
  'ALTER TABLE articulo ADD COLUMN colores_disponibles TEXT NULL AFTER talla',
  'SELECT 1'
);
PREPARE colores_disponibles_migration_stmt FROM @add_colores_disponibles_sql;
EXECUTE colores_disponibles_migration_stmt;
DEALLOCATE PREPARE colores_disponibles_migration_stmt;

SET @has_tallas_disponibles := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'articulo'
    AND column_name = 'tallas_disponibles'
);
SET @add_tallas_disponibles_sql := IF(
  @has_tallas_disponibles = 0,
  'ALTER TABLE articulo ADD COLUMN tallas_disponibles TEXT NULL AFTER colores_disponibles',
  'SELECT 1'
);
PREPARE tallas_disponibles_migration_stmt FROM @add_tallas_disponibles_sql;
EXECUTE tallas_disponibles_migration_stmt;
DEALLOCATE PREPARE tallas_disponibles_migration_stmt;

SET @has_color_seleccionado := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'detalle_pedido'
    AND column_name = 'color_seleccionado'
);
SET @add_color_seleccionado_sql := IF(
  @has_color_seleccionado = 0,
  'ALTER TABLE detalle_pedido ADD COLUMN color_seleccionado VARCHAR(80) NULL AFTER nombre_producto',
  'SELECT 1'
);
PREPARE color_seleccionado_migration_stmt FROM @add_color_seleccionado_sql;
EXECUTE color_seleccionado_migration_stmt;
DEALLOCATE PREPARE color_seleccionado_migration_stmt;

SET @has_talla_seleccionada := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'detalle_pedido'
    AND column_name = 'talla_seleccionada'
);
SET @add_talla_seleccionada_sql := IF(
  @has_talla_seleccionada = 0,
  'ALTER TABLE detalle_pedido ADD COLUMN talla_seleccionada VARCHAR(20) NULL AFTER color_seleccionado',
  'SELECT 1'
);
PREPARE talla_seleccionada_migration_stmt FROM @add_talla_seleccionada_sql;
EXECUTE talla_seleccionada_migration_stmt;
DEALLOCATE PREPARE talla_seleccionada_migration_stmt;
