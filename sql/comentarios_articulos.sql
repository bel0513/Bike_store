CREATE TABLE IF NOT EXISTS comentario_articulo (
  id_comentario BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_articulo BIGINT UNSIGNED NOT NULL,
  id_cliente BIGINT UNSIGNED NOT NULL,
  comentario VARCHAR(1000) NOT NULL,
  calificacion TINYINT UNSIGNED NOT NULL DEFAULT 5,
  fecha_creacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_comentario_articulo
    FOREIGN KEY (id_articulo) REFERENCES articulo(id_articulo)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_comentario_cliente
    FOREIGN KEY (id_cliente) REFERENCES cliente(id_cliente)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT chk_comentario_calificacion CHECK (calificacion BETWEEN 1 AND 5),
  INDEX idx_comentario_articulo_fecha (id_articulo, fecha_creacion DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
