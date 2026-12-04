import test from 'node:test';
import assert from 'node:assert/strict';

function fakeStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
    values
  };
}

async function freshStorage(name, mock) {
  globalThis.localStorage = mock;
  return import(`../src/utils/storage.js?test=${name}`);
}

test('sesión normal se guarda y se elimina en el almacenamiento persistente', async () => {
  const mock = fakeStorage();
  const { saveSession, getToken, getUser, clearSession } = await freshStorage('normal', mock);
  const user = { nombre: 'Prueba', tipo_usuario: 'cliente' };
  saveSession('token-de-prueba', user);
  assert.equal(getToken(), 'token-de-prueba');
  assert.deepEqual(getUser(), user);
  clearSession();
  assert.equal(getToken(), null);
  assert.equal(getUser(), null);
});

test('si el navegador bloquea la lectura, sesión y carrito funcionan en memoria', async () => {
  const denied = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); }, removeItem() { throw new Error('SecurityError'); } };
  const { saveSession, getToken, getUser, clearSession, safeStorage } = await freshStorage('denied', denied);
  assert.equal(getToken(), null);
  saveSession('token-temporal', { nombre: 'Prueba' });
  safeStorage.setItem('bikego_cart', '[{"id_articulo":1}]');
  assert.equal(getToken(), 'token-temporal');
  assert.deepEqual(getUser(), { nombre: 'Prueba' });
  assert.equal(safeStorage.getItem('bikego_cart'), '[{"id_articulo":1}]');
  clearSession();
  assert.equal(getToken(), null);
});

test('si falla una escritura por cuota, se conservan los valores ya leídos durante la visita', async () => {
  const mock = fakeStorage({ bikego_token: 'anterior' });
  mock.setItem = () => { throw new Error('QuotaExceededError'); };
  const { getToken, clearSession, safeStorage } = await freshStorage('quota', mock);
  assert.equal(getToken(), 'anterior');
  safeStorage.setItem('bikego_cart', '[1]');
  assert.equal(getToken(), 'anterior');
  assert.equal(safeStorage.getItem('bikego_cart'), '[1]');
  clearSession();
  assert.equal(getToken(), null);
  assert.equal(mock.values.has('bikego_token'), false);
});

test('una sesión JSON inválida se descarta sin detener la aplicación', async () => {
  const mock = fakeStorage({ bikego_token: 'anterior', bikego_user: '{no-es-json' });
  const { getToken, getUser } = await freshStorage('invalid', mock);
  assert.equal(getUser(), null);
  assert.equal(getToken(), null);
});
