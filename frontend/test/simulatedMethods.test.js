import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSimulatedMethod } from '../src/utils/simulatedMethods.js';

test('Nequi y Bancolombia exigen teléfono/cuenta y código ficticio correcto', () => {
  assert.deepEqual(validateSimulatedMethod('nequi', { celular: '3001234567', codigo_confirmacion: '123456' }), {});
  assert.match(validateSimulatedMethod('nequi', { celular: '300123456', codigo_confirmacion: '123456' }).error, /celular/);
  assert.match(validateSimulatedMethod('nequi', { celular: '3001234567', codigo_confirmacion: '000000' }).error, /123456/);
  assert.deepEqual(validateSimulatedMethod('bancolombia', { cuenta_o_celular: '12345678', codigo_confirmacion: '123456' }), {});
  assert.match(validateSimulatedMethod('bancolombia', { cuenta_o_celular: 'abc', codigo_confirmacion: '123456' }).error, /cuenta/);
});

test('PSE valida banco, documento según tipo y correo; PayPal valida el correo', () => {
  assert.deepEqual(validateSimulatedMethod('pse', {
    banco: 'davivienda',
    tipo_documento: 'cc',
    documento: '12345678',
    correo: 'cliente@ejemplo.com'
  }), {});
  assert.match(validateSimulatedMethod('pse', {
    banco: 'banco-falso',
    tipo_documento: 'cc',
    documento: '12345678',
    correo: 'cliente@ejemplo.com'
  }).error, /banco/);
  assert.match(validateSimulatedMethod('pse', {
    banco: 'davivienda',
    tipo_documento: 'cc',
    documento: '123',
    correo: 'cliente@ejemplo.com'
  }).error, /documento/);
  assert.deepEqual(validateSimulatedMethod('paypal', { correo: 'cliente@ejemplo.com' }), {});
  assert.match(validateSimulatedMethod('paypal', { correo: 'no-es-correo' }).error, /correo/);
});
