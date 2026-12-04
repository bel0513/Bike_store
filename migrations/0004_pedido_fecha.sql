-- Dashboard de métricas: fecha de creación del pedido (UTC), necesaria para filtrar por día/mes/año.
-- SQLite no permite ALTER TABLE ... ADD COLUMN con DEFAULT CURRENT_TIMESTAMP, por eso la columna
-- es opcional y el Worker la rellena al crear cada pedido.
ALTER TABLE pedido ADD COLUMN fecha_creacion TEXT;

-- Pedidos anteriores: se toma el día del número de orden (ORD-AAAAMMDD-XXXXXXXX) a las 12:00 UTC.
UPDATE pedido
   SET fecha_creacion = substr(numero_orden, 5, 4) || '-' || substr(numero_orden, 9, 2) || '-' || substr(numero_orden, 11, 2) || ' 12:00:00'
 WHERE fecha_creacion IS NULL
   AND numero_orden GLOB 'ORD-[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]-*';

CREATE INDEX IF NOT EXISTS idx_pedido_fecha ON pedido(fecha_creacion);
