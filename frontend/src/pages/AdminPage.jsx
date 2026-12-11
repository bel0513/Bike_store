import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ClipboardList, Eye, EyeOff, LayoutDashboard, PackagePlus, Pencil, Plus, RefreshCw, Save, Search, Trash2, Users, X } from 'lucide-react';
import { cancelPedido, confirmPayment, getPedidos } from '../services/pedidos.service';
import { addArticuloImagen, addArticuloImagenUrl, createArticulo, deleteArticuloImagenById, getArticuloAdmin, getArticulosAdmin, setArticuloEstado, updateArticulo } from '../services/articulos.service';
import AdminUsersPanel from '../components/AdminUsersPanel';
import AdminDashboardPanel from '../components/AdminDashboardPanel';
import { CATEGORIES, categoryLabel, formatCOP, imageForArticle, resolveImageUrl } from '../utils/catalog';
import { discountedPrice } from '../utils/pricing';
import { articlePriceError, MAX_ARTICLE_PRICE } from '../utils/articlePrice';
import { articleStockError } from '../utils/articleStock';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES = 8;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const emptyForm = { nombre: '', descripcion: '', categoria: 'urbana', marca: '', talla: '', colores_disponibles: '', tallas_disponibles: '', precio: '', descuento_porcentaje: 0, unidades_disponibles: 0 };
const parseImageUrls = (value) => value.split(/\r?\n/).map((url) => url.trim()).filter(Boolean);

