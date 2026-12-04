const AppError = require('./AppError');

const MAX_MONEY_CENTS = 9_999_999_999;

function requiredString(value, field, maxLength = 255) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new AppError(`${field} es obligatorio`, 400);
  }
  const result = value.trim();
  if (result.length > maxLength) {
    throw new AppError(`${field} no puede superar ${maxLength} caracteres`, 400);
  }
  return result;
}

function optionalString(value, field, maxLength = 255) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') {
    throw new AppError(`${field} debe ser texto`, 400);
  }
  const result = value.trim();
  if (result.length > maxLength) {
    throw new AppError(`${field} no puede superar ${maxLength} caracteres`, 400);
  }
  return result || null;
}

function positiveId(value, field = 'id') {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new AppError(`${field} debe ser un entero positivo`, 400);
  }
  return id;
}

function nonNegativeInteger(value, field, { min = 0, max = 2_147_483_647 } = {}) {
  if (value === undefined || value === null || value === '') {
    throw new AppError(`${field} es obligatorio`, 400);
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) {
    throw new AppError(`${field} debe ser un entero entre ${min} y ${max}`, 400);
  }
  return number;
}

function normalizeEmail(value) {
  const email = requiredString(value, 'correo', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError('El correo no tiene un formato válido', 400);
  }
  return email;
}

function passwordValue(value, { minLength = 8 } = {}) {
  if (typeof value !== 'string' || value.length < minLength) {
    throw new AppError(`La contraseña debe tener al menos ${minLength} caracteres`, 400);
  }
  if (Buffer.byteLength(value, 'utf8') > 72) {
    throw new AppError('La contraseña no puede superar 72 bytes', 400);
  }
  return value;
}

function moneyToCents(value, field = 'precio', { allowZero = false } = {}) {
  if (typeof value !== 'string' && typeof value !== 'number') {
    throw new AppError(`${field} debe ser un valor monetario`, 400);
  }
  const text = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) {
    throw new AppError(`${field} debe tener hasta dos decimales y no ser negativo`, 400);
  }
  const [whole, fraction = ''] = text.split('.');
  const cents = Number(whole) * 100 + Number((fraction + '00').slice(0, 2));
  if (!Number.isSafeInteger(cents) || cents > MAX_MONEY_CENTS || (!allowZero && cents <= 0)) {
    throw new AppError(`${field} está fuera del rango permitido`, 400);
  }
  return cents;
}

function centsToSql(cents) {
  if (!Number.isSafeInteger(cents) || cents < 0 || cents > MAX_MONEY_CENTS) {
    throw new AppError('El total calculado está fuera del rango permitido', 400);
  }
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}


function strongPassword(value, { minLength = 8 } = {}) {
  if (typeof value !== 'string' || value.length < minLength) {
    throw new AppError(`La contraseña debe tener al menos ${minLength} caracteres`, 400);
  }
  if (!/[A-Z]/.test(value)) throw new AppError('La contraseña debe tener al menos 1 mayúscula', 400);
  if (!/[a-z]/.test(value)) throw new AppError('La contraseña debe tener al menos 1 minúscula', 400);
  if (!/[0-9]/.test(value)) throw new AppError('La contraseña debe tener al menos 1 número', 400);
  if (!/[^A-Za-z0-9]/.test(value)) throw new AppError('La contraseña debe tener al menos 1 carácter especial', 400);
  if (Buffer.byteLength(value, 'utf8') > 72) throw new AppError('La contraseña no puede superar 72 bytes', 400);
  return value;
}

module.exports = {
  MAX_MONEY_CENTS,
  requiredString,
  optionalString,
  positiveId,
  nonNegativeInteger,
  normalizeEmail,
  passwordValue,
  strongPassword,
  moneyToCents,
  centsToSql
};
