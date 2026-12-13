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

function validatePhone(value, field = 'telefono') {
  const phone = requiredString(value, field, 30);
  const digits = phone.replace(/\D/g, '');
  if (!/^[+\d\s().-]+$/.test(phone) || digits.length < 7 || digits.length > 15) {
    throw new AppError(`${field} debe ser un teléfono válido, de 7 a 15 dígitos`, 400);
  }
  return phone;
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
  if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email)) {
    throw new AppError('El correo no tiene un formato válido', 400);
  }
  return email;
}

const PASSWORD_RULES_MESSAGE = 'La contraseña debe tener entre 8 y 30 caracteres, no contener espacios y contar con una mayúscula, una minúscula, un número y un carácter especial';

function isStrongPassword(value) {
  return typeof value === 'string' && value.length >= 8 && value.length <= 30
    && !/\s/.test(value)
    && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9\s]/.test(value);
}

function passwordValue(value, { minLength = 8, strong = false } = {}) {
  if (typeof value !== 'string' || value.length < minLength) {
    throw new AppError(`La contraseña debe tener al menos ${minLength} caracteres`, 400);
  }
  if (strong && !isStrongPassword(value)) {
    throw new AppError(PASSWORD_RULES_MESSAGE, 400);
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

function discountPercentToBasisPoints(value, field = 'descuento_porcentaje') {
  const text = value === undefined || value === null || value === '' ? '0' : String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) {
    throw new AppError(`${field} debe ser un porcentaje entre 0 y 100 con hasta dos decimales`, 400);
  }
  const [whole, fraction = ''] = text.split('.');
  const basisPoints = Number(whole) * 100 + Number((fraction + '00').slice(0, 2));
  if (!Number.isSafeInteger(basisPoints) || basisPoints > 10_000) {
    throw new AppError(`${field} debe ser un porcentaje entre 0 y 100`, 400);
  }
  return basisPoints;
}

function discountedPriceCents(priceCents, discountPercent) {
  const basisPoints = discountPercentToBasisPoints(discountPercent);
  const discounted = Math.floor((priceCents * (10_000 - basisPoints) + 5_000) / 10_000);
  if (!Number.isSafeInteger(discounted) || discounted < 0 || discounted > MAX_MONEY_CENTS) {
    throw new AppError('El precio con descuento está fuera del rango permitido', 400);
  }
  return discounted;
}

function centsToSql(cents) {
  if (!Number.isSafeInteger(cents) || cents < 0 || cents > MAX_MONEY_CENTS) {
    throw new AppError('El total calculado está fuera del rango permitido', 400);
  }
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}

module.exports = {
  MAX_MONEY_CENTS,
  PASSWORD_RULES_MESSAGE,
  isStrongPassword,
  requiredString,
  optionalString,
  validatePhone,
  positiveId,
  nonNegativeInteger,
  normalizeEmail,
  passwordValue,
  moneyToCents,
  discountPercentToBasisPoints,
  discountedPriceCents,
  centsToSql
};
