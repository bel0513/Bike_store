const crypto = require('crypto');
const pool = require('../config/db');
const AppError = require('../utils/AppError');
const {
  positiveId,
  requiredString,
  optionalString,
  validatePhone,
  normalizeEmail,
  nonNegativeInteger,
  moneyToCents,
  discountedPriceCents,
  centsToSql
} = require('../utils/validation');

const ESTADO_PENDIENTE = 'pendiente';
const ESTADO_PAGADO = 'pagado';
const ESTADO_CANCELADO = 'cancelado';
const COSTO_ENVIO_CENTS = 15_000 * 100;
const METODOS_PAGO_SIMULADO = new Map([
  ['nequi', 'Nequi (simulado)'],
  ['pse', 'PSE (simulado)'],
  ['bancolombia', 'Bancolombia (simulado)'],
  ['paypal', 'PayPal (simulado)']
]);
const TARJETAS_PRUEBA = new Map([
  ['4111111111111111', { brand: 'Visa', outcome: 'approved' }],
  ['5555555555554444', { brand: 'Mastercard', outcome: 'approved' }],
  ['4000000000000002', { brand: 'Visa', outcome: 'rejected' }]
]);
const BANCOS_PSE = new Set(['bancolombia', 'davivienda', 'bogota', 'bbva', 'cajasocial']);
const DOCUMENT_PATTERNS = {
  cc: /^\d{6,10}$/,
  ce: /^[a-zA-Z0-9]{6,12}$/,
  ti: /^\d{6,10}$/,
  nit: /^\d{9,10}$/,
  pasaporte: /^[a-zA-Z0-9]{5,15}$/
};

function luhnValid(number) {
  let sum = 0;
  let doubleDigit = false;
  for (let index = number.length - 1; index >= 0; index -= 1) {
    let digit = Number(number[index]);
    if (doubleDigit) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    doubleDigit = !doubleDigit;
  }
  return sum % 10 === 0;
}

function simulatedCardMethod(card = {}) {
  const holder = requiredString(card.titular, 'tarjeta.titular', 80);
  if (holder.length < 2 || !/^[\p{L}\p{M} .'-]+$/u.test(holder)) {
    throw new AppError('El nombre del titular no tiene un formato válido', 400);
  }

  const numberText = requiredString(card.numero_tarjeta, 'tarjeta.numero_tarjeta', 23);
  if (!/^[\d -]+$/.test(numberText)) {
    throw new AppError('El número de tarjeta de prueba no tiene un formato válido', 400);
  }
  const number = numberText.replace(/[ -]/g, '');
  const testCard = TARJETAS_PRUEBA.get(number);
  if (!testCard || !luhnValid(number)) {
    throw new AppError('Usa una tarjeta de prueba Visa o Mastercard válida', 400);
  }

  const expiry = requiredString(card.vencimiento, 'tarjeta.vencimiento', 5);
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry);
  if (!match) throw new AppError('El vencimiento debe tener el formato MM/AA', 400);
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const currentDate = new Date();
  if (year < currentDate.getFullYear() || (year === currentDate.getFullYear() && month < currentDate.getMonth() + 1)) {
    throw new AppError('La tarjeta de prueba está vencida', 400);
  }

  const cvv = requiredString(card.cvv, 'tarjeta.cvv', 3);
  if (!/^\d{3}$/.test(cvv)) {
    throw new AppError('El CVV debe tener 3 dígitos', 400);
  }
  if (testCard.outcome === 'rejected') {
    throw new AppError('La simulación de pago fue rechazada. Intente nuevamente', 402);
  }
  return `${testCard.brand} (simulado)`;
}

