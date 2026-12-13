# Backend de bike_store

API con Express 5, MySQL, bcrypt y JWT. Usa directamente el modelo `cliente`, `telefono`, `administrador`, `articulo`, `pedido`, `pago` y `detalle_pedido`; no usa tablas `usuario`, `producto`, `inventario`, `rol` ni `sesion`.

## Preparación

1. Si la base todavía no tiene `articulo.categoria`, ejecuta [`../sql/migrations/2026-11-18-add-articulo-categoria.sql`](../sql/migrations/2026-11-18-add-articulo-categoria.sql). Después ejecuta [`../sql/migrations/2026-11-18-add-articulo-marca-talla.sql`](../sql/migrations/2026-11-18-add-articulo-marca-talla.sql) para agregar los campos opcionales de marca y talla; ambas migraciones preservan artículos y pedidos.
   Ejecuta también [`../sql/migrations/2026-11-18-add-articulo-variantes.sql`](../sql/migrations/2026-11-18-add-articulo-variantes.sql), que agrega opciones de color/talla y columnas de variante en los detalles existentes sin borrar datos.
   Ejecuta además [`../sql/migrations/2026-11-24-add-articulo-activo.sql`](../sql/migrations/2026-11-24-add-articulo-activo.sql) (activar/inactivar artículos) y [`../sql/migrations/2026-12-03-add-usuario-estado-rol.sql`](../sql/migrations/2026-12-03-add-usuario-estado-rol.sql), que agrega el estado de cuenta (`activo`) y la revocación del rol de administrador (`revocado`). Es aditiva y repetible: todas las cuentas existentes quedan activas.
   Para el checkout MySQL, ejecuta también [`../sql/migrations/2026-12-06-add-pedido-direccion-costo-envio.sql`](../sql/migrations/2026-12-06-add-pedido-direccion-costo-envio.sql), que agrega la dirección de entrega y el costo del envío a pedidos existentes.
   Ejecuta [`../sql/migrations/2026-12-11-pedido-stock-al-pagar.sql`](../sql/migrations/2026-12-11-pedido-stock-al-pagar.sql) para agregar el indicador de inventario descontado. Los pedidos existentes quedan marcados como ya descontados para conservar el comportamiento de cancelación; los nuevos descuentan stock al aprobar el pago.
   Ejecuta [`../sql/actualizar_bike_store.sql`](../sql/actualizar_bike_store.sql) para agregar el porcentaje de descuento y la tabla de imágenes del catálogo; también revierte el rol temporal de Soporte si se había aplicado.
   Opcionalmente, después de preparar el esquema y tener al menos un administrador, ejecuta [`../sql/demo/2026-11-18-bicicletas-demostracion.sql`](../sql/demo/2026-11-18-bicicletas-demostracion.sql) para insertar cuatro bicicletas de muestra. Completa las opciones de esos productos solo cuando sus listas estén vacías; no cambia precios ni stock existentes. Precios, colores y tallas son ilustrativos/editables, no disponibilidad comercial confirmada.
   No ejecutes [`../sql/bike_store.sql`](../sql/bike_store.sql) para actualizar una base existente: incluye `DROP DATABASE IF EXISTS bike_store` y puede borrar todas las tablas y datos. Ese archivo sirve como referencia del esquema completo, no como migración.
2. Copia `.env.example` como `.env` y completa los datos de tu MySQL. Genera `JWT_SECRET` con un valor aleatorio largo; no subas `.env` a Git ni lo compartas.
3. Para que el servidor cree la cuenta de administrador inicial, completa `ADMIN_NAME`, `ADMIN_EMAIL` y `ADMIN_PASSWORD`. El administrador usa `email` como su único campo de correo e inicio de sesión. Si esa cuenta ya existe, no se modifica.
4. En esta carpeta ejecuta `npm install`, luego `npm test`, `npm run check` y finalmente `npm run dev`.
5. El servidor debe responder en `http://localhost:3000/api/health` con `database: "connected"`.

## Rutas