export default function AdminPage() {
  const [tab, setTab] = useState('articulos');
  const [articles, setArticles] = useState([]);
  const [articleQuery, setArticleQuery] = useState('');
  const [articleCategory, setArticleCategory] = useState('todas');
  const [articleStatus, setArticleStatus] = useState('todos');
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [paymentId, setPaymentId] = useState(null);
  const [payment, setPayment] = useState({ metodo_pago: 'transferencia', referencia_transaccion: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [imageFiles, setImageFiles] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [imageUrls, setImageUrls] = useState('');
  const [existingImages, setExistingImages] = useState([]);
  const fileInput = useRef(null);

  async function loadArticles() { setArticles(await getArticulosAdmin()); }
  async function loadOrders() { setOrders(await getPedidos()); }
  async function loadAll() { setLoading(true); setError(''); try { await Promise.all([loadArticles(), loadOrders()]); } catch (err) { setError(err.message); } finally { setLoading(false); } }
  useEffect(() => { loadAll(); }, []);
  function setField(event) { setForm({ ...form, [event.target.name]: event.target.value }); }
  function preventNumericExponent(event) {
    if (['precio', 'unidades_disponibles'].includes(event.target.name) && ['e', 'E', '+', '-'].includes(event.key)) {
      event.preventDefault();
    }
  }
  function startEdit(article) { setEditing(article.id_articulo); setExistingImages([]); setImageUrls(''); getArticuloAdmin(article.id_articulo).then((full) => setExistingImages(full.imagenes || [])).catch(() => {}); setForm({ nombre: article.nombre, descripcion: article.descripcion || '', categoria: article.categoria || 'urbana', marca: article.marca || '', talla: article.talla || '', colores_disponibles: article.colores_disponibles || '', tallas_disponibles: article.tallas_disponibles || '', precio: article.precio, descuento_porcentaje: article.descuento_porcentaje ?? 0, unidades_disponibles: article.unidades_disponibles }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  useEffect(() => { const urls = imageFiles.map((file) => URL.createObjectURL(file)); setImagePreviews(urls); return () => urls.forEach((url) => URL.revokeObjectURL(url)); }, [imageFiles]);
  function pickImage(event) {
    const picked = Array.from(event.target.files || []);
    event.target.value = '';
    if (!picked.length) return;
    const invalid = picked.find((file) => !IMAGE_TYPES.includes(file.type));
    if (invalid) { setError('Las imágenes deben ser JPG, PNG, WebP o GIF.'); return; }
    const big = picked.find((file) => file.size > MAX_IMAGE_BYTES);
    if (big) { setError(`"${big.name}" supera los 5 MB.`); return; }
    if (existingImages.length + imageFiles.length + parseImageUrls(imageUrls).length + picked.length > MAX_IMAGES) { setError(`Máximo ${MAX_IMAGES} imágenes por artículo.`); return; }
    setError(''); setImageFiles((files) => [...files, ...picked]);
  }
  function dropNewImage(index) { setImageFiles((files) => files.filter((_, i) => i !== index)); }
  function clearImageInput() { setImageFiles([]); if (fileInput.current) fileInput.current.value = ''; }
  async function removeExistingImage(imageId) {
    if (!editing) return;
    if (existingImages.length + imageFiles.length + parseImageUrls(imageUrls).length <= 1) { setError('El artículo debe conservar al menos una imagen. Agrega otra antes de quitar esta.'); return; }
    try { const updated = await deleteArticuloImagenById(editing, imageId); setExistingImages(updated.imagenes || []); await loadArticles(); setNotice('Imagen eliminada.'); setError(''); }
    catch (err) { setError(err.message); }
  }
  const editingArticle = editing ? articles.find((item) => item.id_articulo === editing) : null;
  const inventoryQuery = articleQuery.trim().toLocaleLowerCase('es');
  const filteredArticles = articles.map((article, index) => ({ article, index })).filter(({ article }) => {
    const searchable = [article.nombre, article.descripcion, article.marca, categoryLabel(article.categoria), article.id_articulo]
      .map((value) => String(value || '').toLocaleLowerCase('es'));
    const matchesQuery = !inventoryQuery || searchable.some((value) => value.includes(inventoryQuery));
    const matchesCategory = articleCategory === 'todas' || article.categoria === articleCategory;
    const status = Number(article.activo) === 1 ? 'activo' : 'inactivo';
    const matchesStatus = articleStatus === 'todos' || status === articleStatus;
    return matchesQuery && matchesCategory && matchesStatus;
  });
  function clearArticleFilters() {
    setArticleQuery('');
    setArticleCategory('todas');
    setArticleStatus('todos');
  }
  function clearForm() { setForm(emptyForm); setEditing(null); setExistingImages([]); setImageUrls(''); clearImageInput(); }
  async function saveArticle(event) {
    event.preventDefault(); setError(''); setNotice('');
    const priceError = articlePriceError(form.precio);
    const discountNumber = Number(form.descuento_porcentaje);
    const stockError = articleStockError(form.unidades_disponibles);
    const urls = parseImageUrls(imageUrls);
    const invalidUrl = urls.find((url) => {
      try {
        const parsed = new URL(url);
        return !['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password;
      } catch {
        return true;
      }
    });
    const formError = !form.nombre.trim() ? 'El nombre es obligatorio.'
      : !form.categoria ? 'La categoría es obligatoria.'
      : priceError ? priceError
      : String(form.descuento_porcentaje).trim() === '' || !Number.isFinite(discountNumber) || discountNumber < 0 || discountNumber > 100 || !/^\d+(?:\.\d{1,2})?$/.test(String(form.descuento_porcentaje)) ? 'El descuento debe ser un porcentaje entre 0 y 100, con hasta dos decimales.'
      : stockError ? stockError
      : invalidUrl ? 'Todas las URLs deben ser válidas y usar HTTP o HTTPS.'
      : existingImages.length + imageFiles.length + urls.length > MAX_IMAGES ? `Máximo ${MAX_IMAGES} imágenes por artículo.`
      : existingImages.length + imageFiles.length + urls.length < 1 ? 'Agrega al menos una imagen del artículo.'
      : '';
    if (formError) { setError(formError); return; }
    setSaving(true);
    const payload = { ...form, marca: form.marca.trim() || null, talla: form.talla.trim() || null, colores_disponibles: form.colores_disponibles.trim() || null, tallas_disponibles: form.tallas_disponibles.trim() || null, precio: String(form.precio), descuento_porcentaje: String(form.descuento_porcentaje), unidades_disponibles: Number(form.unidades_disponibles) };
    let saved = false;
    try {
      const article = editing ? await updateArticulo(editing, payload) : await createArticulo(payload);
      saved = true;
      for (const file of imageFiles) await addArticuloImagen(article.id_articulo, file);
      for (const url of urls) await addArticuloImagenUrl(article.id_articulo, url);
      clearForm(); await loadArticles(); setNotice(editing ? 'Artículo actualizado.' : 'Artículo creado.');
    }
    catch (err) {
      if (saved) { clearForm(); await loadArticles().catch(() => {}); setError(`El artículo se guardó, pero alguna imagen no se pudo subir: ${err.message}. Edítalo para intentarlo de nuevo.`); }
      else setError(err.message);
    }
    finally { setSaving(false); }
  }
  async function toggleArticleStatus(article) {
    const isActive = Number(article.activo) === 1;
    const question = isActive
      ? `¿Inactivar “${article.nombre}”? Dejará de mostrarse en la tienda, pero sus datos y el historial de pedidos se conservan.`
      : `¿Activar “${article.nombre}”? Volverá a mostrarse en la tienda.`;
    if (!window.confirm(question)) return;
    try { await setArticuloEstado(article.id_articulo, !isActive); await loadArticles(); setNotice(isActive ? 'Artículo inactivado: se ocultó de la tienda y se conservó el historial.' : 'Artículo activado: ya se muestra en la tienda.'); setError(''); }
    catch (err) { setError(err.message); }
  }
  async function cancelOrder(order) {
    if (!window.confirm(`¿Cancelar el pedido ${order.numero_orden}? Se devolverán las existencias solo si ya se habían descontado.`)) return;
    try { const result = await cancelPedido(order.id_pedido); await loadOrders(); setNotice(result.stock_restaurado ? 'Pedido cancelado y existencias restauradas.' : 'Pedido cancelado sin modificar las existencias.'); setError(''); }
    catch (err) { setError(err.message); }
  }
  async function savePayment(event) {
    event.preventDefault(); const order = orders.find((item) => Number(item.id_pedido) === Number(paymentId));
    if (!order) return;
    setSaving(true); setError('');
    try { await confirmPayment(order.id_pedido, { importe: String(order.total), ...payment }); setPaymentId(null); await loadOrders(); setNotice('Pago registrado y pedido marcado como pagado.'); }
    catch (err) { setError(err.message); }
    finally { setSaving(false); }
  }

  return <main className="page-width admin-page" onKeyDown={preventNumericExponent}><div className="page-title"><div><p className="eyebrow purple">BIKEGO · ADMINISTRACIÓN</p><h1>Panel de tienda</h1><p className="section-lead">Gestiona el catálogo, revisa pedidos y administra las cuentas de usuario.</p></div><button className="button button-outline" onClick={loadAll} disabled={loading}><RefreshCw size={16} /> Actualizar</button></div>
    <div className="admin-tabs"><button className={tab === 'articulos' ? 'active' : ''} onClick={() => setTab('articulos')}><PackagePlus size={17} /> Artículos <span>{articles.length}</span></button><button className={tab === 'pedidos' ? 'active' : ''} onClick={() => setTab('pedidos')}><ClipboardList size={17} /> Pedidos <span>{orders.length}</span></button><button className={tab === 'usuarios' ? 'active' : ''} onClick={() => setTab('usuarios')}><Users size={17} /> Usuarios</button><button className={tab === 'dashboard' ? 'active' : ''} onClick={() => setTab('dashboard')}><LayoutDashboard size={17} /> Dashboard</button></div>
    {error && <div className="notice notice-error"><AlertCircle size={17} />{error}</div>}{notice && <div className="notice notice-success">{notice}</div>}
    {loading ? <div className="loading-line">Cargando información…</div> : tab === 'articulos' ? <div key="articulos" className="admin-content tab-panel"><section className="admin-editor"><div className="admin-panel-heading"><div><p className="eyebrow purple">CATÁLOGO</p><h2>{editing ? 'Editar artículo' : 'Añadir artículo'}</h2></div>{editing && <button className="icon-button" onClick={clearForm} aria-label="Cancelar edición"><X size={18} /></button>}</div><form className="admin-form" onSubmit={saveArticle} noValidate><label>Nombre<input name="nombre" value={form.nombre} onChange={setField} maxLength="150" required /></label><label>Categoría<select name="categoria" value={form.categoria} onChange={setField}>{CATEGORIES.map((category) => <option key={category.slug} value={category.slug}>{category.label}</option>)}</select></label><div className="form-row"><label>Marca<input name="marca" value={form.marca} onChange={setField} maxLength="100" placeholder="Ej. Giant" /></label><label>Talla del catálogo<input name="talla" value={form.talla} onChange={setField} maxLength="20" placeholder="Ej. M" /></label></div><label>Colores seleccionables<input name="colores_disponibles" value={form.colores_disponibles} onChange={setField} maxLength="2000" placeholder="Ej. Negro mate, Azul" /></label><label>Tallas seleccionables<input name="tallas_disponibles" value={form.tallas_disponibles} onChange={setField} maxLength="2000" placeholder="Ej. S, M, L, XL" /></label><p className="fine-print variant-admin-note">Los artículos nuevos quedan activos y visibles en la tienda. Escribe opciones separadas por coma. Las opciones demo son editables; las unidades disponibles son el stock total compartido entre variantes. La talla histórica se conserva y el filtro también considera estas opciones.</p><label>Imágenes del artículo (obligatoria, hasta 8)<input ref={fileInput} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" onChange={pickImage} /></label><label>URLs de imagenes (una por linea)<textarea value={imageUrls} onChange={(event) => setImageUrls(event.target.value)} rows="3" placeholder="https://ejemplo.com/bicicleta.jpg" /></label>{(existingImages.length > 0 || imagePreviews.length > 0) && <div className="admin-image-preview"><div className="admin-gallery">{existingImages.map((image, index) => <figure key={image.id_imagen}><img src={resolveImageUrl(image.ruta)} alt="" /><figcaption>{index === 0 ? 'Principal' : index + 1}</figcaption><button type="button" onClick={() => removeExistingImage(image.id_imagen)} aria-label="Quitar imagen"><X size={13} /></button></figure>)}{imagePreviews.map((url, index) => <figure key={url}><img src={url} alt="" /><figcaption>Nueva</figcaption><button type="button" onClick={() => dropNewImage(index)} aria-label="Quitar selección"><X size={13} /></button></figure>)}</div></div>}<p className="fine-print">JPG, PNG, WebP o GIF, máximo 5 MB cada una. La primera es la principal; en la tienda el cliente podrá cambiar entre ellas y acercarlas con el mouse. Todo artículo necesita al menos una imagen.</p><label>Descripción<textarea name="descripcion" value={form.descripcion} onChange={setField} rows="4" maxLength="10000" /></label><div className="form-row"><label>Precio base (COP)<input name="precio" type="number" min="1" max={MAX_ARTICLE_PRICE} step="0.01" value={form.precio} onChange={setField} required /><small>Máximo $99.999.999,99 COP.</small></label><label>Descuento (%)<input name="descuento_porcentaje" type="number" min="0" max="100" step="0.01" value={form.descuento_porcentaje} onChange={setField} required /><small>Usa 0 si no tiene descuento.</small></label></div><label>Unidades disponibles<input name="unidades_disponibles" type="number" min="0" step="1" value={form.unidades_disponibles} onChange={setField} required /></label><button className="button button-primary button-wide" disabled={saving}>{editing ? <Save size={16} /> : <Plus size={16} />}{saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear artículo'}</button></form></section>
      <section className="admin-list"><div className="admin-panel-heading"><div><p className="eyebrow purple">INVENTARIO</p><h2>{filteredArticles.length} de {articles.length} artículos · {articles.filter((item) => Number(item.activo) === 1).length} activos</h2></div></div><div className="admin-inventory-tools"><label className="admin-search"><Search size={15} /><input type="search" value={articleQuery} onChange={(event) => setArticleQuery(event.target.value)} placeholder="Buscar por nombre, marca o ID" aria-label="Buscar artículos del inventario" /></label><label className="admin-user-filter">Categoría<select value={articleCategory} onChange={(event) => setArticleCategory(event.target.value)} aria-label="Filtrar artículos por categoría"><option value="todas">Todas</option>{CATEGORIES.map((category) => <option key={category.slug} value={category.slug}>{category.label}</option>)}</select></label><label className="admin-user-filter">Estado<select value={articleStatus} onChange={(event) => setArticleStatus(event.target.value)} aria-label="Filtrar artículos por estado"><option value="todos">Todos</option><option value="activo">Activo</option><option value="inactivo">Inactivo</option></select></label></div>{articles.length ? filteredArticles.length ? <div className="admin-article-list">{filteredArticles.map(({ article, index }) => <article className={`admin-article${Number(article.activo) === 1 ? '' : ' is-inactive'}`} key={article.id_articulo}><img src={imageForArticle(article, index)} alt="" /><div className="admin-article-copy"><b>{article.nombre}</b><span className="admin-badges"><span className={`status-pill ${Number(article.activo) === 1 ? 'status-activo' : 'status-inactivo'}`}>{Number(article.activo) === 1 ? 'Activo' : 'Inactivo'}</span>{Number(article.unidades_disponibles) === 0 && <span className="status-pill status-agotado">Agotado</span>}</span><small>{categoryLabel(article.categoria)}{article.marca ? ` · ${article.marca}` : ''}{article.talla ? ` · talla de catálogo ${article.talla}` : ''} · {article.unidades_disponibles} disponibles</small>{(article.colores_disponibles || article.tallas_disponibles) && <small>Opciones: {[article.colores_disponibles && `colores ${article.colores_disponibles}`, article.tallas_disponibles && `tallas ${article.tallas_disponibles}`].filter(Boolean).join(' · ')}</small>}<strong>{formatCOP(discountedPrice(article))}</strong>{Number(article.descuento_porcentaje) > 0 && <small>{Number(article.descuento_porcentaje)}% de descuento · antes {formatCOP(article.precio)}</small>}</div><div className="admin-item-actions"><button className="icon-button" onClick={() => startEdit(article)} aria-label={`Editar ${article.nombre}`}><Pencil size={16} /></button><button className={`icon-button${Number(article.activo) === 1 ? ' danger' : ''}`} onClick={() => toggleArticleStatus(article)} aria-label={`${Number(article.activo) === 1 ? 'Inactivar' : 'Activar'} ${article.nombre}`} title={Number(article.activo) === 1 ? 'Inactivar' : 'Activar'}>{Number(article.activo) === 1 ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></article>)}</div> : <div className="empty-small">Ningún artículo coincide con la búsqueda o los filtros. <button type="button" className="button button-outline" onClick={clearArticleFilters}>Limpiar filtros</button></div> : <div className="empty-small">Aún no hay artículos. Crea el primero.</div>}</section></div> : tab === 'usuarios' ? <AdminUsersPanel key="usuarios" /> : tab === 'dashboard' ? <AdminDashboardPanel key="dashboard" /> : <section className="admin-orders"><div className="payment-warning"><AlertCircle size={18} /><p><b>Registro de pagos:</b> úsalo únicamente después de verificar el pago por un medio externo. BikeGo no procesa pagos con tarjeta.</p></div>{orders.length ? orders.map((order) => <article className="admin-order-card" key={order.id_pedido}><div className="order-card-head"><div><small>{order.numero_orden}</small><h2>{order.ciudad_envio}, {order.departamento_envio}</h2></div><span className={`status-pill status-${order.estado}`}>{order.estado}</span></div><div className="order-card-details"><span>Cliente # {order.id_cliente}</span><b>{formatCOP(order.total)}</b></div>{paymentId === order.id_pedido && <form className="payment-form" onSubmit={savePayment}><label>Método<select value={payment.metodo_pago} onChange={(e) => setPayment({ ...payment, metodo_pago: e.target.value })}><option value="transferencia">Transferencia</option><option value="efectivo">Efectivo</option><option value="otro">Otro método verificado</option></select></label><label>Referencia (opcional)<input value={payment.referencia_transaccion} onChange={(e) => setPayment({ ...payment, referencia_transaccion: e.target.value })} maxLength="150" /></label><button className="button button-primary" disabled={saving}>{saving ? 'Registrando…' : 'Confirmar pago verificado'}</button><button type="button" className="button button-outline" onClick={() => setPaymentId(null)}>Volver</button></form>}{order.estado === 'pendiente' && paymentId !== order.id_pedido && <div className="admin-order-actions"><button className="button button-outline" onClick={() => setPaymentId(order.id_pedido)}>Registrar pago verificado</button><button className="text-danger" onClick={() => cancelOrder(order)}><Trash2 size={15} /> Cancelar pedido</button></div>}</article>) : <div className="empty-small">No hay pedidos registrados.</div>}</section>}
  </main>;
}
