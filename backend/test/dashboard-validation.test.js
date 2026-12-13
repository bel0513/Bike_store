const test = require('node:test');
const assert = require('node:assert/strict');
const { parseFilters } = require('../src/services/dashboard.service');

test('parseFilters rechaza una fecha inicial anterior al minimo', () => {
  assert.throws(
    () => parseFilters({ desde: '2024-12-31', hasta: '2026-12-12' }),
    /fecha inicial no puede ser anterior/
  );
});

test('parseFilters rechaza una fecha final futura', () => {
  assert.throws(
    () => parseFilters({ desde: '2026-12-01', hasta: '2099-01-01' }),
    /fecha final no puede ser una fecha futura/
  );
});

test('parseFilters acepta el limite minimo y una fecha valida', () => {
  const filters = parseFilters({ desde: '2025-01-01', hasta: '2026-12-01' });
  assert.equal(filters.desde, '2025-01-01');
  assert.equal(filters.hasta, '2026-12-01');
});
