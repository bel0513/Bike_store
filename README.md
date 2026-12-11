# BikeGo — tienda de bicicletas

Proyecto integrado con frontend React/Vite y API Express + MySQL. Conserva la navegación, categorías, accesorios, filtros de catálogo, autenticación, stock y pedidos existentes; añade selección configurable de color/talla, variantes distinguibles en el carrito y un checkout con pago de demostración.

**Reparación de pantalla en blanco:** para aplicar esta versión del frontend no es necesario ejecutar SQL ni modificar los datos. Si ya tienes configurado el backend, conserva tu archivo privado `backend/.env`; no viene incluido en el ZIP. Consulta [`frontend/README.md`](frontend/README.md) si la pantalla no carga.

## Actualizar una base `bike_store` existente

Aplica las migraciones aditivas a la base que ya tienes. No sustituyen tablas ni eliminan pedidos o artículos:

1. Si todavía no existe `articulo.categoria`, ejecuta `sql/migrations/2026-11-18-add-articulo-categoria.sql`.
2. Ejecuta `sql/migrations/2026-11-18-add-articulo-marca-talla.sql` para incorporar `articulo.marca` y `articulo.talla` cuando falten.
3. Ejecuta `sql/migrations/2026-11-18-add-articulo-variantes.sql`. Agrega `articulo.colores_disponibles`, `articulo.tallas_disponibles` y las columnas opcionales `detalle_pedido.color_seleccionado`/`talla_seleccionada`. Puedes volver a ejecutar estas migraciones: comprueban la existencia de cada columna.
4. En MySQL existente, ejecuta [`sql/actualizar_bike_store.sql`](sql/actualizar_bike_store.sql) para habilitar descuentos e imágenes sin borrar datos; también revierte el rol temporal de Soporte si se había aplicado. **No ejecutes los archivos de `migrations/` en MySQL**: son migraciones D1/SQLite. En D1, aplícalas desde la raíz con `npm run db:migrate:local` o `npm run db:migrate:remote`.
5. Opcionalmente, después de preparar el esquema y tener al menos un administrador, ejecuta `sql/demo/2026-11-18-bicicletas-demostracion.sql`. Inserta las cuatro bicicletas de muestra que falten y, si ya cargaste esos productos, completa solo sus listas de colores/tallas cuando estén vacías. No cambia precios ni existencias existentes.

**No ejecutes `sql/bike_store.sql` para actualizar una base existente.** Es un esquema de referencia para instalación nueva y comienza con `DROP DATABASE IF EXISTS bike_store`, por lo que puede eliminar todas las tablas y datos de la base.

Las listas de opciones del panel se escriben separadas por comas. `talla` se conserva como campo individual de compatibilidad, y `tallas_disponibles` configura las opciones de selección y amplía el filtro de tallas existente. En las bicicletas demo, colores/tallas y precios son ejemplos editables, no disponibilidad comercial confirmada. El stock se mantiene al nivel del artículo y se comparte entre variantes; no se inventan cantidades por color o talla.

## Iniciar el backend

1. En `backend`, copia `.env.example` a `.env` y completa `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` y un `JWT_SECRET` aleatorio.
2. Opcionalmente configura `ADMIN_NAME`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` en el entorno del servidor. No copies credenciales ni secretos al frontend o al repositorio.
3. Ejecuta:

   ```bash
   cd backend
   npm install
   npm test
   npm run check
   npm run dev
   ```

4. Comprueba `http://localhost:3000/api/health`; debe indicar que la base está conectada.

## Iniciar el frontend

Comprueba que `node -v` indique Node 20.19 o posterior de la serie 20, o Node 22.12 o posterior. En otra terminal, situada en la carpeta del proyecto extraído:

```bash
cd frontend
npm install
npm test
npm run dev
```

Abre la dirección `Local` indicada en la terminal (normalmente `http://localhost:5173`). Por defecto llama a `http://localhost:3000/api`. Si tu API vive en otra URL, define `VITE_API_URL` en `frontend/.env.local`.

## Funciones y pago de demostración

- Navegación a Inicio, Bicicletas, Accesorios, Mantenimiento, Nosotros y Contacto; catálogo de bicicletas con filtros de categoría, precio, marca y talla; catálogo de las ocho categorías de accesorios.
- Fichas de producto con botones de color y talla. El panel de administración permite editar las listas para cualquier artículo. Si un producto solo tiene `talla` y no lista de tallas, se conserva esa talla como opción compatible.
- El carrito local separa líneas del mismo producto por color/talla, mantiene las selecciones y controla las cantidades contra el stock total del artículo. Checkout y pedidos conservan cada variante en `detalle_pedido`.
- En checkout se puede simular Nequi, PSE, Bancolombia, tarjeta Visa/Mastercard de prueba o PayPal. Los formularios validan formatos ficticios; no se conectan con proveedores, no guardan credenciales ni datos de pago, y no cobran dinero real.
- El envío se coordina por separado y su costo no se incluye en el subtotal mostrado. Al crear un pedido se valida el stock; las existencias se descuentan de forma transaccional únicamente cuando se aprueba el pago. Si se cancela antes, no se modifica el inventario.
- Registro/login de clientes y administradores, historial/detalle de pedidos, administración de artículos y cancelación de pedidos pendientes.

Las fotos incluidas son imágenes de muestra asignadas por categoría. El esquema no almacena fotos; antes de publicar, reemplázalas con imágenes propias o con licencia adecuada. Los productos, precios y opciones demo deben verificarse y editarse antes de cualquier uso comercial.

La API, rutas y ejemplos JSON están en [`backend/README.md`](backend/README.md).
