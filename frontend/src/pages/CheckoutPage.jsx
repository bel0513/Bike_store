import { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, LockKeyhole, MapPin, PackageCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../context/CartContext';
import { createPedido } from '../services/pedidos.service';
import { getProfile } from '../services/auth.service';
import { formatCOP } from '../utils/catalog';
import { discountedPrice, hasDiscount } from '../utils/pricing';
import { SHIPPING_COST } from '../utils/shipping';
import { STOCK_UNAVAILABLE_MESSAGE } from '../utils/cart';

const ADDRESS_ERROR = 'Debe ingresar una dirección de envío válida';

export default function CheckoutPage() {
  const { user } = useAuth();
  const { items, total, clearCart } = useCart();
  const navigate = useNavigate();
  const [form, setForm] = useState({ departamento_envio: '', ciudad_envio: '', direccion_envio: '', telefono_envio: user?.telefono || '' });
  const [savedAddress, setSavedAddress] = useState('');   // dirección guardada en "Mi perfil"
  const [mode, setMode] = useState('new');                // 'saved' | 'new'
  const [invalid, setInvalid] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Trae la dirección y el teléfono guardados en el perfil para ofrecerlos como opción.
  useEffect(() => {
    let active = true;
    getProfile().then((res) => {
      if (!active) return;
      const address = String(res.user?.direccion || '').trim();
      setSavedAddress(address);
      if (address) setMode('saved');
      setForm((current) => ({ ...current, telefono_envio: current.telefono_envio || res.user?.telefono || '' }));
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  if (!items.length) return <main className="page-width empty-cart"><PackageCheck size={36} /><h1>No hay productos para confirmar</h1><Link to="/">Volver al catálogo</Link></main>;

  const grandTotal = total + SHIPPING_COST;

  function change(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setInvalid((current) => current.filter((field) => field !== name));
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setError('');

    const address = mode === 'saved' ? savedAddress : form.direccion_envio.trim();
    const missing = [];
    if (!form.departamento_envio.trim()) missing.push('departamento_envio');
    if (!form.ciudad_envio.trim()) missing.push('ciudad_envio');
    if (!address) missing.push('direccion_envio');
    if (missing.length) {
      setInvalid(missing);
      setError(ADDRESS_ERROR);
      formElement.elements[missing[0]]?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const order = await createPedido({
        departamento_envio: form.departamento_envio.trim(),
        ciudad_envio: form.ciudad_envio.trim(),
        direccion_envio: address,
        telefono_envio: form.telefono_envio.trim(),
        items: items.map((item) => ({
          id_articulo: Number(item.id_articulo),
          cantidad: Number(item.cantidad),
          color_seleccionado: item.color_seleccionado || null,
          talla_seleccionada: item.talla_seleccionada || null
        }))
      });
      clearCart();
      navigate(`/pedido/${order.id_pedido}/pago`, { state: { order } });
    } catch (err) { setError(/existencias insuficientes|no se pudo reservar stock/i.test(err.message) ? STOCK_UNAVAILABLE_MESSAGE : err.message); }
    finally { setSubmitting(false); }
  }

  return <main className="page-width checkout-page">
    <div className="breadcrumbs"><Link to="/carrito"><ArrowLeft size={14} /> Volver al carrito</Link><span>/</span><span>Datos de envío</span></div>
    <div className="page-title"><div><p className="eyebrow purple">UN PASO MÁS</p><h1>Confirma tu pedido</h1></div><span className="secure-note"><LockKeyhole size={15} /> Pedido protegido</span></div>
    <div className="checkout-layout">
      <form className="checkout-form" onSubmit={submit} noValidate>
        <div className="checkout-form-heading"><span><MapPin size={19} /></span><div><h2>¿A dónde enviamos?</h2><p>Agrega los datos para coordinar la entrega contigo.</p></div></div>
        {error && <div className="notice notice-error" role="alert"><AlertCircle size={17} />{error}</div>}

        {savedAddress && (
          <div className="address-choice" role="radiogroup" aria-label="Dirección de envío">
            <label className={`address-option ${mode === 'saved' ? 'selected' : ''}`}>
              <input type="radio" name="address_mode" checked={mode === 'saved'} onChange={() => { setMode('saved'); setInvalid((c) => c.filter((f) => f !== 'direccion_envio')); }} />
              <span><b>Usar mi dirección guardada</b><small>{savedAddress}</small></span>
            </label>
            <label className={`address-option ${mode === 'new' ? 'selected' : ''}`}>
              <input type="radio" name="address_mode" checked={mode === 'new'} onChange={() => setMode('new')} />
              <span><b>Enviar a otra dirección</b></span>
            </label>
          </div>
        )}

        <label>Departamento
          <input name="departamento_envio" autoComplete="address-level1" value={form.departamento_envio} onChange={change} placeholder="Ej. Valle del Cauca" maxLength="100" aria-invalid={invalid.includes('departamento_envio')} />
        </label>
        <label>Ciudad o municipio
          <input name="ciudad_envio" autoComplete="address-level2" value={form.ciudad_envio} onChange={change} placeholder="Ej. Palmira" maxLength="100" aria-invalid={invalid.includes('ciudad_envio')} />
        </label>
        {mode === 'new' && (
          <label>Dirección y detalles
            <input name="direccion_envio" autoComplete="street-address" value={form.direccion_envio} onChange={change} placeholder="Calle, número, barrio, apartamento o referencias" maxLength="255" aria-invalid={invalid.includes('direccion_envio')} />
          </label>
        )}
        <label>Teléfono de contacto
          <input name="telefono_envio" type="tel" autoComplete="tel" value={form.telefono_envio} onChange={change} placeholder="+57 300 000 0000" maxLength="30" />
        </label>

        <div className="checkout-contact">Pedido a nombre de <b>{user?.nombre_completo || user?.nombre}</b></div>
        <button className="button button-primary button-wide" type="submit" disabled={submitting}>{submitting ? 'Creando pedido…' : 'Confirmar y continuar al pago'} <ArrowRight size={17} /></button>
        <p className="checkout-payment-note">Tu pedido se crea como pendiente de pago y reservamos las existencias. En el siguiente paso eliges cómo pagar (pago de demostración, sin cobros reales).</p>
      </form>

      <aside className="cart-summary checkout-summary">
        <h2>Tu pedido</h2>
        {items.map((item) => <div className="checkout-line" key={item.cart_key}><span>{item.cantidad} × {item.nombre}{(item.color_seleccionado || item.talla_seleccionada) && <small className="checkout-variant">{[item.color_seleccionado && `Color: ${item.color_seleccionado}`, item.talla_seleccionada && `Talla: ${item.talla_seleccionada}`].filter(Boolean).join(' · ')}</small>}{hasDiscount(item) && <small className="checkout-variant">-{Number(item.descuento_porcentaje)}% de descuento</small>}</span><b>{formatCOP(discountedPrice(item) * Number(item.cantidad))}</b></div>)}
        <div><span>Subtotal</span><b>{formatCOP(total)}</b></div>
        <div><span>Envío</span><b>{formatCOP(SHIPPING_COST)}</b></div>
        <div className="summary-total"><span>Total a pagar</span><b>{formatCOP(grandTotal)}</b></div>
        <p>El servidor valida precio y existencias al confirmar.</p>
        <div className="checkout-simulation-tag">DEMO · SIN COBROS REALES</div>
      </aside>
    </div>
  </main>;
}
