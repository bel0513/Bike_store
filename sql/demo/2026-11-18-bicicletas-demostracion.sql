-- Productos demostrativos para probar el catálogo BikeGo.
-- Precios, colores y tallas son opciones ilustrativas/editables; no son datos actuales confirmados.
-- Las unidades disponibles son el stock total del artículo, no existencias por variante.
-- Requiere que bike_store y al menos un administrador ya existan y que se hayan aplicado las migraciones.
-- No duplica productos existentes. Para los cuatro productos demo existentes, solo completa listas de opciones vacías.
USE bike_store;

INSERT INTO articulo (
  id_admin,
  nombre,
  descripcion,
  categoria,
  marca,
  talla,
  colores_disponibles,
  tallas_disponibles,
  precio,
  unidades_disponibles
)
SELECT
  admin.id_admin,
  demo.nombre,
  demo.descripcion,
  demo.categoria,
  demo.marca,
  demo.talla,
  demo.colores_disponibles,
  demo.tallas_disponibles,
  demo.precio,
  demo.unidades_disponibles
FROM (
  SELECT
    'Giant Talon 2 2026' AS nombre,
    'Bicicleta de montaña para explorar senderos y caminos mixtos.' AS descripcion,
    'montaña' AS categoria,
    'Giant' AS marca,
    'M' AS talla,
    'Negro mate, Gris grafito, Azul oscuro' AS colores_disponibles,
    'S, M, L, XL' AS tallas_disponibles,
    2499000.00 AS precio,
    5 AS unidades_disponibles
  UNION ALL SELECT
    'Specialized Allez E5',
    'Bicicleta de carretera ligera para entrenamientos y recorridos largos.',
    'carretera',
    'Specialized',
    'M',
    'Rojo, Negro mate, Blanco',
    'S, M, L, XL',
    4890000.00,
    5
  UNION ALL SELECT
    'Trek FX 2 Disc City',
    'Bicicleta híbrida urbana con frenos de disco para los trayectos diarios.',
    'urbana',
    'Trek',
    'L',
    'Negro mate, Gris, Rojo',
    'S, M, L, XL',
    1850000.00,
    5
  UNION ALL SELECT
    'Scott Aspect 940',
    'Bicicleta de montaña versátil para rutas recreativas y caminos sin pavimentar.',
    'montaña',
    'Scott',
    'M',
    'Verde oliva, Negro mate, Azul',
    'S, M, L, XL',
    3120000.00,
    5
) AS demo
CROSS JOIN (
  SELECT id_admin
  FROM administrador
  ORDER BY id_admin
  LIMIT 1
) AS admin
LEFT JOIN articulo AS existing
  ON existing.nombre = demo.nombre
  AND existing.categoria = demo.categoria
WHERE existing.id_articulo IS NULL;

-- En una base que ya recibió la versión anterior de los datos demo,
-- completa únicamente listas que estén vacías; deja intactos stock, precio y opciones personalizadas.
UPDATE articulo
SET colores_disponibles = COALESCE(NULLIF(TRIM(colores_disponibles), ''), CASE nombre
      WHEN 'Giant Talon 2 2026' THEN 'Negro mate, Gris grafito, Azul oscuro'
      WHEN 'Specialized Allez E5' THEN 'Rojo, Negro mate, Blanco'
      WHEN 'Trek FX 2 Disc City' THEN 'Negro mate, Gris, Rojo'
      WHEN 'Scott Aspect 940' THEN 'Verde oliva, Negro mate, Azul'
    END),
    tallas_disponibles = COALESCE(NULLIF(TRIM(tallas_disponibles), ''), 'S, M, L, XL')
WHERE nombre IN ('Giant Talon 2 2026', 'Specialized Allez E5', 'Trek FX 2 Disc City', 'Scott Aspect 940')
  AND categoria IN ('montaña', 'carretera', 'urbana');
