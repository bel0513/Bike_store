// Envío de correo con Resend (https://resend.com) mediante fetch.
// Secretos: RESEND_API_KEY. Variable opcional: MAIL_FROM (por defecto el remitente de pruebas de Resend).
export async function sendMail(env, { to, subject, html, text }) {
  if (!env.RESEND_API_KEY) return { sent: false, reason: 'sin_proveedor' };
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.MAIL_FROM || 'BikeGo <onboarding@resend.dev>',
      to: [to],
      subject,
      html,
      text
    })
  });
  if (!res.ok) {
    // Solo se registra el estado; el cuerpo puede contener datos del destinatario.
    console.error('Resend rechazó el correo, estado HTTP', res.status);
    return { sent: false, reason: `http_${res.status}` };
  }
  return { sent: true };
}
