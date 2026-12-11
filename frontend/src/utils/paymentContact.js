export function getPaymentContact(user) {
  const phoneDigits = String(user?.telefono || '').replace(/\D/g, '');
  const phone = phoneDigits.length === 12 && phoneDigits.startsWith('57')
    ? phoneDigits.slice(2)
    : phoneDigits;

  return {
    phone: /^3\d{9}$/.test(phone) ? phone : '',
    email: String(user?.correo || user?.email || '').trim()
  };
}
