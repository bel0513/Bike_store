const test = require('node:test');
const assert = require('node:assert/strict');
const { validateArticle } = require('../src/utils/article-validation');

test('validateArticle acepta y normaliza las cuatro categorías de bicicletas y ocho de accesorios', () => {
  for (const categoria of [
    'carretera', 'urbana', 'eléctrica', 'montaña',
    'cascos', 'guantes', 'luces', 'candados', 'herramientas',
    'bolsos-y-alforjas', 'portabotellas-y-botellas', 'ropa-ciclista'
  ]) {
    const article = validateArticle({ nombre: 'Bici', categoria, precio: '100.00', unidades_disponibles: 2 });
    assert.equal(article.categoria, categoria);
  }
  assert.equal(validateArticle({ nombre: 'Bici', categoria: 'MONTAÑA', precio: 100, unidades_disponibles: 1 }).categoria, 'montaña');
  assert.equal(validateArticle({ nombre: 'Guantes', categoria: 'GUANTES', precio: 100, unidades_disponibles: 1 }).categoria, 'guantes');
});

test('validateArticle exige categoría y rechaza categorías fuera del catálogo', () => {
  assert.throws(() => validateArticle({ nombre: 'Bici', precio: 100, unidades_disponibles: 1 }), /categoria es obligatorio/);
  assert.throws(() => validateArticle({ nombre: 'Bici', categoria: 'scooter', precio: 100, unidades_disponibles: 1 }), /categoria debe ser/);
});

test('validateArticle acepta marca, talla y conserva compatibilidad sin campos opcionales', () => {
  const article = validateArticle({ nombre: 'Guantes', categoria: 'guantes', marca: '  Giro ', talla: ' m ', precio: 100, unidades_disponibles: 1 });
  assert.equal(article.marca, 'Giro');
  assert.equal(article.talla, 'm');
  assert.equal(validateArticle({ nombre: 'Bici', categoria: 'urbana', precio: 100, unidades_disponibles: 1 }).marca, null);
  assert.equal(validateArticle({ nombre: 'Bici', categoria: 'urbana', precio: 100, unidades_disponibles: 1 }).talla, null);
  assert.equal(validateArticle({ nombre: 'Bici', categoria: 'urbana', marca: '', talla: null, precio: 100, unidades_disponibles: 1 }).marca, null);
});

test('validateArticle normaliza colores y tallas editables y elimina repetidos sin distinguir mayúsculas', () => {
  const article = validateArticle({ nombre: 'Bicicleta', categoria: 'urbana', colores_disponibles: ' Negro mate, azul, NEGRO MATE ', tallas_disponibles: 'S, M; L', precio: 100, unidades_disponibles: 1 });
  assert.equal(article.colores_disponibles, 'Negro mate, azul');
  assert.equal(article.tallas_disponibles, 'S, M, L');
  assert.equal(validateArticle({ nombre: 'Bici', categoria: 'urbana', precio: 100, unidades_disponibles: 1 }).colores_disponibles, null);
  assert.equal(validateArticle({ nombre: 'Bici', categoria: 'urbana', precio: 100, unidades_disponibles: 1 }).tallas_disponibles, null);
});

test('validateArticle rechaza marca, talla y opciones inválidas o excesivas', () => {
  assert.throws(() => validateArticle({ nombre: 'Bici', categoria: 'urbana', marca: 'x'.repeat(101), precio: 100, unidades_disponibles: 1 }), /marca no puede superar 100/);
  assert.throws(() => validateArticle({ nombre: 'Bici', categoria: 'urbana', talla: 'x'.repeat(21), precio: 100, unidades_disponibles: 1 }), /talla no puede superar 20/);
  assert.throws(() => validateArticle({ nombre: 'Bici', categoria: 'urbana', talla: 42, precio: 100, unidades_disponibles: 1 }), /talla debe ser texto/);
  assert.throws(() => validateArticle({ nombre: 'Bici', categoria: 'urbana', colores_disponibles: 'x'.repeat(81), precio: 100, unidades_disponibles: 1 }), /opción de colores_disponibles no puede superar 80/);
  assert.throws(() => validateArticle({ nombre: 'Bici', categoria: 'urbana', tallas_disponibles: 'x'.repeat(21), precio: 100, unidades_disponibles: 1 }), /opción de tallas_disponibles no puede superar 20/);
  assert.throws(() => validateArticle({ nombre: 'Bici', categoria: 'urbana', colores_disponibles: Array.from({ length: 21 }, (_, index) => `Color ${index}`).join(', '), precio: 100, unidades_disponibles: 1 }), /máximo 20 opciones/);
});

// Escenario 3 de la HU: datos erróneos se rechazan (no se guardan).
test('validateArticle rechaza precio 0, precio negativo y precio no numérico', () => {
  const base = { nombre: 'Bici', categoria: 'urbana', unidades_disponibles: 1 };
  assert.throws(() => validateArticle({ ...base, precio: 0 }), /precio debe ser mayor que 0/);
  assert.throws(() => validateArticle({ ...base, precio: '0.00' }), /precio debe ser mayor que 0/);
  assert.throws(() => validateArticle({ ...base, precio: -50 }), /precio debe ser mayor que 0/);
  assert.throws(() => validateArticle({ ...base, precio: 'abc' }), /precio debe tener hasta dos decimales/);
  assert.throws(() => validateArticle({ ...base }), /precio debe ser un valor monetario/);
});

test('validateArticle rechaza stock negativo o decimal pero acepta 0 (producto agotado)', () => {
  const base = { nombre: 'Bici', categoria: 'urbana', precio: 100 };
  assert.throws(() => validateArticle({ ...base, unidades_disponibles: -1 }), /unidades_disponibles no puede ser negativo/);
  assert.throws(() => validateArticle({ ...base, unidades_disponibles: 1.5 }), /unidades_disponibles debe ser un entero/);
  assert.throws(() => validateArticle({ ...base }), /unidades_disponibles es obligatorio/);
  assert.equal(validateArticle({ ...base, unidades_disponibles: 0 }).unidades_disponibles, 0);
});

test('validateArticle exige nombre', () => {
  assert.throws(() => validateArticle({ nombre: '  ', categoria: 'urbana', precio: 100, unidades_disponibles: 1 }), /nombre es obligatorio/);
});

test('validateArticle normaliza descuento y limita el porcentaje a 0–100 con dos decimales', () => {
  const base = { nombre: 'Bici', categoria: 'urbana', precio: 100, unidades_disponibles: 1 };
  assert.equal(validateArticle(base).descuento_porcentaje, 0);
  assert.equal(validateArticle({ ...base, descuento_porcentaje: '12.50' }).descuento_porcentaje, 12.5);
  assert.equal(validateArticle({ ...base, descuento_porcentaje: 100 }).descuento_porcentaje, 100);
  for (const descuento_porcentaje of [-1, 100.01, '10.123', 'abc']) {
    assert.throws(() => validateArticle({ ...base, descuento_porcentaje }), /descuento_porcentaje debe ser/);
  }
});
