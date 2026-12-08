-- Guarda solo el hash (SHA-256) del token de recuperación, nunca el token.
CREATE TABLE IF NOT EXISTS password_reset (
  id_reset INTEGER PRIMARY KEY AUTOINCREMENT,
  id_cliente INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expira_en INTEGER NOT NULL,
  usado INTEGER NOT NULL DEFAULT 0,
  creado_en INTEGER NOT NULL,
  FOREIGN KEY (id_cliente) REFERENCES cliente(id_cliente) ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_password_reset_cliente ON password_reset(id_cliente, creado_en);
