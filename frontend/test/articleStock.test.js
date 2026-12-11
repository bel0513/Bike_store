import assert from 'node:assert/strict';
import test from 'node:test';
import { articleStockError, MAX_STOCK_UNITS } from '../src/utils/articleStock.js';

test('acepta cero y el límite de unidades disponibles', () => {
  assert.equal(articleStockError('0'), '');
  assert.equal(articleStockError(String(MAX_STOCK_UNITS)), '');
});

test('rechaza notación científica, decimales y valores superiores al límite', () => {
  assert.match(articleStockError('1e3'), /número entero/);
  assert.match(articleStockError('1.5'), /número entero/);
  assert.match(articleStockError(String(MAX_STOCK_UNITS + 1)), /no pueden superar/);
});
