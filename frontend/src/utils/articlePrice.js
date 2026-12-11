export const MAX_ARTICLE_PRICE_CENTS = 9_999_999_999;
export const MAX_ARTICLE_PRICE = MAX_ARTICLE_PRICE_CENTS / 100;

export function articlePriceError(value) {
  const text = String(value ?? '').trim();
  if (!text) return 'El precio es obligatorio.';
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return 'El precio debe tener hasta dos decimales y no ser negativo.';

  const [whole, fraction = ''] = text.split('.');
  const cents = Number(whole) * 100 + Number((fraction + '00').slice(0, 2));
  if (!Number.isSafeInteger(cents)) return 'El precio está fuera del rango permitido.';
  if (cents <= 0) return 'El precio debe ser mayor que 0.';
  if (cents > MAX_ARTICLE_PRICE_CENTS) return 'El precio no puede superar $99.999.999,99 COP.';
  return '';
}
