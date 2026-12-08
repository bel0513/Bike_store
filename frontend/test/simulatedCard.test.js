import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCardExpiry, formatCardNumber, validateSimulatedCard } from '../src/utils/simulatedCard.js';

const now = new Date('2026-12-06T15:00:00');
const validVisa = {
  titular: 'Cliente De Prueba',
  numero_tarjeta: '4111 1111 1111 1111',
  vencimiento: '12/26',
  cvv: '123'
};

test('valida una tarjeta Visa de prueba con fecha vigente y CVV de tres dígitos', () => {
  assert.deepEqual(validateSimulatedCard(validVisa, now), { brand: 'Visa', outcome: 'approved' });
});

test('acepta una Mastercard de prueba y rechaza número, titular, vencimiento o CVV inválidos', () => {
  assert.deepEqual(
    validateSimulatedCard({ ...validVisa, numero_tarjeta: '5555 5555 5555 4444' }, now),
    { brand: 'Mastercard', outcome: 'approved' }
  );
  assert.deepEqual(
    validateSimulatedCard({ ...validVisa, numero_tarjeta: '4000 0000 0000 0002' }, now),
    { brand: 'Visa', outcome: 'rejected' }
  );
  assert.match(validateSimulatedCard({ ...validVisa, numero_tarjeta: '4111 1111 1111 1112' }, now).error, /tarjeta de prueba/);
  assert.match(validateSimulatedCard({ ...validVisa, titular: 'Cliente123' }, now).error, /titular/);
  assert.match(validateSimulatedCard({ ...validVisa, vencimiento: '11/26' }, now).error, /vencida/);
  assert.match(validateSimulatedCard({ ...validVisa, cvv: '12' }, now).error, /CVV/);
});

test('resalta simultáneamente titular y vencimiento cuando se envían vacíos', () => {
  const result = validateSimulatedCard({
    titular: '',
    numero_tarjeta: '4111 1111 1111 1111',
    vencimiento: '',
    cvv: '123'
  }, now);

  assert.equal(result.errors.titular, 'Ingresa el nombre del titular usando solo letras.');
  assert.equal(result.errors.vencimiento, 'Ingresa el vencimiento en formato MM/AA.');
});

test('formatea número y vencimiento sin aceptar caracteres no numéricos', () => {
  assert.equal(formatCardNumber('4111-1111 xyz 1111 1111'), '4111 1111 1111 1111');
  assert.equal(formatCardExpiry('1x2267'), '12/26');
});
