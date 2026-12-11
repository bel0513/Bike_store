import { formatCOP } from './currency.js';

const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const CURRENCY = '"$"#,##0';
const STATUSES = [
  { id: 'pagado', label: 'Pagados' },
  { id: 'pendiente', label: 'Pendientes de pago' },
  { id: 'cancelado', label: 'Cancelados' }
];

export function prepareOrdersReport(orders, generatedAt = new Date()) {
  if (!Array.isArray(orders)) throw new TypeError('El historial de pedidos no es válido.');

  const summary = Object.fromEntries(STATUSES.map(({ id }) => [id, { count: 0, total: 0 }]));
  const rows = orders.map((order) => {
    const total = Number(order.total);
    if (!Number.isFinite(total)) throw new TypeError(`El pedido ${order.numero_orden || order.id_pedido} tiene un total no válido.`);

    const subtotal = Number(order.subtotal ?? 0);
    const shipping = Number(order.costo_envio ?? 0);
    if (!Number.isFinite(subtotal) || !Number.isFinite(shipping)) {
      throw new TypeError(`El pedido ${order.numero_orden || order.id_pedido} tiene importes no válidos.`);
    }

    if (summary[order.estado]) {
      summary[order.estado].count += 1;
      summary[order.estado].total += total;
    }

    return {
      numero_orden: order.numero_orden || String(order.id_pedido),
      estado: STATUSES.find(({ id }) => id === order.estado)?.label || order.estado || 'Sin estado',
      destino: [order.ciudad_envio, order.departamento_envio].filter(Boolean).join(', ') || 'No indicado',
      subtotal,
      envio: shipping,
      total
    };
  });

  return { generatedAt, rows, summary, count: orders.length };
}

export async function buildOrdersExcel(orders) {
  const report = prepareOrdersReport(orders);
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  const summarySheet = workbook.addWorksheet('Resumen');
  summarySheet.addRows([
    ['Historial de pedidos y pagos BikeGo'],
    ['Generado', report.generatedAt.toLocaleString('es-CO')],
    ['Total de pedidos', report.count],
    [],
    ['Estado', 'Cantidad', 'Valor de pedidos (COP)'],
    ...STATUSES.map(({ id, label }) => [label, report.summary[id].count, report.summary[id].total])
  ]);
  summarySheet.getRow(1).font = { bold: true, size: 14 };
  summarySheet.getRow(5).font = { bold: true };
  summarySheet.getColumn(1).width = 34;
  summarySheet.getColumn(2).width = 16;
  summarySheet.getColumn(3).width = 28;
  for (let row = 6; row <= 5 + STATUSES.length; row += 1) {
    summarySheet.getCell(`C${row}`).numFmt = CURRENCY;
  }

  const ordersSheet = workbook.addWorksheet('Pedidos');
  ordersSheet.columns = [
    { header: 'N.º de orden', key: 'numero_orden', width: 26 },
    { header: 'Estado', key: 'estado', width: 24 },
    { header: 'Destino', key: 'destino', width: 32 },
    { header: 'Subtotal (COP)', key: 'subtotal', width: 18, style: { numFmt: CURRENCY } },
    { header: 'Envío (COP)', key: 'envio', width: 16, style: { numFmt: CURRENCY } },
    { header: 'Total (COP)', key: 'total', width: 18, style: { numFmt: CURRENCY } }
  ];
  ordersSheet.addRows(report.rows);
  ordersSheet.getRow(1).font = { bold: true };
  ordersSheet.views = [{ state: 'frozen', ySplit: 1 }];
  return workbook.xlsx.writeBuffer();
}

export async function buildOrdersPdf(orders) {
  const report = prepareOrdersReport(orders);
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFontSize(18);
  doc.text('Historial de pedidos y pagos BikeGo', 40, 48);
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(`Generado: ${report.generatedAt.toLocaleString('es-CO')} · Total: ${report.count} pedidos`, 40, 66);
  doc.setTextColor(0);

  autoTable(doc, {
    startY: 82,
    head: [['Estado', 'Cantidad', 'Valor de pedidos']],
    body: STATUSES.map(({ id, label }) => [label, String(report.summary[id].count), formatCOP(report.summary[id].total)]),
    theme: 'grid',
    headStyles: { fillColor: [103, 68, 232] },
    styles: { fontSize: 9 }
  });
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 22,
    head: [['N.º de orden', 'Estado', 'Destino', 'Subtotal', 'Envío', 'Total']],
    body: report.rows.map((row) => [
      row.numero_orden, row.estado, row.destino, formatCOP(row.subtotal), formatCOP(row.envio), formatCOP(row.total)
    ]),
    theme: 'striped',
    headStyles: { fillColor: [103, 68, 232] },
    styles: { fontSize: 7 }
  });
  doc.setFontSize(8);
  doc.setTextColor(90);
  doc.text('Los pedidos pendientes y cancelados no representan pagos completados.', 40, doc.internal.pageSize.getHeight() - 24);
  return doc;
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fileDate() {
  return new Date().toISOString().slice(0, 10);
}

export async function exportOrdersExcel(orders) {
  const buffer = await buildOrdersExcel(orders);
  download(new Blob([buffer], { type: MIME_XLSX }), `historial-pedidos-bikego_${fileDate()}.xlsx`);
}

export async function exportOrdersPdf(orders) {
  const doc = await buildOrdersPdf(orders);
  download(doc.output('blob'), `historial-pedidos-bikego_${fileDate()}.pdf`);
}
