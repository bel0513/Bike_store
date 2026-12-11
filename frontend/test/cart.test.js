import test from 'node:test';
import assert from 'node:assert/strict';
import { availableStockForArticle, cartQuantityForArticle, cartStorageKey } from '../src/utils/cart.js';

test('el inventario en carrito suma cantidades de las distintas variantes del mismo artículo', () => {
  const items = [
    { id_articulo: 4, cantidad: 1, color_seleccionado: 'Negro', talla_seleccionada: 'M' },
    { id_articulo: 4, cantidad: 2, color_seleccionado: 'Azul', talla_seleccionada: 'L' },
    { id_articulo: 5, cantidad: 3 }
  ];

  assert.equal(cartQuantityForArticle(items, 4), 3);
  assert.equal(availableStockForArticle({ id_articulo: 4, unidades_disponibles: 5 }, items), 2);
});

test('el inventario restante nunca es negativo y tolera artículos sin stock', () => {
  const items = [{ id_articulo: 4, cantidad: 5 }];

  assert.equal(availableStockForArticle({ id_articulo: 4, unidades_disponibles: 3 }, items), 0);
  assert.equal(availableStockForArticle({ id_articulo: 5, unidades_disponibles: 0 }, items), 0);
});

test('cada cliente y visitante usa un carrito local independiente', () => {
  assert.equal(cartStorageKey({ id_cliente: 1 }), 'bikego_cart:cliente:1');
  assert.equal(cartStorageKey({ id_cliente: 2 }), 'bikego_cart:cliente:2');
  assert.equal(cartStorageKey(null), 'bikego_cart:guest');
  assert.notEqual(cartStorageKey({ id_cliente: 1 }), cartStorageKey({ id_cliente: 2 }));
});
