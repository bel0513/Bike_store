import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import ExcelJS from 'exceljs';
import { buildOrdersExcel, buildOrdersPdf, prepareOrdersReport } from '../src/utils/pedidosExport.js';

async function logoData() {
  const image = await readFile(new URL('../public/images/bikego-logo.png', import.meta.url));
  return `data:image/png;base64,${image.toString('base64')}`;
}

const orders = [
  { id_pedido: 1, numero_orden: 'ORD-PAGADO', estado: 'pagado', subtotal: 100000, costo_envio: 15000, total: 115000, ciudad_envio: 'Bogotá', departamento_envio: 'Cundinamarca' },
  { id_pedido: 2, numero_orden: 'ORD-PENDIENTE', estado: 'pendiente', subtotal: 80000, costo_envio: 15000, total: 95000, ciudad_envio: 'Cali', departamento_envio: 'Valle del Cauca' },
  { id_pedido: 3, numero_orden: 'ORD-CANCELADO', estado: 'cancelado', subtotal: 50000, costo_envio: 15000, total: 65000, ciudad_envio: 'Medellín', departamento_envio: 'Antioquia' }
];

test('el resumen cuenta y suma pedidos pagados, pendientes y cancelados', () => {
  const report = prepareOrdersReport(orders, new Date('2026-12-11T12:00:00'));

  assert.equal(report.count, 3);
  assert.deepEqual(report.summary, {
    pagado: { count: 1, total: 115000 },
    pendiente: { count: 1, total: 95000 },
    cancelado: { count: 1, total: 65000 }
  });
  assert.equal(report.rows[1].estado, 'Pendientes de pago');
  assert.equal(report.rows[2].destino, 'Medellín, Antioquia');
});

test('el Excel descargable incluye el resumen y todas las órdenes con sus estados', async () => {
  const buffer = await buildOrdersExcel(orders);
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  assert.deepEqual(workbook.worksheets.map((sheet) => sheet.name), ['Resumen', 'Pedidos']);
  const sheet = workbook.getWorksheet('Pedidos');
  assert.equal(sheet.getCell('A2').value, 'ORD-PAGADO');
  assert.equal(sheet.getCell('B3').value, 'Pendientes de pago');
  assert.equal(sheet.getCell('B4').value, 'Cancelados');
  assert.equal(workbook.getWorksheet('Resumen').getCell('C6').value, 115000);
});

test('el PDF generado contiene el título del historial y es un archivo válido', async () => {
  const pdf = await buildOrdersPdf(orders, await logoData());
  const bytes = Buffer.from(pdf.output('arraybuffer'));

  assert.equal(bytes.subarray(0, 4).toString(), '%PDF');
  assert.ok(pdf.internal.pageSize.getWidth() > pdf.internal.pageSize.getHeight());
  assert.ok(pdf.lastAutoTable.columns.every((column) => column.width >= 60));
  assert.match(pdf.output(), /Historial de pedidos y pagos BikeGo/);
});
