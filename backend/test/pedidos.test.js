process.env.DB_HOST ||= '127.0.0.1';
process.env.DB_USER ||= 'test';
process.env.DB_NAME ||= 'bike_store_test';
process.env.JWT_SECRET ||= 'test-secret-only-for-unit-tests-32-characters';

const test = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../src/config/db');
const pedidosService = require('../src/services/pedidos.service');

test('pago simulado autenticado marca el pedido propio como pagado y conserva sus detalles', async () => {
  const order = {
    id_pedido: 9,
    id_cliente: 7,
    numero_orden: 'ORD-20261206-AB12CD34',
    subtotal: '50.00',
    costo_envio: '15000.00',
    total: '15050.00',
    departamento_envio: 'Cundinamarca',
    ciudad_envio: 'Bogotá',
    direccion_envio: 'Calle 10 # 20-30',
    telefono_envio: '3001234567',
    estado: 'pendiente'
  };
  const line = {
    id_detalle_pedido: 1,
    id_articulo: 3,
    nombre_producto: 'Bici de prueba',
    cantidad: 1,
    precio_unitario: '50.00',
    subtotal: '50.00',
    color_seleccionado: null,
    talla_seleccionada: null
  };
  let payment = null;
  const originalExecute = pool.execute;
  const originalGetConnection = pool.getConnection;
  pool.execute = async (sql) => {
    if (sql.startsWith('SELECT id_pedido, id_cliente, numero_orden, subtotal')) return [[{ ...order }]];
    if (sql.startsWith('SELECT id_detalle_pedido')) return [[line]];
    if (sql.startsWith('SELECT metodo_pago, referencia_transaccion')) return [payment ? [payment] : []];
    throw new Error(`Consulta no contemplada en la prueba: ${sql}`);
  };
  pool.getConnection = async () => ({
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async execute(sql, params = []) {
      if (sql.startsWith('SELECT id_pedido, id_cliente, numero_orden, total, estado FROM pedido')) {
        return [Number(params[1]) === order.id_cliente && Number(params[0]) === order.id_pedido ? [{ ...order }] : []];
      }
      if (sql.startsWith('SELECT id_pago FROM pago')) return [payment ? [{ id_pago: 1 }] : []];
      if (sql.startsWith('INSERT INTO pago')) {
        payment = { metodo_pago: params[2], referencia_transaccion: params[3] };
        return [{ insertId: 1 }];
      }
      if (sql.startsWith('UPDATE pedido SET estado = ?')) {
        order.estado = params[0];
        return [{ affectedRows: 1 }];
      }
      throw new Error(`Consulta no contemplada en la prueba: ${sql}`);
    }
  });

  try {
    const cardPayment = {
      metodo_pago_simulado: 'tarjeta',
      tarjeta: {
        titular: 'Cliente De Prueba',
        numero_tarjeta: '4111 1111 1111 1111',
        vencimiento: '12/99',
        cvv: '123'
      }
    };
    const paid = await pedidosService.pagarPedidoSimulado(
      9,
      cardPayment,
      { id: 7, tipo_usuario: 'cliente' }
    );
    assert.equal(paid.estado, 'pagado');
    assert.equal(paid.pago.metodo_pago, 'Visa (simulado)');
    assert.equal(paid.pago.referencia_transaccion, `SIMULADO-${order.numero_orden}`);
    assert.equal(paid.pago_simulado, true);
    assert.equal(paid.articulos.length, 1);
    assert.deepEqual(Object.keys(payment).sort(), ['metodo_pago', 'referencia_transaccion']);
    await assert.rejects(
      () => pedidosService.pagarPedidoSimulado(9, cardPayment, { id: 7, tipo_usuario: 'cliente' }),
      (error) => error.status === 409
    );
    await assert.rejects(
      () => pedidosService.pagarPedidoSimulado(9, cardPayment, { id: 8, tipo_usuario: 'cliente' }),
      (error) => error.status === 404
    );
  } finally {
    pool.execute = originalExecute;
    pool.getConnection = originalGetConnection;
  }
});

test('pago simulado con tarjeta rechaza número, vencimiento y CVV inválidos', async () => {
  const base = {
    metodo_pago_simulado: 'tarjeta',
    tarjeta: {
      titular: 'Cliente De Prueba',
      numero_tarjeta: '4111111111111111',
      vencimiento: '12/99',
      cvv: '123'
    }
  };
  const invalidPayments = [
    { ...base, tarjeta: { ...base.tarjeta, numero_tarjeta: '4111111111111112' } },
    { ...base, tarjeta: { ...base.tarjeta, vencimiento: '01/20' } },
    { ...base, tarjeta: { ...base.tarjeta, cvv: '12' } },
    { ...base, tarjeta: { ...base.tarjeta, numero_tarjeta: '4242424242424242' } }
  ];

  for (const payment of invalidPayments) {
    await assert.rejects(
      () => pedidosService.pagarPedidoSimulado(9, payment, { id: 7, tipo_usuario: 'cliente' }),
      (error) => error.status === 400
    );
  }
});

