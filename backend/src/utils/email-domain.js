const dns = require('node:dns').promises;
const AppError = require('./AppError');

const INVALID_EMAIL_MESSAGE = 'Correo electrónico inválido: el dominio no existe o no recibe correos';
// Errores que prueban que el dominio no existe. Cualquier otro (timeout, DNS caído) no bloquea el registro.
const DEFINITIVE = new Set(['ENOTFOUND', 'ENODATA', 'NXDOMAIN']);

async function exists(lookup) {
  try { const result = await lookup(); return Array.isArray(result) ? result.length > 0 : Boolean(result); }
  catch (error) { if (DEFINITIVE.has(error.code)) return false; throw error; }
}

// El dominio debe poder recibir correo: registro MX o, a falta de este, un registro A/AAAA (RFC 5321).
async function assertEmailDomainExists(email, resolver = dns) {
  const domain = String(email).split('@').pop();
  try {
    if (await exists(() => resolver.resolveMx(domain))) return;
    if (await exists(() => resolver.resolve4(domain))) return;
    if (await exists(() => resolver.resolve6(domain))) return;
  } catch {
    return; // no se pudo comprobar: no se rechaza a un usuario por una falla de red
  }
  throw new AppError(INVALID_EMAIL_MESSAGE, 400);
}

module.exports = { assertEmailDomainExists, INVALID_EMAIL_MESSAGE };
