import { useEffect, useState } from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { formatCOP, imageForArticle, needsVariantSelection } from '../utils/catalog';
import { discountedPrice, hasDiscount } from '../utils/pricing';
import { getArticulos } from '../services/articulos.service';
import { SHIPPING_COST } from '../utils/shipping';
import { availableStockForArticle, STOCK_UNAVAILABLE_MESSAGE } from '../utils/cart';

function RecommendationCard({ article, onAdd }) {
  const navigate = useNavigate();
  const hasOptions = needsVariantSelection(article);
  return <article className="cart-recommendation-card">
    <Link to={`/articulo/${article.id_articulo}`} className="cart-recommendation-image"><img src={imageForArticle(article)} alt={article.nombre} loading="lazy" /></Link>
    <div className="cart-recommendation-info"><Link to={`/articulo/${article.id_articulo}`}><h3>{article.nombre}</h3></Link><strong>{formatCOP(discountedPrice(article))}</strong>{hasDiscount(article) && <small className="discount-original">Antes {formatCOP(article.precio)} · -{Number(article.descuento_porcentaje)}%</small>}<button type="button" onClick={() => hasOptions ? navigate(`/articulo/${article.id_articulo}`) : onAdd(article)}>{hasOptions ? 'Elegir opciones' : 'Agregar al carrito'}</button></div>
  </article>;
}

export default function CartPage() {
  const { items, total, setQuantity, removeItem, addItem, clearCart } = useCart();
  const [stockError, setStockError] = useState('');

  function requestQuantity(item, quantity, maxForLine) {
    if (quantity > maxForLine) { setStockError(STOCK_UNAVAILABLE_MESSAGE); return; }
    setStockError('');
    setQuantity(item.cart_key, quantity);
  }

  function emptyCart() {
    if (window.confirm('¿Vaciar el carrito? Se quitarán todos los productos.')) { setStockError(''); clearCart(); }
  }
  const [recommendations, setRecommendations] = useState([]);

  useEffect(() => {
    getArticulos().then((articles) => {
      const inCart = new Set(items.map((item) => Number(item.id_articulo)));
      setRecommendations(articles.filter((article) => Number(article.unidades_disponibles) > 0 && !inCart.has(Number(article.id_articulo))).slice(0, 4));
    }).catch(() => setRecommendations([]));
  }, [items.map((item) => item.id_articulo).join(',')]);

  const recommendationSection = recommendations.length > 0 && <section className="cart-recommendations"><div className="cart-recommendations-heading"><div><p className="eyebrow purple">PARA TU PRÓXIMA RUTA</p><h2>Te puede interesar</h2></div><div className="recommendation-arrows" aria-hidden="true"><span>←</span><span>→</span></div></div><div className="cart-recommendation-grid">{recommendations.map((article) => <RecommendationCard key={article.id_articulo} article={article} onAdd={addItem} />)}</div></section>;

  if (!items.length) return <main className="page-width empty-cart-page"><div className="empty-cart"><div className="empty-icon"><ShoppingBag size={28} /></div><p className="eyebrow purple">TU CARRITO</p><h1 id="empty-cart-message">Tu carrito de compras está vacío</h1><p>Aún no has agregado productos. Explora el catálogo y encuentra la indicada.</p><Link className="button button-primary" to="/bicicletas">Explorar bicicletas <ArrowRight size={17} /></Link><button type="button" className="button button-primary" disabled aria-describedby="empty-cart-message">Proceder al pago <ArrowRight size={17} /></button></div>{recommendationSection}</main>;

  return <main className="page-width cart-page">
    <div className="breadcrumbs"><Link to="/">Inicio</Link><span>/</span><span>Carrito</span></div>
    <section className="cart-main-card">
      <div className="cart-main-heading"><div><p className="eyebrow purple">COMPRA SEGURA</p><h1>Tu carrito</h1></div><Link to="/bicicletas">Seguir comprando <ArrowRight size={14} /></Link></div>
      <div className="cart-layout">
        <section className="cart-items" aria-label="Productos en el carrito">
          <div className="cart-table-head"><span>PRODUCTO</span><span>CANTIDAD</span><span>TOTAL</span></div>
          {stockError && <p className="stock-limit-error" role="alert">{stockError}</p>}
          {items.map((item, index) => {
            const otherQuantity = items.filter((other) => Number(other.id_articulo) === Number(item.id_articulo) && other.cart_key !== item.cart_key).reduce((sum, other) => sum + Number(other.cantidad), 0);
            const maxForLine = Math.max(0, Number(item.unidades_disponibles || 0) - otherQuantity);
            const remainingStock = availableStockForArticle(item, items);
            return <article className="cart-item" key={item.cart_key}>
              <Link to={`/articulo/${item.id_articulo}`} className="cart-item-image"><img src={imageForArticle(item, index)} alt={item.nombre} /></Link>
              <div className="cart-item-copy"><Link to={`/articulo/${item.id_articulo}`}><h2>{item.nombre}</h2></Link><div className="cart-variant-info">{item.color_seleccionado && <span>Color: <b>{item.color_seleccionado}</b></span>}{item.talla_seleccionada && <span>Talla: <b>{item.talla_seleccionada}</b></span>}</div><small>{formatCOP(discountedPrice(item))} por unidad{hasDiscount(item) ? ` · antes ${formatCOP(item.precio)} (-${Number(item.descuento_porcentaje)}%)` : ''}</small><span className="cart-available">{remainingStock > 0 ? `${remainingStock} unidades disponibles` : 'Agotado'}</span></div>
              <div className="quantity-control"><button onClick={() => requestQuantity(item, item.cantidad - 1, maxForLine)} aria-label={`Disminuir cantidad de ${item.nombre}`}><Minus size={14} /></button><span>{item.cantidad}</span><button aria-disabled={item.cantidad >= maxForLine} onClick={() => requestQuantity(item, item.cantidad + 1, maxForLine)} aria-label={`Aumentar cantidad de ${item.nombre}`}><Plus size={14} /></button></div>
              <div className="cart-item-total"><strong>{formatCOP(discountedPrice(item) * Number(item.cantidad))}</strong><button onClick={() => { setStockError(''); removeItem(item.cart_key); }} aria-label={`Quitar ${item.nombre}${item.color_seleccionado ? ` color ${item.color_seleccionado}` : ''}${item.talla_seleccionada ? ` talla ${item.talla_seleccionada}` : ''}`}><Trash2 size={16} /></button></div>
            </article>;
          })}
          <div className="cart-footer-actions"><Link className="continue-shopping" to="/bicicletas">← Seguir comprando</Link><button type="button" className="clear-cart" onClick={emptyCart}><Trash2 size={14} /> Vaciar carrito</button></div>
        </section>
        <aside className="cart-summary">
          <h2>Resumen del pedido</h2>
          <div><span>Subtotal</span><b>{formatCOP(total)}</b></div>
          <div><span>Envío</span><b>{formatCOP(SHIPPING_COST)}</b></div>
          <div className="summary-total"><span>Total a pagar</span><b>{formatCOP(total + SHIPPING_COST)}</b></div>
          <p>El envío tiene un costo fijo por pedido. El pago es una demostración: no se cobra dinero real.</p>
          <Link to="/checkout" className="button button-primary button-wide">Proceder al pago <ArrowRight size={17} /></Link>
          <div className="cart-safe-note">◈ Pedido protegido · existencias verificadas al confirmar</div>
        </aside>
      </div>
    </section>
    {recommendationSection}
  </main>;
}