function simulatedPaymentMethod(methodKey, input = {}) {
  if (methodKey === 'tarjeta') return simulatedCardMethod(input.tarjeta);
  if (!METODOS_PAGO_SIMULADO.has(methodKey)) {
    throw new AppError('Elige un método de pago de demostración disponible', 400);
  }
  const details = input.datos_metodo || {};

  if (methodKey === 'nequi') {
    const phone = requiredString(details.celular, 'datos_metodo.celular', 10);
    if (!/^3\d{9}$/.test(phone)) throw new AppError('El celular Nequi debe tener 10 dígitos y empezar por 3', 400);
    if (requiredString(details.codigo_confirmacion, 'datos_metodo.codigo_confirmacion', 6) !== '123456') {
      throw new AppError('El código ficticio de Nequi es 123456', 400);
    }
  } else if (methodKey === 'pse') {
    const bank = requiredString(details.banco, 'datos_metodo.banco', 30);
    if (!BANCOS_PSE.has(bank)) throw new AppError('Selecciona un banco disponible para PSE', 400);
    const documentType = requiredString(details.tipo_documento, 'datos_metodo.tipo_documento', 15);
    const documentPattern = DOCUMENT_PATTERNS[documentType];
    const document = requiredString(details.documento, 'datos_metodo.documento', 15);
    if (!documentPattern || !documentPattern.test(document)) {
      throw new AppError('El documento no tiene un formato válido para el tipo seleccionado', 400);
    }
    normalizeEmail(details.correo);
  } else if (methodKey === 'bancolombia') {
    const account = requiredString(details.cuenta_o_celular, 'datos_metodo.cuenta_o_celular', 20);
    if (!/^(?:3\d{9}|\d{6,20})$/.test(account)) {
      throw new AppError('Ingresa un celular colombiano o número de cuenta ficticio válido', 400);
    }
    if (requiredString(details.codigo_confirmacion, 'datos_metodo.codigo_confirmacion', 6) !== '123456') {
      throw new AppError('El código ficticio de Bancolombia es 123456', 400);
    }
  } else if (methodKey === 'paypal') {
    normalizeEmail(details.correo);
  }

  return METODOS_PAGO_SIMULADO.get(methodKey);
}

async function deductOrderStock(connection, id_pedido) {
  const [lines] = await connection.execute(
    'SELECT id_articulo, cantidad FROM detalle_pedido WHERE id_pedido = ? ORDER BY id_articulo FOR UPDATE',
    [id_pedido]
  );
  const quantities = new Map();
  for (const line of lines) {
    const id = Number(line.id_articulo);
    quantities.set(id, (quantities.get(id) || 0) + Number(line.cantidad));
  }

  for (const [id_articulo, cantidad] of quantities) {
    const [result] = await connection.execute(
      'UPDATE articulo SET unidades_disponibles = unidades_disponibles - ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id_articulo = ? AND unidades_disponibles >= ?',
      [cantidad, id_articulo, cantidad]
    );
    if (result.affectedRows !== 1) throw new AppError('Cantidad no disponible en stock', 409);
  }

  await connection.execute(
    'UPDATE pedido SET stock_descontado = 1 WHERE id_pedido = ? AND stock_descontado = 0',
    [id_pedido]
  );
}

function normalizeItems(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) {
    throw new AppError('items debe contener entre 1 y 50 artículos', 400);
  }
  const lines = new Map();
  const totalsByArticle = new Map();
  for (const item of items) {
    const id_articulo = positiveId(item?.id_articulo, 'items[].id_articulo');
    const cantidad = nonNegativeInteger(item?.cantidad, 'items[].cantidad', { min: 1, max: 10000 });
    const color_seleccionado = optionalString(item?.color_seleccionado, 'items[].color_seleccionado', 80);
    const talla_seleccionada = optionalString(item?.talla_seleccionada, 'items[].talla_seleccionada', 20);
    const articleTotal = (totalsByArticle.get(id_articulo) || 0) + cantidad;
    if (articleTotal > 10000) throw new AppError('La cantidad máxima por artículo es 10000', 400);
    totalsByArticle.set(id_articulo, articleTotal);
    const key = `${id_articulo}\u0000${color_seleccionado || ''}\u0000${talla_seleccionada || ''}`;
    const current = lines.get(key);
    if (current) current.cantidad += cantidad;
    else lines.set(key, { id_articulo, cantidad, color_seleccionado, talla_seleccionada });
  }
  return [...lines.values()];
}

function splitOptions(value) {
  if (typeof value !== 'string') return [];
  return [...new Set(value.split(/[,;\n]/).map((option) => option.trim()).filter(Boolean))];
}

