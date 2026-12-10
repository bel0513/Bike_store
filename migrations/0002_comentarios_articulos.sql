CREATE TABLE IF NOT EXISTS comentario_articulo (
  id_comentario INTEGER PRIMARY KEY AUTOINCREMENT,
  id_articulo INTEGER NOT NULL,
  id_cliente INTEGER NOT NULL,
  comentario TEXT NOT NULL,
  fecha_creacion TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (id_articulo) REFERENCES articulo(id_articulo) ON UPDATE CASCADE ON DELETE CASCADE,
  FOREIGN KEY (id_cliente) REFERENCES cliente(id_cliente) ON UPDATE CASCADE ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_comentario_articulo_fecha
  ON comentario_articulo (id_articulo, fecha_creacion DESC);