| Método | Ruta | Acceso | Función |
|---|---|---|---|
| GET | `/api/health` | Público | Comprueba la conexión MySQL |
| POST | `/api/auth/register` | Público | Registra un cliente y guarda su contraseña con bcrypt |
| POST | `/api/auth/login` | Público | Inicia sesión como cliente o administrador y entrega JWT |
| GET | `/api/auth/me` | JWT | Devuelve el usuario actual |
| GET | `/api/articulos` | Público | Lista artículos, categoría, marca, tallas, colores y existencias |
| GET | `/api/articulos/:id` | Público | Consulta un artículo con sus opciones configuradas |
| POST | `/api/articulos` | Administrador | Crea un artículo y stock inicial |
| PUT | `/api/articulos/:id` | Administrador | Reemplaza los datos editables y las existencias |
| GET | `/api/articulos/admin/todos` | Administrador | Inventario completo: artículos activos **e inactivos**, con `activo` y existencias |
| GET | `/api/articulos/admin/:id` | Administrador | Consulta un artículo aunque esté inactivo (para editarlo) |
| PATCH | `/api/articulos/:id/estado` | Administrador | Activa o inactiva un artículo. Body: `{ "activo": true \| false }`. Inactivar lo oculta de la tienda sin borrar datos ni historial |
| DELETE | `/api/articulos/:id` | Administrador | (Heredado; el panel ya no lo usa) Elimina un artículo si no aparece en pedidos; si aparece, lo archiva |
| GET | `/api/usuarios` | Administrador | Lista las cuentas (una fila por persona) con `nombre`, `correo`, `rol` (`cliente` \| `administrador`) y `activo` |
| PATCH | `/api/usuarios/:tipo/:id/rol` | Administrador | Cambia el rol. Body: `{ "rol": "administrador" \| "cliente" }`. `:tipo` e `:id` son `tipo_usuario` e `id` tal como los devuelve el listado |
| PATCH | `/api/usuarios/:tipo/:id/estado` | Administrador | Activa o inactiva una cuenta. Body: `{ "activo": true \| false }`. Una cuenta inactiva no puede iniciar sesión (ni con una sesión ya abierta) y su historial se conserva |
| GET | `/api/pedidos` | JWT | Clientes ven los propios; administradores ven todos |
| GET | `/api/pedidos/:id` | Propietario o administrador | Consulta pedido y detalle |
| POST | `/api/pedidos` o `/api/orders` | Cliente | Crea un pedido pendiente; valida stock pero no lo descuenta |
| POST | `/api/pedidos/:id/pago-simulado` | Propietario (cliente) | Valida y registra un pago de demostración sin contactar al banco ni guardar datos de tarjeta |
| PATCH | `/api/pedidos/:id/cancelar` | Propietario o administrador | Cancela solo si sigue pendiente y devuelve stock una vez |
| POST | `/api/pedidos/:id/pagos` | Administrador | Registra y confirma un pago previamente verificado fuera de esta API |
| GET | `/api/dashboard` | Administrador | Métricas y ventas agrupadas por día o mes; admite `desde` y `hasta` (`AAAA-MM-DD`) |
| GET | `/api/dashboard/reporte` | Administrador | Detalle de pedidos, productos e inventario para exportar a PDF/Excel |

Las respuestas de inicio de sesión incluyen `user` y `token` en el nivel superior. Para las rutas protegidas envía `Authorization: Bearer <token>`.

El alias `/api/orders` también admite `GET /:id`, `PATCH /:id/cancel`, `POST /:id/simulated-payment` y `POST /:id/payments`. El pago aprobado descuenta el stock en la misma transacción que registra el pago y marca la orden pagada. Si el pago se rechaza o se cancela, la orden queda pendiente o cancelada y no se descuenta stock. Los pedidos pendientes anteriores a esta migración conservan su stock ya descontado; si se cancelan, se restaura.

El pago simulado valida los datos en el servidor y los descarta; solo persiste el método y una referencia `SIMULADO-*`. No se comunica con bancos/proveedores, no verifica fondos ni cobra. Usa exclusivamente datos ficticios: no envíes credenciales ni información real.

