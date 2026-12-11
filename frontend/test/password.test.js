import test from 'node:test';
import assert from 'node:assert/strict';
import { hasMinimumPasswordLength, isStrongPassword } from '../src/utils/password.js';

test('requiere entre 8 y 30 caracteres y rechaza contraseñas con espacios', () => {
  for (const password of ['1234567', 'Abc1!xy', 'Abc def1!', 'Abcdef1! ', `Aa1!${'x'.repeat(27)}`]) {
    assert.equal(isStrongPassword(password), false, password);
  }
  assert.equal(hasMinimumPasswordLength('1234567'), false);
  assert.equal(hasMinimumPasswordLength('12345678'), true);
  assert.equal(isStrongPassword(`Aa1!${'x'.repeat(26)}`), true);
});

test('acepta contraseñas fuertes de 8 caracteres o más sin espacios', () => {
  assert.equal(isStrongPassword('Abc123!x'), true);
});

test('rechaza explícitamente una contraseña de 31 dígitos', () => {
  assert.equal(isStrongPassword('1'.repeat(31)), false);
});
