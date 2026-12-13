import { AppError } from '../lib/http.js';
import {
  positiveId, requiredString, optionalString, validatePhone, normalizeEmail, nonNegativeInteger,
  moneyToCents, discountedPriceCents, centsToSql, dbMoneyToCents, moneyOut
} from '../lib/validation.js';

const ESTADO_PENDIENTE = 'pendiente';
const ESTADO_PAGADO = 'pagado';
const ESTADO_CANCELADO = 'cancelado';
// Costo de envío fijo por pedido (COP). Debe coincidir con SHIPPING_COST en frontend/src/utils/shipping.js
const COSTO_ENVIO_COP = 15000;
const COSTO_ENVIO_CENTS = COSTO_ENVIO_COP * 100;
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
  if (!/^[\d -]+$/.test(numberText)) throw new AppError('El número de tarjeta de prueba no tiene un formato válido', 400);
  const number = numberText.replace(/[ -]/g, '');
  const testCard = TARJETAS_PRUEBA.get(number);
  if (!testCard || !luhnValid(number)) throw new AppError('Usa una tarjeta de prueba Visa o Mastercard válida', 400);

  const expiry = requiredString(card.vencimiento, 'tarjeta.vencimiento', 5);
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry);
  if (!match) throw new AppError('El vencimiento debe tener el formato MM/AA', 400);
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const currentDate = new Date();
  if (year < currentDate.getFullYear() || (year === currentDate.getFullYear() && month < currentDate.getMonth() + 1)) {
    throw new AppError('La tarjeta de prueba está vencida', 400);
  }
  if (!/^\d{3}$/.test(requiredString(card.cvv, 'tarjeta.cvv', 3))) {
    throw new AppError('El CVV debe tener 3 dígitos', 400);
  }
  if (testCard.outcome === 'rejected') {
    throw new AppError('La simulación de pago fue rechazada. Intente nuevamente', 402);
  }
  return `${testCard.brand} (simulado)`;
}

function simulatedPaymentMethod(methodKey, input = {}) {
  if (methodKey === 'tarjeta') return simulatedCardMethod(input.tarjeta);
  if (!METODOS_PAGO_SIMULADO.has(methodKey)) throw new AppError('Elige un método de pago de demostración disponible', 400);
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

function stockDebitStatements(env, id_pedido) {
  return [
    // El marcador 2 autoriza el débito en este batch; -1 fuerza rollback si falta stock.
    env.DB.prepare(
      `UPDATE pedido
          SET stock_descontado = CASE WHEN NOT EXISTS (
            SELECT 1
              FROM detalle_pedido d
              JOIN articulo a ON a.id_articulo = d.id_articulo
             WHERE d.id_pedido = ?
             GROUP BY d.id_articulo, a.unidades_disponibles
            HAVING a.unidades_disponibles < SUM(d.cantidad)
          ) THEN 2 ELSE -1 END
        WHERE id_pedido = ? AND estado = 'pendiente' AND stock_descontado = 0`
    ).bind(id_pedido, id_pedido),
    env.DB.prepare(
      `UPDATE articulo
          SET unidades_disponibles = unidades_disponibles - (
                SELECT SUM(d.cantidad) FROM detalle_pedido d
                 WHERE d.id_pedido = ? AND d.id_articulo = articulo.id_articulo
              ),
              fecha_actualizacion = CURRENT_TIMESTAMP
        WHERE id_articulo IN (SELECT id_articulo FROM detalle_pedido WHERE id_pedido = ?)
          AND EXISTS (
            SELECT 1 FROM pedido
             WHERE id_pedido = ? AND estado = 'pendiente' AND stock_descontado = 2
          )`
    ).bind(id_pedido, id_pedido, id_pedido),
    env.DB.prepare(
      `UPDATE pedido SET stock_descontado = 1
        WHERE id_pedido = ? AND estado = 'pendiente' AND stock_descontado = 2`
    ).bind(id_pedido)
  ];
}

const PEDIDO_COLUMNS = 'id_pedido, id_cliente, numero_orden, subtotal, total, departamento_envio, ciudad_envio, direccion_envio, telefono_envio, costo_envio, estado';
const pedidoOut = (row) => ({ ...row, subtotal: moneyOut(row.subtotal), costo_envio: moneyOut(row.costo_envio ?? 0), total: moneyOut(row.total) });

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
  return [...new Set(value.split(/[,;\n]/).map((o) => o.trim()).filter(Boolean))];
}

