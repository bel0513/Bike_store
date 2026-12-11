const AppError = require('./AppError');
const { requiredString, optionalString, nonNegativeInteger, moneyToCents, discountPercentToBasisPoints, centsToSql } = require('./validation');

const CATEGORIAS_ARTICULO = new Set([
  'carretera', 'urbana', 'eléctrica', 'montaña',
  'cascos', 'guantes', 'luces', 'candados', 'herramientas',
  'bolsos-y-alforjas', 'portabotellas-y-botellas', 'ropa-ciclista'
]);
const MAX_STOCK_UNITS = 9_999_999;

function normalizeOptionList(value, field, maxOptionLength) {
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

function validateArticle(input = {}) {
  rejectInvalidNumbers(input);
  const nombre = requiredString(input.nombre, 'nombre', 150);
  const descripcion = optionalString(input.descripcion, 'descripcion', 10000);
  const categoria = requiredString(input.categoria, 'categoria', 30).toLocaleLowerCase('es');
  if (!CATEGORIAS_ARTICULO.has(categoria)) {
    throw new AppError(`categoria debe ser una de: ${[...CATEGORIAS_ARTICULO].join(', ')}`, 400);
  }
  const marca = optionalString(input.marca, 'marca', 100);
  const talla = optionalString(input.talla, 'talla', 20);
  const colores_disponibles = normalizeOptionList(input.colores_disponibles, 'colores_disponibles', 80);
  const tallas_disponibles = normalizeOptionList(input.tallas_disponibles, 'tallas_disponibles', 20);
  const precio = centsToSql(moneyToCents(input.precio, 'precio'));
  const descuento_porcentaje = discountPercentToBasisPoints(input.descuento_porcentaje) / 100;
  const unidades_disponibles = nonNegativeInteger(input.unidades_disponibles, 'unidades_disponibles', {
    min: 0,
    max: MAX_STOCK_UNITS
  });
  return { nombre, descripcion, categoria, marca, talla, colores_disponibles, tallas_disponibles, precio, descuento_porcentaje, unidades_disponibles };
}

module.exports = { CATEGORIAS_ARTICULO, validateArticle, normalizeOptionList };
