import assert from 'node:assert/strict';
import test from 'node:test';
import { articlePriceError, MAX_ARTICLE_PRICE, MAX_ARTICLE_PRICE_CENTS } from '../src/utils/articlePrice.js';

test('acepta el precio máximo y valores inferiores con hasta dos decimales', () => {
  assert.equal(MAX_ARTICLE_PRICE, 99_999_999.99);
  assert.equal(MAX_ARTICLE_PRICE_CENTS, 9_999_999_999);
  assert.equal(articlePriceError('99999999.99'), '');
  assert.equal(articlePriceError('10000002.43'), '');
});

test('rechaza precios mayores al máximo, cero, negativos y más de dos decimales', () => {
  assert.match(articlePriceError('100000000.01'), /no puede superar/);
  assert.match(articlePriceError('1e3'), /hasta dos decimales/);
  assert.match(articlePriceError('0'), /mayor que 0/);
  assert.match(articlePriceError('-1'), /no ser negativo/);
  assert.match(articlePriceError('1.234'), /hasta dos decimales/);
});
