import test from 'node:test';
import assert from 'node:assert/strict';
import { getPaymentContact } from '../src/utils/paymentContact.js';

test('obtiene el correo guardado y precarga celulares colombianos locales o con +57', () => {
  assert.deepEqual(getPaymentContact({ telefono: '311 794 9949', correo: ' cliente@ejemplo.com ' }), {
    phone: '3117949949',
    email: 'cliente@ejemplo.com'
  });
  assert.deepEqual(getPaymentContact({ telefono: '+57 311 794 9949', email: 'cliente@ejemplo.com' }), {
    phone: '3117949949',
    email: 'cliente@ejemplo.com'
  });
});

test('no precarga teléfonos que no sean celulares colombianos válidos', () => {
  assert.equal(getPaymentContact({ telefono: '+57 602 123 4567' }).phone, '');
  assert.equal(getPaymentContact({ telefono: '311123' }).phone, '');
  assert.deepEqual(getPaymentContact(null), { phone: '', email: '' });
});
