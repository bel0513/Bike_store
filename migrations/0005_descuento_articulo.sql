-- Los artículos existentes conservan su precio con descuento del 0 % por defecto.
ALTER TABLE articulo ADD COLUMN descuento_porcentaje REAL NOT NULL DEFAULT 0;
