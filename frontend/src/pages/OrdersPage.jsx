import { useEffect, useState } from 'react';
import { ArrowRight, ClipboardList, FileSpreadsheet, MapPin, PackageCheck, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cancelPedido, getPedidos } from '../services/pedidos.service';
import { formatCOP } from '../utils/catalog';
import AccountTabs from '../components/AccountTabs';

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState('');
  const [exportNotice, setExportNotice] = useState(null);

  async function load() { setLoading(true); try { setOrders(await getPedidos()); setError(''); } catch (err) { setError(err.message); } finally { setLoading(false); } }
  useEffect(() => { load(); }, []);

  async function cancel(id) {
    if (!window.confirm('¿Cancelar este pedido pendiente?')) return;
    try { await cancelPedido(id); await load(); } catch (err) { setError(err.message); }
  }

  async function exportReport(format) {
    setExportNotice(null);
    setExporting(format);
    try {
      const { exportOrdersPdf, exportOrdersExcel } = await import('../utils/pedidosExport.js');
      if (format === 'pdf') await exportOrdersPdf(orders);
      else await exportOrdersExcel(orders);
      setExportNotice({ type: 'success', text: `Historial ${format === 'pdf' ? 'PDF' : 'Excel'} descargado.` });
    } catch (err) {
      setExportNotice({ type: 'error', text: err.message || 'No se pudo generar el historial.' });
    } finally {
      setExporting('');
    }
  }

  return <main className="page-width orders-page">
    <AccountTabs />
    <div className="page-title">
      <div>
        <p className="eyebrow purple">TU CUENTA</p>
        <h1>Mis pedidos</h1>
        <p className="section-lead">Consulta tus compras y descarga el historial de pedidos y pagos.</p>
      </div>
      {!loading && orders.length > 0 && <div className="orders-export-actions" role="group" aria-label="Descargar historial de pedidos">
        <button type="button" className="button button-outline" disabled={!!exporting} onClick={() => exportReport('pdf')}>
          <ClipboardList size={16} />{exporting === 'pdf' ? 'Generando…' : 'Informe PDF'}
        </button>
        <button type="button" className="button button-outline" disabled={!!exporting} onClick={() => exportReport('excel')}>
          <FileSpreadsheet size={16} />{exporting === 'excel' ? 'Generando…' : 'Excel'}
        </button>
      </div>}
    </div>
    {error && <div className="notice notice-error" role="alert">{error}</div>}
    {exportNotice && <div className={`notice notice-${exportNotice.type}`} role="status">{exportNotice.text}</div>}
    {loading ? <div className="loading-line">Consultando tus pedidos…</div> : !orders.length
      ? <div className="empty-catalog">
        <div className="empty-icon"><PackageCheck size={24} /></div>
        <h2>Aún no tienes pedidos</h2>
        <p>Cuando completes una compra, aparecerá aquí.</p>
        <Link className="button button-primary" to="/">Explorar bicicletas <ArrowRight size={16} /></Link>
      </div>
      : <div className="orders-list">{orders.map((order) => <article className="order-list-card" key={order.id_pedido}>
        <div className="order-card-head">
          <div><small>ORDEN</small><h2>{order.numero_orden}</h2></div>
          <span className={`status-pill status-${order.estado}`}>{order.estado}</span>
        </div>
        <div className="order-card-details">
          <span><MapPin size={16} />{order.ciudad_envio}, {order.departamento_envio}</span>
          <span>Total: <b>{formatCOP(order.total)}</b></span>
        </div>
        <div className="order-card-actions">
          <Link to={`/pedido/${order.id_pedido}`}>Ver detalle <ArrowRight size={15} /></Link>
          {order.estado === 'pendiente' && <Link to={`/pago/${order.id_pedido}`}>Pagar ahora <ArrowRight size={15} /></Link>}
          {order.estado === 'pendiente' && <button className="text-danger" onClick={() => cancel(order.id_pedido)}><XCircle size={15} /> Cancelar pedido</button>}
        </div>
      </article>)}</div>}
  </main>;
}
