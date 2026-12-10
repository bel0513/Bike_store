import { SERVER_URL } from '../config/env';
import { formatCOP } from './currency.js';

export { formatCOP };

export const BICYCLE_CATEGORIES = [
  { slug: 'carretera', label: 'Carretera', image: '/images/road-1.jpg', tagline: 'Velocidad para llegar más lejos', family: 'bicycle' },
  { slug: 'urbana', label: 'Urbana', image: '/images/urban-1.jpg', tagline: 'Muévete mejor por la ciudad', family: 'bicycle' },
  { slug: 'eléctrica', label: 'Eléctricas', image: '/images/electric-1.jpg', tagline: 'Más impulso, más caminos', family: 'bicycle' },
  { slug: 'montaña', label: 'Montaña', image: '/images/mountain-1.jpeg', tagline: 'Lista para salir del asfalto', family: 'bicycle' }
];

export const ACCESSORY_CATEGORIES = [
  { slug: 'cascos', label: 'Cascos', image: '/images/accessories/cascos.jpg', tagline: 'Seguridad y aerodinámica avanzada para cada ruta.', family: 'accessory' },
  { slug: 'guantes', label: 'Guantes', image: '/images/accessories/guantes.jpg', tagline: 'Máximo agarre y amortiguación para tus manos.', family: 'accessory' },
  { slug: 'luces', label: 'Luces', image: '/images/accessories/luces.jpg', tagline: 'Visibilidad total con iluminación LED de alta potencia.', family: 'accessory' },
  { slug: 'candados', label: 'Candados', image: '/images/accessories/candados.jpg', tagline: 'Protección y seguridad para tu bicicleta.', family: 'accessory' },
  { slug: 'herramientas', label: 'Herramientas', image: '/images/accessories/herramientas.jpg', tagline: 'Kits de reparación portátiles y multiherramientas.', family: 'accessory' },
  { slug: 'bolsos-y-alforjas', label: 'Bolsos y Alforjas', image: '/images/accessories/bolsos-alforjas.jpg', tagline: 'Equipaje resistente para tus aventuras.', family: 'accessory' },
  { slug: 'portabotellas-y-botellas', label: 'Portabotellas y Botellas', image: '/images/accessories/portabotellas-botellas.jpg', tagline: 'Hidratación ligera y de fácil acceso al rodar.', family: 'accessory' },
  { slug: 'ropa-ciclista', label: 'Ropa Ciclista', image: '/images/accessories/ropa-ciclista.jpg', tagline: 'Prendas transpirables para un rendimiento óptimo.', family: 'accessory' }
];

export const CATEGORIES = [...BICYCLE_CATEGORIES, ...ACCESSORY_CATEGORIES];

const IMAGES_BY_CATEGORY = {
  carretera: ['/images/road-1.jpg', '/images/road-2.jpg', '/images/road-3.jpg'],
  urbana: ['/images/urban-1.jpg', '/images/urban-2.jpg'],
  eléctrica: ['/images/electric-1.jpg', '/images/electric-2.jpg'],
  montaña: ['/images/mountain-1.jpeg', '/images/mountain-2.jpeg', '/images/mountain-3.jpg'],
  ...Object.fromEntries(ACCESSORY_CATEGORIES.map(({ slug, image }) => [slug, [image]]))
};

export function categoryLabel(category) {
  return CATEGORIES.find((item) => item.slug === category)?.label || 'Artículo';
}

export function resolveImageUrl(ruta) {
  if (typeof ruta !== 'string') return '';
  if (/^https?:\/\//i.test(ruta)) return ruta;
  return `${SERVER_URL}${ruta}`;
}

export function imageForArticle(article, index = 0) {
  if (!article) return '/images/road-1.jpg';
  if (article.imagen) return resolveImageUrl(article.imagen);
  const choices = IMAGES_BY_CATEGORY[article.categoria] || IMAGES_BY_CATEGORY.urbana;
  return choices[(Number(article.id_articulo || index) + index) % choices.length];
}

export function imagesForArticle(article) {
  const uploaded = Array.isArray(article?.imagenes) ? article.imagenes.map((item) => item.ruta).filter(Boolean) : [];
  if (uploaded.length) return uploaded.map(resolveImageUrl);
  return [imageForArticle(article)];
}

export function parseOptionList(value) {
  if (Array.isArray(value)) return [...new Set(value.map((item) => String(item).trim()).filter(Boolean))];
  if (typeof value !== 'string') return [];
  return [...new Set(value.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean))];
}

export function variantOptions(article) {
  const colors = parseOptionList(article?.colores_disponibles);
  let sizes = parseOptionList(article?.tallas_disponibles);
  if (!sizes.length && article?.talla) sizes = [String(article.talla).trim()].filter(Boolean);
  return { colors, sizes };
}

export function needsVariantSelection(article) {
  const { colors, sizes } = variantOptions(article);
  return colors.length > 0 || sizes.length > 0;
}
