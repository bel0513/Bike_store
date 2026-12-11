import { useEffect, useState } from 'react';
import { Check, ClipboardList, CreditCard, MapPin, PackageCheck, Printer } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { getPedido } from '../services/pedidos.service';
import { formatCOP } from '../utils/catalog';

function getOrderDate(orderNumber) {
  const dateParts = String(orderNumber || '').match(/^ORD-(\d{4})(\d{2})(\d{2})-/);
  if (!dateParts) return 'No disponible';

  const [, year, month, day] = dateParts;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) {
    return 'No disponible';
  }

  return new Intl.DateTimeFormat('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(date);
}

function PurchaseInvoice({ order, user }) {
  const lines = order.articulos || [];
  const customerName = user?.nombre_completo || user?.nombre || 'Cliente';
  const customerEmail = user?.correo || user?.email;
  const address = [order.direccion_envio, order.ciudad_envio, order.departamento_envio].filter(Boolean).join(', ');

  return <section className="purchase-invoice invoice-print" aria-labelledby="invoice-title">
    <header className="invoice-header">
      <img src="/images/bikego-logo.png" alt="BikeGo" />
      <div className="invoice-heading">
        <p>COMPROBANTE DE COMPRA</p>
        <h2 id="invoice-title">Factura</h2>
        <span>Orden {order.numero_orden}</span>
      </div>
    </header>

    <p className="invoice-disclaimer">{order.pago_simulado ? 'Comprobante informativo de pago simulado.' : 'Comprobante informativo de compra.'} No es una factura electrónica ni un documento tributario.</p>

    <div className="invoice-meta">
      <div><small>FECHA</small><b>{getOrderDate(order.numero_orden)}</b></div>
      <div><small>ESTADO</small><b>{order.pago_simulado ? 'Pagado · demostración' : 'Pagado'}</b></div>
      <div><small>MÉTODO</small><b>{order.pago?.metodo_pago || 'Simulado'}</b></div>
      {order.pago?.referencia_transaccion && <div><small>REFERENCIA</small><b>{order.pago.referencia_transaccion}</b></div>}
    </div>

    <div className="invoice-customer">
      <div><small>CLIENTE</small><b>{customerName}</b>{customerEmail && <span>{customerEmail}</span>}</div>
      <div><small>DATOS DE ENVÍO</small><b>{address || 'No disponible'}</b>{order.telefono_envio && <span>Tel. {order.telefono_envio}</span>}</div>
    </div>

    <div className="invoice-table-wrap">
      <table className="invoice-table">
        <thead><tr><th>Producto</th><th>Cant.</th><th>Precio</th><th>Importe</th></tr></thead>
        <tbody>{lines.map((line, index) => <tr key={line.id_detalle_pedido || `${line.id_articulo}-${index}`}>
          <td>{line.nombre_producto}{(line.color_seleccionado || line.talla_seleccionada) && <small>{[line.color_seleccionado && `Color: ${line.color_seleccionado}`, line.talla_seleccionada && `Talla: ${line.talla_seleccionada}`].filter(Boolean).join(' · ')}</small>}</td>
          <td>{line.cantidad}</td>
          <td>{formatCOP(line.precio_unitario)}</td>
          <td>{formatCOP(line.subtotal)}</td>
        </tr>)}</tbody>
      </table>
    </div>

    <div className="invoice-totals">
      <div><span>Subtotal</span><b>{formatCOP(order.subtotal)}</b></div>
      <div><span>Envío</span><b>{formatCOP(order.costo_envio)}</b></div>
      <div className="invoice-total"><span>Total</span><b>{formatCOP(order.total)}</b></div>
    </div>

    <button className="button button-outline invoice-print-button" type="button" onClick={() => window.print()}>
      <Printer size={16} /> Imprimir o guardar factura
    </button>
  </section>;
}

