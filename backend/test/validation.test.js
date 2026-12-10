const test = require('node:test');
const assert = require('node:assert/strict');
const {
  positiveId,
  nonNegativeInteger,
  normalizeEmail,
  moneyToCents,
  discountPercentToBasisPoints,
  discountedPriceCents,
  centsToSql
} = require('../src/utils/validation');

 test('positiveId acepta IDs enteros positivos', () => {
  assert.equal(positiveId('12', 'id'), 12);
  assert.throws(() => positiveId('0', 'id'), /entero positivo/);
  assert.throws(() => positiveId('1.2', 'id'), /entero positivo/);
});

test('nonNegativeInteger rechaza fracciones y valores negativos', () => {
  assert.equal(nonNegativeInteger('0', 'stock'), 0);
  assert.equal(nonNegativeInteger('3', 'cantidad', { min: 1 }), 3);
  assert.throws(() => nonNegativeInteger(-1, 'stock'), /entero/);
  assert.throws(() => nonNegativeInteger(1.5, 'cantidad'), /entero/);
});

test('normalizeEmail recorta espacios y normaliza a minúsculas', () => {
  assert.equal(normalizeEmail('  Cliente@Ejemplo.COM '), 'cliente@ejemplo.com');
  assert.throws(() => normalizeEmail('correo-invalido'), /formato válido/);
});

test('moneyToCents evita errores de coma flotante y acepta centavos', () => {
  assert.equal(moneyToCents('0.10'), 10);
  assert.equal(moneyToCents('1250.99'), 125099);
  assert.equal(moneyToCents('17'), 1700);
  assert.equal(centsToSql(moneyToCents('1250.99')), '1250.99');
  assert.throws(() => moneyToCents('-1.00'), /no ser negativo/);
  assert.throws(() => moneyToCents('1.999'), /hasta dos decimales/);
  assert.throws(() => moneyToCents('0'), /rango permitido/);
});

test('discountedPriceCents calcula descuentos con redondeo de centavos', () => {
  assert.equal(discountPercentToBasisPoints('12.50'), 1250);
  assert.equal(discountedPriceCents(10000, '12.50'), 8750);
  assert.equal(discountedPriceCents(101, 50), 51);
  assert.equal(discountedPriceCents(1250, 100), 0);
  assert.equal(discountedPriceCents(1250, 0), 1250);
});

test('detectImageType reconoce formatos reales y rechaza otros archivos', () => {
  const { detectImageType } = require('../src/utils/image-upload');
  assert.equal(detectImageType(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(16)])).ext, 'jpg');
  assert.equal(detectImageType(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(8)])).ext, 'png');
  assert.equal(detectImageType(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(4)])).ext, 'webp');
  assert.equal(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null);
  assert.equal(detectImageType(Buffer.from('MZ executable disguised as image')), null);
});

test('passwordValue con strong exige mayúscula, minúscula, número y carácter especial', () => {
  const { passwordValue } = require('../src/utils/validation');
  for (const weak of ['Cor1a!', 'sinmayuscula1!', 'SINMINUSCULA1!', 'SinNumeros!!', 'SinEspecial123']) {
    assert.throws(() => passwordValue(weak, { strong: true }), /La contraseña debe tener/, weak);
  }
  for (const passwordWithWhitespace of ['Abcdef1! ', 'Abc def1!', 'Abc\tdef1!']) {
    assert.throws(() => passwordValue(passwordWithWhitespace, { strong: true }), /no contener espacios/, passwordWithWhitespace);
  }
  assert.throws(() => passwordValue('1234567', { strong: true }), /al menos 8 caracteres/);
  assert.equal(passwordValue(`Aa1!${'x'.repeat(26)}`, { strong: true }).length, 30);
  assert.throws(() => passwordValue(`Aa1!${'x'.repeat(27)}`, { strong: true }), /entre 8 y 30 caracteres/);
  assert.equal(passwordValue('Segura123!', { strong: true }), 'Segura123!');
});
