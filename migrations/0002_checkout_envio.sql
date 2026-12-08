-- Pedidos anteriores quedan con dirección vacía y envío en 0.
ALTER TABLE pedido ADD COLUMN direccion_envio TEXT NOT NULL DEFAULT '';
ALTER TABLE pedido ADD COLUMN costo_envio REAL NOT NULL DEFAULT 0;
