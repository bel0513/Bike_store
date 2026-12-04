const pool = require('../config/db');
const AppError = require('../utils/AppError');
const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');

async function generateReport(tipo, fecha_inicio, fecha_fin, formato) {
  const validTypes = ['ventas', 'inventario', 'usuarios'];
  if (!validTypes.includes(tipo)) throw new AppError('Tipo de informe debe ser: ventas, inventario o usuarios', 400);
  
  if (fecha_inicio && fecha_fin && new Date(fecha_inicio) > new Date(fecha_fin)) {
    throw new AppError('Ingrese un rango de fechas válido', 400);
  }
  
  let whereClause = '';
  const params = [];
  
  // pedido table doesn't have fecha_actualizacion, skip date filtering for ventas/inventario
  
  let data = [];
  let columns = [];
  let filename = '';
  
  if (tipo === 'ventas') {
    filename = 'ventas_' + (fecha_inicio || 'inicio') + '_' + (fecha_fin || 'fin');
    columns = [
      { header: 'Número Orden', key: 'numero_orden', width: 25 },
      { header: 'Fecha', key: 'fecha', width: 15 },
      { header: 'Cliente', key: 'cliente', width: 25 },
      { header: 'Correo', key: 'correo', width: 30 },
      { header: 'Subtotal', key: 'subtotal', width: 15 },
      { header: 'Envío', key: 'costo_envio', width: 15 },
      { header: 'Total', key: 'total', width: 15 },
      { header: 'Estado', key: 'estado', width: 15 },
      { header: 'Método Pago', key: 'metodo_pago', width: 25 }
    ];
    
    const [rows] = await pool.execute(
      'SELECT p.numero_orden, p.numero_orden AS fecha, c.nombre_completo AS cliente, c.correo, p.subtotal, p.costo_envio, p.total, p.estado, COALESCE(pg.metodo_pago, \'N/A\') AS metodo_pago ' +
      'FROM pedido p JOIN cliente c ON p.id_cliente = c.id_cliente LEFT JOIN pago pg ON pg.id_pedido = p.id_pedido ' +
      whereClause + ' ORDER BY p.id_pedido DESC',
      params
    );
    data = rows;
  } else if (tipo === 'inventario') {
    filename = 'inventario_' + new Date().toISOString().split('T')[0];
    columns = [
      { header: 'ID', key: 'id_articulo', width: 10 },
      { header: 'Nombre', key: 'nombre', width: 30 },
      { header: 'Categoría', key: 'categoria', width: 20 },
      { header: 'Marca', key: 'marca', width: 20 },
      { header: 'Precio', key: 'precio', width: 15 },
      { header: 'Stock', key: 'unidades_disponibles', width: 10 },
      { header: 'Estado', key: 'activo', width: 10 }
    ];
    
    const [rows] = await pool.execute(
      'SELECT id_articulo, nombre, categoria, marca, precio, unidades_disponibles, activo FROM articulo ORDER BY nombre',
      []
    );
    data = rows.map(function(r) { return { ...r, activo: r.activo ? 'Activo' : 'Inactivo' }; });
  } else if (tipo === 'usuarios') {
    filename = 'usuarios_' + (fecha_inicio || 'inicio') + '_' + (fecha_fin || 'fin');
    columns = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Nombre', key: 'nombre', width: 25 },
      { header: 'Correo', key: 'correo', width: 30 },
      { header: 'Rol', key: 'rol', width: 15 },
      { header: 'Estado', key: 'activo', width: 10 },
      { header: 'Tipo', key: 'tipo', width: 15 }
    ];
    
    let whereUsers = '';
    const userParams = [];
    
    const [clientes] = await pool.execute(
      'SELECT id_cliente AS id, nombre_completo AS nombre, correo, \'cliente\' AS tipo, \'cliente\' AS rol, activo FROM cliente c ' + whereUsers + ' ORDER BY nombre_completo',
      userParams
    );
    const [admins] = await pool.execute(
      'SELECT id_admin AS id, nombre, correo, \'administrador\' AS tipo, \'administrador\' AS rol, activo FROM administrador a ' + whereUsers + ' ORDER BY nombre',
      userParams
    );
    data = clientes.concat(admins).map(function(r) { return { ...r, activo: r.activo ? 'Activo' : 'Inactivo' }; });
  }
  
  if (data.length === 0) {
    throw new AppError('No existen datos registrados para el periodo seleccionado', 404);
  }
  
  if (formato === 'pdf') {
    return await generatePDF(data, columns, filename, tipo);
  } else if (formato === 'excel') {
    return await generateExcel(data, columns, filename);
  } else {
    throw new AppError('Formato debe ser pdf o excel', 400);
  }
}

async function generatePDF(data, columns, filename, tipo) {
  const doc = new PDFDocument({ margin: 30, size: 'A4', layout: 'landscape' });
  const chunks = [];
  
  doc.on('data', function(chunk) { chunks.push(chunk); });
  
  // Header
  doc.fontSize(18).font('Helvetica-Bold').text('BikeGo - Informe de ' + tipo.charAt(0).toUpperCase() + tipo.slice(1), { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(10).font('Helvetica').text('Generado: ' + new Date().toLocaleString('es-CO'), { align: 'center' });
  doc.moveDown(1);
  
  // Table
  const colWidths = columns.map(function(c) { return c.width * 7; });
  const startX = 30;
  
  // Header row
  doc.font('Helvetica-Bold').fontSize(8);
  let x = startX;
  columns.forEach(function(col, i) {
    doc.text(col.header, x, doc.y, { width: colWidths[i], align: 'left' });
    x += colWidths[i];
  });
  doc.moveDown(0.5);
  
  // Data rows
  doc.font('Helvetica').fontSize(7);
  data.forEach(function(row, rowIndex) {
    if (doc.y > 500) { doc.addPage(); doc.y = 30; }
    x = startX;
    columns.forEach(function(col, i) {
      var val = row[col.key] !== undefined ? String(row[col.key]) : '';
      doc.text(val, x, doc.y, { width: colWidths[i], align: 'left', ellipsis: true });
      x += colWidths[i];
    });
    doc.moveDown(0.3);
  });
  
  doc.end();
  
  return new Promise(function(resolve, reject) {
    doc.on('end', function() {
      var pdfBuffer = Buffer.concat(chunks);
      resolve({ buffer: pdfBuffer, filename: filename + '.pdf', contentType: 'application/pdf' });
    });
    doc.on('error', reject);
  });
}

async function generateExcel(data, columns, filename) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Informe');
  
  sheet.columns = columns;
  
  // Style header
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF120036' } };
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  
  data.forEach(function(row) { sheet.addRow(row); });
  
  // Auto-fit columns
  sheet.columns.forEach(function(col) {
    var maxLen = col.header.length;
    col.eachCell({ includeEmpty: true }, function(cell) {
      maxLen = Math.max(maxLen, cell.value ? String(cell.value).length : 0);
    });
    col.width = Math.min(maxLen + 2, 50);
  });
  
  const buffer = await workbook.xlsx.writeBuffer();
  return { buffer: buffer, filename: filename + '.xlsx', contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
}

module.exports = { generateReport };
