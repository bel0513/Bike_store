-- Migración aditiva y repetible: estado de cuenta (activo/inactivo) y revocación del rol de administrador.
-- Conserva todos los datos. Todas las cuentas existentes quedan activas y los administradores con su rol.
--   cliente.activo         = 1 puede iniciar sesión, 0 cuenta suspendida
--   administrador.activo   = 1 puede iniciar sesión, 0 cuenta suspendida
--   administrador.revocado = 1 se le quitó el rol de administrador (la fila se conserva porque
--                            articulo.id_admin la referencia); 0 rol vigente
USE bike_store;

SET @has := (SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'cliente' AND column_name = 'activo');
SET @ddl := IF(@has = 0, 'ALTER TABLE cliente ADD COLUMN activo TINYINT(1) NOT NULL DEFAULT 1', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has := (SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'administrador' AND column_name = 'activo');
SET @ddl := IF(@has = 0, 'ALTER TABLE administrador ADD COLUMN activo TINYINT(1) NOT NULL DEFAULT 1', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has := (SELECT COUNT(*) FROM information_schema.columns
  WHERE table_schema = DATABASE() AND table_name = 'administrador' AND column_name = 'revocado');
SET @ddl := IF(@has = 0, 'ALTER TABLE administrador ADD COLUMN revocado TINYINT(1) NOT NULL DEFAULT 0', 'SELECT 1');
PREPARE stmt FROM @ddl; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SELECT 'cliente' AS tabla, COUNT(*) AS cuentas, SUM(activo) AS activas FROM cliente
UNION ALL
SELECT 'administrador', COUNT(*), SUM(activo) FROM administrador;
