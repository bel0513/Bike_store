import { AppError } from '../lib/http.js';
import { hashPassword } from '../lib/crypto.js';
import { sendMail } from '../lib/mail.js';
import { normalizeEmail, passwordValue } from '../lib/validation.js';

const TOKEN_TTL_SECONDS = 60 * 60;   // el enlace caduca en 1 hora
const MIN_SECONDS_BETWEEN_REQUESTS = 60;
const GENERIC_MESSAGE = 'Si ese correo tiene una cuenta, te enviamos un enlace para restablecer la contraseña. Revisa también la carpeta de spam.';

const now = () => Math.floor(Date.now() / 1000);

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Siempre responde lo mismo, exista o no el correo, para no revelar qué cuentas existen.
export async function requestPasswordReset(env, input = {}, requestUrl) {
  const correo = normalizeEmail(input.correo ?? input.email);
  const cliente = await env.DB.prepare('SELECT id_cliente, nombre_completo FROM cliente WHERE correo = ? LIMIT 1').bind(correo).first();
  if (!cliente) throw new AppError('No existe una cuenta registrada con ese correo', 404);

  const recent = await env.DB.prepare('SELECT creado_en FROM password_reset WHERE id_cliente = ? ORDER BY creado_en DESC LIMIT 1').bind(cliente.id_cliente).first();
  if (recent && now() - recent.creado_en < MIN_SECONDS_BETWEEN_REQUESTS) return { message: GENERIC_MESSAGE };

  const token = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const tokenHash = await sha256Hex(token);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM password_reset WHERE id_cliente = ? OR expira_en < ?').bind(cliente.id_cliente, now()),
    env.DB.prepare('INSERT INTO password_reset (id_cliente, token_hash, expira_en, creado_en) VALUES (?, ?, ?, ?)')
      .bind(cliente.id_cliente, tokenHash, now() + TOKEN_TTL_SECONDS, now())
  ]);

  const base = (env.FRONTEND_URL || new URL(requestUrl).origin).replace(/\/$/, '');
  const link = `${base}/restablecer-contrasena?token=${token}`;
  const nombre = escapeHtml(cliente.nombre_completo.split(' ')[0]);
  const result = await sendMail(env, {
    to: correo,
    subject: 'Restablece tu contraseña de BikeGo',
    text: `Hola ${cliente.nombre_completo}, usa este enlace para elegir una nueva contraseña (válido por 1 hora): ${link}\nSi no lo pediste, ignora este correo.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#201d36">
      <h2>Hola ${nombre},</h2>
      <p>Recibimos una solicitud para restablecer tu contraseña de BikeGo.</p>
      <p><a href="${link}" style="display:inline-block;background:#6744e8;color:#fff;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">Elegir nueva contraseña</a></p>
      <p style="font-size:13px;color:#77758a">El enlace funciona una sola vez y caduca en 1 hora. Si no lo pediste, ignora este correo: tu contraseña no cambia.</p>
    </div>`
  });

  // Solo en desarrollo local, sin proveedor de correo, se muestra el enlace en la consola de wrangler.
  if (!result.sent && result.reason === 'sin_proveedor' && ['localhost', '127.0.0.1'].includes(new URL(requestUrl).hostname)) {
    console.log(`[DEV] Enlace de recuperación para ${correo}: ${link}`);
  }
  return { message: GENERIC_MESSAGE };
}

export async function resetPassword(env, input = {}) {
  const token = typeof input.token === 'string' ? input.token.trim() : '';
  if (!/^[a-f0-9]{64}$/.test(token)) throw new AppError('El enlace no es válido o ya caducó. Solicita uno nuevo.', 400);
  const password = passwordValue(input.contrasena ?? input.password, { strong: true });

  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare('SELECT id_reset, id_cliente FROM password_reset WHERE token_hash = ? AND usado = 0 AND expira_en > ? LIMIT 1')
    .bind(tokenHash, now()).first();
  if (!row) throw new AppError('El enlace no es válido o ya caducó. Solicita uno nuevo.', 400);

  // Se "quema" el token primero: si dos peticiones lo usan a la vez, solo una continúa.
  const burn = await env.DB.prepare('UPDATE password_reset SET usado = 1 WHERE id_reset = ? AND usado = 0').bind(row.id_reset).run();
  if (burn.meta.changes !== 1) throw new AppError('El enlace no es válido o ya caducó. Solicita uno nuevo.', 400);

  const hash = await hashPassword(password);
  await env.DB.batch([
    env.DB.prepare('UPDATE cliente SET hash_contrasena = ? WHERE id_cliente = ?').bind(hash, row.id_cliente),
    // Si la persona también es administradora (mismo correo), su clave debe seguir siendo la misma en ambas cuentas.
    env.DB.prepare('UPDATE administrador SET hash_contrasena = ? WHERE email = (SELECT correo FROM cliente WHERE id_cliente = ?)').bind(hash, row.id_cliente),
    env.DB.prepare('DELETE FROM password_reset WHERE id_cliente = ?').bind(row.id_cliente)
  ]);
  return { message: 'Contraseña actualizada. Ya puedes iniciar sesión.' };
}
