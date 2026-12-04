import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ClipboardList, Eye, EyeOff, PackagePlus, Pencil, Plus, RefreshCw, Save, Trash2, Users, X } from 'lucide-react';
import { cancelPedido, confirmPayment, getPedidos } from '../services/pedidos.service';
import { getDashboard, exportReport } from '../services/admin.service';
import { addArticuloImagen, createArticulo, deleteArticuloImagenById, getArticuloAdmin, getArticulosAdmin, setArticuloEstado, updateArticulo } from '../services/articulos.service';
import { SERVER_URL } from '../config/env';
import AdminUsersPanel from '../components/AdminUsersPanel';
import { CATEGORIES, categoryLabel, formatCOP, imageForArticle } from '../utils/catalog';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES = 8;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const emptyForm = { nombre: '', descripcion: '', categoria: 'urbana', marca: '', talla: '', colores_disponibles: '', tallas_disponibles: '', precio: '', unidades_disponibles: 0 };

export default function AdminPage() {
  const [tab, setTab] = useState('articulos');
  const [dashboardData, setDashboardData] = useState(null);
  const [dateRange, setDateRange] = useState({ fecha_inicio: '', fecha_fin: '' });
  const [reportConfig, setReportConfig] = useState({ tipo: 'ventas', formato: 'pdf' });
  const [articles, setArticles] = useState([]);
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
  const [existingImages, setExistingImages] = useState([]);
  const fileInput = useRef(null);

  async function loadArticles() { setArticles(await getArticulosAdmin()); }
  async function loadOrders() { setOrders(await getPedidos()); }
  async function loadAll() { setLoading(true); setError(''); try { await Promise.all([loadArticles(), loadOrders()]); } catch (err) { setError(err.message); } finally { setLoading(false); } }
  useEffect(() => { loadAll(); }, []);
  function setField(event) { setForm({ ...form, [event.target.name]: event.target.value }); }
  function startEdit(article) { setEditing(article.id_articulo); setExistingImages([]); getArticuloAdmin(article.id_articulo).then((full) => setExistingImages(full.imagenes || [])).catch(() => {}); setForm({ nombre: article.nombre, descripcion: article.descripcion || '', categoria: article.categoria || 'urbana', marca: article.marca || '', talla: article.talla || '', colores_disponibles: article.colores_disponibles || '', tallas_disponibles: article.tallas_disponibles || '', precio: article.precio, unidades_disponibles: article.unidades_disponibles }); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  useEffect(() => { const urls = imageFiles.map((file) => URL.createObjectURL(file)); setImagePreviews(urls); return () => urls.forEach((url) => URL.revokeObjectURL(url)); }, [imageFiles]);
  function pickImage(event) {
    const picked = Array.from(event.target.files || []);
    event.target.value = '';
    if (!picked.length) return;
    const invalid = picked.find((file) => !IMAGE_TYPES.includes(file.type));
    if (invalid) { setError('Las imágenes deben ser JPG, PNG, WebP o GIF.'); return; }
    const big = picked.find((file) => file.size > MAX_IMAGE_BYTES);
    if (big) { setError(`"${big.name}" supera los 5 MB.`); return; }
    if (existingImages.length + imageFiles.length + picked.length > MAX_IMAGES) { setError(`Máximo ${MAX_IMAGES} imágenes por artículo.`); return; }
    setError(''); setImageFiles((files) => [...files, ...picked]);
  }
  function dropNewImage(index) { setImageFiles((files) => files.filter((_, i) => i !== index)); }
  function clearImageInput() { setImageFiles([]); if (fileInput.current) fileInput.current.value = ''; }
  async function removeExistingImage(imageId) {
    if (!editing) return;
    if (existingImages.length + imageFiles.length <= 1) { setError('El artículo debe conservar al menos una imagen. Agrega otra antes de quitar esta.'); return; }
    try { const updated = await deleteArticuloImagenById(editing, imageId); setExistingImages(updated.imagenes || []); await loadArticles(); setNotice('Imagen eliminada.'); setError(''); }
    catch (err) { setError(err.message); }
  }
  const editingArticle = editing ? articles.find((item) => item.id_articulo === editing) : null;
  function clearForm() { setForm(emptyForm); setEditing(null); setExistingImages([]); clearImageInput(); }
  async function saveArticle(event) {
    event.preventDefault(); setError(''); setNotice('');
    const precioNumber = Number(form.precio);
    const stockNumber = Number(form.unidades_disponibles);
    const formError = !form.nombre.trim() ? 'El nombre es obligatorio.'
      : !form.categoria ? 'La categoría es obligatoria.'
      : String(form.precio).trim() === '' || !Number.isFinite(precioNumber) ? 'El precio es obligatorio.'
      : precioNumber <= 0 ? 'El precio debe ser mayor que 0.'
      : String(form.unidades_disponibles).trim() === '' || !Number.isFinite(stockNumber) ? 'Las unidades disponibles son obligatorias.'
      : !Number.isInteger(stockNumber) || stockNumber < 0 ? 'Las unidades disponibles deben ser un número entero igual o mayor que 0.'
      : existingImages.length + imageFiles.length < 1 ? 'Agrega al menos una imagen del artículo.'
      : '';
    if (formError) { setError(formError); return; }
    setSaving(true);
    const payload = { ...form, marca: form.marca.trim() || null, talla: form.talla.trim() || null, colores_disponibles: form.colores_disponibles.trim() || null, tallas_disponibles: form.tallas_disponibles.trim() || null, precio: String(form.precio), unidades_disponibles: Number(form.unidades_disponibles) };
    let saved = false;
    try {
      const article = editing ? await updateArticulo(editing, payload) : await createArticulo(payload);
      saved = true;
      for (const file of imageFiles) await addArticuloImagen(article.id_articulo, file);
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
    if (!window.confirm(`¿Cancelar el pedido ${order.numero_orden}? Se devolverán las existencias reservadas.`)) return;
    try { await cancelPedido(order.id_pedido); await loadOrders(); setNotice('Pedido cancelado y existencias restauradas.'); setError(''); }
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

  return <main className="page-width admin-page"><div className="page-title"><div><p className="eyebrow purple">BIKEGO · ADMINISTRACIÓN</p><h1>Panel de tienda</h1><p className="section-lead">Gestiona el catálogo, revisa pedidos y administra las cuentas de usuario.</p></div><button className="button button-outline" onClick={loadAll} disabled={loading}><RefreshCw size={16} /> Actualizar</button></div>
    <div className="admin-tabs"><button className={tab === 'dashboard' ? 'active' : ''} onClick={() => setTab('dashboard')}> <BarChart3 size={17} /> Dashboard</button><button className={tab === 'articulos' ? 'active' : ''} onClick={() => setTab('articulos')}><PackagePlus size={17} /> Artículos <span>{articles.length}</span></button><button className={tab === 'pedidos' ? 'active' : ''} onClick={() => setTab('pedidos')}><ClipboardList size={17} /> Pedidos <span>{orders.length}</span></button><button className={tab === 'usuarios' ? 'active' : ''} onClick={() => setTab('usuarios')}><Users size={17} /> Usuarios</button><button className={tab === 'reportes' ? 'active' : ''} onClick={() => setTab('reportes')}><FileText size={17} /> Informes</button></div>
    {error && <div className="notice notice-error"><AlertCircle size={17} />{error}</div>}{notice && <div className="notice notice-success">{notice}</div>}
    {loading ? <div className="loading-line">Cargando información…</div> : tab === 'dashboard' ? (
      <div key="dashboard" className="admin-content tab-panel">
        <section className="admin-panel-heading"><div><p className="eyebrow purple">KPIs</p><h2>Panel de control</h2></div>
        <div className="form-row" style={{ marginBottom: 20 }}>
          <label>Desde<input type="date" value={dateRange.fecha_inicio} onChange={(e) => setDateRange({...dateRange, fecha_inicio: e.target.value})} /></label>
          <label>Hasta<input type="date" value={dateRange.fecha_fin} onChange={(e) => setDateRange({...dateRange, fecha_fin: e.target.value})} /></label>
        </div></section>
        {dashboardData ? (
          <>
            <div className="kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 24 }}>
              <div className="kpi-card" style={{ background: 'var(--color-superficie)', border: '1px solid var(--color-borde)', borderRadius: 12, padding: 20 }}>
                <div style={{ fontSize: 12, color: 'var(--color-texto-suave)', fontWeight: 600, textTransform: 'uppercase' }}>Ingresos Totales</div>
                <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--color-primario-oscuro)' }}>{dashboardData.kpis.ingresos_totales.toLocaleString('es-CO')} COP</div>
              </div>
              <div className="kpi-card" style={{ background: 'var(--color-superficie)', border: '1px solid var(--color-borde)', borderRadius: 12, padding: 20 }}>
                <div style={{ fontSize: 12, color: 'var(--color-texto-suave)', fontWeight: 600, textTransform: 'uppercase' }}>Pedidos Completados</div>
                <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--color-acento)' }}>{dashboardData.kpis.pedidos_completados.toLocaleString('es-CO')}</div>
              </div>
              <div className="kpi-card" style={{ background: 'var(--color-superficie)', border: '1px solid var(--color-borde)', borderRadius: 12, padding: 20 }}>
                <div style={{ fontSize: 12, color: 'var(--color-texto-suave)', fontWeight: 600, textTransform: 'uppercase' }}>Clientes Registrados</div>
                <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--color-exito)' }}>{dashboardData.kpis.clientes_registrados.toLocaleString('es-CO')}</div>
              </div>
            </div>
            <section style={{ marginBottom: 24 }}>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Productos Más Vendidos</h3>
              {dashboardData.top_productos.length ? (
                <div className="admin-article-list">
                  {dashboardData.top_productos.map((p, i) => (
                    <div key={i} className="admin-article" style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid var(--color-borde)' }}>
                      <span><b>{p.nombre_producto}</b></span>
                      <span style={{ fontWeight: 700, color: 'var(--color-acento)' }}>{p.total_vendido} unidades</span>
                    </div>
                  ))}
                </div>
              ) : <p style={{ color: 'var(--color-texto-suave)', padding: 16 }}>No hay datos de ventas en el periodo</p>}
            </section>
            <section>
              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 12 }}>Inventario Bajo (≤ 5 unidades)</h3>
              {dashboardData.inventario_bajo.length ? (
                <div className="admin-article-list">
                  {dashboardData.inventario_bajo.map((p) => (
                    <div key={p.id_articulo} className="admin-article" style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 16px', borderBottom: '1px solid var(--color-borde)' }}>
                      <span><b>{p.nombre}</b> <small>({p.categoria})</small></span>
                      <span className="status-pill status-agotado">{p.unidades_disponibles} unidades</span>
                    </div>
                  ))}
                </div>
              ) : <p style={{ color: 'var(--color-texto-suave)', padding: 16 }}>No hay productos con stock bajo</p>}
            </section>
            {!dashboardData.hay_datos && <p style={{ textAlign: 'center', color: 'var(--color-texto-suave)', padding: 40 }}>No hay datos registrados para el periodo actual</p>}
          </>
        ) : <div className="loading-line">Cargando dashboard…</div>}
      </div>
    ) : tab === 'reportes' ? (
      <div key="reportes" className="admin-content tab-panel">
        <section className="admin-panel-heading"><div><p className="eyebrow purple">EXPORTAR</p><h2>Generar informes</h2></div></section>
        <form className="admin-form" onSubmit={handleExportReport} style={{ maxWidth: 500 }}>
          <label>Tipo de informe<select name="tipo" value={reportConfig.tipo} onChange={(e) => setReportConfig({...reportConfig, tipo: e.target.value})}><option value="ventas">Ventas</option><option value="inventario">Inventario</option><option value="usuarios">Usuarios</option></select></label>
          <div className="form-row"><label>Fecha inicio<input type="date" name="fecha_inicio" value={dateRange.fecha_inicio} onChange={(e) => setDateRange({...dateRange, fecha_inicio: e.target.value})} /></label><label>Fecha fin<input type="date" name="fecha_fin" value={dateRange.fecha_fin} onChange={(e) => setDateRange({...dateRange, fecha_fin: e.target.value})} /></label></div>
          <label>Formato<select name="formato" value={reportConfig.formato} onChange={(e) => setReportConfig({...reportConfig, formato: e.target.value})}><option value="pdf">PDF</option><option value="excel">Excel</option></select></label>
          <div style={{ display: 'flex', gap: 12 }}>
            <button type="submit" className="button button-primary" disabled={exporting}>Generar y descargar</button>
            {exportError && <div className="notice notice-error" style={{ marginTop: 8 }}>{exportError}</div>}
          </div>
          <p className="fine-print">Los informes se generan con los datos del periodo seleccionado.</p>
        </form>
      </div>
    ) : tab === 'articulos' ? <div key="articulos" className="admin-content tab-panel"><section className="admin-editor"><div className="admin-panel-heading"><div><p className="eyebrow purple">CATÁLOGO</p><h2>{editing ? 'Editar artículo' : 'Añadir artículo'}</h2></div>{editing && <button className="icon-button" onClick={clearForm} aria-label="Cancelar edición"><X size={18} /></button>}</div><form className="admin-form" onSubmit={saveArticle} noValidate><label>Nombre<input name="nombre" value={form.nombre} onChange={setField} maxLength="150" required /></label><label>Categoría<select name="categoria" value={form.categoria} onChange={setField}>{CATEGORIES.map((category) => <option key={category.slug} value={category.slug}>{category.label}</option>)}</select></label><div className="form-row"><label>Marca<input name="marca" value={form.marca} onChange={setField} maxLength="100" placeholder="Ej. Giant" /></label><label>Talla del catálogo<input name="talla" value={form.talla} onChange={setField} maxLength="20" placeholder="Ej. M" /></label></div><label>Colores seleccionables<input name="colores_disponibles" value={form.colores_disponibles} onChange={setField} maxLength="2000" placeholder="Ej. Negro mate, Azul" /></label><label>Tallas seleccionables<input name="tallas_disponibles" value={form.tallas_disponibles} onChange={setField} maxLength="2000" placeholder="Ej. S, M, L, XL" /></label><p className="fine-print variant-admin-note">Los artículos nuevos quedan activos y visibles en la tienda. Escribe opciones separadas por coma. Las opciones demo son editables; las unidades disponibles son el stock total compartido entre variantes. La talla histórica se conserva y el filtro también considera estas opciones.</p><label>Imágenes del artículo (obligatoria, hasta 8)<input ref={fileInput} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" onChange={pickImage} /></label>{(existingImages.length > 0 || imagePreviews.length > 0) && <div className="admin-image-preview"><div className="admin-gallery">{existingImages.map((image, index) => <figure key={image.id_imagen}><img src={`${SERVER_URL}${image.ruta}`} alt="" /><figcaption>{index === 0 ? 'Principal' : index + 1}</figcaption><button type="button" onClick={() => removeExistingImage(image.id_imagen)} aria-label="Quitar imagen"><X size={13} /></button></figure>)}{imagePreviews.map((url, index) => <figure key={url}><img src={url} alt="" /><figcaption>Nueva</figcaption><button type="button" onClick={() => dropNewImage(index)} aria-label="Quitar selección"><X size={13} /></button></figure>)}</div></div>}<p className="fine-print">JPG, PNG, WebP o GIF, máximo 5 MB cada una. La primera es la principal; en la tienda el cliente podrá cambiar entre ellas y acercarlas con el mouse. Todo artículo necesita al menos una imagen.</p><label>Descripción<textarea name="descripcion" value={form.descripcion} onChange={setField} rows="4" maxLength="10000" /></label><div className="form-row"><label>Precio (COP)<input name="precio" type="number" min="1" step="0.01" value={form.precio} onChange={setField} required /></label><label>Unidades disponibles<input name="unidades_disponibles" type="number" min="0" step="1" value={form.unidades_disponibles} onChange={setField} required /></label></div><button className="button button-primary button-wide" disabled={saving}>{editing ? <Save size={16} /> : <Plus size={16} />}{saving ? 'Guardando…' : editing ? 'Guardar cambios' : 'Crear artículo'}</button></form></section>
      <section className="admin-list"><div className="admin-panel-heading"><div><p className="eyebrow purple">INVENTARIO</p><h2>{articles.length} artículos · {articles.filter((item) => Number(item.activo) === 1).length} activos</h2></div>
        <input type="search" className="admin-search" placeholder="Buscar por nombre o categoría" value={articleSearch} onChange={(e) => setArticleSearch(e.target.value)} aria-label="Buscar artículos" />
      </div>{articles.length ? <div className="admin-article-list">{articles.filter((a) => !articleSearch || a.nombre.toLowerCase().includes(articleSearch.toLowerCase()) || a.categoria.toLowerCase().includes(articleSearch.toLowerCase())).map((article, index) => <article className={`admin-article${Number(article.activo) === 1 ? '' : ' is-inactive'}`} key={article.id_articulo}><img src={imageForArticle(article, index)} alt="" /><div className="admin-article-copy"><b>{article.nombre}</b><span className="admin-badges"><span className={`status-pill ${Number(article.activo) === 1 ? 'status-activo' : 'status-inactivo'}`}>{Number(article.activo) === 1 ? 'Activo' : 'Inactivo'}</span>{Number(article.unidades_disponibles) === 0 && <span className="status-pill status-agotado">Agotado</span>}</span><small>{categoryLabel(article.categoria)}{article.marca ? ` · ${article.marca}` : ''}{article.talla ? ` · talla de catálogo ${article.talla}` : ''} · {article.unidades_disponibles} disponibles</small>{(article.colores_disponibles || article.tallas_disponibles) && <small>Opciones: {[article.colores_disponibles && `colores ${article.colores_disponibles}`, article.tallas_disponibles && `tallas ${article.tallas_disponibles}`].filter(Boolean).join(' · ')}</small>}<strong>{formatCOP(article.precio)}</strong></div><div className="admin-item-actions"><button className="icon-button" onClick={() => startEdit(article)} aria-label={`Editar ${article.nombre}`}><Pencil size={16} /></button><button className={`icon-button${Number(article.activo) === 1 ? ' danger' : ''}`} onClick={() => toggleArticleStatus(article)} aria-label={`${Number(article.activo) === 1 ? 'Inactivar' : 'Activar'} ${article.nombre}`} title={Number(article.activo) === 1 ? 'Inactivar' : 'Activar'}>{Number(article.activo) === 1 ? <EyeOff size={16} /> : <Eye size={16} />}</button></div></article>)}</div> : <div className="empty-small">Aún no hay artículos. Crea el primero.</div>}</section></div> : tab === 'usuarios' ? <AdminUsersPanel key="usuarios" /> : <section className="admin-orders"><div className="payment-warning"><AlertCircle size={18} /><p><b>Registro de pagos:</b> úsalo únicamente después de verificar el pago por un medio externo. BikeGo no procesa pagos con tarjeta.</p></div>{orders.length ? orders.map((order) => <article className="admin-order-card" key={order.id_pedido}><div className="order-card-head"><div><small>{order.numero_orden}</small><h2>{order.ciudad_envio}, {order.departamento_envio}</h2></div><span className={`status-pill status-${order.estado}`}>{order.estado}</span></div><div className="order-card-details"><span>Cliente # {order.id_cliente}</span><b>{formatCOP(order.total)}</b></div>{paymentId === order.id_pedido && <form className="payment-form" onSubmit={savePayment}><label>Método<select value={payment.metodo_pago} onChange={(e) => setPayment({ ...payment, metodo_pago: e.target.value })}><option value="transferencia">Transferencia</option><option value="efectivo">Efectivo</option><option value="otro">Otro método verificado</option></select></label><label>Referencia (opcional)<input value={payment.referencia_transaccion} onChange={(e) => setPayment({ ...payment, referencia_transaccion: e.target.value })} maxLength="150" /></label><button className="button button-primary" disabled={saving}>{saving ? 'Registrando…' : 'Confirmar pago verificado'}</button><button type="button" className="button button-outline" onClick={() => setPaymentId(null)}>Volver</button></form>}{order.estado === 'pendiente' && paymentId !== order.id_pedido && <div className="admin-order-actions"><button className="button button-outline" onClick={() => setPaymentId(order.id_pedido)}>Registrar pago verificado</button><button className="text-danger" onClick={() => cancelOrder(order)}><Trash2 size={15} /> Cancelar pedido</button></div>}</article>) : <div className="empty-small">No hay pedidos registrados.</div>}</section>}
  </main>;
}
