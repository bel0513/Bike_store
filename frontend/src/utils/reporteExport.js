import { formatCOP } from './currency.js';
import { addPdfPageNumbers, drawPdfHeader, loadBikeGoLogo } from './pdfBranding.js';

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

export async function buildPdf(data, logoData) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const logo = logoData || await loadBikeGoLogo();
  const title = 'Informe de ventas BikeGo';
  const subtitle = `Periodo: ${periodText(data.filtros)} · Generado: ${new Date().toLocaleString('es-CO')}`;
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' });
  const r = data.resumen;
  const sharedTable = {
    theme: 'grid',
    tableWidth: 740,
    margin: { top: 98, left: 40, right: 40, bottom: 42 },
    headStyles: { fillColor: [103, 68, 232], fontSize: 9, cellPadding: 6 },
    styles: { fontSize: 8, cellPadding: 5, overflow: 'linebreak', valign: 'middle' },
    didDrawPage: () => drawPdfHeader(doc, logo, title, subtitle)
  };
  const section = (heading, head, body, columnStyles, startAfter) => {
    const pageHeight = doc.internal.pageSize.getHeight();
    let headingY = startAfter + 28;
    if (headingY + 112 > pageHeight - 42) {
      doc.addPage();
      headingY = 100;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(26, 34, 66);
    doc.text(heading, 40, headingY);
    autoTable(doc, {
      ...sharedTable,
      startY: headingY + 12,
      head: [head],
      body,
      columnStyles,
      rowPageBreak: 'avoid'
    });
  };

  autoTable(doc, { ...sharedTable, startY: 104, head: [['Indicador', 'Valor']], columnStyles: { 0: { cellWidth: 470 }, 1: { cellWidth: 270 } }, body: [
    ['Ingresos generados', formatCOP(r.ingresos_totales)], ['Pedidos completados', String(r.pedidos_completados)],
    ['Unidades vendidas', String(r.unidades_vendidas)], ['Clientes registrados (acumulado)', String(r.clientes_registrados)]] });
  section('Productos vendidos', ['Producto', 'Unidades', 'Ingresos'],
    data.productos.map((p) => [p.nombre, p.unidades, formatCOP(p.ingresos)]),
    { 0: { cellWidth: 450 }, 1: { cellWidth: 100, halign: 'right' }, 2: { cellWidth: 190, halign: 'right' } },
    doc.lastAutoTable.finalY);
  section('Pedidos completados', ['Orden', 'Fecha', 'Cliente', 'Ciudad', 'Unidades', 'Total'],
    data.pedidos.map((p) => [p.numero_orden, p.fecha, p.cliente, p.ciudad_envio, p.unidades, formatCOP(p.total)]),
    { 0: { cellWidth: 140 }, 1: { cellWidth: 90 }, 2: { cellWidth: 170 }, 3: { cellWidth: 140 }, 4: { cellWidth: 70, halign: 'right' }, 5: { cellWidth: 130, halign: 'right' } },
    doc.lastAutoTable.finalY);
  section('Inventario actual', ['Artículo', 'Categoría', 'Stock', 'Precio', 'Estado'],
    data.inventario.map((i) => [i.nombre, i.categoria, i.stock, formatCOP(i.precio), i.activo ? 'Activo' : 'Inactivo']),
    { 0: { cellWidth: 260 }, 1: { cellWidth: 160 }, 2: { cellWidth: 70, halign: 'right' }, 3: { cellWidth: 140, halign: 'right' }, 4: { cellWidth: 110 } },
    doc.lastAutoTable.finalY);
  addPdfPageNumbers(doc);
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
