export const STOCK_UNAVAILABLE_MESSAGE = 'Cantidad no disponible en stock';

export function cartQuantityForArticle(items, articleId) {
  const id = Number(articleId);
  return items.reduce((total, item) => {
    if (Number(item.id_articulo) !== id) return total;
    return total + Math.max(0, Math.floor(Number(item.cantidad) || 0));
  }, 0);
}

export function availableStockForArticle(article, items) {
  const stock = Math.max(0, Math.floor(Number(article?.unidades_disponibles) || 0));
  return Math.max(0, stock - cartQuantityForArticle(items, article?.id_articulo));
}
