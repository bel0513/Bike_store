import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Bike, Check, MessageCircle, Minus, PackageCheck, Plus, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { addComentario, getArticulo, getArticulos, getComentarios } from '../services/articulos.service';
import { categoryLabel, formatCOP, imagesForArticle, variantOptions } from '../utils/catalog';
import { discountedPrice, hasDiscount } from '../utils/pricing';
import ProductGallery from '../components/ProductGallery';
import { useCart } from '../context/CartContext';
import { availableStockForArticle, STOCK_UNAVAILABLE_MESSAGE } from '../utils/cart';
import { useAuth } from '../hooks/useAuth';
import ProductCard from '../components/ProductCard';

const DEMO_BIKE_NAMES = new Set(['Giant Talon 2 2026', 'Specialized Allez E5', 'Trek FX 2 Disc City', 'Scott Aspect 940']);
const SWATCHES = {
  'negro mate': '#25242a', negro: '#25242a', 'gris grafito': '#64646a', gris: '#92949a', 'azul oscuro': '#263d71', azul: '#2764a6', rojo: '#c32c39', blanco: '#f7f7f7', 'verde oliva': '#68734b'
};

function colorSwatch(color) {
  return SWATCHES[color.trim().toLocaleLowerCase('es')] || '#9a91b9';
}

function BikeRating({ value, onChange = null }) {
  return <div className={`bike-rating${onChange ? ' selectable' : ''}`} aria-label={`Calificación: ${value} de 5 bicicletas`}>
    {[1, 2, 3, 4, 5].map((rating) => {
      const icon = <Bike size={onChange ? 24 : 18} aria-hidden="true" />;
      return onChange
        ? <button key={rating} type="button" className={rating <= value ? 'selected' : ''} onClick={() => onChange(rating)} aria-label={`${rating} ${rating === 1 ? 'bicicleta' : 'bicicletas'}`} aria-pressed={rating === value}>{icon}</button>
        : <span key={rating} className={rating <= value ? 'selected' : ''}>{icon}</span>;
    })}
  </div>;
}

