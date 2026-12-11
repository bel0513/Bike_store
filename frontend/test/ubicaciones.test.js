import test from 'node:test';
import assert from 'node:assert/strict';
import { getDepartamentos, getMunicipios } from '../src/services/ubicaciones.service.js';

const originalFetch = globalThis.fetch;

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('carga y ordena departamentos desde API-Colombia', async () => {
  globalThis.fetch = async (url) => {
    assert.equal(url, 'https://api-colombia.com/api/v1/Department');
    return {
      ok: true,
      json: async () => [{ id: 2, name: 'Valle del Cauca' }, { id: 1, name: 'Antioquia' }]
    };
  };

  assert.deepEqual(await getDepartamentos(), [
    { id: 1, name: 'Antioquia' },
    { id: 2, name: 'Valle del Cauca' }
  ]);
});

test('carga municipios para el departamento seleccionado', async () => {
  globalThis.fetch = async (url) => {
    assert.equal(url, 'https://api-colombia.com/api/v1/Department/31/cities');
    return { ok: true, json: async () => [{ id: 1, name: 'Palmira' }] };
  };

  assert.deepEqual(await getMunicipios(31), [{ id: 1, name: 'Palmira' }]);
});

test('falla explícitamente si la API responde con error o datos inválidos', async () => {
  globalThis.fetch = async () => ({ ok: false, status: 503 });
  await assert.rejects(getDepartamentos(), /HTTP 503/);

  globalThis.fetch = async () => ({ ok: true, json: async () => ({ departments: [] }) });
  await assert.rejects(getDepartamentos(), /datos inválidos/);
});
