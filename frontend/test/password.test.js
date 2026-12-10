import test from 'node:test';
import assert from 'node:assert/strict';
import { hasMinimumPasswordLength, isStrongPassword } from '../src/utils/password.js';

test('requiere al menos 8 caracteres y rechaza contraseñas con espacios', () => {
  for (const password of ['1234567', 'Abc1!xy', 'Abc def1!', 'Abcdef1! ']) {
    assert.equal(isStrongPassword(password), false, password);
  }
  assert.equal(hasMinimumPasswordLength('1234567'), false);
  assert.equal(hasMinimumPasswordLength('12345678'), true);
});

test('acepta contraseñas fuertes de 8 caracteres o más sin espacios', () => {
  assert.equal(isStrongPassword('Abc123!x'), true);
});
