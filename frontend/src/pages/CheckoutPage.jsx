import { useState } from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole, MapPin, PackageCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../context/CartContext';
import { createPedido } from '../services/pedidos.service';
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

export default function CheckoutPage() {
  const { user } = useAuth();
  const { items, total, clearCart } = useCart();
  const navigate = useNavigate();
  const [form, setForm] = useState({ departamento_envio: '', ciudad_envio: '', telefono_envio: user?.telefono || '' });
  const [paymentMethod, setPaymentMethod] = useState('nequi');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!items.length) return <main className="page-width empty-cart"><PackageCheck size={36} /><h1>No hay productos para confirmar</h1><Link to="/">Volver al catálogo</Link></main>;
  function change(event) { setForm({ ...form, [event.target.name]: event.target.value }); }
  async function submit(event) {
    event.preventDefault(); setError(''); setSubmitting(true);
    try {
      const order = await createPedido({
        ...form,
        metodo_pago_simulado: paymentMethod,
        items: items.map((item) => ({
          id_articulo: Number(item.id_articulo),
          cantidad: Number(item.cantidad),
          color_seleccionado: item.color_seleccionado || null,
          talla_seleccionada: item.talla_seleccionada || null
        }))
      });
      clearCart(); navigate(`/pedido/${order.id_pedido}`, { state: { order } });
    } catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  }

  return <main className="page-width checkout-page"><div className="breadcrumbs"><Link to="/carrito"><ArrowLeft size={14} /> Volver al carrito</Link><span>/</span><span>Datos de envío</span></div><div className="page-title"><div><p className="eyebrow purple">UN PASO MÁS</p><h1>Confirma tu pedido</h1></div><span className="secure-note"><LockKeyhole size={15} /> Pedido protegido</span></div><div className="checkout-layout"><form className="checkout-form" onSubmit={submit}><div className="checkout-form-heading"><span><MapPin size={19} /></span><div><h2>¿A dónde enviamos?</h2><p>Agrega los datos para coordinar la entrega contigo.</p></div></div>{error && <div className="notice notice-error">{error}</div>}<label>Departamento<input name="departamento_envio" autoComplete="address-level1" value={form.departamento_envio} onChange={change} placeholder="Ej. Cundinamarca" maxLength="100" required /></label><label>Ciudad o municipio<input name="ciudad_envio" autoComplete="address-level2" value={form.ciudad_envio} onChange={change} placeholder="Ej. Bogotá" maxLength="100" required /></label><label>Teléfono de contacto<input name="telefono_envio" type="tel" autoComplete="tel" value={form.telefono_envio} onChange={change} placeholder="+57 300 000 0000" maxLength="30" /></label>
      <fieldset className="simulated-payment-fieldset"><legend>Elige un método para la simulación</legend><p className="simulated-payment-warning"><LockKeyhole size={14} /> Pago simulado: no se hace ningún cobro y nunca ingreses datos reales de tarjeta o cuenta.</p><div className="simulated-payment-options">{SIMULATED_PAYMENT_METHODS.map((method) => <label className={paymentMethod === method.value ? 'selected' : ''} key={method.value}><input type="radio" name="metodo_pago_simulado" value={method.value} checked={paymentMethod === method.value} onChange={() => setPaymentMethod(method.value)} /><span className="payment-method-mark">{method.mark}</span><b>{method.label}</b></label>)}</div><small className="simulated-payment-hint">Solo registramos el nombre del método elegido y una referencia que dice “SIMULADO”. Esta pantalla no pide número, vencimiento ni CVV.</small></fieldset>
      <div className="checkout-contact">Pedido a nombre de <b>{user?.nombre_completo || user?.nombre}</b></div><button className="button button-primary button-wide" type="submit" disabled={submitting}>{submitting ? 'Creando pedido…' : 'Crear pedido y simular pago'} <ArrowRight size={17} /></button><p className="checkout-payment-note">El pedido quedará marcado como pagado únicamente dentro de esta demostración. No hay pasarela ni transacción de dinero real.</p></form><aside className="cart-summary checkout-summary"><h2>Tu pedido</h2>{items.map((item) => <div className="checkout-line" key={item.cart_key}><span>{item.cantidad} × {item.nombre}{(item.color_seleccionado || item.talla_seleccionada) && <small className="checkout-variant">{[item.color_seleccionado && `Color: ${item.color_seleccionado}`, item.talla_seleccionada && `Talla: ${item.talla_seleccionada}`].filter(Boolean).join(' · ')}</small>}</span><b>{formatCOP(Number(item.precio) * Number(item.cantidad))}</b></div>)}<div className="summary-total"><span>Subtotal estimado</span><b>{formatCOP(total)}</b></div><p>El servidor valida precio y stock. El envío se coordina por separado.</p><div className="checkout-simulation-tag">DEMO · SIN COBROS REALES</div></aside></div></main>;
}
