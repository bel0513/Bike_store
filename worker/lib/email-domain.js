import { AppError } from './http.js';

export const INVALID_EMAIL_MESSAGE = 'Correo electrónico inválido: el dominio no existe o no recibe correos';

// Consulta DNS sobre HTTPS (Cloudflare). Status 3 = NXDOMAIN. Un fallo de red no bloquea el registro.
async function records(domain, type) {
  const response = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`, { headers: { accept: 'application/dns-json' } });
  if (!response.ok) throw new Error('DNS no disponible');
  const data = await response.json();
  return { status: data.Status, found: Array.isArray(data.Answer) && data.Answer.length > 0 };
}

export async function assertEmailDomainExists(email) {
  const domain = String(email).split('@').pop();
  try {
    for (const type of ['MX', 'A', 'AAAA']) {
      const { status, found } = await records(domain, type);
      if (found) return;
      if (status === 3) break;
    }
  } catch {
    return;
  }
  throw new AppError(INVALID_EMAIL_MESSAGE, 400);
}
