import test from 'node:test';
import assert from 'node:assert/strict';
import { availableStockForArticle, cartQuantityForArticle } from '../src/utils/cart.js';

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
