import { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, LockKeyhole } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { getPedido, payPedidoSimulado } from '../services/pedidos.service';
import { formatCOP } from '../utils/catalog';

const SIMULATED_PAYMENT_METHODS = [
  { value: 'nequi', label: 'Nequi', mark: 'N' },
  { value: 'pse', label: 'PSE', mark: 'PSE' },
  { value: 'bancolombia', label: 'Bancolombia', mark: 'B' },
  { value: 'visa', label: 'Visa', mark: 'V' },
  { value: 'mastercard', label: 'Mastercard', mark: 'MC' },
  { value: 'paypal', label: 'PayPal', mark: 'P' },
  { value: 'paypak', label: 'PayPak', mark: 'PK' },
  { value: 'otro', label: 'Otro método', mark: '…' }
];

export default function PaymentPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [order, setOrder] = useState(location.state?.order || null);
  const [loading, setLoading] = useState(!location.state?.order);
  const [method, setMethod] = useState('nequi');
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (order?.articulos) return;
    getPedido(id).then(setOrder).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <main className="page-width loading-page">Cargando tu pedido…</main>;
  if (!order) return <main className="page-width not-found"><h1>No encontramos este pedido</h1><p>{error}</p><Link to="/mis-pedidos">Ver mis pedidos</Link></main>;
  if (order.estado !== 'pendiente') return <Navigate to={`/pedido/${order.id_pedido}`} replace />;

  const lines = order.articulos || [];

  async function pay(event) {
    event.preventDefault();
    setError(''); setPaying(true);
    try {
      const paid = await payPedidoSimulado(order.id_pedido, { metodo_pago_simulado: method });
      navigate(`/pedido/${paid.id_pedido}`, { state: { order: paid }, replace: true });
    } catch (err) { setError(err.message); }
    finally { setPaying(false); }
  }

  return <main className="page-width checkout-page">
    <div className="breadcrumbs"><Link to="/mis-pedidos"><ArrowLeft size={14} /> Mis pedidos</Link><span>/</span><span>Pago</span></div>
    <div className="page-title"><div><p className="eyebrow purple">ÚLTIMO PASO</p><h1>Paga tu pedido</h1><p className="section-lead">Orden {order.numero_orden} · pendiente de pago</p></div><span className="secure-note"><LockKeyhole size={15} /> Pago de demostración</span></div>
    <div className="checkout-layout">
      <form className="checkout-form" onSubmit={pay}>
        {error && <div className="notice notice-error" role="alert"><AlertCircle size={17} />{error}</div>}
        <fieldset className="simulated-payment-fieldset">
          <legend>Elige un método para la simulación</legend>
          <p className="simulated-payment-warning"><LockKeyhole size={14} /> Pago simulado: no se hace ningún cobro y nunca ingreses datos reales de tarjeta o cuenta.</p>
          <div className="simulated-payment-options">{SIMULATED_PAYMENT_METHODS.map((item) => <label className={method === item.value ? 'selected' : ''} key={item.value}><input type="radio" name="metodo_pago_simulado" value={item.value} checked={method === item.value} onChange={() => setMethod(item.value)} /><span className="payment-method-mark">{item.mark}</span><b>{item.label}</b></label>)}</div>
          <small className="simulated-payment-hint">Solo registramos el nombre del método elegido y una referencia que dice “SIMULADO”. Esta pantalla no pide número, vencimiento ni CVV.</small>
        </fieldset>
        <button className="button button-primary button-wide" type="submit" disabled={paying}>{paying ? 'Procesando…' : `Pagar ${formatCOP(order.total)} (simulado)`}</button>
        <p className="checkout-payment-note">Si prefieres pagar más tarde, tu pedido queda pendiente en <Link to="/mis-pedidos">Mis pedidos</Link> con las existencias reservadas.</p>
      </form>
      <aside className="cart-summary checkout-summary">
        <h2>Resumen del pedido</h2>
        {lines.map((line, index) => <div className="checkout-line" key={line.id_detalle_pedido || `${line.id_articulo}-${index}`}><span>{line.cantidad} × {line.nombre_producto}{(line.color_seleccionado || line.talla_seleccionada) && <small className="checkout-variant">{[line.color_seleccionado && `Color: ${line.color_seleccionado}`, line.talla_seleccionada && `Talla: ${line.talla_seleccionada}`].filter(Boolean).join(' · ')}</small>}</span><b>{formatCOP(line.subtotal)}</b></div>)}
        <div><span>Subtotal</span><b>{formatCOP(order.subtotal)}</b></div>
        <div><span>Envío</span><b>{formatCOP(order.costo_envio)}</b></div>
        <div className="summary-total"><span>Total a pagar</span><b>{formatCOP(order.total)}</b></div>
        <p>Envío a: {[order.direccion_envio, order.ciudad_envio, order.departamento_envio].filter(Boolean).join(', ')}</p>
        <div className="checkout-simulation-tag">DEMO · SIN COBROS REALES</div>
      </aside>
    </div>
  </main>;
}
