process.env.DB_HOST ||= '127.0.0.1';
process.env.DB_USER ||= 'test';
process.env.DB_NAME ||= 'bike_store_test';
process.env.JWT_SECRET ||= 'test-secret-only-for-unit-tests-32-characters';

const test = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../src/config/db');
const pedidosService = require('../src/services/pedidos.service');

test('crear pedido conserva variantes, reserva stock combinado y la cancelación lo restaura exactamente una vez', async () => {
  const state = {
    nextOrderId: 1,
    article: { id_articulo: 1, nombre: 'Bici de prueba', precio: '25.50', unidades_disponibles: 3, talla: 'M', colores_disponibles: 'Negro mate, Azul', tallas_disponibles: 'S, M' },
    order: null,
    lines: [],
    payments: []
  };

  const connection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async execute(sql, params = []) {
      if (sql.startsWith('SELECT id_cliente FROM cliente')) return [[{ id_cliente: Number(params[0]) }]];
      if (sql.startsWith('SELECT telefono FROM telefono')) return [[]];
      if (sql.startsWith('SELECT id_articulo, nombre, precio, unidades_disponibles')) return [[state.article]];
      if (sql.startsWith('INSERT INTO pedido')) {
        state.order = {
          id_pedido: state.nextOrderId++,
          id_cliente: params[0],
          numero_orden: params[1],
          subtotal: params[2],
          total: params[3],
          departamento_envio: params[4],
          ciudad_envio: params[5],
          telefono_envio: params[6],
          estado: params[7]
        };
        return [{ insertId: state.order.id_pedido }];
      }
      if (sql.startsWith('INSERT INTO detalle_pedido')) {
        state.lines.push({
          id_detalle_pedido: state.lines.length + 1,
          id_pedido: params[0],
          id_articulo: params[1],
          nombre_producto: params[2],
          cantidad: params[3],
          precio_unitario: params[4],
          subtotal: params[5],
          color_seleccionado: params[6],
          talla_seleccionada: params[7]
        });
        return [{ insertId: state.lines.length, affectedRows: 1 }];
      }
      if (sql.startsWith('INSERT INTO pago')) {
        state.payments.push({ id_pedido: params[0], importe: params[1], metodo_pago: params[2], referencia_transaccion: params[3] });
        return [{ insertId: state.payments.length, affectedRows: 1 }];
      }
      if (sql.startsWith('UPDATE articulo SET unidades_disponibles = unidades_disponibles -')) {
        const quantity = Number(params[0]);
        if (state.article.unidades_disponibles < quantity) return [{ affectedRows: 0 }];
        state.article.unidades_disponibles -= quantity;
        return [{ affectedRows: 1 }];
      }
      if (sql.startsWith('SELECT id_pedido, id_cliente, estado FROM pedido')) {
        const matches = state.order && Number(state.order.id_pedido) === Number(params[0]) &&
          (params.length === 1 || Number(state.order.id_cliente) === Number(params[1]));
        return [matches ? [{ ...state.order }] : []];
      }
      if (sql.startsWith('SELECT id_articulo, cantidad FROM detalle_pedido')) {
        return [state.lines.filter((line) => Number(line.id_pedido) === Number(params[0]))];
      }
      if (sql.startsWith('UPDATE articulo SET unidades_disponibles = unidades_disponibles +')) {
        state.article.unidades_disponibles += Number(params[0]);
        return [{ affectedRows: 1 }];
      }
      if (sql.startsWith('UPDATE pedido SET estado = ?')) {
        state.order.estado = params[0];
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Consulta no contemplada en la prueba: ${sql}`);
    }
  };

  const originalGetConnection = pool.getConnection;
  pool.getConnection = async () => connection;
  const customer = { id: 7, tipo_usuario: 'cliente' };
  const requestBase = {
    departamento_envio: 'Cundinamarca',
    ciudad_envio: 'Bogotá'
  };
  try {
    const created = await pedidosService.createPedido({
      ...requestBase,
      items: [
        { id_articulo: 1, cantidad: 1, color_seleccionado: 'negro mate', talla_seleccionada: 'm' },
        { id_articulo: 1, cantidad: 1, color_seleccionado: 'Azul', talla_seleccionada: 'S' }
      ]
    }, customer);
    assert.equal(created.total, '51.00');
    assert.equal(created.articulos.length, 2);
    assert.equal(created.articulos[0].color_seleccionado, 'Negro mate');
    assert.equal(created.articulos[0].talla_seleccionada, 'M');
    assert.equal(state.lines[1].color_seleccionado, 'Azul');
    assert.equal(state.lines[1].talla_seleccionada, 'S');
    assert.equal(state.article.unidades_disponibles, 1);
    assert.equal(state.order.estado, 'pendiente');

    await assert.rejects(
      pedidosService.createPedido({ ...requestBase, items: [{ id_articulo: 1, cantidad: 1, color_seleccionado: 'Morado', talla_seleccionada: 'M' }] }, customer),
      (error) => error.status === 400 && /color seleccionado no está disponible/.test(error.message)
    );
    assert.equal(state.article.unidades_disponibles, 1);

    const cancelled = await pedidosService.cancelPedido(created.id_pedido, customer);
    assert.equal(cancelled.stock_restaurado, true);
    assert.equal(state.article.unidades_disponibles, 3);
    assert.equal(state.order.estado, 'cancelado');

    await assert.rejects(
      pedidosService.cancelPedido(created.id_pedido, customer),
      (error) => error.status === 409
    );
    assert.equal(state.article.unidades_disponibles, 3);

    const simulated = await pedidosService.createPedido({
      ...requestBase,
      metodo_pago_simulado: 'visa',
      items: [{ id_articulo: 1, cantidad: 1, color_seleccionado: 'Negro mate', talla_seleccionada: 'M' }]
    }, customer);
    assert.equal(simulated.estado, 'pagado');
    assert.equal(simulated.pago_simulado, true);
    assert.equal(simulated.pago.metodo_pago, 'Visa (simulado)');
    assert.match(simulated.pago.referencia_transaccion, /^SIMULADO-/);
    assert.equal(state.payments.length, 1);
    assert.equal(state.article.unidades_disponibles, 2);
    await assert.rejects(pedidosService.cancelPedido(simulated.id_pedido, customer), (error) => error.status === 409);

    state.article.precio = '0.00';
    await assert.rejects(
      pedidosService.createPedido({
        ...requestBase,
        items: [{ id_articulo: 1, cantidad: 1, color_seleccionado: 'Negro mate', talla_seleccionada: 'M' }]
      }, customer),
      (error) => error.status === 400 && /rango permitido/.test(error.message)
    );
    assert.equal(state.article.unidades_disponibles, 2);
    assert.equal(state.nextOrderId, 3);
  } finally {
    pool.getConnection = originalGetConnection;
    await pool.end();
  }
});
