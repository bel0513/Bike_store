import test from 'node:test';
import assert from 'node:assert/strict';
import { discountedPrice, discountedPriceCents, hasDiscount } from '../src/utils/pricing.js';

test('el precio efectivo aplica el descuento y redondea una vez a centavos', () => {
  const article = { precio: '100.00', descuento_porcentaje: '12.50' };
  assert.equal(discountedPriceCents(article), 8750);
  assert.equal(discountedPrice(article), 87.5);
  assert.equal(hasDiscount(article), true);
});

test('sin descuento conserva el precio y el descuento total lleva el precio a cero', () => {
  assert.equal(discountedPrice({ precio: '10.05' }), 10.05);
  assert.equal(discountedPriceCents({ precio: 10.05, descuento_porcentaje: 100 }), 0);
  assert.equal(hasDiscount({ descuento_porcentaje: 0 }), false);
});
