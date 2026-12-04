# Backend de bike_store

API con Express 5, MySQL, bcrypt y JWT. Usa directamente el modelo `cliente`, `telefono`, `administrador`, `articulo`, `pedido`, `pago` y `detalle_pedido`; no usa tablas `usuario`, `producto`, `inventario`, `rol` ni `sesion`.

## Preparación

1. Si la base todavía no tiene `articulo.categoria`, ejecuta [`../sql/migrations/2026-11-18-add-articulo-categoria.sql`](../sql/migrations/2026-11-18-add-articulo-categoria.sql). Después ejecuta [`../sql/migrations/2026-11-18-add-articulo-marca-talla.sql`](../sql/migrations/2026-11-18-add-articulo-marca-talla.sql) para agregar los campos opcionales de marca y talla; ambas migraciones preservan artículos y pedidos.
   Ejecuta también [`../sql/migrations/2026-11-18-add-articulo-variantes.sql`](../sql/migrations/2026-11-18-add-articulo-variantes.sql), que agrega opciones de color/talla y columnas de variante en los detalles existentes sin borrar datos.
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
| GET | `/api/pedidos` | JWT | Clientes ven los propios; administradores ven todos |
| GET | `/api/pedidos/:id` | Propietario o administrador | Consulta pedido y detalle |
| POST | `/api/pedidos` | Cliente | Crea un pedido y reserva stock en una transacción |
| PATCH | `/api/pedidos/:id/cancelar` | Propietario o administrador | Cancela solo si sigue pendiente y devuelve stock una vez |
| POST | `/api/pedidos/:id/pagos` | Administrador | Registra y confirma un pago previamente verificado fuera de esta API |

Las respuestas de inicio de sesión incluyen `user` y `token` en el nivel superior. Para las rutas protegidas envía `Authorization: Bearer <token>`.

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
  "telefono_envio": "+573001234567",
  "metodo_pago_simulado": "nequi",
  "items": [
    { "id_articulo": 1, "cantidad": 1, "color_seleccionado": "Negro mate", "talla_seleccionada": "M" },
    { "id_articulo": 1, "cantidad": 1, "color_seleccionado": "Azul", "talla_seleccionada": "S" }
  ]
}
```

Cada variante se valida contra las listas configuradas, queda guardada en el detalle, y se mantiene en una línea distinta de la misma bicicleta. El servidor suma cantidades de todas las variantes al validar y reservar stock, obtiene precios vigentes de MySQL y calcula `subtotal` y `total`; el envío se coordina aparte y su costo no está incluido. Si falla cualquier paso, hace rollback.

La cancelación solo se permite para pedidos `pendiente`. El bloqueo transaccional del pedido y el cambio de estado a `cancelado` se hacen junto con la devolución de existencias; un segundo intento responde `409` y no suma el stock otra vez. Los pedidos pagados no se pueden cancelar con esta ruta.

`pedido.estado` admite `pendiente`, `pagado` y `cancelado`. Si se crea sin `metodo_pago_simulado`, queda `pendiente`; al registrar un pago verificado externamente o completar la simulación cambia a `pagado`; al cancelarlo cambia a `cancelado`.

## Pagos

El checkout permite elegir Nequi, PSE, Bancolombia, Visa, Mastercard, PayPal, PayPak u otro método solo para probar el flujo. El cliente envía `metodo_pago_simulado` en la creación del pedido; el servidor guarda un método marcado `(simulado)`, una referencia `SIMULADO-*` y el estado `pagado`, todo en la misma transacción de creación. No hay pasarela, transacción de dinero ni campos para número, vencimiento, CVV o claves. Este resultado es una demostración, no una confirmación de cobro real.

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
