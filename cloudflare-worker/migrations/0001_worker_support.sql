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

-- Garantiza que ninguna compra deje el inventario negativo.
-- El Worker descuenta stock sin WHERE de disponibilidad para que este trigger
-- pueda abortar y revertir el batch completo si no hay existencias.
CREATE TRIGGER IF NOT EXISTS trg_articulo_stock_no_negativo
BEFORE UPDATE OF unidades_disponibles ON articulo
FOR EACH ROW
WHEN NEW.unidades_disponibles < 0
BEGIN
  SELECT RAISE(ABORT, 'Existencias insuficientes');
END;

-- Devuelve el stock una sola vez al cambiar un pedido pendiente a cancelado.
CREATE TRIGGER IF NOT EXISTS trg_pedido_devolver_stock
AFTER UPDATE OF estado ON pedido
FOR EACH ROW
WHEN OLD.estado = 'pendiente' AND NEW.estado = 'cancelado'
BEGIN
  UPDATE articulo
  SET unidades_disponibles = unidades_disponibles + (
    SELECT COALESCE(SUM(dp.cantidad), 0)
    FROM detalle_pedido dp
    WHERE dp.id_pedido = NEW.id_pedido
      AND dp.id_articulo = articulo.id_articulo
  ),
  fecha_actualizacion = CURRENT_TIMESTAMP
  WHERE id_articulo IN (
    SELECT id_articulo FROM detalle_pedido WHERE id_pedido = NEW.id_pedido
  );
END;
