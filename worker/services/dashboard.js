import { AppError } from '../lib/http.js';
import { moneyOut } from '../lib/validation.js';

// Las fechas se guardan en UTC; los días del filtro se interpretan en hora de Colombia (UTC-5, sin horario de verano).
const TZ_OFFSET = '-5 hours';
const LOCAL_DAY = `date(p.fecha_creacion, '${TZ_OFFSET}')`;
const RANGE_SQL = `(? IS NULL OR ${LOCAL_DAY} >= ?) AND (? IS NULL OR ${LOCAL_DAY} <= ?)`;
const MAX_DAYS_BY_DAY = 62; // hasta ~2 meses se agrupa por día; más allá, por mes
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
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new AppError(`${field} debe tener el formato AAAA-MM-DD`, 400);
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new AppError(`${field} no es una fecha válida`, 400);
  }
  return value;
}

export function parseFilters(params) {
  const desde = parseDate(params.get('desde'), 'desde');
  const hasta = parseDate(params.get('hasta'), 'hasta');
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

// "Completado" = pedido en estado pagado. La fecha usada es la de creación del pedido.
export async function getDashboard(env, params) {
  const { desde, hasta, agrupacion } = parseFilters(params);
  const range = [desde, desde, hasta, hasta];
  const periodFormat = agrupacion === 'dia' ? '%Y-%m-%d' : '%Y-%m';

  const [totals, units, clients, top, series] = await Promise.all([
    env.DB.prepare(`SELECT COUNT(*) AS pedidos, COALESCE(SUM(p.total), 0) AS ingresos FROM pedido p WHERE p.estado = 'pagado' AND ${RANGE_SQL}`)
      .bind(...range).first(),
    env.DB.prepare(`SELECT COALESCE(SUM(d.cantidad), 0) AS unidades FROM detalle_pedido d JOIN pedido p ON p.id_pedido = d.id_pedido WHERE p.estado = 'pagado' AND ${RANGE_SQL}`)
      .bind(...range).first(),
    env.DB.prepare('SELECT COUNT(*) AS clientes FROM cliente').first(),
    env.DB.prepare(
      `SELECT d.id_articulo, MAX(d.nombre_producto) AS nombre, SUM(d.cantidad) AS unidades, COALESCE(SUM(d.subtotal), 0) AS ingresos
         FROM detalle_pedido d JOIN pedido p ON p.id_pedido = d.id_pedido
        WHERE p.estado = 'pagado' AND ${RANGE_SQL}
        GROUP BY d.id_articulo
        ORDER BY unidades DESC, ingresos DESC, nombre ASC
        LIMIT ${TOP_LIMIT}`
    ).bind(...range).all(),
    env.DB.prepare(
      `SELECT strftime('${periodFormat}', p.fecha_creacion, '${TZ_OFFSET}') AS periodo, COUNT(*) AS pedidos, COALESCE(SUM(p.total), 0) AS ingresos
         FROM pedido p
        WHERE p.estado = 'pagado' AND ${RANGE_SQL}
        GROUP BY periodo
        ORDER BY periodo`
    ).bind(...range).all()
  ]);

  const pedidos = Number(totals?.pedidos || 0);
  return {
    filtros: { desde, hasta, agrupacion },
    metricas: {
      ingresos_totales: moneyOut(totals?.ingresos || 0),
      pedidos_completados: pedidos,
      clientes_registrados: Number(clients?.clientes || 0), // total acumulado: el cliente no guarda fecha de registro
      unidades_vendidas: Number(units?.unidades || 0)
    },
    productos_mas_vendidos: top.results.map((row) => ({
      id_articulo: row.id_articulo,
      nombre: row.nombre,
      unidades: Number(row.unidades),
      ingresos: moneyOut(row.ingresos)
    })),
    ventas_por_periodo: series.results
      .filter((row) => row.periodo)
      .map((row) => ({ periodo: row.periodo, pedidos: Number(row.pedidos), ingresos: moneyOut(row.ingresos) })),
    // Sin ventas completadas en el rango: el frontend muestra "Datos incompletos".
    sin_datos: pedidos === 0
  };
}

// Datos para exportar PDF/Excel: detalle de pedidos pagados del rango, productos vendidos e inventario actual.
export async function getReporte(env, params) {
  const base = await getDashboard(env, params);
  if (base.sin_datos) return { filtros: base.filtros, sin_datos: true };
  const range = [base.filtros.desde, base.filtros.desde, base.filtros.hasta, base.filtros.hasta];
  const [orders, products, stock] = await Promise.all([
    env.DB.prepare(
      `SELECT p.numero_orden, datetime(p.fecha_creacion, '${TZ_OFFSET}') AS fecha, c.nombre_completo AS cliente, p.departamento_envio, p.ciudad_envio,
              (SELECT COALESCE(SUM(d.cantidad), 0) FROM detalle_pedido d WHERE d.id_pedido = p.id_pedido) AS unidades, p.subtotal, p.costo_envio, p.total
         FROM pedido p JOIN cliente c ON c.id_cliente = p.id_cliente
        WHERE p.estado = 'pagado' AND ${RANGE_SQL}
        ORDER BY p.fecha_creacion, p.id_pedido LIMIT 5000`
    ).bind(...range).all(),
    env.DB.prepare(
      `SELECT MAX(d.nombre_producto) AS nombre, SUM(d.cantidad) AS unidades, COALESCE(SUM(d.subtotal), 0) AS ingresos
         FROM detalle_pedido d JOIN pedido p ON p.id_pedido = d.id_pedido
        WHERE p.estado = 'pagado' AND ${RANGE_SQL}
        GROUP BY d.id_articulo ORDER BY unidades DESC, nombre ASC LIMIT 1000`
    ).bind(...range).all(),
    env.DB.prepare('SELECT nombre, categoria, marca, unidades_disponibles AS stock, precio, activo FROM articulo ORDER BY nombre LIMIT 2000').all()
  ]);
  const num = (v) => Number(moneyOut(v));
  return {
    filtros: base.filtros,
    sin_datos: false,
    resumen: { ...base.metricas, ingresos_totales: Number(base.metricas.ingresos_totales) },
    pedidos: orders.results.map((r) => ({ ...r, unidades: Number(r.unidades), subtotal: num(r.subtotal), costo_envio: num(r.costo_envio), total: num(r.total) })),
    productos: products.results.map((r) => ({ nombre: r.nombre, unidades: Number(r.unidades), ingresos: num(r.ingresos) })),
    inventario: stock.results.map((r) => ({ ...r, stock: Number(r.stock), precio: num(r.precio), activo: Number(r.activo) === 1 }))
  };
}
