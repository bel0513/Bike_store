// Contraseñas (PBKDF2) y tokens JWT (HS256) con WebCrypto, disponible nativamente en Workers.
// bcrypt es un módulo nativo de Node y no funciona en Cloudflare Workers.
import { AppError } from './http.js';

const enc = new TextEncoder();
const PBKDF2_ITERATIONS = 100_000; // máximo permitido por Workers

function toB64(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
function fromB64(text) {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
const b64url = (bytes) => toB64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64url = (text) => fromB64(text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4));

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
}

export async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toB64(salt)}$${toB64(hash)}`;
}

export async function verifyPassword(password, stored) {
  if (typeof stored !== 'string' || !stored.startsWith('pbkdf2$')) return false;
  const [, iterations, salt, hash] = stored.split('$');
  const n = Number(iterations);
  if (!Number.isInteger(n) || n < 1 || n > PBKDF2_ITERATIONS || !salt || !hash) return false;
  const actual = await derive(password, fromB64(salt), n);
  return safeEqual(actual, fromB64(hash));
}

function secretOf(env) {
  if (!env.JWT_SECRET) throw new AppError('Falta configurar el secreto JWT_SECRET en el Worker', 500);
  return env.JWT_SECRET;
}

async function hmacKey(secret, usage) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [usage]);
}

function expiresInSeconds(value = '2h') {
  const m = /^(\d+)\s*([smhd]?)$/.exec(String(value).trim());
  if (!m) return 7200;
  return Number(m[1]) * ({ s: 1, m: 60, h: 3600, d: 86400, '': 1 }[m[2]]);
}

export async function signJwt(payload, env) {
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + expiresInSeconds(env.JWT_EXPIRES_IN) };
  const head = b64url(enc.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' })));
  const data = `${head}.${b64url(enc.encode(JSON.stringify(body)))}`;
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(secretOf(env), 'sign'), enc.encode(data)));
  return `${data}.${b64url(sig)}`;
}

export async function verifyJwt(token, env) {
  const parts = String(token).split('.');
  if (parts.length !== 3) throw new Error('formato');
  const ok = await crypto.subtle.verify('HMAC', await hmacKey(secretOf(env), 'verify'), fromB64url(parts[2]), enc.encode(`${parts[0]}.${parts[1]}`));
  if (!ok) throw new Error('firma');
  const payload = JSON.parse(new TextDecoder().decode(fromB64url(parts[1])));
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) throw new Error('expirado');
  return payload;
}

// Mismo contenido de token que la API Express original.
export function createToken(user, env, extra = {}) {
  const isAdmin = user.tipo_usuario === 'administrador';
  const id = isAdmin ? user.id_admin : user.id_cliente;
  return signJwt({
    tipo_usuario: user.tipo_usuario,
    rol: isAdmin ? 'admin' : 'cliente',
    nombre: user.nombre_completo || user.nombre,
    email: user.correo || user.email,
    ...(isAdmin ? { id_admin: id } : { id_cliente: id }),
    sub: `${user.tipo_usuario}:${id}`,
    ...extra
  }, env);
}

export async function authenticate(request, env) {
  const header = request.headers.get('Authorization');
  if (!header || !header.startsWith('Bearer ')) throw new AppError('Se requiere un token Bearer', 401);
  let payload;
  try {
    payload = await verifyJwt(header.slice(7), env);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('Token inválido o expirado', 401);
  }
  if (!['cliente', 'administrador'].includes(payload.tipo_usuario)) {
    throw new AppError('El token no corresponde a un usuario válido', 401);
  }
  const isAdmin = payload.tipo_usuario === 'administrador';
  // El token solo prueba quién inició sesión. Se consulta la base de datos en cada petición para que
  // inactivar una cuenta o quitarle el rol de administrador surta efecto de inmediato.
  const account = isAdmin
    ? await env.DB.prepare('SELECT activo, revocado FROM administrador WHERE id_admin = ? LIMIT 1').bind(payload.id_admin).first()
    : await env.DB.prepare('SELECT activo, 0 AS revocado FROM cliente WHERE id_cliente = ? LIMIT 1').bind(payload.id_cliente).first();
  if (!account || Number(account.activo) !== 1 || Number(account.revocado) !== 0) {
    throw new AppError('Tu cuenta está inactiva o ya no tiene acceso', 401);
  }
  return {
    id: isAdmin ? payload.id_admin : payload.id_cliente,
    tipo_usuario: payload.tipo_usuario,
    rol: isAdmin ? 'admin' : 'cliente',
    nombre: payload.nombre,
    email: payload.email
  };
}

export function requireAdmin(user) {
  if (user?.tipo_usuario !== 'administrador') throw new AppError('Esta operación requiere una cuenta de administrador', 403);
}
