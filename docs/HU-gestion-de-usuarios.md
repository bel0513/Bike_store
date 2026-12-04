# HU — Gestión de usuarios

**Prioridad:** Media

| Como | Quiero | Para |
| --- | --- | --- |
| Administrador del aplicativo BikeGo | Gestionar las cuentas de usuario (listar, cambiar rol e inactivar) | Controlar el acceso al sistema y administrar los permisos de la plataforma |

## Criterios de aceptación

- **Listado de usuarios:** el sistema muestra los usuarios registrados con nombre, correo, rol actual (Cliente / Administrador) y estado (Activo / Inactivo).
- **Asignación de roles:** el administrador puede cambiar el rol de un usuario (por ejemplo, de Cliente a Administrador, o al revés).
- **Inactivación de cuentas:** el administrador puede suspender el acceso a una cuenta sin eliminar su historial de compras ni sus registros, y puede reactivarla.
- **Protecciones:** un administrador no puede inactivarse ni cambiarse el rol a sí mismo.
- **Seguridad:** solo el administrador accede al módulo.
- **Inicio de sesión único:** el login no pide elegir el tipo de cuenta; con el correo y la contraseña el sistema entra como administrador o como cliente según la cuenta.

> Alcance: los roles asignables son **Cliente** y **Administrador**. El rol *Soporte* queda fuera hasta definir sus permisos.

## Escenarios (Gherkin)

**Característica:** Gestión de usuarios por el administrador en el aplicativo web BikeGo.

**Escenario 1: Listado de usuarios**
- **Dado que** el administrador ingresa al módulo de usuarios
- **Cuando** la pantalla carga
- **Entonces** el sistema muestra cada usuario con su nombre, correo, rol y estado.

**Escenario 2: Asignación de rol de administrador exitosa**
- **Dado que** el administrador se encuentra en la lista de usuarios
- **Cuando** selecciona un usuario registrado y cambia su rol a "Administrador"
- **Entonces** el sistema actualiza la base de datos y le otorga los permisos administrativos, conservando su historial de compras.

**Escenario 3: Retiro del rol de administrador**
- **Dado que** el administrador se encuentra en la lista de usuarios
- **Cuando** cambia a "Cliente" el rol de otro administrador
- **Entonces** el sistema le retira los permisos de inmediato, aunque tenga una sesión abierta.

**Escenario 4: Inactivación de una cuenta de usuario**
- **Dado que** el administrador revisa la lista de usuarios
- **Cuando** selecciona la opción de inactivar en una cuenta específica
- **Entonces** el sistema cambia el estado a "Inactivo", impide que ese usuario inicie sesión (también si ya tenía sesión abierta) y conserva su historial.

**Escenario 5: Reactivación de una cuenta**
- **Dado que** existe una cuenta en estado "Inactivo"
- **Cuando** el administrador la activa
- **Entonces** el usuario puede volver a iniciar sesión.

**Escenario 6: Autoprotección del administrador**
- **Dado que** el administrador está en la lista de usuarios
- **Cuando** intenta inactivar su propia cuenta o cambiar su propio rol
- **Entonces** el sistema lo impide y muestra un mensaje explicativo.

**Escenario 7: Acceso denegado a no administradores**
- **Dado que** un usuario sin sesión o con rol cliente
- **Cuando** intenta listar usuarios, cambiar un rol o cambiar un estado
- **Entonces** el sistema rechaza la operación (401 sin sesión, 403 si no es administrador).

## Trazabilidad con las pruebas automáticas

| Escenario | Prueba (`backend/test/usuarios.test.js`) |
| --- | --- |
| 1 | Listado: muestra nombre, correo, rol y estado, sin exponer contraseñas |
| 2 | Escenario 1: cambiar el rol a Administrador otorga permisos sin perder el historial |
| 3 | quitar el rol de administrador revoca los permisos de inmediato |
| 4, 5 | Escenario 2: inactivar impide iniciar sesión y conserva el historial; reactivar lo restaura |
| 6 | un administrador no puede inactivarse ni cambiarse el rol a sí mismo |
| 7 | seguridad: sin token es 401 y un cliente recibe 403 |
