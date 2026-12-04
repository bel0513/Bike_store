import { useEffect, useState } from 'react';
import { Check, ClipboardList, CreditCard, MapPin, PackageCheck } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { getPedido } from '../services/pedidos.service';
import { formatCOP } from '../utils/catalog';

export default function OrderPage() {
  const { id } = useParams();
  const location = useLocation();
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
  return <main className="page-width order-confirmation"><div className="confirmation-icon"><Check size={27} /></div><p className="eyebrow purple">PEDIDO REGISTRADO</p><h1>¡Gracias por elegir BikeGo!</h1><p className="confirmation-lead">Tu pedido quedó creado. El estado y los artículos se guardaron en la tienda.</p><div className={`payment-result-note ${order.pago_simulado ? 'simulated' : ''}`}>{order.pago_simulado ? <><b>Pago de demostración completado</b><span>Método: {order.pago?.metodo_pago || 'Simulado'} · No se cobró dinero ni se usaron datos bancarios reales.</span></> : <><b>Pago pendiente</b><span>Tu pedido está reservado. Completa el pago para confirmarlo.</span><Link to={`/pedido/${order.id_pedido}/pago`} className="button button-primary"><CreditCard size={16} /> Continuar al pago</Link></>}</div><div className="order-card"><div className="order-card-head"><div><small>NÚMERO DE ORDEN</small><h2>{order.numero_orden}</h2></div><span className={`status-pill status-${order.estado}`}>{order.estado}{order.pago_simulado ? ' · demo' : ''}</span></div><div className="order-delivery"><MapPin size={18} /><span>Envío a <b>{[order.direccion_envio, order.ciudad_envio, order.departamento_envio].filter(Boolean).join(', ')}</b></span></div><div className="order-lines">{lines.map((line, index) => <div key={line.id_detalle_pedido || `${line.id_articulo}-${line.color_seleccionado || ''}-${line.talla_seleccionada || ''}-${index}`}><span>{line.cantidad} × {line.nombre_producto}{(line.color_seleccionado || line.talla_seleccionada) && <small className="order-line-variant">{[line.color_seleccionado && `Color: ${line.color_seleccionado}`, line.talla_seleccionada && `Talla: ${line.talla_seleccionada}`].filter(Boolean).join(' · ')}</small>}</span><b>{formatCOP(line.subtotal)}</b></div>)}{Number(order.costo_envio) > 0 && <div><span>Envío</span><b>{formatCOP(order.costo_envio)}</b></div>}</div><div className="summary-total"><span>Total del pedido</span><b>{formatCOP(order.total)}</b></div></div><div className="confirmation-actions"><Link to="/mis-pedidos" className="button button-primary"><ClipboardList size={17} /> Ver mis pedidos</Link><Link to="/" className="button button-outline"><PackageCheck size={17} /> Volver a la tienda</Link></div><p className="fine-print">El inventario se reserva con la orden. La selección de pago solo sirve para probar el flujo; no representa una transacción real.</p></main>;
}
