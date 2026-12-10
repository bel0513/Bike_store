ALTER TABLE comentario_articulo
  ADD COLUMN calificacion TINYINT UNSIGNED NOT NULL DEFAULT 5
  AFTER comentario;

ALTER TABLE comentario_articulo
  ADD CONSTRAINT chk_comentario_calificacion
  CHECK (calificacion BETWEEN 1 AND 5);
