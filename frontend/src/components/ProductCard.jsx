import { ArrowRight, ArrowUpRight, ShoppingBag } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { categoryLabel, formatCOP, imageForArticle, needsVariantSelection, variantOptions } from '../utils/catalog';
import { discountedPrice, hasDiscount } from '../utils/pricing';
import { useCart } from '../context/CartContext';
import { availableStockForArticle } from '../utils/cart';

const DEMO_BIKE_NAMES = new Set(['Giant Talon 2 2026', 'Specialized Allez E5', 'Trek FX 2 Disc City', 'Scott Aspect 940']);

export default function ProductCard({ article, index = 0 }) {
  const { addItem, items } = useCart();
  const navigate = useNavigate();
  const remainingStock = availableStockForArticle(article, items);
  const available = remainingStock > 0;
  const demoPrice = DEMO_BIKE_NAMES.has(article.nombre);
  const sizeCount = variantOptions(article).sizes.length;
  const chooseAction = () => {
    if (needsVariantSelection(article)) navigate(`/articulo/${article.id_articulo}`);
    else addItem(article);
  };
  return (
    <article className="product-card catalog-product-card">
      <Link className="product-photo" to={`/articulo/${article.id_articulo}`}>
        <img src={imageForArticle(article, index)} alt={article.nombre} loading="lazy" />
        <span className="product-tag">{categoryLabel(article.categoria)}</span>
        <span className="product-open"><ArrowUpRight size={18} /></span>
      </Link>
      <div className="product-info">
        <div className="product-card-brandline"><span>{article.marca || 'BikeGo'}</span>{sizeCount > 1 ? <span className="product-size-chip">{sizeCount} tallas</span> : article.talla && <span className="product-size-chip">Talla {article.talla}</span>}</div>
        <Link to={`/articulo/${article.id_articulo}`} className="product-title">{article.nombre}</Link>
        <p className="product-description">{article.descripcion || 'Lista para acompañarte en tus próximas rutas.'}</p>
        <div className="product-card-bottom"><div className="product-price"><strong>{formatCOP(discountedPrice(article))}</strong>{hasDiscount(article) && <><del>{formatCOP(article.precio)}</del><span className="discount-label">-{Number(article.descuento_porcentaje)}%</span></>}<small className={available ? 'stock-ok' : 'stock-out'}>{available ? `${remainingStock} disponibles` : 'Agotado'}</small></div><button className="round-add" disabled={!available} onClick={chooseAction} aria-label={needsVariantSelection(article) ? `Elegir color o talla de ${article.nombre}` : `Añadir ${article.nombre} al carrito`}><ShoppingBag size={16} /></button></div>
        {demoPrice && <small className="product-demo-note">Precio ilustrativo editable</small>}
        <Link className="product-details-link" to={`/articulo/${article.id_articulo}`}>Ver detalles <ArrowRight size={14} /></Link>
      </div>
    </article>
  );
}
