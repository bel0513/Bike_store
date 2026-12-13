import assert from 'node:assert/strict';
import test from 'node:test';
import { isValidPhone } from '../src/utils/phone.js';

test('acepta teléfonos de 10 dígitos y formatos internacionales comunes', () => {
  assert.equal(isValidPhone('3154892010'), true);
  assert.equal(isValidPhone('+57 315 489 2010'), true);
});

test('rechaza teléfonos vacíos, incompletos o con letras', () => {
  assert.equal(isValidPhone(''), false);
  assert.equal(isValidPhone('123'), false);
  assert.equal(isValidPhone('315ABC2010'), false);
});
