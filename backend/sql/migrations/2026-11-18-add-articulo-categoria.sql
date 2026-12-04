-- Migración aditiva y repetible para la tabla articulo de bike_store.
-- Conserva tablas, artículos, pedidos y demás datos existentes.
-- Si categoria no existe, los artículos actuales reciben el valor por defecto 'urbana'.
-- Si ya existe, se conserva su contenido y se amplía el CHECK a las doce categorías.
USE bike_store;

SET @has_categoria := (
  SELECT COUNT(*)
  FROM information_schema.columns
  WHERE table_schema = DATABASE()
    AND table_name = 'articulo'
    AND column_name = 'categoria'
);
SET @add_categoria_sql := IF(
  @has_categoria = 0,
  'ALTER TABLE articulo ADD COLUMN categoria VARCHAR(30) NOT NULL DEFAULT ''urbana'' AFTER descripcion',
  'SELECT 1'
);
PREPARE categoria_migration_stmt FROM @add_categoria_sql;
EXECUTE categoria_migration_stmt;
DEALLOCATE PREPARE categoria_migration_stmt;

SET @has_categoria_check := (
  SELECT COUNT(*)
  FROM information_schema.table_constraints
  WHERE constraint_schema = DATABASE()
    AND table_name = 'articulo'
    AND constraint_name = 'chk_articulo_categoria'
    AND constraint_type = 'CHECK'
);
SET @drop_categoria_check_sql := IF(
  @has_categoria_check > 0,
  'ALTER TABLE articulo DROP CHECK chk_articulo_categoria',
  'SELECT 1'
);
PREPARE categoria_migration_stmt FROM @drop_categoria_check_sql;
EXECUTE categoria_migration_stmt;
DEALLOCATE PREPARE categoria_migration_stmt;

ALTER TABLE articulo
  ADD CONSTRAINT chk_articulo_categoria CHECK (categoria IN (
    'carretera', 'urbana', 'eléctrica', 'montaña',
    'cascos', 'guantes', 'luces', 'candados', 'herramientas',
    'bolsos-y-alforjas', 'portabotellas-y-botellas', 'ropa-ciclista'
  ));
