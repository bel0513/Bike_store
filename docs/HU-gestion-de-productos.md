# HU — Gestión de productos (inventario)

**Prioridad:** Alta

| Como | Quiero | Para |
| --- | --- | --- |
| Administrador del aplicativo BikeGo | Gestionar el catálogo de productos (crear, actualizar, listar y cambiar estado) | Mantener actualizado el inventario y los precios disponibles para la venta |

## Criterios de aceptación

- **Crear y modificar:** el sistema solicita los campos obligatorios (nombre, precio, stock, categoría e imagen) y actualiza la base de datos. Un producto nuevo queda **Activo** por defecto.
- **Cambio de estado / inactivación:** se puede inactivar un producto para que no sea visible en el catálogo público, sin eliminar sus datos ni su historial. También se puede reactivar.
- **Listado de inventario:** el administrador ve todos los productos (activos e inactivos) con su estado y existencias actuales.
- **Validaciones:** precio mayor que 0; stock entero igual o mayor que 0 (0 = agotado); imagen JPG, PNG, WebP o GIF de máximo 5 MB.
- **Seguridad:** solo el administrador puede ejecutar estas operaciones.

## Escenarios (Gherkin)

**Característica:** Gestión de productos por el administrador en el aplicativo web BikeGo.

**Escenario 1: Creación de nuevo producto exitosa**
- **Dado que** el administrador se encuentra en el panel de inventario
- **Cuando** ingresa los datos completos de una nueva bicicleta (con al menos una imagen) y hace clic en "Crear artículo"
- **Entonces** el sistema almacena el registro con estado Activo y lo publica en el catálogo.

**Escenario 2: Edición de precio o stock**
- **Dado que** el administrador selecciona un producto existente de la lista
- **Cuando** modifica el precio o el stock y presiona "Guardar cambios"
- **Entonces** el sistema guarda los cambios y se reflejan en el catálogo público.

**Escenario 3: Validación de datos inválidos**
- **Dado que** el administrador está creando o editando un producto
- **Cuando** ingresa un precio menor o igual a 0, un stock negativo o deja vacío un campo obligatorio
- **Entonces** el sistema no guarda los cambios y muestra un mensaje de error indicando el campo incorrecto.

**Escenario 4: Inactivación de un producto**
- **Dado que** el administrador selecciona un producto de la lista
- **Cuando** cambia su estado a "Inactivo"
- **Entonces** el sistema oculta el producto del catálogo público conservando los datos para reportes históricos.

**Escenario 5: Listado de inventario**
- **Dado que** el administrador ingresa al módulo de inventario
- **Cuando** la pantalla carga
- **Entonces** el sistema muestra todos los productos (activos e inactivos) con nombre, precio, stock y estado.

**Escenario 6: Acceso denegado a no administradores**
- **Dado que** un usuario sin sesión o con rol cliente
- **Cuando** intenta crear, editar, listar el inventario o cambiar el estado de un producto
- **Entonces** el sistema rechaza la operación (401 sin sesión, 403 si no es administrador).

## Trazabilidad con las pruebas automáticas

| Escenario | Prueba |
| --- | --- |
| 1, 3 | `backend/test/articulos.test.js`, `backend/test/inventario.test.js` |
| 2, 4, 5, 6 | `backend/test/inventario.test.js` |