export default function ProductPage() {
  const { id } = useParams();
  const [article, setArticle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stockError, setStockError] = useState('');
  const [added, setAdded] = useState(false);
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [allArticles, setAllArticles] = useState([]);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [commentRating, setCommentRating] = useState(0);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentError, setCommentError] = useState('');
  const [commentNotice, setCommentNotice] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [relatedError, setRelatedError] = useState('');
  const { addItem, items } = useCart();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setLoading(true); setArticle(null); setError(''); setStockError(''); setSelectedColor(''); setSelectedSize(''); setQuantity('1');
    getArticulo(id).then((product) => {
      setArticle(product);
      const options = variantOptions(product);
      setSelectedColor(options.colors[0] || '');
      setSelectedSize(options.sizes.find((size) => size.toLocaleLowerCase('es') === String(product.talla || '').toLocaleLowerCase('es')) || options.sizes[0] || '');
    }).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    let active = true;
    setCommentsLoading(true); setCommentError('');
    getComentarios(id)
      .then((data) => { if (active) setComments(data); })
      .catch((err) => { if (active) setCommentError(err.message); })
      .finally(() => { if (active) setCommentsLoading(false); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    let active = true;
    setRelatedError('');
    getArticulos()
      .then((data) => { if (active) setAllArticles(data); })
      .catch((err) => { if (active) setRelatedError(err.message); });
    return () => { active = false; };
  }, []);

  const remainingStock = availableStockForArticle(article, items);
  useEffect(() => {
    if (article) {
      setQuantity((current) => {
        const parsed = Number(current);
        const safeQuantity = Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
        return String(Math.min(safeQuantity, Math.max(1, remainingStock)));
      });
    }
  }, [article, remainingStock]);
  const relatedArticles = useMemo(() => {
    if (!article) return [];
    const others = allArticles.filter((item) => String(item.id_articulo) !== String(article.id_articulo));
    const sameCategory = others.filter((item) => item.categoria === article.categoria);
    const differentCategory = others.filter((item) => item.categoria !== article.categoria);
    return [...sameCategory, ...differentCategory].slice(0, 4);
  }, [allArticles, article]);

  if (loading) return <main className="page-width loading-page">Cargando producto…</main>;
  if (error || !article) return <main className="page-width not-found"><p className="eyebrow purple">PRODUCTO</p><h1>No encontramos este artículo</h1><p>{error}</p><Link to="/bicicletas">Volver al catálogo</Link></main>;

  const { colors, sizes } = variantOptions(article);
  const available = remainingStock > 0;
  const requestedQuantity = Number(quantity);
  const quantityIsValid = Number.isInteger(requestedQuantity) && requestedQuantity >= 1 && requestedQuantity <= remainingStock;
  const maxQuantityLength = String(Math.max(1, remainingStock)).length;
  const demoProduct = DEMO_BIKE_NAMES.has(article.nombre);
  const optionsReady = (!colors.length || Boolean(selectedColor)) && (!sizes.length || Boolean(selectedSize));

  function addAndShowCart() {
    if (!optionsReady) return;
    if (!available || requestedQuantity > remainingStock) { setStockError(STOCK_UNAVAILABLE_MESSAGE); return; }
    if (!Number.isInteger(requestedQuantity) || requestedQuantity < 1) { setStockError('Ingresa un número entero mayor que 0.'); return; }
    setStockError('');
    addItem(article, { color_seleccionado: selectedColor, talla_seleccionada: selectedSize }, requestedQuantity);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2400);
  }

  function increaseQuantity() {
    const currentQuantity = Number(quantity) || 0;
    if (currentQuantity >= remainingStock) { setStockError(STOCK_UNAVAILABLE_MESSAGE); return; }
    setStockError('');
    setQuantity(String(Math.min(remainingStock, currentQuantity + 1)));
  }

  function changeQuantity(event) {
    const rawValue = event.target.value;
    const rawDigits = rawValue.replace(/\D/g, '');
    const value = rawDigits.slice(0, maxQuantityLength);
    if (rawDigits !== rawValue) {
      setQuantity(value);
      setStockError('Ingresa solo números enteros.');
      return;
    }
    if (rawDigits.length > maxQuantityLength) {
      setQuantity(value);
      setStockError(STOCK_UNAVAILABLE_MESSAGE);
      return;
    }

    setQuantity(value);
    if (!value) { setStockError(''); return; }

    const requestedQuantity = Number(value);
    if (!Number.isInteger(requestedQuantity) || requestedQuantity < 1) {
      setStockError('Ingresa un número entero mayor que 0.');
    } else if (requestedQuantity > remainingStock) {
      setStockError(STOCK_UNAVAILABLE_MESSAGE);
    } else {
      setStockError('');
    }
  }

  function validateQuantityOnBlur() {
    const normalizedQuantity = quantity.replace(/^0+(?=\d)/, '');
    if (normalizedQuantity !== quantity) setQuantity(normalizedQuantity);
    if (!normalizedQuantity) { setStockError('Ingresa un número entero mayor que 0.'); return; }
    const parsedQuantity = Number(normalizedQuantity);
    if (parsedQuantity > remainingStock) { setStockError(STOCK_UNAVAILABLE_MESSAGE); return; }
    if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1) { setStockError('Ingresa un número entero mayor que 0.'); return; }
    setStockError('');
  }

  async function submitComment(event) {
    event.preventDefault();
    setCommentError(''); setCommentNotice('');
    const text = commentText.trim();
    if (!text) { setCommentError('Escribe un comentario antes de enviarlo.'); return; }
    if (text.length > 1000) { setCommentError('El comentario no puede superar 1000 caracteres.'); return; }
    if (!Number.isInteger(commentRating) || commentRating < 1 || commentRating > 5) { setCommentError('Selecciona una calificación de 1 a 5 bicicletas.'); return; }
    setSubmittingComment(true);
    try {
      const created = await addComentario(article.id_articulo, text, commentRating);
      setComments((items) => [created, ...items]);
      setCommentText('');
      setCommentRating(0);
      setCommentNotice('Tu comentario fue publicado.');
    } catch (err) {
      setCommentError(err.message);
    } finally {
      setSubmittingComment(false);
    }
  }

  return <main className="page-width product-detail-page">
    <div className="breadcrumbs"><Link to="/">Inicio</Link><span>/</span><Link to={`/categoria/${encodeURIComponent(article.categoria)}`}>{categoryLabel(article.categoria)}</Link><span>/</span><span>{article.nombre}</span></div>
    <div className="product-detail">
      <div className="detail-image-wrap"><ProductGallery images={imagesForArticle(article)} alt={article.nombre} category={categoryLabel(article.categoria)} /></div>
      <div className="detail-copy">
        <p className="eyebrow purple">{article.marca || 'BIKEGO'} · LISTA PARA RODAR</p>
        <h1>{article.nombre}</h1>
        {article.marca && <div className="detail-meta"><span>Marca: <b>{article.marca}</b></span></div>}
        <div className="detail-stock"><span className={available ? 'stock-dot' : 'stock-dot out'} />{available ? `${remainingStock} unidades disponibles` : 'Agotado'}</div>
        <div className="detail-price">{hasDiscount(article) && <del>{formatCOP(article.precio)}</del>}<strong>{formatCOP(discountedPrice(article))}</strong>{hasDiscount(article) && <span className="discount-label">-{Number(article.descuento_porcentaje)}%</span>}</div>
        {demoProduct && <p className="demo-price-note">Precio y opciones de muestra editables; verifica los datos antes de publicar.</p>}
        <p className="detail-description">{article.descripcion || 'Un artículo elegido para acompañarte y hacer más cómoda tu próxima salida en bicicleta.'}</p>

        {colors.length > 0 && <fieldset className="variant-fieldset"><legend>Color <b>{selectedColor}</b></legend><div className="color-options">{colors.map((color) => <button key={color} type="button" className={`color-option ${selectedColor === color ? 'selected' : ''}`} onClick={() => setSelectedColor(color)} aria-label={`Seleccionar color ${color}`} aria-pressed={selectedColor === color} title={color}><span style={{ backgroundColor: colorSwatch(color) }} />{selectedColor === color && <small>{color}</small>}</button>)}</div></fieldset>}
        {sizes.length > 0 && <fieldset className="variant-fieldset size-fieldset"><legend>Selecciona tu talla <b>{selectedSize}</b></legend><div className="product-size-options">{sizes.map((size) => <button key={size} type="button" className={selectedSize === size ? 'selected' : ''} onClick={() => setSelectedSize(size)} aria-pressed={selectedSize === size}>{size}</button>)}</div></fieldset>}
        {(colors.length > 0 || sizes.length > 0) && <p className="variant-inventory-note">El stock se administra por artículo y se comparte entre sus opciones de color y talla.</p>}

        <div className="detail-buy-row">
          <div className="quantity-control detail-quantity">
            <button type="button" onClick={() => { setStockError(''); setQuantity(String(Math.max(1, (Number(quantity) || 1) - 1))); }} aria-label="Disminuir cantidad"><Minus size={14} /></button>
            <input type="text" inputMode="numeric" pattern="[0-9]*" maxLength={maxQuantityLength} value={quantity} onChange={changeQuantity} onBlur={validateQuantityOnBlur} disabled={!available} aria-label="Cantidad a agregar al carrito" aria-invalid={!quantityIsValid} />
            <button type="button" onClick={increaseQuantity} aria-disabled={Number(quantity) >= remainingStock} aria-label="Aumentar cantidad"><Plus size={14} /></button>
          </div>
          <button className="button button-primary detail-add-button" disabled={!available || !optionsReady || !quantityIsValid} onClick={addAndShowCart}><ShoppingBag size={18} />{!available ? 'Agotado' : added ? 'Añadida al carrito' : 'Agregar al carrito'}</button>
        </div>
        {stockError && <p className="stock-limit-error" role="alert">{stockError}</p>}
        {added && <button className="detail-cart-link" onClick={() => navigate('/carrito')}>Ver mi carrito <ArrowLeft size={14} /></button>}
        <div className="detail-perks"><p><Truck size={18} /><span><b>Envíos por coordinar</b><small>La tienda confirma costo y entrega contigo</small></span></p><p><ShieldCheck size={18} /><span><b>Compra segura</b><small>El pedido no procesa pagos con tarjeta</small></span></p><p><PackageCheck size={18} /><span><b>Existencias verificadas</b><small>El stock se comprueba al confirmar el pedido</small></span></p></div>
        <div className="detail-check"><Check size={16} />{demoProduct ? 'Producto de demostración: confirma precio, color, talla y existencias con la tienda.' : 'El precio y la disponibilidad se validan al crear el pedido; las existencias se descuentan al aprobar el pago.'}</div>
      </div>
    </div>
    <section className="product-comments" aria-labelledby="comments-title">
      <div className="section-heading product-section-heading">
        <div><p className="eyebrow purple">COMUNIDAD</p><h2 id="comments-title">Comentarios ({comments.length})</h2><p className="section-lead">Comparte tu experiencia con este artículo.</p></div>
      </div>
      {commentError && <div className="notice notice-error" role="alert">{commentError}</div>}
      {commentNotice && <div className="notice notice-success">{commentNotice}</div>}
      {isAuthenticated && user?.tipo_usuario === 'cliente'
        ? <form className="comment-form" onSubmit={submitComment}>
            <fieldset className="comment-rating-field">
              <legend>Calificación</legend>
              <BikeRating value={commentRating} onChange={setCommentRating} />
              <small>{commentRating ? `${commentRating} de 5 bicicletas` : 'Selecciona de 1 a 5 bicicletas'}</small>
            </fieldset>
            <label htmlFor="product-comment">Tu comentario</label>
            <textarea id="product-comment" value={commentText} onChange={(event) => setCommentText(event.target.value)} maxLength="1000" rows="4" placeholder="Cuéntanos qué te parece este artículo…" />
            <div className="comment-form-footer"><small>{commentText.length}/1000</small><button className="button button-primary" disabled={submittingComment || !commentText.trim() || commentRating < 1}><MessageCircle size={17} />{submittingComment ? 'Publicando…' : 'Publicar comentario'}</button></div>
          </form>
        : <div className="comment-login-callout"><MessageCircle size={20} /><p>{isAuthenticated ? 'Los comentarios están disponibles para cuentas de cliente.' : 'Inicia sesión para compartir tu comentario.'}</p>{!isAuthenticated && <Link className="button button-outline" to="/login" state={{ from: location.pathname }}>Iniciar sesión</Link>}</div>}
      {commentsLoading ? <div className="loading-line">Cargando comentarios…</div> : comments.length
        ? <div className="comment-list">{comments.map((comment) => <article className="comment-card" key={comment.id_comentario}><div className="comment-card-head"><b>{comment.nombre}</b><time dateTime={comment.fecha_creacion}>{new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(new Date(comment.fecha_creacion))}</time></div><BikeRating value={Number(comment.calificacion)} /><p>{comment.comentario}</p></article>)}</div>
        : <div className="empty-small">Aún no hay comentarios. Sé el primero en compartir tu experiencia.</div>}
    </section>

    <section className="product-recommendations" aria-labelledby="related-title">
      <div className="section-heading product-section-heading"><div><p className="eyebrow purple">DESCUBRE MÁS</p><h2 id="related-title">Te podría interesar</h2><p className="section-lead">Otros artículos que podrían combinar con tu elección.</p></div></div>
      {relatedError ? <div className="notice notice-error">No fue posible cargar productos relacionados: {relatedError}</div> : relatedArticles.length
        ? <div className="product-grid">{relatedArticles.map((item, index) => <ProductCard key={item.id_articulo} article={item} index={index} />)}</div>
        : <div className="empty-small">No hay otros artículos disponibles por ahora.</div>}
    </section>
  </main>;
}
