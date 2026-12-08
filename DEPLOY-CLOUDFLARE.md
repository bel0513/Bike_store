# Despliegue en Cloudflare (Workers + D1)

Arquitectura: **página React → Worker (`worker/index.js`) → D1**. El Worker sirve el frontend
compilado (`frontend/dist`) y la API (`/api/*`) en el mismo dominio. La carpeta `backend/`
(Express + MySQL) queda solo para uso local; Cloudflare no la usa.

## 1. Poner el ID de la base de datos
En `wrangler.jsonc`, reemplaza `TU_DATABASE_ID` por el ID de tu D1 `bikestore`
(Cloudflare → Storage & databases → D1 → bikestore).

## 2. Crear o actualizar las tablas en D1
```bash
npm install
npx wrangler login
npx wrangler d1 migrations apply bikestore --remote
```
Aplica las migraciones antes de desplegar código que dependa de nuevas columnas.
Por ejemplo, `0005_descuento_articulo.sql` agrega `articulo.descuento_porcentaje`
sin borrar ni modificar los artículos existentes.

## 3. Configurar el build en Cloudflare
Workers & Pages → bike-store → Settings → Build:
- **Build command:** `npm run build`
- **Deploy command:** `npx wrangler deploy`
- **Root directory:** `/` (la raíz del repositorio)

## 4. Secretos y variables (Settings → Variables and secrets, ya disponible tras el primer deploy)
| Nombre | Tipo | Para qué |
|---|---|---|
| `JWT_SECRET` | Secret | Firma de sesiones. Cadena aleatoria de 32+ caracteres. **Obligatorio** |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Secret | Crea el administrador inicial en la primera petición a la API |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Secret | Solo si usas "Continuar con Google" |
| `FRONTEND_URL` | Variable | Solo si el frontend vive en otro dominio |

En Google Cloud Console, agrega como URI de redireccionamiento:
`https://TU-DOMINIO/auth/google/callback`

## 5. Productos de demostración (opcional, después de que exista el admin)
Abre `https://TU-DOMINIO/api/health` una vez y luego:
```bash
npx wrangler d1 execute bikestore --remote --file=./sql/d1/demo.sql
```

## 6. Imágenes subidas desde el panel de administración (opcional)
Requiere R2 (plan gratuito disponible):
```bash
npx wrangler r2 bucket create bikego-imagenes
```
Descomenta el bloque `r2_buckets` en `wrangler.jsonc` y vuelve a desplegar.
Sin R2, todo funciona salvo subir fotos propias (se usan las fotos por categoría).

## 7. Recuperar contraseña (correo)
La migración `0002_password_reset.sql` crea la tabla `password_reset`:
```bash
npx wrangler d1 migrations apply bikestore --remote
```
El envío usa [Resend](https://resend.com) (plan gratuito). Crea una API key y guárdala como Secret `RESEND_API_KEY`.
Opcional: variable `MAIL_FROM`, por ejemplo `BikeGo <no-responder@tudominio.com>`.

**Limitación importante:** sin un dominio propio verificado en Resend, solo puedes enviar desde
`onboarding@resend.dev` y **únicamente a tu propio correo**. Para que cualquier cliente reciba el enlace
necesitas un dominio propio (no sirve `workers.dev`) verificado en Resend.
Sin `RESEND_API_KEY` la API responde igual, pero no se envía nada.

## Probar en tu PC
Crea `.dev.vars` (no se sube a git) con `JWT_SECRET=...`, `ADMIN_NAME=...`, `ADMIN_EMAIL=...`, `ADMIN_PASSWORD=...` y ejecuta:
```bash
npm run build
npm run db:migrate:local
npm run dev
```
En local, sin `RESEND_API_KEY`, el enlace de recuperación se imprime en la consola de wrangler.

## Diferencias respecto a la API Express
- Contraseñas con PBKDF2 (WebCrypto) en vez de bcrypt, que no funciona en Workers.
  Las cuentas creadas antes en MySQL (hash bcrypt) **no** inician sesión: vuelve a crearlas.
- Los pedidos usan `batch()` de D1 (atómico) y el `CHECK (unidades_disponibles >= 0)` evita vender de más.
- `POST /api/auth/google/verify` ahora valida el token firmado por el servidor y lee el usuario de la base
  de datos. La versión anterior aceptaba el correo que enviara el navegador sin verificarlo, lo que permitía
  entrar como cualquier cliente.
