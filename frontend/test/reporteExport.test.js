import assert from 'node:assert/strict';
import test from 'node:test';
import ExcelJS from 'exceljs';
import { buildExcel, buildPdf } from '../src/utils/reporteExport.js';

const report = {
  filtros: { desde: '2026-12-01', hasta: '2026-12-31' },
  resumen: {
    ingresos_totales: 150000,
    pedidos_completados: 1,
    unidades_vendidas: 2,
    clientes_registrados: 4
  },
  pedidos: [{
    numero_orden: 'ORD-20261206-AB12CD34',
    fecha: '2026-12-06 12:00:00',
    cliente: 'Cliente de prueba',
    departamento_envio: 'Cundinamarca',
    ciudad_envio: 'Bogotá',
    unidades: 2,
    subtotal: 135000,
    costo_envio: 15000,
    total: 150000
  }],
  productos: [{ nombre: 'Bicicleta de prueba', unidades: 2, ingresos: 135000 }],
  inventario: [{ nombre: 'Bicicleta de prueba', categoria: 'montaña', marca: 'BikeGo', stock: 5, precio: 150000, activo: true }]
};

test('el XLSX se puede abrir y contiene encabezados y datos de ventas e inventario', async () => {
  const buffer = await buildExcel(report);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), [
    'Resumen', 'Pedidos', 'Productos vendidos', 'Inventario actual'
  ]);
  assert.deepEqual(workbook.getWorksheet('Pedidos').getRow(1).values.slice(1), [
    'N.º de orden', 'Fecha', 'Cliente', 'Departamento', 'Ciudad', 'Unidades', 'Subtotal', 'Envío', 'Total'
  ]);
  assert.equal(workbook.getWorksheet('Pedidos').getCell('A2').value, report.pedidos[0].numero_orden);
  assert.equal(workbook.getWorksheet('Inventario actual').getCell('F2').value, 'Activo');
});

test('el PDF generado contiene el encabezado del informe y es un archivo PDF válido', async () => {
  const pdf = await buildPdf(report);
  const bytes = Buffer.from(pdf.output('arraybuffer'));

  assert.equal(bytes.subarray(0, 4).toString(), '%PDF');
  assert.ok(pdf.getNumberOfPages() >= 1);
  assert.match(pdf.output(), /Informe de ventas BikeGo/);
});
