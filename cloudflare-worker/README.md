# BikeGo API para Cloudflare Workers + D1

Esta carpeta es una adaptación separada del backend Express/MySQL original. No reemplaza ni modifica el backend actual.

## Configuración

1. Instala Node.js 20+.
2. En esta carpeta ejecuta `npm install`.
3. En `wrangler.jsonc`, reemplaza `database_id` por el ID real de tu D1 y `FRONTEND_ORIGIN` por el dominio público exacto del frontend.
4. Configura el secreto sin guardarlo en Git:
   `npx wrangler secret put JWT_SECRET`
   Usa un secreto aleatorio largo (mínimo 32 caracteres).
5. Ejecuta la migración `migrations/0001_worker_support.sql` en la consola de D1 una sola vez.
6. Prueba localmente con `npm run dev`; despliega solo después de probar con `npm run deploy`.

## API implementada

- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/articulos` y `GET /api/articulos/:id`
- `POST /api/articulos`, `PUT /api/articulos/:id`, `DELETE /api/articulos/:id` (administrador)
- `GET /api/pedidos`, `GET /api/pedidos/:id`, `POST /api/pedidos`, `PATCH /api/pedidos/:id/cancelar`
- `POST /api/pedidos/:id/pagos` (administrador)

## Pendiente antes de sustituir la API actual

- El almacenamiento y entrega de imágenes requiere configurar un bucket R2 y migrar los archivos existentes. Esta versión no implementa todavía las rutas de carga de imágenes.
- Google OAuth con Passport/Express no se ejecuta en Workers; debe migrarse con un flujo OAuth compatible antes de volver a habilitar el botón Google.
- Configurar el dominio CORS exacto y el binding D1.
- Verificar el esquema D1 con `PRAGMA table_info(...)` antes de desplegar.

No elimines el backend MySQL ni cambies el Worker publicado hasta validar las rutas con datos de prueba.
