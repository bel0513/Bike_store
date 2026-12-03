-- Migración complementaria para el backend Worker de BikeGo.
-- Ejecutar una sola vez en Cloudflare D1.
CREATE TABLE IF NOT EXISTS articulo_imagen (
  id_imagen INTEGER PRIMARY KEY AUTOINCREMENT,
  id_articulo INTEGER NOT NULL,
  ruta TEXT NOT NULL,
  orden INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (id_articulo) REFERENCES articulo(id_articulo) ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_articulo_imagen_articulo
  ON articulo_imagen(id_articulo, orden, id_imagen);

-- Evita que una compra concurrente deje el inventario por debajo de cero.
CREATE TRIGGER IF NOT EXISTS trg_articulo_stock_no_negativo
BEFORE UPDATE OF unidades_disponibles ON articulo
FOR EACH ROW
WHEN NEW.unidades_disponibles < 0
BEGIN
  SELECT RAISE(ABORT, 'Existencias insuficientes');
END;
