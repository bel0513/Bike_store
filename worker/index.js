// API de BikeGo en Cloudflare Workers + D1. Reemplaza al servidor Express de /backend.
import { AppError, json, readJson } from './lib/http.js';
import { authenticate, requireAdmin } from './lib/crypto.js';
import * as auth from './services/auth.js';
import * as articulos from './services/articulos.js';
import * as comentarios from './services/comentarios.js';
import * as pedidos from './services/pedidos.js';
import * as usuarios from './services/usuarios.js';
import * as dashboard from './services/dashboard.js';
import * as recovery from './services/recovery.js';
import * as oauth from './services/oauth.js';

const routes = [];
function add(method, pattern, handler, opts = {}) {
  const re = new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '/?$');
  routes.push({ method, re, handler, ...opts });
}
const A = { auth: true };
const ADMIN = { auth: true, admin: true };
const ok = (data, status = 200, extra = {}) => json({ ok: true, ...extra, data }, status);

// --- Salud
add('GET', '/api/health', async ({ env }) => {
  try {
    await env.DB.prepare('SELECT 1').first();
    return json({ ok: true, database: 'connected', service: 'bike_store_api' });
  } catch {
    return json({ ok: false, database: 'unavailable', service: 'bike_store_api' }, 503);
  }
});

// --- Autenticación
add('POST', '/api/auth/register', async ({ env, request }) =>
  json({ ok: true, message: 'Cuenta de cliente creada', user: await auth.registerClient(env, await readJson(request)) }, 201));
add('POST', '/api/auth/login', async ({ env, request }) => {
  const result = await auth.loginUser(env, await readJson(request));
  return json({ ok: true, user: result.user, token: result.token });
});
add('GET', '/api/auth/me', async ({ env, user }) => json({ ok: true, user: await auth.getCurrentUser(env, user) }), A);
add('PUT', '/api/auth/me', async ({ env, request, user }) =>
  json({ ok: true, message: 'Perfil actualizado correctamente', user: await auth.updateProfile(env, user, await readJson(request)) }), A);
add('POST', '/api/auth/google/verify', async ({ env, request }) => json(await oauth.googleVerify(env, await readJson(request))));

// --- Recuperación de contraseña (cuentas de cliente)
add('POST', '/api/auth/forgot-password', async ({ env, request }) =>
  json({ ok: true, ...(await recovery.requestPasswordReset(env, await readJson(request), request.url)) }));
add('POST', '/api/auth/reset-password', async ({ env, request }) =>
  json({ ok: true, ...(await recovery.resetPassword(env, await readJson(request))) }));

// --- Google OAuth (el frontend usa /auth/google; se aceptan ambas rutas)
for (const prefix of ['/auth', '/api/auth']) {
  add('GET', `${prefix}/google`, ({ env, request }) => oauth.googleStart(env, request));
  add('GET', `${prefix}/google/callback`, ({ env, request }) => oauth.googleCallback(env, request));
}

// --- Artículos
add('GET', '/api/articulos', async ({ env }) => ok(await articulos.listArticulos(env)));
add('GET', '/api/articulos/admin/todos', async ({ env }) => ok(await articulos.listArticulosAdmin(env)), ADMIN);
add('GET', '/api/articulos/admin/:id', async ({ env, params }) => ok(await articulos.getArticuloAdminById(env, params.id)), ADMIN);
add('GET', '/api/articulos/:id/comentarios', async ({ env, params }) => ok(await comentarios.listComentarios(env, params.id)));
add('POST', '/api/articulos/:id/comentarios', async ({ env, request, params, user }) =>
  ok(await comentarios.createComentario(env, params.id, await readJson(request), user), 201), A);
add('GET', '/api/articulos/:id', async ({ env, params }) => ok(await articulos.getArticuloById(env, params.id)));
add('PATCH', '/api/articulos/:id/estado', async ({ env, request, params }) => {
  const body = await readJson(request);
  const data = await articulos.setArticuloEstado(env, params.id, body?.activo);
  const message = Number(data.activo) === 1
    ? 'Artículo activado: ya se muestra en la tienda'
    : 'Artículo inactivado: se oculta de la tienda y se conserva el historial';
  return json({ ok: true, message, data });
}, ADMIN);
add('POST', '/api/articulos', async ({ env, request, user }) => ok(await articulos.createArticulo(env, await readJson(request), user.id), 201), ADMIN);
add('PUT', '/api/articulos/:id', async ({ env, request, params }) => ok(await articulos.updateArticulo(env, params.id, await readJson(request))), ADMIN);
add('PUT', '/api/articulos/:id/imagen', async ({ env, request, params }) => ok(await articulos.setArticuloImagen(env, params.id, request)), ADMIN);
add('POST', '/api/articulos/:id/imagenes/url', async ({ env, request, params }) => ok(await articulos.addArticuloImagenUrl(env, params.id, await readJson(request)), 201), ADMIN);
add('POST', '/api/articulos/:id/imagenes', async ({ env, request, params }) => ok(await articulos.addArticuloImagen(env, params.id, request), 201), ADMIN);
add('DELETE', '/api/articulos/:id/imagenes/:imageId', async ({ env, params }) => ok(await articulos.removeArticuloImagenById(env, params.id, params.imageId)), ADMIN);
add('DELETE', '/api/articulos/:id/imagen', async ({ env, params }) => ok(await articulos.removeArticuloImagen(env, params.id)), ADMIN);
add('DELETE', '/api/articulos/:id', async ({ env, params }) => {
  const data = await articulos.deleteArticulo(env, params.id);
  const message = data.archivado
    ? 'El artículo tiene pedidos asociados, por eso se archivó: ya no se muestra en la tienda y el historial se conserva'
    : 'Artículo eliminado';
  return json({ ok: true, message, data });
}, ADMIN);

