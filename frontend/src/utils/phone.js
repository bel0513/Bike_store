export function isValidPhone(value) {
  const phone = typeof value === 'string' ? value.trim() : '';
  const digits = phone.replace(/\D/g, '');
  return phone.length <= 30
    && /^[+\d\s().-]+$/.test(phone)
    && digits.length >= 7
    && digits.length <= 15;
}