function validatedVariant(line, article) {
  const colors = splitOptions(article.colores_disponibles);
  const configuredSizes = splitOptions(article.tallas_disponibles);
  const sizes = configuredSizes.length ? configuredSizes : (article.talla ? [String(article.talla).trim()] : []);
  let color = line.color_seleccionado;
  let size = line.talla_seleccionada;

  if (colors.length) {
    if (!color) throw new AppError(`Selecciona un color para: ${article.nombre}`, 400);
    const match = colors.find((option) => option.toLocaleLowerCase('es') === color.toLocaleLowerCase('es'));
    if (!match) throw new AppError(`El color seleccionado no está disponible para: ${article.nombre}`, 400);
    color = match;
  } else if (color) {
    throw new AppError(`Este artículo no tiene colores configurados: ${article.nombre}`, 400);
  }

  if (sizes.length) {
    if (!size) throw new AppError(`Selecciona una talla para: ${article.nombre}`, 400);
    const match = sizes.find((option) => option.toLocaleLowerCase('es') === size.toLocaleLowerCase('es'));
    if (!match) throw new AppError(`La talla seleccionada no está disponible para: ${article.nombre}`, 400);
    size = match;
  } else if (size) {
    throw new AppError(`Este artículo no tiene tallas configuradas: ${article.nombre}`, 400);
  }

  return { color_seleccionado: color || null, talla_seleccionada: size || null };
}