- **Tarjeta:** `metodo_pago_simulado: "tarjeta"` y `tarjeta` con titular, número de prueba, vencimiento (`MM/AA`) y CVV. Visa `4111111111111111` y Mastercard `5555555555554444` simulan aprobación; Visa `4000000000000002` simula rechazo. Todos requieren fecha vigente y CVV de tres dígitos.
- **Nequi:** `datos_metodo` contiene `celular` colombiano de 10 dígitos iniciado por 3 y `codigo_confirmacion: "123456"` (código ficticio).
- **PSE:** `datos_metodo` contiene `banco` (`bancolombia`, `davivienda`, `bogota`, `bbva` o `cajasocial`), `tipo_documento`, `documento` y `correo`.
- **Bancolombia:** `datos_metodo` contiene `cuenta_o_celular` ficticio y `codigo_confirmacion: "123456"`.
- **PayPal:** `datos_metodo` contiene un `correo` ficticio válido; nunca se solicita la contraseña.

PayPak y “Otro método” no están disponibles.

## Registro y login

Registro de cliente:

```json
{
  "nombre_completo": "Bel Cliente",
  "correo": "cliente@ejemplo.com",
  "contrasena": "UnaClaveSegura123",
  "direccion": "Calle 10 # 20-30",
  "telefono": "+573001234567"
}
```

`nombre`/`email`/`password` también se aceptan como alias de compatibilidad. `direccion` y `telefono` pueden omitirse; el teléfono se guarda en la tabla separada `telefono` si se envía. No hay registro público de administradores: esa cuenta se crea mediante las variables `ADMIN_*`.

Login:

```json
{
  "correo": "cliente@ejemplo.com",
  "contrasena": "UnaClaveSegura123",
  "tipo_usuario": "cliente"
}
```

`tipo_usuario` es opcional y admite `cliente` o `administrador`. En caso de ambigüedad entre cuentas, indícalo expresamente.

Para iniciar sesión como administrador, usa su `email` y especifica `tipo_usuario`:

```json
{
  "email": "admin@bike-store.local",
  "contrasena": "LaClaveConfiguradaEnElEntorno",
  "tipo_usuario": "administrador"
}
```

## Artículos

Crear artículo (con token de administrador):

```json
{
  "nombre": "Bicicleta urbana",
  "descripcion": "Marco de aluminio, 7 velocidades",
  "categoria": "urbana",
  "marca": "BikeGo",
  "talla": "M",
  "colores_disponibles": "Negro mate, Azul",
  "tallas_disponibles": "S, M, L",
  "precio": "850000.00",
  "unidades_disponibles": 12
}
```

`categoria` admite las cuatro categorías de bicicletas (`carretera`, `urbana`, `eléctrica`, `montaña`) y ocho categorías de accesorios (`cascos`, `guantes`, `luces`, `candados`, `herramientas`, `bolsos-y-alforjas`, `portabotellas-y-botellas`, `ropa-ciclista`). Es obligatoria. `marca` (máximo 100 caracteres) y `talla` (máximo 20) son opcionales; si se omiten, llegan como `null`. `colores_disponibles` y `tallas_disponibles` aceptan listas separadas por comas/semicolons, con un máximo de 20 opciones por campo. El atributo histórico `talla` y sus filtros se conservan. Si no hay lista de tallas, `talla` se admite como opción única. No existe tabla separada de inventario: las existencias viven en `articulo.unidades_disponibles` y se comparten entre variantes; no se lleva stock por color/talla. Un artículo usado en un detalle de pedido no se puede borrar por la llave foránea; actualízalo en su lugar.

## Crear y cancelar pedidos

Crear pedido con token de cliente:

```json
{
  "departamento_envio": "Cundinamarca",
  "ciudad_envio": "Bogotá",
  "direccion_envio": "Calle 10 # 20-30",
  "telefono_envio": "+573001234567",
  "metodo_pago_simulado": "nequi",
  "items": [
    { "id_articulo": 1, "cantidad": 1, "color_seleccionado": "Negro mate", "talla_seleccionada": "M" },
    { "id_articulo": 1, "cantidad": 1, "color_seleccionado": "Azul", "talla_seleccionada": "S" }
  ]
}
```

