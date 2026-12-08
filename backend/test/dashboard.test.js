process.env.DB_HOST ||= '127.0.0.1';
process.env.DB_USER ||= 'test';
process.env.DB_NAME ||= 'bike_store_test';
process.env.JWT_SECRET ||= 'test-secret-only-for-unit-tests-32-characters';

const test = require('node:test');
const assert = require('node:assert/strict');
const pool = require('../src/config/db');
const dashboardService = require('../src/services/dashboard.service');

test('parseFilters valida fechas y elige agrupación diaria para rangos cortos', () => {
  assert.deepEqual(dashboardService.parseFilters({ desde: '2026-12-01', hasta: '2026-12-31' }), {
    desde: '2026-12-01',
    hasta: '2026-12-31',
    agrupacion: 'dia'
  });
  assert.equal(dashboardService.parseFilters({}).agrupacion, 'mes');
  assert.throws(() => dashboardService.parseFilters({ desde: '2026-02-30' }), (error) => error.status === 400);
  assert.throws(
    () => dashboardService.parseFilters({ desde: '2026-12-10', hasta: '2026-12-01' }),
    (error) => error.status === 400
  );
});

test('getDashboard devuelve métricas, productos y series en el formato del frontend', async () => {
  const originalExecute = pool.execute;
  const queries = [];
  pool.execute = async (sql, params = []) => {
    queries.push({ sql, params });
    if (sql.startsWith('SELECT COUNT(*) AS pedidos')) return [[{ pedidos: '2', ingresos: '250.50' }]];
    if (sql.startsWith('SELECT COALESCE(SUM(d.cantidad)')) return [[{ unidades: '3' }]];
    if (sql.startsWith('SELECT COUNT(*) AS clientes')) return [[{ clientes: '8' }]];
    if (sql.startsWith('SELECT d.id_articulo')) return [[{ id_articulo: 4, nombre: 'Bicicleta', unidades: '3', ingresos: '250.50' }]];
    if (sql.startsWith('SELECT DATE_FORMAT')) return [[{ periodo: '2026-12-06', pedidos: '2', ingresos: '250.50' }]];
    throw new Error(`Consulta no contemplada: ${sql}`);
  };

  try {
    const result = await dashboardService.getDashboard({ desde: '2026-12-01', hasta: '2026-12-31' });
    assert.deepEqual(result.metricas, {
      ingresos_totales: '250.50',
      pedidos_completados: 2,
      clientes_registrados: 8,
      unidades_vendidas: 3
    });
    assert.equal(result.filtros.agrupacion, 'dia');
    assert.equal(result.productos_mas_vendidos[0].unidades, 3);
    assert.deepEqual(result.ventas_por_periodo, [{ periodo: '2026-12-06', pedidos: 2, ingresos: '250.50' }]);
    assert.equal(result.sin_datos, false);
    assert.equal(queries.length, 5);
    assert.ok(queries.filter(({ sql }) => !sql.startsWith('SELECT COUNT(*) AS clientes'))
      .every(({ sql }) => sql.includes("STR_TO_DATE(SUBSTRING(p.numero_orden, 5, 8), '%Y%m%d')")));
  } finally {
    pool.execute = originalExecute;
  }
});

test('getDashboard indica cuando el rango no tiene ventas completadas', async () => {
  const originalExecute = pool.execute;
  pool.execute = async (sql) => {
    if (sql.startsWith('SELECT COUNT(*) AS pedidos')) return [[{ pedidos: '0', ingresos: '0.00' }]];
    if (sql.startsWith('SELECT COALESCE(SUM(d.cantidad)')) return [[{ unidades: '0' }]];
    if (sql.startsWith('SELECT COUNT(*) AS clientes')) return [[{ clientes: '4' }]];
    if (sql.startsWith('SELECT d.id_articulo') || sql.startsWith('SELECT DATE_FORMAT')) return [[]];
    throw new Error(`Consulta no contemplada: ${sql}`);
  };

  try {
    const result = await dashboardService.getDashboard({ desde: '2026-01-01', hasta: '2026-01-31' });
    assert.equal(result.sin_datos, true);
    assert.equal(result.metricas.ingresos_totales, '0.00');
    assert.equal(result.metricas.pedidos_completados, 0);
    assert.equal(result.metricas.clientes_registrados, 4);
    assert.deepEqual(result.productos_mas_vendidos, []);
    assert.deepEqual(result.ventas_por_periodo, []);
  } finally {
    pool.execute = originalExecute;
  }
});

test('getReporte marca sin_datos y no consulta detalles exportables cuando el rango está vacío', async () => {
  const originalExecute = pool.execute;
  const queries = [];
  pool.execute = async (sql) => {
    queries.push(sql);
    if (sql.startsWith('SELECT COUNT(*) AS pedidos')) return [[{ pedidos: '0', ingresos: '0.00' }]];
    if (sql.startsWith('SELECT COALESCE(SUM(d.cantidad)')) return [[{ unidades: '0' }]];
    if (sql.startsWith('SELECT COUNT(*) AS clientes')) return [[{ clientes: '4' }]];
    if (sql.startsWith('SELECT d.id_articulo') || sql.startsWith('SELECT DATE_FORMAT')) return [[]];
    throw new Error(`Consulta no contemplada: ${sql}`);
  };

  try {
    const result = await dashboardService.getReporte({ desde: '2026-12-01', hasta: '2026-12-31' });
    assert.equal(result.sin_datos, true);
    assert.equal(queries.length, 5);
  } finally {
    pool.execute = originalExecute;
  }
});

test('getReporte entrega detalle ordenado y campos normalizados para exportar', async () => {
  const originalExecute = pool.execute;
  pool.execute = async (sql) => {
    if (sql.startsWith('SELECT COUNT(*) AS pedidos')) return [[{ pedidos: '1', ingresos: '150.00' }]];
    if (sql.startsWith('SELECT COALESCE(SUM(d.cantidad)')) return [[{ unidades: '2' }]];
    if (sql.startsWith('SELECT COUNT(*) AS clientes')) return [[{ clientes: '3' }]];
    if (sql.startsWith('SELECT d.id_articulo')) return [[{ id_articulo: 4, nombre: 'Bicicleta', unidades: '2', ingresos: '150.00' }]];
    if (sql.startsWith('SELECT DATE_FORMAT')) return [[{ periodo: '2026-12', pedidos: '1', ingresos: '150.00' }]];
    if (sql.startsWith('SELECT p.numero_orden')) return [[{
      numero_orden: 'ORD-20261206-AB12CD34',
      fecha: '2026-12-06 12:00:00',
      cliente: 'Cliente de prueba',
      ciudad_envio: 'Bogotá',
      unidades: '2',
      subtotal: '135.00',
      costo_envio: '15.00',
      total: '150.00'
    }]];
    if (sql.startsWith('SELECT MAX(d.nombre_producto)')) return [[{ nombre: 'Bicicleta', unidades: '2', ingresos: '135.00' }]];
    if (sql.startsWith('SELECT nombre, categoria')) return [[{ nombre: 'Bicicleta', categoria: 'montaña', marca: 'BikeGo', stock: '4', precio: '75.00', activo: 1 }]];
    throw new Error(`Consulta no contemplada: ${sql}`);
  };

  try {
    const result = await dashboardService.getReporte({});
    assert.equal(result.sin_datos, false);
    assert.equal(result.pedidos[0].total, 150);
    assert.equal(result.productos[0].unidades, 2);
    assert.equal(result.inventario[0].activo, true);
  } finally {
    pool.execute = originalExecute;
  }
});
