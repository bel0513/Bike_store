// Login con Google (OAuth2 "authorization code") hecho con fetch, sin passport.
import { AppError } from '../lib/http.js';
import { createToken, verifyJwt } from '../lib/crypto.js';
import { publicUser } from './auth.js';

const STATE_COOKIE = 'bikego_oauth_state';

const frontendUrl = (env, url) => (env.FRONTEND_URL || url.origin).replace(/\/$/, '');
const redirectUri = (env, url) => env.GOOGLE_CALLBACK_URL || `${url.origin}/auth/google/callback`;
const redirect = (location, headers = {}) => new Response(null, { status: 302, headers: { Location: location, ...headers } });
const loginError = (env, url, error, extra = {}) =>
  redirect(`${frontendUrl(env, url)}/login?error=${encodeURIComponent(error)}`, extra);

function cookie(request, name) {
  for (const part of (request.headers.get('Cookie') || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

const stateCookie = (value, maxAge) => `${STATE_COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

export function googleStart(env, request) {
  const url = new URL(request.url);
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return loginError(env, url, 'google_no_configurado');
  const state = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri(env, url),
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account',
    state
  });
  return redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`, { 'Set-Cookie': stateCookie(state, 600) });
}

export async function googleCallback(env, request) {
  const url = new URL(request.url);
  const clear = { 'Set-Cookie': stateCookie('', 0) };
  const state = url.searchParams.get('state');
  const code = url.searchParams.get('code');
  if (url.searchParams.get('error')) return loginError(env, url, 'auth_failed', clear);
  if (!code || !state || state !== cookie(request, STATE_COOKIE)) return loginError(env, url, 'auth_failed', clear);

  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri(env, url),
        grant_type: 'authorization_code'
      })
    });
    const tokens = await tokenRes.json();
    if (!tokenRes.ok || !tokens.access_token) return loginError(env, url, 'auth_failed', clear);

    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` }
    });
    const info = await infoRes.json();
    if (!infoRes.ok || !info.sub || !info.email || info.email_verified === false) return loginError(env, url, 'no_user', clear);

    const email = String(info.email).toLowerCase();
    const nombre = [info.given_name, info.family_name].filter(Boolean).join(' ') || info.name || email;
    const avatar = info.picture || null;

    let row = await env.DB.prepare('SELECT id_cliente, nombre_completo, correo, avatar_url, activo FROM cliente WHERE google_id = ? LIMIT 1').bind(info.sub).first();
    if (!row) row = await env.DB.prepare('SELECT id_cliente, nombre_completo, correo, avatar_url, activo FROM cliente WHERE correo = ? LIMIT 1').bind(email).first();

    if (row && Number(row.activo) === 0) return loginError(env, url, 'Tu cuenta está inactiva. Contacta al administrador.', clear);

    let nuevo = false;
    if (row) {
      await env.DB.prepare('UPDATE cliente SET google_id = COALESCE(google_id, ?), avatar_url = COALESCE(avatar_url, ?) WHERE id_cliente = ?')
        .bind(info.sub, avatar, row.id_cliente).run();
    } else {
      const res = await env.DB.prepare("INSERT INTO cliente (nombre_completo, correo, hash_contrasena, direccion, google_id, avatar_url) VALUES (?, ?, '', '', ?, ?)")
        .bind(nombre, email, info.sub, avatar).run();
      row = { id_cliente: res.meta.last_row_id, nombre_completo: nombre, correo: email, avatar_url: avatar };
      nuevo = true;
    }

    const user = { ...publicUser(row, 'cliente'), avatar_url: row.avatar_url || avatar };
    const token = await createToken({ ...row, tipo_usuario: 'cliente' }, env, nuevo ? { nuevo: true } : {});
    const target = new URL(`${frontendUrl(env, url)}/google-callback`);
    target.searchParams.set('token', token);
    target.searchParams.set('user', JSON.stringify(user));
    return redirect(target.toString(), clear);
  } catch (error) {
    console.error('Error en Google OAuth:', error?.message || error);
    return loginError(env, url, 'Error creando sesión', clear);
  }
}

// El frontend reenvía aquí el token recibido tras el callback. Se valida con nuestra firma JWT
// y los datos se leen de la base de datos; nunca se confía en el "user" que manda el navegador.
export async function googleVerify(env, input = {}) {
  const token = input?.token;
  if (typeof token !== 'string' || !token) throw new AppError('Token requerido', 400);
  let payload;
  try {
    payload = await verifyJwt(token, env);
  } catch {
    throw new AppError('Token inválido o expirado', 401);
  }
  if (payload.tipo_usuario !== 'cliente' || !payload.id_cliente) throw new AppError('Token inválido o expirado', 401);
  const row = await env.DB.prepare('SELECT id_cliente, nombre_completo, correo, avatar_url, activo FROM cliente WHERE id_cliente = ? LIMIT 1').bind(payload.id_cliente).first();
  if (!row) throw new AppError('La cuenta ya no existe', 401);
  if (Number(row.activo) === 0) throw new AppError('Tu cuenta está inactiva. Contacta al administrador.', 403);
  return {
    ok: true,
    token,
    user: { ...publicUser(row, 'cliente'), avatar_url: row.avatar_url },
    isNewUser: Boolean(payload.nuevo)
  };
}
