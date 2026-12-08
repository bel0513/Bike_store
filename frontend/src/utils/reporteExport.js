import { formatCOP } from './currency.js';

const MIME_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const periodText = (f) => (f.desde || f.hasta ? `${f.desde || 'inicio'} a ${f.hasta || 'hoy'}` : 'Todo el historial');
const fileStamp = (f) => `${f.desde || 'inicio'}_${f.hasta || 'hoy'}`;
const CURRENCY = '"$"#,##0';

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = name;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function buildExcel(data) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  const sheet = (name, columns, rows) => {
    const ws = wb.addWorksheet(name);
    ws.columns = columns.map(([header, key, width, fmt]) => ({ header, key, width, style: fmt ? { numFmt: fmt } : {} }));
    ws.addRows(rows);
    ws.getRow(1).font = { bold: true };
    ws.views = [{ state: 'frozen', ySplit: 1 }];
  };
  const r = data.resumen;
  sheet('Resumen', [['Indicador', 'k', 32], ['Valor', 'v', 22]], [
    { k: 'Informe de ventas BikeGo', v: '' }, { k: 'Periodo', v: periodText(data.filtros) },
    { k: 'Ingresos generados (COP)', v: r.ingresos_totales }, { k: 'Pedidos completados', v: r.pedidos_completados },
    { k: 'Unidades vendidas', v: r.unidades_vendidas }, { k: 'Clientes registrados (acumulado)', v: r.clientes_registrados }
  ]);
  wb.getWorksheet('Resumen').getCell('B4').numFmt = CURRENCY;
  sheet('Pedidos', [['N.º de orden', 'numero_orden', 24], ['Fecha', 'fecha', 20], ['Cliente', 'cliente', 28], ['Departamento', 'departamento_envio', 18], ['Ciudad', 'ciudad_envio', 18], ['Unidades', 'unidades', 10], ['Subtotal', 'subtotal', 16, CURRENCY], ['Envío', 'costo_envio', 14, CURRENCY], ['Total', 'total', 16, CURRENCY]], data.pedidos);
  sheet('Productos vendidos', [['Producto', 'nombre', 40], ['Unidades', 'unidades', 12], ['Ingresos', 'ingresos', 18, CURRENCY]], data.productos);
  sheet('Inventario actual', [['Artículo', 'nombre', 40], ['Categoría', 'categoria', 20], ['Marca', 'marca', 16], ['Stock', 'stock', 10], ['Precio', 'precio', 16, CURRENCY], ['Estado', 'estado', 12]],
    data.inventario.map((i) => ({ ...i, estado: i.activo ? 'Activo' : 'Inactivo' })));
  return wb.xlsx.writeBuffer();
}

export async function buildPdf(data) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const r = data.resumen;
  doc.setFontSize(18); doc.text('Informe de ventas BikeGo', 40, 48);
  doc.setFontSize(10); doc.setTextColor(90);
  doc.text(`Periodo: ${periodText(data.filtros)}   ·   Generado: ${new Date().toLocaleString('es-CO')}`, 40, 66);
  doc.setTextColor(0);
  autoTable(doc, { startY: 80, head: [['Indicador', 'Valor']], theme: 'grid', headStyles: { fillColor: [103, 68, 232] }, styles: { fontSize: 10 }, body: [
    ['Ingresos generados', formatCOP(r.ingresos_totales)], ['Pedidos completados', String(r.pedidos_completados)],
    ['Unidades vendidas', String(r.unidades_vendidas)], ['Clientes registrados (acumulado)', String(r.clientes_registrados)]] });
  const table = (title, head, body) => {
    doc.setFontSize(12); doc.text(title, 40, doc.lastAutoTable.finalY + 28);
    autoTable(doc, { startY: doc.lastAutoTable.finalY + 36, head: [head], body, theme: 'striped', headStyles: { fillColor: [103, 68, 232] }, styles: { fontSize: 8 } });
  };
  table('Productos vendidos', ['Producto', 'Unidades', 'Ingresos'], data.productos.map((p) => [p.nombre, p.unidades, formatCOP(p.ingresos)]));
  table('Pedidos completados', ['Orden', 'Fecha', 'Cliente', 'Ciudad', 'Unid.', 'Total'], data.pedidos.map((p) => [p.numero_orden, p.fecha, p.cliente, p.ciudad_envio, p.unidades, formatCOP(p.total)]));
  table('Inventario actual', ['Artículo', 'Categoría', 'Stock', 'Precio', 'Estado'], data.inventario.map((i) => [i.nombre, i.categoria, i.stock, formatCOP(i.precio), i.activo ? 'Activo' : 'Inactivo']));
  return doc;
}

export async function exportExcel(data) {
  const buffer = await buildExcel(data);
  download(new Blob([buffer], { type: MIME_XLSX }), `informe-ventas_${fileStamp(data.filtros)}.xlsx`);
}

export async function exportPDF(data) {
  const doc = await buildPdf(data);
  download(doc.output('blob'), `informe-ventas_${fileStamp(data.filtros)}.pdf`);
}
