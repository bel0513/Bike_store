ALTER TABLE comentario_articulo
  ADD COLUMN calificacion INTEGER NOT NULL DEFAULT 5
  CHECK (calificacion BETWEEN 1 AND 5);
