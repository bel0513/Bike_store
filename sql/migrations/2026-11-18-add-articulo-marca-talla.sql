-- Migración aditiva y repetible para el catálogo de bike_store.
-- Conserva todos los artículos, pedidos y datos existentes.
-- Los campos nuevos son opcionales para no romper artículos ya publicados.
USE bike_store;

SET @has_marca := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'articulo'
    AND column_name = 'marca'
);
SET @add_marca_sql := IF(
  @has_marca = 0,
  'ALTER TABLE articulo ADD COLUMN marca VARCHAR(100) NULL AFTER categoria',
  'SELECT 1'
);
PREPARE marca_migration_stmt FROM @add_marca_sql;
EXECUTE marca_migration_stmt;
DEALLOCATE PREPARE marca_migration_stmt;

SET @has_talla := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'articulo'
    AND column_name = 'talla'
);
SET @add_talla_sql := IF(
  @has_talla = 0,
  'ALTER TABLE articulo ADD COLUMN talla VARCHAR(20) NULL AFTER marca',
  'SELECT 1'
);
PREPARE talla_migration_stmt FROM @add_talla_sql;
EXECUTE talla_migration_stmt;
DEALLOCATE PREPARE talla_migration_stmt;