function validatedVariant(line, article) {
  const colors = splitOptions(article.colores_disponibles);
  const configuredSizes = splitOptions(article.tallas_disponibles);
  const sizes = configuredSizes.length ? configuredSizes : (article.talla ? [String(article.talla).trim()] : []);
  let color = line.color_seleccionado;
  let size = line.talla_seleccionada;
  const same = (a, b) => a.toLocaleLowerCase('es') === b.toLocaleLowerCase('es');

  if (colors.length) {
    if (!color) throw new AppError(`Selecciona un color para: ${article.nombre}`, 400);
    const match = colors.find((o) => same(o, color));
    if (!match) throw new AppError(`El color seleccionado no está disponible para: ${article.nombre}`, 400);
    color = match;
  } else if (color) {
    throw new AppError(`Este artículo no tiene colores configurados: ${article.nombre}`, 400);
  }

  if (sizes.length) {
    if (!size) throw new AppError(`Selecciona una talla para: ${article.nombre}`, 400);
    const match = sizes.find((o) => same(o, size));
    if (!match) throw new AppError(`La talla seleccionada no está disponible para: ${article.nombre}`, 400);
    size = match;
  } else if (size) {
    throw new AppError(`Este artículo no tiene tallas configuradas: ${article.nombre}`, 400);
  }
  return { color_seleccionado: color || null, talla_seleccionada: size || null };
}