test('tarjeta de prueba rechazada no abre una transacción ni modifica el pedido pendiente', async () => {
  const originalGetConnection = pool.getConnection;
  let databaseTouched = false;
  pool.getConnection = async () => {
    databaseTouched = true;
    throw new Error('No debe conectar a la base para una tarjeta rechazada');
  };

  try {
    await assert.rejects(
      () => pedidosService.pagarPedidoSimulado(9, {
        metodo_pago_simulado: 'tarjeta',
        tarjeta: {
          titular: 'Cliente De Prueba',
          numero_tarjeta: '4000000000000002',
          vencimiento: '12/99',
          cvv: '123'
        }
      }, { id: 7, tipo_usuario: 'cliente' }),
      (error) => error.status === 402 && error.message === 'Transacción rechazada. Por favor intente con otro método de pago'
    );
    assert.equal(databaseTouched, false);
  } finally {
    pool.getConnection = originalGetConnection;
  }
});

test('pago simulado valida datos requeridos de Nequi, PSE, Bancolombia y PayPal', async () => {
  const invalidPayments = [
    { metodo_pago_simulado: 'nequi', datos_metodo: { celular: '3001234567', codigo_confirmacion: '000000' } },
    { metodo_pago_simulado: 'pse', datos_metodo: { banco: 'banco-falso', tipo_documento: 'cc', documento: '12345678', correo: 'cliente@ejemplo.com' } },
    { metodo_pago_simulado: 'pse', datos_metodo: { banco: 'davivienda', tipo_documento: 'cc', documento: '123', correo: 'cliente@ejemplo.com' } },
    { metodo_pago_simulado: 'bancolombia', datos_metodo: { cuenta_o_celular: '12345678', codigo_confirmacion: '000000' } },
    { metodo_pago_simulado: 'paypal', datos_metodo: { correo: 'correo-invalido' } },
    { metodo_pago_simulado: 'paypak' },
    { metodo_pago_simulado: 'otro' }
  ];

  for (const payment of invalidPayments) {
    await assert.rejects(
      () => pedidosService.pagarPedidoSimulado(9, payment, { id: 7, tipo_usuario: 'cliente' }),
      (error) => error.status === 400
    );
  }
});

test('crear pedido conserva variantes, reserva stock combinado y la cancelación lo restaura exactamente una vez', async () => {
  const state = {
    nextOrderId: 1,
    article: { id_articulo: 1, nombre: 'Bici de prueba', precio: '25.50', descuento_porcentaje: 12.5, unidades_disponibles: 3, talla: 'M', colores_disponibles: 'Negro mate, Azul', tallas_disponibles: 'S, M' },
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
      if (sql.startsWith('SELECT id_articulo, nombre, precio, descuento_porcentaje')) return [[state.article]];
      if (sql.startsWith('INSERT INTO pedido')) {
        state.order = {
          id_pedido: state.nextOrderId++,
          id_cliente: params[0],
          numero_orden: params[1],
          subtotal: params[2],
          costo_envio: params[3],
          total: params[4],
          departamento_envio: params[5],
          ciudad_envio: params[6],
          direccion_envio: params[7],
          telefono_envio: params[8],
          estado: params[9]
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
    ciudad_envio: 'Bogotá',
    direccion_envio: 'Calle 10 # 20-30'
  };
  try {
    const created = await pedidosService.createPedido({
      ...requestBase,
      items: [
        { id_articulo: 1, cantidad: 1, color_seleccionado: 'negro mate', talla_seleccionada: 'm' },
        { id_articulo: 1, cantidad: 1, color_seleccionado: 'Azul', talla_seleccionada: 'S' }
      ]
    }, customer);
    assert.equal(created.subtotal, '44.62');
    assert.equal(created.costo_envio, '15000.00');
    assert.equal(created.total, '15044.62');
    assert.equal(state.lines[0].precio_unitario, '22.31');
    assert.equal(created.direccion_envio, requestBase.direccion_envio);
    assert.equal(created.articulos.length, 2);
    assert.equal(created.articulos[0].color_seleccionado, 'Negro mate');
    assert.equal(created.articulos[0].talla_seleccionada, 'M');
    assert.equal(state.lines[1].color_seleccionado, 'Azul');
    assert.equal(state.lines[1].talla_seleccionada, 'S');
    assert.equal(state.article.unidades_disponibles, 1);
    assert.equal(state.order.estado, 'pendiente');

    await assert.rejects(
      pedidosService.createPedido({
        ...requestBase,
        items: [{ id_articulo: 1, cantidad: 2, color_seleccionado: 'Negro mate', talla_seleccionada: 'M' }]
      }, customer),
      (error) => error.status === 409 && error.message === 'Cantidad no disponible en stock'
    );
    assert.equal(state.article.unidades_disponibles, 1);

    await assert.rejects(
      pedidosService.createPedido({ ...requestBase, direccion_envio: '  ', items: [{ id_articulo: 1, cantidad: 1 }] }, customer),
      (error) => error.status === 400 && error.message === 'Debe ingresar una dirección de envío válida'
    );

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
      metodo_pago_simulado: 'pse',
      datos_metodo: {
        banco: 'davivienda',
        tipo_documento: 'cc',
        documento: '12345678',
        correo: 'cliente@ejemplo.com'
      },
      items: [{ id_articulo: 1, cantidad: 1, color_seleccionado: 'Negro mate', talla_seleccionada: 'M' }]
    }, customer);
    assert.equal(simulated.estado, 'pagado');
    assert.equal(simulated.pago_simulado, true);
    assert.equal(simulated.pago.metodo_pago, 'PSE (simulado)');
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
