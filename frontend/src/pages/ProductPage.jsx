import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Minus, PackageCheck, Plus, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getArticulo } from '../services/articulos.service';
import { categoryLabel, formatCOP, imagesForArticle, variantOptions } from '../utils/catalog';
import { discountedPrice, hasDiscount } from '../utils/pricing';
import ProductGallery from '../components/ProductGallery';
import { useCart } from '../context/CartContext';
import { availableStockForArticle, STOCK_UNAVAILABLE_MESSAGE } from '../utils/cart';

const DEMO_BIKE_NAMES = new Set(['Giant Talon 2 2026', 'Specialized Allez E5', 'Trek FX 2 Disc City', 'Scott Aspect 940']);
const SWATCHES = {
  'negro mate': '#25242a', negro: '#25242a', 'gris grafito': '#64646a', gris: '#92949a', 'azul oscuro': '#263d71', azul: '#2764a6', rojo: '#c32c39', blanco: '#f7f7f7', 'verde oliva': '#68734b'
};

function colorSwatch(color) {
  return SWATCHES[color.trim().toLocaleLowerCase('es')] || '#9a91b9';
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
  const [quantity, setQuantity] = useState(1);
  const { addItem, items } = useCart();
  const navigate = useNavigate();

  useEffect(() => {
    setLoading(true); setArticle(null); setError(''); setStockError(''); setSelectedColor(''); setSelectedSize(''); setQuantity(1);
    getArticulo(id).then((product) => {
      setArticle(product);
      const options = variantOptions(product);
      setSelectedColor(options.colors[0] || '');
      setSelectedSize(options.sizes.find((size) => size.toLocaleLowerCase('es') === String(product.talla || '').toLocaleLowerCase('es')) || options.sizes[0] || '');
    }).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [id]);

  const remainingStock = availableStockForArticle(article, items);
  useEffect(() => {
    if (article) setQuantity((current) => Math.min(current, Math.max(1, remainingStock)));
  }, [article, remainingStock]);

  if (loading) return <main className="page-width loading-page">Cargando producto…</main>;
  if (error || !article) return <main className="page-width not-found"><p className="eyebrow purple">PRODUCTO</p><h1>No encontramos este artículo</h1><p>{error}</p><Link to="/bicicletas">Volver al catálogo</Link></main>;

  const { colors, sizes } = variantOptions(article);
  const available = remainingStock > 0;
  const demoProduct = DEMO_BIKE_NAMES.has(article.nombre);
  const optionsReady = (!colors.length || Boolean(selectedColor)) && (!sizes.length || Boolean(selectedSize));

  function addAndShowCart() {
    if (!optionsReady) return;
    if (!available || quantity > remainingStock) { setStockError(STOCK_UNAVAILABLE_MESSAGE); return; }
    setStockError('');
    addItem(article, { color_seleccionado: selectedColor, talla_seleccionada: selectedSize }, quantity);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 2400);
  }

  function increaseQuantity() {
    if (quantity >= remainingStock) { setStockError(STOCK_UNAVAILABLE_MESSAGE); return; }
    setStockError('');
    setQuantity((current) => Math.min(remainingStock, current + 1));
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

        <div className="detail-buy-row"><div className="quantity-control detail-quantity"><button type="button" onClick={() => { setStockError(''); setQuantity((value) => Math.max(1, value - 1)); }} aria-label="Disminuir cantidad"><Minus size={14} /></button><span>{quantity}</span><button type="button" onClick={increaseQuantity} aria-disabled={quantity >= remainingStock} aria-label="Aumentar cantidad"><Plus size={14} /></button></div><button className="button button-primary detail-add-button" disabled={!available || !optionsReady} onClick={addAndShowCart}><ShoppingBag size={18} />{!available ? 'Agotado' : added ? 'Añadida al carrito' : 'Agregar al carrito'}</button></div>
        {stockError && <p className="stock-limit-error" role="alert">{stockError}</p>}
        {added && <button className="detail-cart-link" onClick={() => navigate('/carrito')}>Ver mi carrito <ArrowLeft size={14} /></button>}
        <div className="detail-perks"><p><Truck size={18} /><span><b>Envíos por coordinar</b><small>La tienda confirma costo y entrega contigo</small></span></p><p><ShieldCheck size={18} /><span><b>Compra segura</b><small>El pedido no procesa pagos con tarjeta</small></span></p><p><PackageCheck size={18} /><span><b>Existencias verificadas</b><small>El stock se comprueba al confirmar el pedido</small></span></p></div>
        <div className="detail-check"><Check size={16} />{demoProduct ? 'Producto de demostración: confirma precio, color, talla y existencias con la tienda.' : 'El precio final y la disponibilidad se confirman al crear tu pedido.'}</div>
      </div>
    </div>
  </main>;
}
