import { AppError } from './http.js';

export const MAX_MONEY_CENTS = 9_999_999_999;
export const MAX_STOCK_UNITS = 9_999_999;

export function requiredString(value, field, maxLength = 255) {
  if (typeof value !== 'string' || !value.trim()) throw new AppError(`${field} es obligatorio`, 400);
  const result = value.trim();
  if (result.length > maxLength) throw new AppError(`${field} no puede superar ${maxLength} caracteres`, 400);
  return result;
}

export function optionalString(value, field, maxLength = 255) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') throw new AppError(`${field} debe ser texto`, 400);
  const result = value.trim();
  if (result.length > maxLength) throw new AppError(`${field} no puede superar ${maxLength} caracteres`, 400);
  return result || null;
}

export function validatePhone(value, field = 'telefono') {
  const phone = requiredString(value, field, 30);
  const digits = phone.replace(/\D/g, '');
  if (!/^[+\d\s().-]+$/.test(phone) || digits.length < 7 || digits.length > 15) {
    throw new AppError(`${field} debe ser un teléfono válido, de 7 a 15 dígitos`, 400);
  }
  return phone;
}

export function positiveId(value, field = 'id') {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new AppError(`${field} debe ser un entero positivo`, 400);
  return id;
}

export function nonNegativeInteger(value, field, { min = 0, max = 2_147_483_647 } = {}) {
  if (value === undefined || value === null || value === '') throw new AppError(`${field} es obligatorio`, 400);
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < min || number > max) {
    throw new AppError(`${field} debe ser un entero entre ${min} y ${max}`, 400);
  }
  return number;
}

export function normalizeEmail(value) {
  const email = requiredString(value, 'correo', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email)) throw new AppError('El correo no tiene un formato válido', 400);
  return email;
}

export const PASSWORD_RULES_MESSAGE = 'La contraseña debe tener entre 8 y 30 caracteres, no contener espacios y contar con una mayúscula, una minúscula, un número y un carácter especial';

export function isStrongPassword(value) {
  return typeof value === 'string' && value.length >= 8 && value.length <= 30
    && !/\s/.test(value)
    && /[A-Z]/.test(value) && /[a-z]/.test(value) && /\d/.test(value) && /[^A-Za-z0-9\s]/.test(value);
}

export function passwordValue(value, { minLength = 8, strong = false } = {}) {
  if (typeof value !== 'string' || value.length < minLength) {
    throw new AppError(`La contraseña debe tener al menos ${minLength} caracteres`, 400);
  }
  if (strong && !isStrongPassword(value)) throw new AppError(PASSWORD_RULES_MESSAGE, 400);
  if (new TextEncoder().encode(value).length > 72) throw new AppError('La contraseña no puede superar 72 bytes', 400);
  return value;
}

export function moneyToCents(value, field = 'precio', { allowZero = false } = {}) {
  if (typeof value !== 'string' && typeof value !== 'number') throw new AppError(`${field} debe ser un valor monetario`, 400);
  const text = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) throw new AppError(`${field} debe tener hasta dos decimales y no ser negativo`, 400);
  const [whole, fraction = ''] = text.split('.');
  const cents = Number(whole) * 100 + Number((fraction + '00').slice(0, 2));
  if (!Number.isSafeInteger(cents) || cents > MAX_MONEY_CENTS || (!allowZero && cents <= 0)) {
    throw new AppError(`${field} está fuera del rango permitido`, 400);
  }
  return cents;
}

export function discountPercentToBasisPoints(value, field = 'descuento_porcentaje') {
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

export function discountedPriceCents(priceCents, discountPercent) {
  const basisPoints = discountPercentToBasisPoints(discountPercent);
  const discounted = Math.floor((priceCents * (10_000 - basisPoints) + 5_000) / 10_000);
  if (!Number.isSafeInteger(discounted) || discounted < 0 || discounted > MAX_MONEY_CENTS) {
    throw new AppError('El precio con descuento está fuera del rango permitido', 400);
  }
  return discounted;
}

export function centsToSql(cents) {
  if (!Number.isSafeInteger(cents) || cents < 0 || cents > MAX_MONEY_CENTS) {
    throw new AppError('El total calculado está fuera del rango permitido', 400);
  }
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}

// D1 (SQLite) devuelve los montos como número; la API original (MySQL) los devolvía como "123.45".
export function dbMoneyToCents(value) {
  return Math.round(Number(value) * 100);
}

export function moneyOut(value) {
  if (value === null || value === undefined) return value;
  const cents = dbMoneyToCents(value);
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}

const CATEGORIAS = [
  'carretera', 'urbana', 'eléctrica', 'montaña',
  'cascos', 'guantes', 'luces', 'candados', 'herramientas',
  'bolsos-y-alforjas', 'portabotellas-y-botellas', 'ropa-ciclista'
];
export const CATEGORIAS_ARTICULO = new Set(CATEGORIAS);

export function normalizeOptionList(value, field, maxOptionLength) {
  const text = optionalString(value, field, 2000);
  if (!text) return null;
  const seen = new Set();
  const options = [];
  for (const raw of text.split(/[,;\n]/)) {
    const option = raw.trim();
    if (!option) continue;
    if (option.length > maxOptionLength) throw new AppError(`Cada opción de ${field} no puede superar ${maxOptionLength} caracteres`, 400);
    const normalized = option.toLocaleLowerCase('es');
    if (!seen.has(normalized)) {
      seen.add(normalized);
      options.push(option);
    }
  }
  if (options.length > 20) throw new AppError(`${field} admite máximo 20 opciones`, 400);
  return options.length ? options.join(', ') : null;
}

// Mensajes claros para datos erróneos (HU: precio <= 0 o stock negativo se rechazan).
function rejectInvalidNumbers(input) {
  const hasValue = (v) => (typeof v === 'number' || typeof v === 'string') && String(v).trim() !== '';
  if (hasValue(input.precio) && Number.isFinite(Number(input.precio)) && Number(input.precio) <= 0) {
    throw new AppError('precio debe ser mayor que 0', 400);
  }
  if (hasValue(input.unidades_disponibles) && Number.isFinite(Number(input.unidades_disponibles)) && Number(input.unidades_disponibles) < 0) {
    throw new AppError('unidades_disponibles no puede ser negativo', 400);
  }
}

export function validateArticle(input = {}) {
  rejectInvalidNumbers(input);
  const nombre = requiredString(input.nombre, 'nombre', 150);
  const descripcion = optionalString(input.descripcion, 'descripcion', 10000);
  const categoria = requiredString(input.categoria, 'categoria', 30).toLocaleLowerCase('es');
  if (!CATEGORIAS_ARTICULO.has(categoria)) throw new AppError(`categoria debe ser una de: ${CATEGORIAS.join(', ')}`, 400);
  const marca = optionalString(input.marca, 'marca', 100);
  const talla = optionalString(input.talla, 'talla', 20);
  const colores_disponibles = normalizeOptionList(input.colores_disponibles, 'colores_disponibles', 80);
  const tallas_disponibles = normalizeOptionList(input.tallas_disponibles, 'tallas_disponibles', 20);
  const precio = centsToSql(moneyToCents(input.precio, 'precio'));
  const descuento_porcentaje = discountPercentToBasisPoints(input.descuento_porcentaje) / 100;
  const unidades_disponibles = nonNegativeInteger(input.unidades_disponibles, 'unidades_disponibles', { min: 0, max: MAX_STOCK_UNITS });
  return { nombre, descripcion, categoria, marca, talla, colores_disponibles, tallas_disponibles, precio: Number(precio), descuento_porcentaje, unidades_disponibles };
}
