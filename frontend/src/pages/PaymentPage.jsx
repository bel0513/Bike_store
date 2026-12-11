import { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, LockKeyhole } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { cancelPedido, getPedido, payPedidoSimulado } from '../services/pedidos.service';
import { formatCOP } from '../utils/catalog';
import { formatCardExpiry, formatCardNumber, validateSimulatedCard } from '../utils/simulatedCard';
import { validateSimulatedMethod } from '../utils/simulatedMethods';
import { getPaymentContact } from '../utils/paymentContact';

const SIMULATED_PAYMENT_METHODS = [
  { value: 'nequi', label: 'Nequi', mark: 'N' },
  { value: 'pse', label: 'PSE', mark: 'PSE' },
  { value: 'bancolombia', label: 'Bancolombia', mark: 'B' },
  { value: 'tarjeta', label: 'Tarjeta débito/crédito', mark: '••' },
  { value: 'paypal', label: 'PayPal', mark: 'P' }
];
const CARD_DECLINED_MESSAGE = 'La simulación de pago fue rechazada. Intente nuevamente';

export default function PaymentPage() {
  const { orderId: routeOrderId, id: legacyId } = useParams();
  const id = routeOrderId || legacyId;
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { phone, email } = getPaymentContact(user);
  const [order, setOrder] = useState(location.state?.order || null);
  const [loading, setLoading] = useState(!location.state?.order);
  const [method, setMethod] = useState('nequi');
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);
  const [canceling, setCanceling] = useState(false);
  const [cardDeclined, setCardDeclined] = useState(false);
  const [cardErrors, setCardErrors] = useState({});
  const [card, setCard] = useState({ titular: '', numero_tarjeta: '', vencimiento: '', cvv: '' });
  const [methodDetails, setMethodDetails] = useState({
    nequi: { celular: phone, codigo_confirmacion: '' },
    pse: { banco: '', tipo_documento: 'cc', documento: '', correo: email },
    bancolombia: { cuenta_o_celular: phone, codigo_confirmacion: '' },
    paypal: { correo: email }
  });

  useEffect(() => {
    if (order?.articulos) return;
    getPedido(id).then(setOrder).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <main className="page-width loading-page">Cargando tu pedido…</main>;
  if (!order) return <main className="page-width not-found"><h1>No encontramos este pedido</h1><p>{error}</p><Link to="/mis-pedidos">Ver mis pedidos</Link></main>;
  if (order.estado !== 'pendiente') return <Navigate to={`/pedido/${order.id_pedido}`} replace />;

  const lines = order.articulos || [];

  function updateMethodDetail(field, value) {
    setMethodDetails((current) => ({
      ...current,
      [method]: { ...current[method], [field]: value }
    }));
    setError('');
  }

  function updateCardField(field, value) {
    setCard((current) => ({ ...current, [field]: value }));
    setCardErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
    setCardDeclined(false);
    setError('');
  }

  async function pay(event) {
    event.preventDefault();
    if (canceling) return;
    setCardDeclined(false);
    const validation = method === 'tarjeta'
      ? validateSimulatedCard(card)
      : validateSimulatedMethod(method, methodDetails[method]);
    if (validation.error) {
      setError(validation.error);
      if (method === 'tarjeta') setCardErrors(validation.errors);
      return;
    }
    setCardErrors({});
    setError(''); setPaying(true);
    try {
      const payment = { metodo_pago_simulado: method };
      if (method === 'tarjeta') {
        payment.tarjeta = { ...card, numero_tarjeta: card.numero_tarjeta.replace(/\D/g, '') };
      } else payment.datos_metodo = methodDetails[method];
      const paid = await payPedidoSimulado(order.id_pedido, payment);
      setCard({ titular: '', numero_tarjeta: '', vencimiento: '', cvv: '' });
      navigate(`/pedido/${paid.id_pedido}`, { state: { order: paid }, replace: true });
    } catch (err) {
      setError(err.message);
      if (method === 'tarjeta' && err.message === CARD_DECLINED_MESSAGE) setCardDeclined(true);
    }
    finally { setPaying(false); }
  }

  async function cancelTransaction() {
    if (paying || canceling) return;
    setError('');
    setCanceling(true);
    try {
      const canceled = await cancelPedido(order.id_pedido);
      navigate(`/pedido/${order.id_pedido}`, { state: { order: { ...order, ...canceled } }, replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setCanceling(false);
    }
  }

  return <main className="page-width checkout-page">
    <div className="breadcrumbs"><Link to="/mis-pedidos"><ArrowLeft size={14} /> Mis pedidos</Link><span>/</span><span>Pago</span></div>
    <div className="page-title"><div><p className="eyebrow purple">ÚLTIMO PASO</p><h1>Paga tu pedido</h1><p className="section-lead">Orden {order.numero_orden} · pendiente de pago</p></div><span className="secure-note"><LockKeyhole size={15} /> Pago de demostración</span></div>
    <div className="checkout-layout">
      <form className="checkout-form" onSubmit={pay}>
        {error && <div className="notice notice-error" role="alert"><AlertCircle size={17} />{error}</div>}
        <fieldset className="simulated-payment-fieldset">
          <legend>Elige un método para la simulación</legend>
          <p className="simulated-payment-warning"><LockKeyhole size={14} /> Es una demostración: no se conecta a bancos ni realiza cobros. El celular y correo de tu perfil se usan para validar el formulario y no se guardan como datos del pago. No ingreses contraseñas, PINes ni datos reales de tarjeta.</p>
          <div className="simulated-payment-options">{SIMULATED_PAYMENT_METHODS.map((item) => <label className={method === item.value ? 'selected' : ''} data-method={item.value} key={item.value}><input type="radio" name="metodo_pago_simulado" value={item.value} checked={method === item.value} onChange={() => { setMethod(item.value); setError(''); setCardDeclined(false); setCardErrors({}); }} /><span className="payment-method-mark">{item.mark}</span><b>{item.label}</b></label>)}</div>
          {method === 'tarjeta' ? <>
            <div className={`simulated-card-fields${cardDeclined ? ' is-declined' : ''}`}>
              <label>Nombre del titular
                <input type="text" name="titular" autoComplete="off" maxLength={80} value={card.titular} aria-invalid={cardErrors.titular ? 'true' : undefined} aria-describedby={cardErrors.titular ? 'simulated-card-holder-error' : cardDeclined ? 'simulated-card-declined' : undefined} onChange={(event) => updateCardField('titular', event.target.value)} />
                {cardErrors.titular && <small id="simulated-card-holder-error" className="simulated-card-field-error">{cardErrors.titular}</small>}
              </label>
              <label>Número de tarjeta de prueba
                <input type="text" name="numero_tarjeta" inputMode="numeric" autoComplete="off" maxLength={19} placeholder="4111 1111 1111 1111" value={card.numero_tarjeta} aria-invalid={cardErrors.numero_tarjeta ? 'true' : undefined} aria-describedby={cardErrors.numero_tarjeta ? 'simulated-card-number-error' : cardDeclined ? 'simulated-card-declined' : undefined} onChange={(event) => updateCardField('numero_tarjeta', formatCardNumber(event.target.value))} />
                {cardErrors.numero_tarjeta && <small id="simulated-card-number-error" className="simulated-card-field-error">{cardErrors.numero_tarjeta}</small>}
                {cardDeclined && <small id="simulated-card-declined" className="simulated-card-declined" role="status">Tarjeta denegada. Puedes cambiarla o elegir otro método.</small>}
              </label>
              <div className="simulated-card-row">
                <label>Vencimiento
                  <input type="text" name="vencimiento" inputMode="numeric" autoComplete="off" maxLength={5} placeholder="MM/AA" value={card.vencimiento} aria-invalid={cardErrors.vencimiento ? 'true' : undefined} aria-describedby={cardErrors.vencimiento ? 'simulated-card-expiry-error' : cardDeclined ? 'simulated-card-declined' : undefined} onChange={(event) => updateCardField('vencimiento', formatCardExpiry(event.target.value))} />
                  {cardErrors.vencimiento && <small id="simulated-card-expiry-error" className="simulated-card-field-error">{cardErrors.vencimiento}</small>}
                </label>
                <label>CVC / CVV
                  <input type="password" name="cvv" inputMode="numeric" autoComplete="off" maxLength={3} value={card.cvv} aria-invalid={cardErrors.cvv ? 'true' : undefined} aria-describedby={cardErrors.cvv ? 'simulated-card-cvv-error' : cardDeclined ? 'simulated-card-declined' : undefined} onChange={(event) => updateCardField('cvv', event.target.value.replace(/\D/g, '').slice(0, 3))} />
                  {cardErrors.cvv && <small id="simulated-card-cvv-error" className="simulated-card-field-error">{cardErrors.cvv}</small>}
                </label>
              </div>
            </div>
            <small className="simulated-payment-hint">Aprobadas: Visa 4111 1111 1111 1111 o Mastercard 5555 5555 5555 4444. Rechazada: Visa 4000 0000 0000 0002. Usa fecha vigente y CVC/CVV ficticio de 3 dígitos; los datos se descartan.</small>
          </> : method === 'nequi' ? <>
            <div className="simulated-method-fields">
              <label>Celular Nequi de prueba
                <span className="simulated-phone-input"><span className="simulated-phone-prefix" aria-hidden="true">+57</span><input type="text" inputMode="numeric" autoComplete="off" maxLength={10} placeholder="3001234567" value={methodDetails.nequi.celular} onChange={(event) => updateMethodDetail('celular', event.target.value.replace(/\D/g, '').slice(0, 10))} /></span>
              </label>
              <label>Código de confirmación de prueba
                <input type="password" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="123456" value={methodDetails.nequi.codigo_confirmacion} onChange={(event) => updateMethodDetail('codigo_confirmacion', event.target.value.replace(/\D/g, '').slice(0, 6))} />
              </label>
            </div>
            <small className="simulated-payment-hint">Ingresa un celular colombiano de 10 dígitos; el prefijo +57 aparece a la izquierda. Usa el código de prueba 123456.</small>
          </> : method === 'pse' ? <>
            <div className="simulated-method-fields">
              <label>Banco
                <select value={methodDetails.pse.banco} onChange={(event) => updateMethodDetail('banco', event.target.value)}>
                  <option value="">Selecciona un banco</option>
                  <option value="bancolombia">Bancolombia</option>
                  <option value="davivienda">Davivienda</option>
                  <option value="bogota">Banco de Bogotá</option>
                  <option value="bbva">BBVA Colombia</option>
                  <option value="cajasocial">Banco Caja Social</option>
                </select>
              </label>
              <label>Tipo de documento
                <select value={methodDetails.pse.tipo_documento} onChange={(event) => updateMethodDetail('tipo_documento', event.target.value)}>
                  <option value="cc">Cédula de ciudadanía</option>
                  <option value="ce">Cédula de extranjería</option>
                  <option value="ti">Tarjeta de identidad</option>
                  <option value="nit">NIT</option>
                  <option value="pasaporte">Pasaporte</option>
                </select>
              </label>
              <label>Número de documento
                <input type="text" autoComplete="off" maxLength={15} value={methodDetails.pse.documento} onChange={(event) => updateMethodDetail('documento', event.target.value.replace(/[^a-zA-Z0-9]/g, '').slice(0, 15))} />
              </label>
              <label>Correo electrónico
                <input type="email" autoComplete="off" maxLength={254} placeholder="cliente@ejemplo.com" value={methodDetails.pse.correo} onChange={(event) => updateMethodDetail('correo', event.target.value)} />
              </label>
            </div>
            <small className="simulated-payment-hint">Se validan el banco y el formato de los datos ficticios. Nunca ingreses claves bancarias.</small>
          </> : method === 'bancolombia' ? <>
            <div className="simulated-method-fields">
              <label>Número de cuenta o celular (+57)
                <span className="simulated-phone-input"><span className="simulated-phone-prefix" aria-hidden="true">+57</span><input type="text" inputMode="numeric" autoComplete="off" maxLength={20} placeholder="3001234567" value={methodDetails.bancolombia.cuenta_o_celular} onChange={(event) => updateMethodDetail('cuenta_o_celular', event.target.value.replace(/\D/g, '').slice(0, 20))} /></span>
              </label>
              <label>Código de confirmación de prueba
                <input type="password" inputMode="numeric" autoComplete="off" maxLength={6} placeholder="123456" value={methodDetails.bancolombia.codigo_confirmacion} onChange={(event) => updateMethodDetail('codigo_confirmacion', event.target.value.replace(/\D/g, '').slice(0, 6))} />
              </label>
            </div>
            <small className="simulated-payment-hint">Para un celular, el prefijo +57 se muestra a la izquierda; si ingresas una cuenta, ignóralo. Usa el código de prueba 123456. No se solicita PIN.</small>
          </> : <>
            <div className="simulated-method-fields">
              <label className="simulated-method-field-wide">Correo de PayPal de prueba
                <input type="email" autoComplete="off" maxLength={254} placeholder="cliente@ejemplo.com" value={methodDetails.paypal.correo} onChange={(event) => updateMethodDetail('correo', event.target.value)} />
              </label>
            </div>
            <small className="simulated-payment-hint">Ingresa un correo ficticio válido. No se solicita ni se valida la contraseña de PayPal.</small>
          </>}
          <small className="simulated-payment-hint">Los datos se validan solo para esta demostración y no se guardan; el pedido conserva únicamente el método y la referencia simulada.</small>
        </fieldset>
        <button className="button button-primary button-wide" type="submit" disabled={paying || canceling}>{paying ? 'Procesando…' : `Pagar ${formatCOP(order.total)} (simulado)`}</button>
        <button className="button button-outline button-wide simulated-payment-cancel" type="button" disabled={paying || canceling} onClick={cancelTransaction}>{canceling ? 'Cancelando…' : 'Cancelar transacción'}</button>
        <p className="checkout-payment-note">Si prefieres pagar más tarde, el pedido queda pendiente en <Link to="/mis-pedidos">Mis pedidos</Link>. El stock se descuenta al aprobarse un pago.</p>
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