// --- Usuarios (solo administrador)
add('GET', '/api/usuarios', async ({ env }) => ok(await usuarios.listUsuarios(env)), ADMIN);
const setUsuarioRol = async ({ env, request, params, user }) => {
  const body = await readJson(request);
  const data = await usuarios.setUsuarioRol(env, user, params.tipo, params.id, body?.rol);
  const message = data.rol === 'administrador'
    ? 'Rol actualizado: la cuenta ahora tiene permisos de administrador (aplican en su próximo inicio de sesión)'
    : 'Rol actualizado a Cliente: la cuenta no tiene permisos administrativos';
  return json({ ok: true, message, data });
};
const setUsuarioEstado = async ({ env, request, params, user }) => {
  const body = await readJson(request);
  const data = await usuarios.setUsuarioEstado(env, user, params.tipo, params.id, body?.activo);
  const message = data.activo === 1
    ? 'Cuenta activada: el usuario puede volver a iniciar sesión'
    : 'Cuenta inactivada: el usuario ya no puede iniciar sesión y se conserva su historial';
  return json({ ok: true, message, data });
};
add('PUT', '/api/usuarios/:tipo/:id/rol', setUsuarioRol, ADMIN);
add('PATCH', '/api/usuarios/:tipo/:id/rol', setUsuarioRol, ADMIN);
add('PUT', '/api/usuarios/:tipo/:id/estado', setUsuarioEstado, ADMIN);
add('PATCH', '/api/usuarios/:tipo/:id/estado', setUsuarioEstado, ADMIN);

// --- Dashboard de métricas (solo administrador)
add('GET', '/api/dashboard', async ({ env, url }) => ok(await dashboard.getDashboard(env, url.searchParams)), ADMIN);
add('GET', '/api/dashboard/reporte', async ({ env, url }) => ok(await dashboard.getReporte(env, url.searchParams)), ADMIN);

// --- Imágenes subidas (R2)
add('GET', '/uploads/articulos/:file', ({ env, params }) => articulos.serveImage(env, params.file));

// --- Pedidos
const listOrders = async ({ env, user }) => ok(await pedidos.listPedidos(env, user));
const getOrder = async ({ env, params, user }) => ok(await pedidos.getPedido(env, params.id, user));
const createOrder = async ({ env, request, user }) => ok(await pedidos.createPedido(env, await readJson(request), user), 201);
const cancelOrder = async ({ env, params, user }) => ok(await pedidos.cancelPedido(env, params.id, user));
const simulateOrderPayment = async ({ env, request, params, user }) =>
  ok(await pedidos.pagarPedidoSimulado(env, params.id, await readJson(request), user));
const confirmOrderPayment = async ({ env, request, params }) =>
  ok(await pedidos.confirmarPago(env, params.id, await readJson(request)), 201);

for (const prefix of ['/api/pedidos', '/api/orders']) {
  add('GET', prefix, listOrders, A);
  add('GET', `${prefix}/:id`, getOrder, A);
  add('POST', prefix, createOrder, A);
}
add('PATCH', '/api/pedidos/:id/cancelar', cancelOrder, A);
add('POST', '/api/pedidos/:id/pago-simulado', simulateOrderPayment, A);
add('POST', '/api/pedidos/:id/pagos', confirmOrderPayment, ADMIN);
add('PATCH', '/api/orders/:id/cancel', cancelOrder, A);
add('POST', '/api/orders/:id/simulated-payment', simulateOrderPayment, A);
add('POST', '/api/orders/:id/payments', confirmOrderPayment, ADMIN);

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  const allowed = env.FRONTEND_URL || 'http://localhost:5173';
  if (!origin || origin !== allowed) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    Vary: 'Origin'
  };
}

function withHeaders(response, extra) {
  if (!Object.keys(extra).length) return response;
  const res = new Response(response.body, response);
  for (const [k, v] of Object.entries(extra)) res.headers.set(k, v);
  return res;
}

async function handle(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const isApi = path.startsWith('/api/') || path.startsWith('/auth/') || path.startsWith('/uploads/');

  // Todo lo que no sea API se sirve como archivo estático (frontend React).
  if (!isApi) return env.ASSETS.fetch(request);

  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });

  for (const route of routes) {
    if (route.method !== request.method) continue;
    const match = route.re.exec(path);
    if (!match) continue;
    await auth.ensureAdmin(env);
    const ctx = { env, request, url, params: match.groups || {}, user: null };
    if (route.auth) ctx.user = await authenticate(request, env);
    if (route.admin) requireAdmin(ctx.user);
    return route.handler(ctx);
  }
  return json({ ok: false, message: 'Ruta no encontrada' }, 404);
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    try {
      return withHeaders(await handle(request, env), cors);
    } catch (error) {
      if (error instanceof AppError) return withHeaders(json({ ok: false, message: error.message }, error.status), cors);
      const message = String(error?.message || '');
      if (/UNIQUE constraint failed/i.test(message)) {
        return withHeaders(json({ ok: false, message: 'Ya existe un registro con esos datos' }, 409), cors);
      }
      if (/FOREIGN KEY constraint failed/i.test(message)) {
        return withHeaders(json({ ok: false, message: 'La referencia indicada no existe o el registro está relacionado con otros datos' }, 409), cors);
      }
      if (/no such table.*comentario_articulo/i.test(message)) {
        return withHeaders(json({ ok: false, message: 'Falta la tabla de comentarios. Ejecuta la migración 0002_comentarios_articulos.sql y vuelve a intentar.' }, 503), cors);
      }
      console.error(error);
      return withHeaders(json({ ok: false, message: 'Error interno del servidor' }, 500), cors);
    }
  }
};