function orderNumber() {
  return `ORD-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

async function listPedidos(user) {
  if (user.tipo_usuario === 'administrador') {
    const [rows] = await pool.execute(
      'SELECT id_pedido, id_cliente, numero_orden, subtotal, costo_envio, total, departamento_envio, ciudad_envio, direccion_envio, telefono_envio, estado FROM pedido ORDER BY id_pedido DESC'
    );
    return rows;
  }
  const [rows] = await pool.execute(
    'SELECT id_pedido, id_cliente, numero_orden, subtotal, costo_envio, total, departamento_envio, ciudad_envio, direccion_envio, telefono_envio, estado FROM pedido WHERE id_cliente = ? ORDER BY id_pedido DESC',
    [user.id]
  );
  return rows;
}

async function getPedido(value, user) {
  const id = positiveId(value, 'id_pedido');
  const admin = user.tipo_usuario === 'administrador';
  const [rows] = await pool.execute(
    `SELECT id_pedido, id_cliente, numero_orden, subtotal, costo_envio, total, departamento_envio, ciudad_envio, direccion_envio, telefono_envio, estado
       FROM pedido WHERE id_pedido = ?${admin ? '' : ' AND id_cliente = ?'} LIMIT 1`,
    admin ? [id] : [id, user.id]
  );
  if (!rows.length) throw new AppError('Pedido no encontrado', 404);
  const [items] = await pool.execute(
    'SELECT id_detalle_pedido, id_articulo, nombre_producto, cantidad, precio_unitario, subtotal, color_seleccionado, talla_seleccionada FROM detalle_pedido WHERE id_pedido = ? ORDER BY id_detalle_pedido',
    [id]
  );
  const [payments] = await pool.execute('SELECT metodo_pago, referencia_transaccion FROM pago WHERE id_pedido = ? LIMIT 1', [id]);
  const payment = payments[0] || null;
  return { ...rows[0], articulos: items, pago: payment, pago_simulado: Boolean(payment?.referencia_transaccion?.startsWith('SIMULADO-')) };
}

async function createPedido(input = {}, user) {
  if (user.tipo_usuario !== 'cliente') {
    throw new AppError('Solo una cuenta de cliente puede crear pedidos', 403);
  }
  const id_cliente = positiveId(user.id, 'id_cliente');
  const missingAddress = ['departamento_envio', 'ciudad_envio', 'direccion_envio']
    .some((field) => typeof input[field] !== 'string' || !input[field].trim());
  if (missingAddress) throw new AppError('Debe ingresar una dirección de envío válida', 400);
  const departamento = requiredString(input.departamento_envio, 'departamento_envio', 100);
  const ciudad = requiredString(input.ciudad_envio, 'ciudad_envio', 100);
  const direccion = typeof input.direccion_envio === 'string' ? input.direccion_envio.trim() : '';
  if (direccion.length > 255) throw new AppError('direccion_envio no puede superar 255 caracteres', 400);
  const telefonoBody = optionalString(input.telefono_envio, 'telefono_envio', 30);
  const simulatedMethodKey = optionalString(input.metodo_pago_simulado, 'metodo_pago_simulado', 30)?.toLocaleLowerCase('es') || null;
  const simulatedMethod = simulatedMethodKey ? simulatedPaymentMethod(simulatedMethodKey, input) : null;
  const items = normalizeItems(input.items);
  const ids = [...new Set(items.map((item) => item.id_articulo))].sort((a, b) => a - b);
  const connection = await pool.getConnection();
  let transactionStarted = false;

  try {
    await connection.beginTransaction();
    transactionStarted = true;

    const [clients] = await connection.execute(
      'SELECT id_cliente FROM cliente WHERE id_cliente = ? FOR UPDATE',
      [id_cliente]
    );
    if (!clients.length) throw new AppError('Cliente no encontrado', 404);
    let telefono = telefonoBody;
    if (!telefono) {
      const [phoneRows] = await connection.execute('SELECT telefono FROM telefono WHERE id_cliente = ? LIMIT 1', [id_cliente]);
      telefono = phoneRows[0]?.telefono || null;
    }
    telefono = validatePhone(telefono, 'telefono_envio');

    const placeholders = ids.map(() => '?').join(', ');
    const [articleRows] = await connection.execute(
      `SELECT id_articulo, nombre, precio, descuento_porcentaje, unidades_disponibles, talla, colores_disponibles, tallas_disponibles FROM articulo WHERE id_articulo IN (${placeholders}) AND activo = 1 ORDER BY id_articulo FOR UPDATE`,
      ids
    );
    const articles = new Map(articleRows.map((row) => [Number(row.id_articulo), row]));
    if (articles.size !== ids.length) throw new AppError('Uno o más artículos no existen', 404);

    const requestedByArticle = new Map();
    for (const item of items) requestedByArticle.set(item.id_articulo, (requestedByArticle.get(item.id_articulo) || 0) + item.cantidad);
    let totalCents = 0;
    const lines = items.map((item) => {
      const article = articles.get(item.id_articulo);
      const stock = Number(article.unidades_disponibles);
      if (!Number.isSafeInteger(stock) || stock < requestedByArticle.get(item.id_articulo)) {
        throw new AppError('Cantidad no disponible en stock', 409);
      }
      const variant = validatedVariant(item, article);
      const basePriceCents = moneyToCents(article.precio, `precio del artículo ${article.nombre}`);
      const priceCents = discountedPriceCents(basePriceCents, article.descuento_porcentaje ?? 0);
      const subtotalCents = priceCents * item.cantidad;
      if (!Number.isSafeInteger(subtotalCents)) throw new AppError('El total calculado es demasiado alto', 400);
      totalCents += subtotalCents;
      if (!Number.isSafeInteger(totalCents)) throw new AppError('El total calculado es demasiado alto', 400);
      return {
        id_articulo: item.id_articulo,
        nombre_producto: article.nombre,
        cantidad: item.cantidad,
        color_seleccionado: variant.color_seleccionado,
        talla_seleccionada: variant.talla_seleccionada,
        precio_unitario: centsToSql(priceCents),
        subtotal: centsToSql(subtotalCents)
      };
    });

    const subtotal = centsToSql(totalCents);
    const costo_envio = centsToSql(COSTO_ENVIO_CENTS);
    const total = centsToSql(totalCents + COSTO_ENVIO_CENTS);
    const numero_orden = orderNumber();
    const [orderResult] = await connection.execute(
      'INSERT INTO pedido (id_cliente, numero_orden, subtotal, costo_envio, total, departamento_envio, ciudad_envio, direccion_envio, telefono_envio, estado, stock_descontado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)',
      [id_cliente, numero_orden, subtotal, costo_envio, total, departamento, ciudad, direccion, telefono, ESTADO_PENDIENTE]
    );

    for (const line of lines) {
      await connection.execute(
        'INSERT INTO detalle_pedido (id_pedido, id_articulo, nombre_producto, cantidad, precio_unitario, subtotal, color_seleccionado, talla_seleccionada) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [orderResult.insertId, line.id_articulo, line.nombre_producto, line.cantidad, line.precio_unitario, line.subtotal, line.color_seleccionado, line.talla_seleccionada]
      );
    }

    if (simulatedMethod) {
      await deductOrderStock(connection, orderResult.insertId);
      await connection.execute(
        'INSERT INTO pago (id_pedido, importe, metodo_pago, referencia_transaccion) VALUES (?, ?, ?, ?)',
        [orderResult.insertId, total, simulatedMethod, `SIMULADO-${numero_orden}`]
      );
      await connection.execute(
        'UPDATE pedido SET estado = ? WHERE id_pedido = ? AND estado = ?',
        [ESTADO_PAGADO, orderResult.insertId, ESTADO_PENDIENTE]
      );
    }

    await connection.commit();
    transactionStarted = false;
    return {
      id_pedido: orderResult.insertId,
      numero_orden,
      subtotal,
      costo_envio,
      total,
      departamento_envio: departamento,
      ciudad_envio: ciudad,
      direccion_envio: direccion,
      telefono_envio: telefono,
      estado: simulatedMethod ? ESTADO_PAGADO : ESTADO_PENDIENTE,
      pago: simulatedMethod ? { metodo_pago: simulatedMethod, referencia_transaccion: `SIMULADO-${numero_orden}` } : null,
      pago_simulado: Boolean(simulatedMethod),
      articulos: lines
    };
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') throw new AppError('No se pudo generar un número de pedido único; inténtalo de nuevo', 409);
    throw error;
  } finally {
    connection.release();
  }
}

async function cancelPedido(value, user) {
  const id_pedido = positiveId(value, 'id_pedido');
  const connection = await pool.getConnection();
  let transactionStarted = false;
  try {
    await connection.beginTransaction();
    transactionStarted = true;
    const isAdmin = user.tipo_usuario === 'administrador';
    const [orders] = await connection.execute(
      `SELECT id_pedido, id_cliente, estado, stock_descontado FROM pedido WHERE id_pedido = ?${isAdmin ? '' : ' AND id_cliente = ?'} FOR UPDATE`,
      isAdmin ? [id_pedido] : [id_pedido, user.id]
    );
    if (!orders.length) throw new AppError('Pedido no encontrado', 404);
    if (orders[0].estado === ESTADO_CANCELADO) throw new AppError('El pedido ya fue cancelado', 409);
    if (orders[0].estado !== ESTADO_PENDIENTE) {
      throw new AppError('Solo se pueden cancelar pedidos pendientes', 409);
    }

    const stockRestored = Number(orders[0].stock_descontado) === 1;
    if (stockRestored) {
      const [lines] = await connection.execute(
        'SELECT id_articulo, cantidad FROM detalle_pedido WHERE id_pedido = ? FOR UPDATE',
        [id_pedido]
      );
      for (const line of lines) {
        await connection.execute(
          'UPDATE articulo SET unidades_disponibles = unidades_disponibles + ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id_articulo = ?',
          [line.cantidad, line.id_articulo]
        );
      }
    }
    await connection.execute(
      'UPDATE pedido SET estado = ? WHERE id_pedido = ? AND estado = ?',
      [ESTADO_CANCELADO, id_pedido, ESTADO_PENDIENTE]
    );
    await connection.commit();
    transactionStarted = false;
    return { id_pedido, estado: ESTADO_CANCELADO, stock_restaurado: stockRestored };
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function confirmarPago(value, input = {}) {
  const id_pedido = positiveId(value, 'id_pedido');
  const metodo_pago = requiredString(input.metodo_pago, 'metodo_pago', 80);
  const referencia = optionalString(input.referencia_transaccion, 'referencia_transaccion', 150);
  const importeCents = moneyToCents(input.importe, 'importe', { allowZero: true });
  const connection = await pool.getConnection();
  let transactionStarted = false;
  try {
    await connection.beginTransaction();
    transactionStarted = true;
    const [orders] = await connection.execute(
      'SELECT id_pedido, total, estado, stock_descontado FROM pedido WHERE id_pedido = ? FOR UPDATE',
      [id_pedido]
    );
    if (!orders.length) throw new AppError('Pedido no encontrado', 404);
    if (orders[0].estado !== ESTADO_PENDIENTE) {
      throw new AppError('Solo se puede registrar el pago de un pedido pendiente', 409);
    }
    const totalCents = moneyToCents(orders[0].total, 'total del pedido', { allowZero: true });
    if (importeCents !== totalCents) throw new AppError('El importe debe coincidir con el total del pedido', 400);
    const [existing] = await connection.execute('SELECT id_pago FROM pago WHERE id_pedido = ? LIMIT 1 FOR UPDATE', [id_pedido]);
    if (existing.length) throw new AppError('El pedido ya tiene un pago registrado', 409);

    if (Number(orders[0].stock_descontado) === 0) await deductOrderStock(connection, id_pedido);
    const [result] = await connection.execute(
      'INSERT INTO pago (id_pedido, importe, metodo_pago, referencia_transaccion) VALUES (?, ?, ?, ?)',
      [id_pedido, centsToSql(importeCents), metodo_pago, referencia]
    );
    await connection.execute(
      'UPDATE pedido SET estado = ? WHERE id_pedido = ? AND estado = ?',
      [ESTADO_PAGADO, id_pedido, ESTADO_PENDIENTE]
    );
    await connection.commit();
    transactionStarted = false;
    return {
      id_pago: result.insertId,
      id_pedido,
      importe: centsToSql(importeCents),
      metodo_pago,
      referencia_transaccion: referencia,
      estado_pedido: ESTADO_PAGADO
    };
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function pagarPedidoSimulado(value, input = {}, user) {
  if (user.tipo_usuario !== 'cliente') {
    throw new AppError('Solo una cuenta de cliente puede pagar pedidos', 403);
  }
  const id_pedido = positiveId(value, 'id_pedido');
  const methodKey = optionalString(input.metodo_pago_simulado, 'metodo_pago_simulado', 30)?.toLocaleLowerCase('es') || null;
  if (!methodKey) throw new AppError('Elige un método de pago de demostración', 400);
  const metodo = simulatedPaymentMethod(methodKey, input);
  const connection = await pool.getConnection();
  let transactionStarted = false;
  try {
    await connection.beginTransaction();
    transactionStarted = true;
    const [orders] = await connection.execute(
      'SELECT id_pedido, id_cliente, numero_orden, total, estado, stock_descontado FROM pedido WHERE id_pedido = ? AND id_cliente = ? FOR UPDATE',
      [id_pedido, user.id]
    );
    if (!orders.length) throw new AppError('Pedido no encontrado', 404);
    const order = orders[0];
    if (order.estado !== ESTADO_PENDIENTE) {
      throw new AppError('Solo se puede pagar un pedido pendiente', 409);
    }
    const [existing] = await connection.execute(
      'SELECT id_pago FROM pago WHERE id_pedido = ? LIMIT 1 FOR UPDATE',
      [id_pedido]
    );
    if (existing.length) throw new AppError('El pedido ya tiene un pago registrado', 409);

    if (Number(order.stock_descontado) === 0) await deductOrderStock(connection, id_pedido);
    await connection.execute(
      'INSERT INTO pago (id_pedido, importe, metodo_pago, referencia_transaccion) VALUES (?, ?, ?, ?)',
      [id_pedido, order.total, metodo, `SIMULADO-${order.numero_orden}`]
    );
    await connection.execute(
      'UPDATE pedido SET estado = ? WHERE id_pedido = ? AND estado = ?',
      [ESTADO_PAGADO, id_pedido, ESTADO_PENDIENTE]
    );
    await connection.commit();
    transactionStarted = false;
    return getPedido(id_pedido, user);
  } catch (error) {
    if (transactionStarted) await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { listPedidos, getPedido, createPedido, cancelPedido, confirmarPago, pagarPedidoSimulado };
