import { useState } from 'react';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, AlertTriangle } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { formatCOP, imageForArticle, needsVariantSelection } from '../utils/catalog';
import { getArticulos } from '../services/articulos.service';
import { SHIPPING_COST } from '../utils/shipping';

function ConfirmModal({ isOpen, onConfirm, onCancel, message }) {
  if (!isOpen) return null;
  return (
    <div className="modal-overlay" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <AlertTriangle size={32} className="modal-icon" />
        <h3>{message}</h3>
        <div className="modal-actions">
          <button className="button" onClick={onCancel}>Cancelar</button>
          <button className="button button-primary" onClick={onConfirm}>Sí, eliminar</button>
        </div>
      </div>
    </div>
  );
}

function RecommendationCard({ article, onAdd }) {
  const navigate = useNavigate();
  const hasOptions = needsVariantSelection(article);
  return <article className="cart-recommendation-card">
    <Link to={`/producto/${article.id_articulo}`} className="cart-recommendation-image"><img src={imageForArticle(article)} alt={article.nombre} loading="lazy" /></Link>
    <div className="cart-recommendation-info"><Link to={`/producto/${article.id_articulo}`}><h3>{article.nombre}</h3></Link><strong>{formatCOP(article.precio)}</strong><button type="button" onClick={() => hasOptions ? navigate(`/producto/${article.id_articulo}`) : onAdd(article)}>{hasOptions ? 'Elegir opciones' : 'Agregar al carrito'}</button></div>
  </article>;
}

export default function CartPage() {
  const { items, total, setQuantity, removeItem, addItem, clearCart, confirmRemove, confirmRemoveItem, cancelRemoveItem } = useCart();
  function emptyCart() {
    if (window.confirm('¿Vaciar el carrito? Se quitarán todos los productos.')) clearCart();
  }
  const [recommendations, setRecommendations] = useState([]);

  useEffect(() => {
    getArticulos().then((articles) => {
      const inCart = new Set(items.map((item) => Number(item.id_articulo)));
      setRecommendations(articles.filter((article) => Number(article.unidades_disponibles) > 0 && !inCart.has(Number(article.id_articulo))).slice(0, 4));
    }).catch(() => setRecommendations([]));
  }, [items.map((item) => item.id_articulo).join(',')]);

  const recommendationSection = recommendations.length > 0 && <section className="cart-recommendations"><div className="cart-recommendations-heading"><div><p className="eyebrow purple">PARA TU PRÓXIMA RUTA</p><h2>Te puede interesar</h2></div><div className="recommendation-arrows" aria-hidden="true"><span>←</span><span>→</span></div></div><div className="cart-recommendation-grid">{recommendations.map((article) => <RecommendationCard key={article.id_articulo} article={article} onAdd={addItem} />)}</div></section>;

  if (!items.length) return <main className="page-width empty-cart-page"><div className="empty-cart"><div className="empty-icon"><ShoppingBag size={28} /></div><p className="eyebrow purple">TU CARRITO</p><h1>Tu próxima aventura empieza con una bici.</h1><p>Aún no has agregado productos. Explora el catálogo y encuentra la indicada.</p><Link className="button button-primary" to="/bicicletas">Explorar bicicletas <ArrowRight size={17} /></Link></div>{recommendationSection}</main>;

  return <main className="page-width cart-page">
    <div className="breadcrumbs"><Link to="/">Inicio</Link><span>/</span><span>Carrito</span></div>
    <section className="cart-main-card">
      <div className="cart-main-heading"><div><p className="eyebrow purple">COMPRA SEGURA</p><h1>Tu carrito</h1></div><Link to="/bicicletas">Seguir comprando <ArrowRight size={14} /></Link></div>
      <div className="cart-layout">
        <section className="cart-items" aria-label="Productos en el carrito">
          <div className="cart-table-head"><span>PRODUCTO</span><span>CANTIDAD</span><span>TOTAL</span></div>
          {items.map((item, index) => {
            const otherQuantity = items.filter((other) => Number(other.id_articulo) === Number(item.id_articulo) && other.cart_key !== item.cart_key).reduce((sum, other) => sum + Number(other.cantidad), 0);
            const maxForLine = Math.max(0, Number(item.unidades_disponibles || 0) - otherQuantity);
            return <article className="cart-item" key={item.cart_key}>
              <Link to={`/producto/${item.id_articulo}`} className="cart-item-image"><img src={imageForArticle(item, index)} alt={item.nombre} /></Link>
              <div className="cart-item-copy"><Link to={`/producto/${item.id_articulo}`}><h2>{item.nombre}</h2></Link><div className="cart-variant-info">{item.color_seleccionado && <span>Color: <b>{item.color_seleccionado}</b></span>}{item.talla_seleccionada && <span>Talla: <b>{item.talla_seleccionada}</b></span>}</div><small>{formatCOP(item.precio)} por unidad</small><span className="cart-available">{item.unidades_disponibles} unidades disponibles (compartidas)</span></div>
              <div className="quantity-control">
                <button onClick={() => setQuantity(item.cart_key, item.cantidad - 1, confirmRemove && confirmRemove.cartKey === item.cart_key ? confirmRemoveItem : undefined)} aria-label={`Disminuir cantidad de ${item.nombre}`}><Minus size={14} /></button>
                <span>{item.cantidad}</span>
                <button disabled={item.cantidad >= maxForLine} onClick={() => setQuantity(item.cart_key, item.cantidad + 1)} aria-label={`Aumentar cantidad de ${item.nombre}`}><Plus size={14} /></button>
              </div>
              <div className="cart-item-total"><strong>{formatCOP(Number(item.precio) * Number(item.cantidad))}</strong><button onClick={() => removeItem(item.cart_key)} aria-label={`Quitar ${item.nombre}${item.color_seleccionado ? ` color ${item.color_seleccionado}` : ''}${item.talla_seleccionada ? ` talla ${item.talla_seleccionada}` : ''}`}><Trash2 size={16} /></button></div>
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
    {confirmRemove && <ConfirmModal isOpen={true} onConfirm={confirmRemoveItem} onCancel={cancelRemoveItem} message="¿Deseas eliminar este producto del carrito?" />}
    {recommendationSection}
  </main>;
}