export default function OrderPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user } = useAuth();
  const [order, setOrder] = useState(location.state?.order || null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!location.state?.order);

  useEffect(() => {
    if (order?.articulos) return;
    getPedido(id).then(setOrder).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <main className="page-width loading-page">Cargando pedido…</main>;
  if (error || !order) return <main className="page-width not-found"><h1>No encontramos este pedido</h1><p>{error}</p><Link to="/mis-pedidos">Ver mis pedidos</Link></main>;

  const lines = order.articulos || [];
  const paymentComplete = order.estado === 'pagado';

  return <main className="page-width order-confirmation">
    <div className="confirmation-icon"><Check size={27} /></div>
    <p className="eyebrow purple">{order.estado === 'cancelado' ? 'PEDIDO CANCELADO' : 'PEDIDO REGISTRADO'}</p>
    <h1>{order.estado === 'cancelado' ? 'La transacción fue cancelada' : '¡Gracias por elegir BikeGo!'}</h1>
    <p className="confirmation-lead">Tu pedido quedó creado. El estado y los artículos se guardaron en la tienda.</p>
    <div className={`payment-result-note ${order.pago_simulado ? 'simulated' : ''}`}>
      {paymentComplete
        ? <><b>{order.pago_simulado ? 'Pago de demostración completado' : 'Pago confirmado'}</b><span>Método: {order.pago?.metodo_pago || 'Registrado'}{order.pago_simulado ? ' · No se cobró dinero ni se usaron datos bancarios reales.' : ''}</span></>
        : order.estado === 'cancelado'
          ? <><b>Pedido cancelado</b><span>El pedido quedó sin pagar; las existencias se mantuvieron disponibles o se restauraron.</span></>
          : <><b>Pago pendiente</b><span>Completa el pago para confirmar el pedido. La disponibilidad puede cambiar mientras está pendiente.</span><Link to={`/pago/${order.id_pedido}`} className="button button-primary"><CreditCard size={16} /> Continuar al pago</Link></>}
    </div>

    {paymentComplete && <PurchaseInvoice order={order} user={user} />}

    <div className="order-card">
      <div className="order-card-head">
        <div><small>NÚMERO DE ORDEN</small><h2>{order.numero_orden}</h2></div>
        <span className={`status-pill status-${order.estado}`}>{order.estado}{order.pago_simulado ? ' · demo' : ''}</span>
      </div>
      <div className="order-delivery"><MapPin size={18} /><span>Envío a <b>{[order.direccion_envio, order.ciudad_envio, order.departamento_envio].filter(Boolean).join(', ')}</b></span></div>
      <div className="order-lines">
        {lines.map((line, index) => <div key={line.id_detalle_pedido || `${line.id_articulo}-${line.color_seleccionado || ''}-${line.talla_seleccionada || ''}-${index}`}>
          <span>{line.cantidad} × {line.nombre_producto}{(line.color_seleccionado || line.talla_seleccionada) && <small className="order-line-variant">{[line.color_seleccionado && `Color: ${line.color_seleccionado}`, line.talla_seleccionada && `Talla: ${line.talla_seleccionada}`].filter(Boolean).join(' · ')}</small>}</span>
          <b>{formatCOP(line.subtotal)}</b>
        </div>)}
        {Number(order.costo_envio) > 0 && <div><span>Envío</span><b>{formatCOP(order.costo_envio)}</b></div>}
      </div>
      <div className="summary-total"><span>Total del pedido</span><b>{formatCOP(order.total)}</b></div>
    </div>

    <div className="confirmation-actions">
      <Link to="/mis-pedidos" className="button button-primary"><ClipboardList size={17} /> Ver mis pedidos</Link>
      <Link to="/" className="button button-outline"><PackageCheck size={17} /> Volver a la tienda</Link>
    </div>
    <p className="fine-print">El inventario se descuenta al aprobar el pago. La selección de pago solo sirve para probar el flujo; no representa una transacción real.</p>
  </main>;
}
