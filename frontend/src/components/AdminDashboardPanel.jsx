import { useEffect, useRef, useState } from 'react';
import { AlertCircle, DollarSign, ShoppingBag, Users, Package } from 'lucide-react';
import { getDashboard } from '../services/dashboard.service';
import { formatCOP } from '../utils/catalog';

const PRESETS = [
  { id: 'todo', label: 'Todo' },
  { id: 'hoy', label: 'Hoy' },
  { id: 'mes', label: 'Último mes' },
  { id: 'anio', label: 'Último año' },
  { id: 'personalizado', label: 'Personalizado' }
];

const toISO = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function presetRange(id) {
  const end = new Date();
  const start = new Date();
  if (id === 'mes') start.setMonth(start.getMonth() - 1);
  else if (id === 'anio') start.setFullYear(start.getFullYear() - 1);
  else if (id === 'todo') return { desde: '', hasta: '' };
  return { desde: toISO(start), hasta: toISO(end) };
}

function periodLabel(periodo, agrupacion) {
  if (agrupacion === 'dia') { const [, month, day] = periodo.split('-'); return `${day}/${month}`; }
  const [year, month] = periodo.split('-');
  return new Intl.DateTimeFormat('es-CO', { month: 'short', year: 'numeric' }).format(new Date(Number(year), Number(month) - 1, 1));
}

export default function AdminDashboardPanel() {
  const [preset, setPreset] = useState('todo');
  const [range, setRange] = useState({ desde: '', hasta: '' });
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  function choosePreset(id) {
    setPreset(id);
    if (id !== 'personalizado') setRange(presetRange(id));
  }

  useEffect(() => {
    if (preset === 'personalizado' && (!range.desde || !range.hasta)) { setError('Selecciona la fecha inicial y la final.'); return; }
    if (range.desde && range.hasta && range.desde > range.hasta) { setError('La fecha inicial no puede ser posterior a la fecha final.'); return; }
    const current = ++requestId.current; // evita que una respuesta vieja pise a una más reciente
    setLoading(true); setError('');
    getDashboard(range)
      .then((result) => { if (current === requestId.current) setData(result); })
      .catch((err) => { if (current === requestId.current) setError(err.message); })
      .finally(() => { if (current === requestId.current) setLoading(false); });
  }, [preset, range]);

  const metrics = data?.metricas;
  const series = data?.ventas_por_periodo || [];
  const top = data?.productos_mas_vendidos || [];
  const maxIncome = Math.max(...series.map((item) => Number(item.ingresos)), 1);
  const maxUnits = Math.max(...top.map((item) => item.unidades), 1);
  const empty = data?.sin_datos && !error;

  return <section className="admin-dashboard">
    <div className="admin-panel-heading"><div><p className="eyebrow purple">INDICADORES</p><h2>Dashboard de ventas</h2></div></div>

    <div className="dashboard-filters" role="group" aria-label="Rango de fechas">
      {PRESETS.map((item) => <button type="button" key={item.id} className={preset === item.id ? 'active' : ''} aria-pressed={preset === item.id} onClick={() => choosePreset(item.id)}>{item.label}</button>)}
      {preset === 'personalizado' && <span className="dashboard-dates">
        <label>Desde<input type="date" value={range.desde} max={range.hasta || undefined} onChange={(e) => setRange({ ...range, desde: e.target.value })} /></label>
        <label>Hasta<input type="date" value={range.hasta} min={range.desde || undefined} onChange={(e) => setRange({ ...range, hasta: e.target.value })} /></label>
      </span>}
    </div>

    {error && <div className="notice notice-error" role="alert"><AlertCircle size={17} />{error}</div>}
    {empty && <div className="notice notice-error" role="alert"><AlertCircle size={17} />Datos incompletos: no hay ventas completadas en el rango seleccionado.</div>}
    {loading && !data ? <div className="loading-line">Cargando métricas…</div> : metrics && !error && !empty && <div className={loading ? 'dashboard-body is-loading' : 'dashboard-body'}>
      <div className="dashboard-cards">
        <article className="dashboard-card"><span className="dashboard-icon"><DollarSign size={18} /></span><small>Ingresos generados</small><strong>{formatCOP(metrics.ingresos_totales)}</strong></article>
        <article className="dashboard-card"><span className="dashboard-icon"><ShoppingBag size={18} /></span><small>Pedidos completados</small><strong>{metrics.pedidos_completados}</strong></article>
        <article className="dashboard-card"><span className="dashboard-icon"><Package size={18} /></span><small>Unidades vendidas</small><strong>{metrics.unidades_vendidas}</strong></article>
        <article className="dashboard-card"><span className="dashboard-icon"><Users size={18} /></span><small>Clientes registrados</small><strong>{metrics.clientes_registrados}</strong><em>total acumulado</em></article>
      </div>

      <div className="dashboard-charts">
        <section className="dashboard-chart">
          <h3>Ventas por {data.filtros.agrupacion === 'dia' ? 'día' : 'mes'}</h3>
          <div className="dashboard-bars" role="img" aria-label={`Ingresos por ${data.filtros.agrupacion === 'dia' ? 'día' : 'mes'}`}>
            {series.map((item) => <div className="dashboard-bar" key={item.periodo} title={`${periodLabel(item.periodo, data.filtros.agrupacion)}: ${formatCOP(item.ingresos)} · ${item.pedidos} pedido(s)`}><i style={{ height: `${Math.max((Number(item.ingresos) / maxIncome) * 100, 3)}%` }} /></div>)}
          </div>
          {series.length > 0 && <div className="dashboard-axis"><span>{periodLabel(series[0].periodo, data.filtros.agrupacion)}</span><span>{periodLabel(series[series.length - 1].periodo, data.filtros.agrupacion)}</span></div>}
        </section>

        <section className="dashboard-chart">
          <h3>Productos más vendidos</h3>
          <ol className="dashboard-top">
            {top.map((item, index) => <li key={item.id_articulo}><div className="dashboard-top-head"><b>{index + 1}. {item.nombre}</b><span>{item.unidades} {item.unidades === 1 ? 'unidad' : 'unidades'}</span></div><div className="dashboard-top-track"><i style={{ width: `${(item.unidades / maxUnits) * 100}%` }} /></div><small>{formatCOP(item.ingresos)}</small></li>)}
          </ol>
        </section>
      </div>
      <p className="fine-print">Se cuentan los pedidos en estado pagado, según su fecha de creación. Los clientes registrados no dependen del rango de fechas.</p>
    </div>}
  </section>;
}
