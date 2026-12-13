const pool = require('../config/db');
const AppError = require('../utils/AppError');
const { moneyToCents, centsToSql } = require('../utils/validation');

const ORDER_DAY = "STR_TO_DATE(SUBSTRING(p.numero_orden, 5, 8), '%Y%m%d')";
const ORDER_RANGE = `p.numero_orden LIKE 'ORD-________-%'
  AND (? IS NULL OR ${ORDER_DAY} >= ?)
  AND (? IS NULL OR ${ORDER_DAY} <= ?)`;
const MAX_DAYS_BY_DAY = 62;
const TOP_LIMIT = 5;
const MIN_REPORT_DATE = '2025-01-01';

function todayInColombia() {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function validateReportDate(value, field) {
  if (!value) return;
  if (value < MIN_REPORT_DATE) {
    throw new AppError(`${field} no puede ser anterior a ${MIN_REPORT_DATE}`, 400);
  }
  if (value > todayInColombia()) {
    throw new AppError(`${field} no puede ser una fecha futura`, 400);
  }
}

function parseDate(value, field) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new AppError(`${field} debe tener el formato AAAA-MM-DD`, 400);
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new AppError(`${field} no es una fecha válida`, 400);
  }
  return value;
}

function parseFilters(query = {}) {
  const desde = parseDate(query.desde, 'desde');
  const hasta = parseDate(query.hasta, 'hasta');
  validateReportDate(desde, 'La fecha inicial');
  validateReportDate(hasta, 'La fecha final');
  if (desde && hasta && desde > hasta) {
    throw new AppError('La fecha inicial no puede ser posterior a la fecha final', 400);
  }
  let agrupacion = 'mes';
  if (desde && hasta) {
    const days = (Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000;
    if (days <= MAX_DAYS_BY_DAY) agrupacion = 'dia';
  }
  return { desde, hasta, agrupacion };
}

function rangeParams({ desde, hasta }) {
  return [desde, desde, hasta, hasta];
}

function money(value) {
  return centsToSql(moneyToCents(value ?? 0, 'monto', { allowZero: true }));
}

function moneyNumber(value) {
  return Number(money(value));
}

async function getDashboard(query) {
  const filtros = parseFilters(query);
  const params = rangeParams(filtros);
  const periodFormat = filtros.agrupacion === 'dia' ? '%Y-%m-%d' : '%Y-%m';
  const [totalsResult, unitsResult, clientsResult, topResult, seriesResult] = await Promise.all([
    pool.execute(
      `SELECT COUNT(*) AS pedidos, COALESCE(SUM(p.total), 0) AS ingresos
         FROM pedido p WHERE p.estado = 'pagado' AND ${ORDER_RANGE}`,
      params
    ),
    pool.execute(
      `SELECT COALESCE(SUM(d.cantidad), 0) AS unidades
         FROM detalle_pedido d JOIN pedido p ON p.id_pedido = d.id_pedido
        WHERE p.estado = 'pagado' AND ${ORDER_RANGE}`,
      params
    ),
    pool.execute('SELECT COUNT(*) AS clientes FROM cliente'),
    pool.execute(
      `SELECT d.id_articulo, MAX(d.nombre_producto) AS nombre, SUM(d.cantidad) AS unidades,
              COALESCE(SUM(d.subtotal), 0) AS ingresos
         FROM detalle_pedido d JOIN pedido p ON p.id_pedido = d.id_pedido
        WHERE p.estado = 'pagado' AND ${ORDER_RANGE}
        GROUP BY d.id_articulo
        ORDER BY unidades DESC, ingresos DESC, nombre ASC
        LIMIT ${TOP_LIMIT}`,
      params
    ),
    pool.execute(
      `SELECT DATE_FORMAT(${ORDER_DAY}, '${periodFormat}') AS periodo, COUNT(*) AS pedidos,
              COALESCE(SUM(p.total), 0) AS ingresos
         FROM pedido p
        WHERE p.estado = 'pagado' AND ${ORDER_RANGE}
        GROUP BY periodo
        ORDER BY periodo`,
      params
    )
  ]);
  const totals = totalsResult[0][0] || {};
  const pedidos = Number(totals.pedidos || 0);
  return {
    filtros,
    metricas: {
      ingresos_totales: money(totals.ingresos),
      pedidos_completados: pedidos,
      clientes_registrados: Number(clientsResult[0][0]?.clientes || 0),
      unidades_vendidas: Number(unitsResult[0][0]?.unidades || 0)
    },
    productos_mas_vendidos: topResult[0].map((row) => ({
      id_articulo: row.id_articulo,
      nombre: row.nombre,
      unidades: Number(row.unidades),
      ingresos: money(row.ingresos)
    })),
    ventas_por_periodo: seriesResult[0]
      .filter((row) => row.periodo)
      .map((row) => ({
        periodo: row.periodo,
        pedidos: Number(row.pedidos),
        ingresos: money(row.ingresos)
      })),
    sin_datos: pedidos === 0
  };
}

async function getReporte(query) {
  const base = await getDashboard(query);
  if (base.sin_datos) return { filtros: base.filtros, sin_datos: true };
  const params = rangeParams(base.filtros);
  const [ordersResult, productsResult, stockResult] = await Promise.all([
    pool.execute(
      `SELECT p.numero_orden, CONCAT(DATE_FORMAT(${ORDER_DAY}, '%Y-%m-%d'), ' 12:00:00') AS fecha,
              c.nombre_completo AS cliente, p.departamento_envio, p.ciudad_envio,
              (SELECT COALESCE(SUM(d.cantidad), 0) FROM detalle_pedido d WHERE d.id_pedido = p.id_pedido) AS unidades,
              p.subtotal, p.costo_envio, p.total
         FROM pedido p JOIN cliente c ON c.id_cliente = p.id_cliente
        WHERE p.estado = 'pagado' AND ${ORDER_RANGE}
        ORDER BY ${ORDER_DAY}, p.id_pedido LIMIT 5000`,
      params
    ),
    pool.execute(
      `SELECT MAX(d.nombre_producto) AS nombre, SUM(d.cantidad) AS unidades,
              COALESCE(SUM(d.subtotal), 0) AS ingresos
         FROM detalle_pedido d JOIN pedido p ON p.id_pedido = d.id_pedido
        WHERE p.estado = 'pagado' AND ${ORDER_RANGE}
        GROUP BY d.id_articulo
        ORDER BY unidades DESC, nombre ASC LIMIT 1000`,
      params
    ),
    pool.execute(
      'SELECT nombre, categoria, marca, unidades_disponibles AS stock, precio, activo FROM articulo ORDER BY nombre LIMIT 2000'
    )
  ]);
  return {
    filtros: base.filtros,
    sin_datos: false,
    resumen: { ...base.metricas, ingresos_totales: Number(base.metricas.ingresos_totales) },
    pedidos: ordersResult[0].map((row) => ({
      ...row,
      unidades: Number(row.unidades),
      subtotal: moneyNumber(row.subtotal),
      costo_envio: moneyNumber(row.costo_envio),
      total: moneyNumber(row.total)
    })),
    productos: productsResult[0].map((row) => ({
      nombre: row.nombre,
      unidades: Number(row.unidades),
      ingresos: moneyNumber(row.ingresos)
    })),
    inventario: stockResult[0].map((row) => ({
      ...row,
      stock: Number(row.stock),
      precio: moneyNumber(row.precio),
      activo: Number(row.activo) === 1
    }))
  };
}

module.exports = { getDashboard, getReporte, parseFilters };
