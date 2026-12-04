import { AppError } from '../lib/http.js';
import { moneyOut } from '../lib/validation.js';

// Las fechas se guardan en UTC; los días del filtro se interpretan en hora de Colombia (UTC-5, sin horario de verano).
const TZ_OFFSET = '-5 hours';
const LOCAL_DAY = `date(p.fecha_creacion, '${TZ_OFFSET}')`;
const RANGE_SQL = `(? IS NULL OR ${LOCAL_DAY} >= ?) AND (? IS NULL OR ${LOCAL_DAY} <= ?)`;
const MAX_DAYS_BY_DAY = 62; // hasta ~2 meses se agrupa por día; más allá, por mes
const TOP_LIMIT = 5;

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
