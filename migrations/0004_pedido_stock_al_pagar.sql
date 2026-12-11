ALTER TABLE pedido
  ADD COLUMN stock_descontado INTEGER NOT NULL DEFAULT 1
  CHECK (stock_descontado IN (0, 1, 2));