Cada variante se valida contra las listas configuradas, queda guardada en el detalle, y se mantiene en una línea distinta de la misma bicicleta. El servidor exige departamento, ciudad, dirección y un teléfono válido de 7 a 15 dígitos (puede usar el teléfono guardado en el perfil si se omite `telefono_envio`). Suma cantidades de todas las variantes al validar existencias, obtiene precios vigentes de MySQL y calcula `subtotal`, el costo fijo de envío de `$15.000 COP` y el `total`. El pedido queda pendiente de pago y todavía no descuenta stock. Al aprobarse el pago, vuelve a validar y descuenta las cantidades dentro de la misma transacción; si no hay existencias suficientes, el pago no se registra y la orden sigue pendiente.

La cancelación solo se permite para pedidos `pendiente`. Los pedidos nuevos no reservan stock, así que cancelarlos no cambia el inventario. Los pedidos pendientes anteriores a la migración sí tienen el stock descontado; al cancelarlos, la transacción lo restaura una sola vez. Un segundo intento responde `409`. Los pedidos pagados no se pueden cancelar con esta ruta.

`pedido.estado` admite `pendiente`, `pagado` y `cancelado`. Si se crea sin `metodo_pago_simulado`, queda `pendiente`; al registrar un pago verificado externamente o completar la simulación cambia a `pagado`; al cancelarlo cambia a `cancelado`.

## Pagos

El checkout crea primero una orden pendiente y después envía `metodo_pago_simulado` y los datos de prueba a `POST /api/orders/:id/simulated-payment` (también disponible como `/api/pedidos/:id/pago-simulado`). El servidor valida esos datos, descuenta el stock, marca la orden pagada y guarda únicamente el método `(simulado)` y una referencia `SIMULADO-*`. La tarjeta Visa `4000000000000002` devuelve `La simulación de pago fue rechazada. Intente nuevamente`; en ese caso el pedido sigue pendiente y el stock no cambia. No hay pasarela ni confirmación de cobro real.

La ruta administrativa `POST /api/pedidos/:id/pagos` se conserva para registrar un pago verificado por fuera de la API; el importe debe coincidir con el total. Ejemplo:

```json
{
  "importe": "1700000.00",
  "metodo_pago": "transferencia",
  "referencia_transaccion": "REF-12345"
}
```

## Pruebas

La suite local comprueba validación de IDs/importes, listas de opciones, conservación de color/talla, reserva agregada de stock y pagos de demostración, además del login y rutas HTTP; `npm run check` revisa la sintaxis de los archivos JavaScript. Las pruebas de conexión/SQL real deben ejecutarse con tu instancia local. En este entorno no se probó MySQL real.

## Frontend de la tienda

El frontend en `../frontend` presenta el catálogo con filtros por categoría, precio, marca y talla y consume `/api/articulos`, el registro/login de clientes y `/api/pedidos` para el checkout. La API valida los datos de artículos aunque el cliente se manipule; la interfaz no sustituye esa validación.

## Gestión de usuarios: cómo funcionan los roles

Las cuentas viven en dos tablas: `cliente` (los pedidos apuntan a ella) y `administrador` (los artículos apuntan a ella). Por eso cambiar el rol **no mueve ni borra filas**:

- **Cliente → Administrador:** se crea la fila de `administrador` con el mismo correo y la misma contraseña; la fila de `cliente` y su historial de compras se conservan. El login **ya no pide elegir el tipo de cuenta**: con el correo y la contraseña basta. Si el correo tiene cuenta de administrador y de cliente, entra como administrador cuando la contraseña coincide con esa cuenta (se prueba primero la de administrador y luego la de cliente). `tipo_usuario` sigue aceptándose como campo opcional en `POST /api/auth/login`. No aplica a cuentas creadas solo con Google (no tienen contraseña).
- **Administrador → Cliente:** la fila de `administrador` se marca `revocado = 1` (no se borra porque `articulo.id_admin` la referencia) y se crea la cuenta de cliente si no existía.
- **Inactivar:** pone `activo = 0` en todas las filas de la persona. No puede iniciar sesión (con correo/contraseña ni con Google) y las sesiones abiertas dejan de funcionar en la siguiente petición, porque el middleware consulta la base de datos en cada solicitud.
- Un administrador **no puede inactivarse ni cambiarse el rol a sí mismo**, así siempre queda al menos un administrador activo.
- El rol "Soporte" mencionado en la HU **no está implementado**: no existen permisos definidos para él.
