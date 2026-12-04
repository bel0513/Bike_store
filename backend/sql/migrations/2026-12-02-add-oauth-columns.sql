-- Migración: soporte de autenticación con Google (OAuth2)
-- Agrega columnas opcionales a la tabla cliente para cuentas sociales
-- Ejecutar: mysql -u root bike_store < sql/migrations/2026-12-02-add-oauth-columns.sql

ALTER TABLE cliente
  ADD COLUMN google_id VARCHAR(255) NULL COMMENT 'Google Account ID del usuario (único si existe)' AFTER hash_contrasena,
  ADD COLUMN avatar_url VARCHAR(500) NULL COMMENT 'URL del avatar importado desde Google' AFTER google_id,
  ADD UNIQUE INDEX uq_google_id (google_id);

-- Nota: las columnas son NULL para no romper cuentas existentes que usan email/password tradicional.