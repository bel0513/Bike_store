-- Gestión de usuarios: estado de cuenta y revocación del rol de administrador.
-- Las cuentas existentes quedan activas y los administradores conservan su rol.
ALTER TABLE cliente ADD COLUMN activo INTEGER NOT NULL DEFAULT 1;
ALTER TABLE administrador ADD COLUMN activo INTEGER NOT NULL DEFAULT 1;
ALTER TABLE administrador ADD COLUMN revocado INTEGER NOT NULL DEFAULT 0;
