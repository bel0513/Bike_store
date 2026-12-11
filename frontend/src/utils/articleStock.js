export const MAX_STOCK_UNITS = 9_999_999;

export function articleStockError(value) {
  const text = String(value ?? '').trim();
  if (!text) return 'Las unidades disponibles son obligatorias.';
  if (!/^\d+$/.test(text)) return 'Las unidades disponibles deben ser un número entero igual o mayor que 0.';
  if (Number(text) > MAX_STOCK_UNITS) return 'Las unidades disponibles no pueden superar 9.999.999.';
  return '';
}