function orderNumber() {
  const rand = [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `ORD-${new Date().toISOString().slice(0, 10).replaceAll('-', '')}-${rand}`;
}

export async function listPedidos(env, user) {
  const stmt = user.tipo_usuario === 'administrador'
    ? env.DB.prepare(`SELECT ${PEDIDO_COLUMNS} FROM pedido ORDER BY id_pedido DESC`)
    : env.DB.prepare(`SELECT ${PEDIDO_COLUMNS} FROM pedido WHERE id_cliente = ? ORDER BY id_pedido DESC`).bind(user.id);
  const { results } = await stmt.all();
  return results.map(pedidoOut);
}

export async function getPedido(env, value, user) {
  const id = positiveId(value, 'id_pedido');
  const admin = user.tipo_usuario === 'administrador';
  const row = await (admin
    ? env.DB.prepare(`SELECT ${PEDIDO_COLUMNS} FROM pedido WHERE id_pedido = ? LIMIT 1`).bind(id)
    : env.DB.prepare(`SELECT ${PEDIDO_COLUMNS} FROM pedido WHERE id_pedido = ? AND id_cliente = ? LIMIT 1`).bind(id, user.id)
  ).first();
  if (!row) throw new AppError('Pedido no encontrado', 404);
  const items = await env.DB.prepare(
    'SELECT id_detalle_pedido, id_articulo, nombre_producto, cantidad, precio_unitario, subtotal, color_seleccionado, talla_seleccionada FROM detalle_pedido WHERE id_pedido = ? ORDER BY id_detalle_pedido'
  ).bind(id).all();
  const payment = await env.DB.prepare('SELECT metodo_pago, referencia_transaccion FROM pago WHERE id_pedido = ? LIMIT 1').bind(id).first();
  return {
    ...pedidoOut(row),
    articulos: items.results.map((i) => ({ ...i, precio_unitario: moneyOut(i.precio_unitario), subtotal: moneyOut(i.subtotal) })),
    pago: payment || null,
    pago_simulado: Boolean(payment?.referencia_transaccion?.startsWith('SIMULADO-'))
  };
}

export async function createPedido(env, input = {}, user) {
  if (user.tipo_usuario !== 'cliente') throw new AppError('Solo una cuenta de cliente puede crear pedidos', 403);
  const id_cliente = positiveId(user.id, 'id_cliente');
  const text = (value) => (typeof value === 'string' ? value.trim() : '');
  const departamento = text(input.departamento_envio);
  const ciudad = text(input.ciudad_envio);
  const direccion = text(input.direccion_envio);
  if (!departamento || !ciudad || !direccion) throw new AppError('Debe ingresar una dirección de envío válida', 400);
  if (departamento.length > 100 || ciudad.length > 100 || direccion.length > 255) {
    throw new AppError('La dirección de envío es demasiado larga', 400);
  }
  const telefonoBody = optionalString(input.telefono_envio, 'telefono_envio', 30);
  const items = normalizeItems(input.items);
  const ids = [...new Set(items.map((i) => i.id_articulo))].sort((a, b) => a - b);

  const client = await env.DB.prepare('SELECT id_cliente FROM cliente WHERE id_cliente = ?').bind(id_cliente).first();
  if (!client) throw new AppError('Cliente no encontrado', 404);
  let telefono = telefonoBody;
  if (!telefono) {
    const phone = await env.DB.prepare('SELECT telefono FROM telefono WHERE id_cliente = ? LIMIT 1').bind(id_cliente).first();
    telefono = phone?.telefono || null;
  }
  telefono = validatePhone(telefono, 'telefono_envio');

  const placeholders = ids.map(() => '?').join(', ');
  const { results: articleRows } = await env.DB.prepare(
    `SELECT id_articulo, nombre, precio, descuento_porcentaje, unidades_disponibles, talla, colores_disponibles, tallas_disponibles FROM articulo WHERE id_articulo IN (${placeholders}) AND activo = 1 ORDER BY id_articulo`
  ).bind(...ids).all();
  const articles = new Map(articleRows.map((r) => [Number(r.id_articulo), r]));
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
    const basePriceCents = dbMoneyToCents(article.precio);
    const priceCents = discountedPriceCents(basePriceCents, article.descuento_porcentaje ?? 0);
    const subtotalCents = priceCents * item.cantidad;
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
  // El pedido nace "pendiente" (de pago); el pago se confirma en el paso siguiente.
  const estado = ESTADO_PENDIENTE;

  // D1 no tiene transacciones interactivas: batch() ejecuta todo de forma atómica.
  const statements = [
    env.DB.prepare('INSERT INTO pedido (id_cliente, numero_orden, subtotal, total, departamento_envio, ciudad_envio, direccion_envio, telefono_envio, costo_envio, estado, stock_descontado, fecha_creacion) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP)')
      .bind(id_cliente, numero_orden, Number(subtotal), Number(total), departamento, ciudad, direccion, telefono, Number(costo_envio), estado)
  ];
  for (const line of lines) {
    statements.push(
      env.DB.prepare('INSERT INTO detalle_pedido (id_pedido, id_articulo, nombre_producto, cantidad, precio_unitario, subtotal, color_seleccionado, talla_seleccionada) VALUES ((SELECT id_pedido FROM pedido WHERE numero_orden = ?), ?, ?, ?, ?, ?, ?, ?)')
        .bind(numero_orden, line.id_articulo, line.nombre_producto, line.cantidad, Number(line.precio_unitario), Number(line.subtotal), line.color_seleccionado, line.talla_seleccionada)
    );
  }

  let results;
  try {
    results = await env.DB.batch(statements);
  } catch (error) {
    if (/chk_articulo_stock|CHECK constraint failed/i.test(String(error?.message))) {
      throw new AppError('Cantidad no disponible en stock', 409);
    }
    throw error;
  }

  return {
    id_pedido: results[0].meta.last_row_id,
    numero_orden,
    subtotal,
    costo_envio,
    total,
    departamento_envio: departamento,
    ciudad_envio: ciudad,
    direccion_envio: direccion,
    telefono_envio: telefono,
    estado,
    pago: null,
    pago_simulado: false,
    articulos: lines
  };
}

export async function cancelPedido(env, value, user) {
  const id_pedido = positiveId(value, 'id_pedido');
  const isAdmin = user.tipo_usuario === 'administrador';
  const order = await (isAdmin
    ? env.DB.prepare('SELECT id_pedido, id_cliente, estado, stock_descontado FROM pedido WHERE id_pedido = ?').bind(id_pedido)
    : env.DB.prepare('SELECT id_pedido, id_cliente, estado, stock_descontado FROM pedido WHERE id_pedido = ? AND id_cliente = ?').bind(id_pedido, user.id)
  ).first();
  if (!order) throw new AppError('Pedido no encontrado', 404);
  if (order.estado === ESTADO_CANCELADO) throw new AppError('El pedido ya fue cancelado', 409);
  if (order.estado !== ESTADO_PENDIENTE) throw new AppError('Solo se pueden cancelar pedidos pendientes', 409);

  const results = await env.DB.batch([
    env.DB.prepare(
      `UPDATE articulo
          SET unidades_disponibles = unidades_disponibles + (SELECT COALESCE(SUM(d.cantidad), 0) FROM detalle_pedido d WHERE d.id_pedido = ? AND d.id_articulo = articulo.id_articulo),
              fecha_actualizacion = CURRENT_TIMESTAMP
        WHERE id_articulo IN (SELECT id_articulo FROM detalle_pedido WHERE id_pedido = ?)
          AND EXISTS (SELECT 1 FROM pedido WHERE id_pedido = ? AND estado = 'pendiente' AND stock_descontado = 1)`
    ).bind(id_pedido, id_pedido, id_pedido),
    env.DB.prepare('UPDATE pedido SET estado = ? WHERE id_pedido = ? AND estado = ?').bind(ESTADO_CANCELADO, id_pedido, ESTADO_PENDIENTE)
  ]);
  if (!results[1].meta.changes) throw new AppError('Solo se pueden cancelar pedidos pendientes', 409);
  return { id_pedido, estado: ESTADO_CANCELADO, stock_restaurado: Boolean(results[0].meta.changes) };
}

export async function confirmarPago(env, value, input = {}) {
  const id_pedido = positiveId(value, 'id_pedido');
  const metodo_pago = requiredString(input.metodo_pago, 'metodo_pago', 80);
  const referencia = optionalString(input.referencia_transaccion, 'referencia_transaccion', 150);
  const importeCents = moneyToCents(input.importe, 'importe', { allowZero: true });

  const order = await env.DB.prepare('SELECT id_pedido, total, estado FROM pedido WHERE id_pedido = ?').bind(id_pedido).first();
  if (!order) throw new AppError('Pedido no encontrado', 404);
  if (order.estado !== ESTADO_PENDIENTE) throw new AppError('Solo se puede registrar el pago de un pedido pendiente', 409);
  if (importeCents !== dbMoneyToCents(order.total)) throw new AppError('El importe debe coincidir con el total del pedido', 400);
  const existing = await env.DB.prepare('SELECT id_pago FROM pago WHERE id_pedido = ? LIMIT 1').bind(id_pedido).first();
  if (existing) throw new AppError('El pedido ya tiene un pago registrado', 409);

  const stockStatements = stockDebitStatements(env, id_pedido);
  let results;
  try {
    results = await env.DB.batch([
      ...stockStatements,
      env.DB.prepare(
        `INSERT INTO pago (id_pedido, importe, metodo_pago, referencia_transaccion)
         SELECT ?, ?, ?, ?
          WHERE EXISTS (SELECT 1 FROM pedido WHERE id_pedido = ? AND estado = 'pendiente' AND stock_descontado = 1)
            AND NOT EXISTS (SELECT 1 FROM pago WHERE id_pedido = ?)`
      ).bind(id_pedido, Number(centsToSql(importeCents)), metodo_pago, referencia, id_pedido, id_pedido),
      env.DB.prepare(
        `UPDATE pedido SET estado = ?
          WHERE id_pedido = ? AND estado = ? AND EXISTS (SELECT 1 FROM pago WHERE id_pedido = ?)`
      ).bind(ESTADO_PAGADO, id_pedido, ESTADO_PENDIENTE, id_pedido)
    ]);
  } catch (error) {
    if (/CHECK constraint failed.*stock_descontado/i.test(String(error?.message))) {
      throw new AppError('Cantidad no disponible en stock', 409);
    }
    throw error;
  }
  const paymentResult = results[stockStatements.length];
  if (!paymentResult.meta.changes) throw new AppError('Solo se puede registrar el pago de un pedido pendiente', 409);
  return {
    id_pago: paymentResult.meta.last_row_id,
    id_pedido,
    importe: centsToSql(importeCents),
    metodo_pago,
    referencia_transaccion: referencia,
    estado_pedido: ESTADO_PAGADO
  };
}

// Segundo paso del checkout: el cliente elige un método de demostración y el pedido pasa a "pagado".
// No hay cobro real: solo se guarda el nombre del método y una referencia "SIMULADO-...".
export async function pagarPedidoSimulado(env, value, input = {}, user) {
  if (user.tipo_usuario !== 'cliente') throw new AppError('Solo una cuenta de cliente puede pagar pedidos', 403);
  const id_pedido = positiveId(value, 'id_pedido');
  const methodKey = optionalString(input.metodo_pago_simulado, 'metodo_pago_simulado', 30)?.toLocaleLowerCase('es') || null;
  if (!methodKey) throw new AppError('Elige un método de pago de demostración', 400);
  const metodo = simulatedPaymentMethod(methodKey, input);

  const order = await env.DB.prepare('SELECT id_pedido, numero_orden, total, estado FROM pedido WHERE id_pedido = ? AND id_cliente = ?')
    .bind(id_pedido, user.id).first();
  if (!order) throw new AppError('Pedido no encontrado', 404);
  if (order.estado !== ESTADO_PENDIENTE) throw new AppError('Solo se puede pagar un pedido pendiente', 409);
  const existing = await env.DB.prepare('SELECT id_pago FROM pago WHERE id_pedido = ? LIMIT 1').bind(id_pedido).first();
  if (existing) throw new AppError('El pedido ya tiene un pago registrado', 409);

  const stockStatements = stockDebitStatements(env, id_pedido);
  let results;
  try {
    results = await env.DB.batch([
      ...stockStatements,
      env.DB.prepare(
        `INSERT INTO pago (id_pedido, importe, metodo_pago, referencia_transaccion)
         SELECT ?, ?, ?, ?
          WHERE EXISTS (SELECT 1 FROM pedido WHERE id_pedido = ? AND estado = 'pendiente' AND stock_descontado = 1)
            AND NOT EXISTS (SELECT 1 FROM pago WHERE id_pedido = ?)`
      ).bind(id_pedido, Number(order.total), metodo, `SIMULADO-${order.numero_orden}`, id_pedido, id_pedido),
      env.DB.prepare(
        `UPDATE pedido SET estado = ?
          WHERE id_pedido = ? AND estado = ? AND EXISTS (SELECT 1 FROM pago WHERE id_pedido = ?)`
      ).bind(ESTADO_PAGADO, id_pedido, ESTADO_PENDIENTE, id_pedido)
    ]);
  } catch (error) {
    if (/CHECK constraint failed.*stock_descontado/i.test(String(error?.message))) {
      throw new AppError('Cantidad no disponible en stock', 409);
    }
    throw error;
  }
  if (!results[stockStatements.length].meta.changes) throw new AppError('Solo se puede pagar un pedido pendiente', 409);
  return getPedido(env, id_pedido, user);
}
