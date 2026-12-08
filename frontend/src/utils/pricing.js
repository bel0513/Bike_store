export function discountedPriceCents(article) {
  const priceCents = Math.round(Number(article?.precio || 0) * 100);
  const discountBasisPoints = Math.round(Number(article?.descuento_porcentaje || 0) * 100);
  return Math.floor((priceCents * (10_000 - discountBasisPoints) + 5_000) / 10_000);
}

export function discountedPrice(article) {
  return discountedPriceCents(article) / 100;
}

export function hasDiscount(article) {
  return Number(article?.descuento_porcentaje || 0) > 0;
}
