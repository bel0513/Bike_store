-- Productos de demostración para D1 (SQLite). No duplica los que ya existan.
-- Requiere que ya exista un administrador (se crea solo con las variables
-- ADMIN_NAME / ADMIN_EMAIL / ADMIN_PASSWORD en la primera petición a la API).
-- Uso: npx wrangler d1 execute bikestore --remote --file=./sql/d1/demo.sql
INSERT INTO articulo (id_admin, nombre, descripcion, categoria, marca, talla, colores_disponibles, tallas_disponibles, precio, unidades_disponibles)
SELECT (SELECT id_admin FROM administrador ORDER BY id_admin LIMIT 1),
       demo.nombre, demo.descripcion, demo.categoria, demo.marca, demo.talla,
       demo.colores, demo.tallas, demo.precio, demo.unidades
FROM (
  SELECT 'Giant Talon 2 2026' AS nombre, 'Bicicleta de montaña para explorar senderos y caminos mixtos.' AS descripcion, 'montaña' AS categoria, 'Giant' AS marca, 'M' AS talla, 'Negro mate, Gris grafito, Azul oscuro' AS colores, 'S, M, L, XL' AS tallas, 2499000.00 AS precio, 5 AS unidades
  UNION ALL SELECT 'Specialized Allez E5', 'Bicicleta de carretera ligera para entrenamientos y recorridos largos.', 'carretera', 'Specialized', 'M', 'Rojo, Negro mate, Blanco', 'S, M, L, XL', 4890000.00, 5
  UNION ALL SELECT 'Trek FX 2 Disc City', 'Bicicleta híbrida urbana con frenos de disco para los trayectos diarios.', 'urbana', 'Trek', 'L', 'Negro mate, Gris, Rojo', 'S, M, L, XL', 1850000.00, 5
  UNION ALL SELECT 'Scott Aspect 940', 'Bicicleta de montaña versátil para rutas recreativas y caminos sin pavimentar.', 'montaña', 'Scott', 'M', 'Verde oliva, Negro mate, Azul', 'S, M, L, XL', 3120000.00, 5
) AS demo
WHERE (SELECT COUNT(*) FROM administrador) > 0
  AND NOT EXISTS (SELECT 1 FROM articulo a WHERE a.nombre = demo.nombre AND a.categoria = demo.categoria);
