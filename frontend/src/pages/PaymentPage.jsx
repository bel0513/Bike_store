import { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, CreditCard, LockKeyhole, XCircle } from 'lucide-react';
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
  const [showCardFields, setShowCardFields] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  useEffect(() => {
    if (order?.articulos) return;
    getPedido(id).then(setOrder).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <main className="page-width loading-page">Cargando tu pedido…</main>;
  if (!order) return <main className="page-width not-found"><h1>No encontramos este pedido</h1><p>{error}</p><Link to="/mis-pedidos">Ver mis pedidos</Link></main>;
  if (order.estado !== 'pendiente') return <Navigate to={`/pedido/${order.id_pedido}`} replace />;

  const lines = order.articulos || [];

  function formatCardNumber(value) {
    const digits = value.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(.{4})/g, '$1 ').trim();
  }
  function formatExpiry(value) {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 3) return digits.slice(0, 2) + '/' + digits.slice(2);
    return digits;
  }
  function formatCvc(value) {
    return value.replace(/\D/g, '').slice(0, 3);
  }

  async function pay(event) {
    event.preventDefault();
    setError(''); setPaying(true);
    try {
      const paid = await payPedidoSimulado(order.id_pedido, { metodo_pago_simulado: method });
      navigate(`/pedido/${paid.id_pedido}`, { state: { order: paid }, replace: true });
    } catch (err) { setError(err.message); }
    finally { setPaying(false); }
  }

  function handleReject() {
    setError('La simulación de pago fue rechazada. Intente nuevamente');
  }

  function handleCancel() {
    navigate(`/pedido/${order.id_pedido}`, { replace: true });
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
          <div className="simulated-payment-options">{SIMULATED_PAYMENT_METHODS.map((item) => <label className={method === item.value ? 'selected' : ''} key={item.value}><input type="radio" name="metodo_pago_simulado" value={item.value} checked={method === item.value} onChange={() => { setMethod(item.value); setShowCardFields(['visa','mastercard','paypal'].includes(item.value)); }} /><span className="payment-method-mark">{item.mark}</span><b>{item.label}</b></label>)}</div>
          <small className="simulated-payment-hint">Solo registramos el nombre del método elegido y una referencia que dice "SIMULADO". Esta pantalla no pide número, vencimiento ni CVV reales.</small>
        </fieldset>
        
        {showCardFields && (
          <fieldset className="simulated-payment-fieldset" style={{ marginTop: 20 }}>
            <legend>Datos de prueba (tarjeta simulada)</legend>
            <p className="simulated-payment-warning"><LockKeyhole size={14} /> Ingresa cualquier número de prueba. No se valida ni almacena.</p>
            <div style={{ display: 'grid', gap: 16 }}>
              <label>Número de tarjeta (prueba)<input type="text" value={cardNumber} onChange={(e) => setCardNumber(formatCardNumber(e.target.value))} placeholder="4242 4242 4242 4242" maxLength={19} autoComplete="cc-number" /></label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <label>Expiración (MM/AA)<input type="text" value={cardExpiry} onChange={(e) => setCardExpiry(formatExpiry(e.target.value))} placeholder="12/28" maxLength={5} autoComplete="cc-exp" /></label>
                <label>CVC<input type="text" value={cardCvc} onChange={(e) => setCardCvc(formatCvc(e.target.value))} placeholder="123" maxLength={3} autoComplete="cc-csc" /></label>
              </div>
            </div>
          </fieldset>
        )}
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 20 }}>
          <button className="button button-primary button-wide" type="submit" disabled={paying}>{paying ? 'Procesando…' : `Pagar {formatCOP(order.total)} (simulado)`}</button>
          <button type="button" className="button button-outline" onClick={handleReject} disabled={paying}>
            <XCircle size={16} /> Simular rechazo
          </button>
          <button type="button" className="button" onClick={handleCancel} disabled={paying}>
            Cancelar Transacción
          </button>
        </div>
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