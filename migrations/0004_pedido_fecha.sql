-- SQLite no permite ADD COLUMN con DEFAULT CURRENT_TIMESTAMP; el Worker
-- rellena esta columna al crear cada pedido.
ALTER TABLE pedido ADD COLUMN fecha_creacion TEXT;

-- Para pedidos anteriores, toma la fecha de la orden a las 12:00 UTC.
UPDATE pedido
   SET fecha_creacion = substr(numero_orden, 5, 4) || '-' || substr(numero_orden, 9, 2) || '-' || substr(numero_orden, 11, 2) || ' 12:00:00'
 WHERE fecha_creacion IS NULL
   AND numero_orden GLOB 'ORD-[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]-*';

CREATE INDEX IF NOT EXISTS idx_pedido_fecha ON pedido(fecha_creacion);
