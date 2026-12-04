const pool = require('../config/db');
const AppError = require('../utils/AppError');

async function getDashboardStats(filters = {}) {
  // pedido table doesn't have fecha_actualizacion, so we skip date filtering
  // KPIs: ingresos, pedidos completados, clientes registrados
  const [[ingresos]] = await pool.execute(
    "SELECT COALESCE(SUM(total), 0) AS total_ingresos FROM pedido WHERE estado = 'pagado'"
  );
  const [[pedidos]] = await pool.execute(
    "SELECT COUNT(*) AS total_pedidos FROM pedido WHERE estado = 'pagado'"
  );
  const [[clientes]] = await pool.execute(
    "SELECT COUNT(*) AS total_clientes FROM cliente WHERE activo = 1"
  );
  
  // Top 5 productos más vendidos
  const [topProductos] = await pool.execute(
    "SELECT dp.nombre_producto, SUM(dp.cantidad) AS total_vendido " +
    "FROM detalle_pedido dp JOIN pedido p ON dp.id_pedido = p.id_pedido " +
    "WHERE p.estado = 'pagado' GROUP BY dp.id_articulo, dp.nombre_producto ORDER BY total_vendido DESC LIMIT 5"
  );
  
  // Inventario bajo (stock <= 5 y activo)
  const [stockBajo] = await pool.execute(
    "SELECT id_articulo, nombre, unidades_disponibles FROM articulo WHERE activo = 1 AND unidades_disponibles <= 5 ORDER BY unidades_disponibles ASC LIMIT 10"
  );
  
  return {
    kpis: {
      ingresos_totales: Number(ingresos.total_ingresos || 0),
      pedidos_completados: Number(pedidos.total_pedidos || 0),
      clientes_registrados: Number(clientes.total_clientes || 0)
    },
    top_productos: topProductos,
    inventario_bajo: stockBajo,
    periodo: { fecha_inicio: null, fecha_fin: null },
    hay_datos: (Number(ingresos.total_ingresos || 0) > 0) || (Number(pedidos.total_pedidos || 0) > 0)
  };
}

module.exports = { getDashboardStats };
