const test = require('node:test');
const assert = require('node:assert/strict');
const { validateArticle } = require('../src/utils/article-validation');

const articleWithStock = (unidades_disponibles) => ({
  nombre: 'Bicicleta de prueba',
  categoria: 'urbana',
  precio: '1.00',
  unidades_disponibles
});

test('validateArticle acepta el máximo de stock y el entero inmediatamente inferior', () => {
  assert.equal(validateArticle(articleWithStock(9_999_998)).unidades_disponibles, 9_999_998);
  assert.equal(validateArticle(articleWithStock(9_999_999)).unidades_disponibles, 9_999_999);
});

test('validateArticle rechaza el entero inmediatamente superior al máximo de stock', () => {
  assert.throws(
    () => validateArticle(articleWithStock(10_000_000)),
    /unidades_disponibles debe ser un entero entre 0 y 9999999/
  );
});
