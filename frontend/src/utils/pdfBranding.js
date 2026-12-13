export async function loadBikeGoLogo() {
  const response = await fetch('/images/bikego-logo.png');
  if (!response.ok) throw new Error(`No se pudo cargar el logo de BikeGo (${response.status}).`);
  const blob = await response.blob();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('No se pudo preparar el logo de BikeGo para el PDF.'));
        return;
      }
      resolve(reader.result);
    };
    reader.onerror = () => reject(reader.error || new Error('No se pudo leer el logo de BikeGo.'));
    reader.readAsDataURL(blob);
  });
}

export function drawPdfHeader(doc, logo, title, subtitle) {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.addImage(logo, 'PNG', 40, 20, 104, 48);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(26, 34, 66);
  doc.text(title, 160, 40, { maxWidth: pageWidth - 200 });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(95, 102, 120);
  doc.text(subtitle, 160, 58, { maxWidth: pageWidth - 200 });
  doc.setDrawColor(103, 68, 232);
  doc.setLineWidth(1.2);
  doc.line(40, 82, pageWidth - 40, 82);
}

export function addPdfPageNumbers(doc) {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 105, 118);
    doc.text(`BikeGo · Página ${page} de ${pageCount}`, pageWidth - 40, pageHeight - 18, { align: 'right' });
  }
}
