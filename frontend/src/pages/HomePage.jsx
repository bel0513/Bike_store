import { useEffect, useState } from 'react';
import { ArrowRight, Bike, CheckCircle2, Headphones, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { getArticulos } from '../services/articulos.service';
import { ACCESSORY_CATEGORIES, BICYCLE_CATEGORIES } from '../utils/catalog';

const bicycleCategory = (slug) => BICYCLE_CATEGORIES.find((category) => category.slug === slug);
const accessoryCategory = ACCESSORY_CATEGORIES[0];

const HOME_CATEGORIES = [
  { ...bicycleCategory('montaña'), label: 'MTB', tagline: 'Aventura en cada terreno' },
  { ...bicycleCategory('carretera'), label: 'Ruta', tagline: 'Velocidad y alto rendimiento' },
  { ...bicycleCategory('urbana'), label: 'Urbana', tagline: 'Comodidad en la ciudad' },
  { slug: 'accesorios', label: 'Accesorios', image: accessoryCategory.image, tagline: 'Todo para tu experiencia', path: '/accesorios' }
];

const SHOP_PROMISES = [
  { Icon: CheckCircle2, title: 'Garantías', description: 'Consulta las condiciones con la tienda.' },
  { Icon: Truck, title: 'Envíos', description: 'Coordina el costo y la entrega con la tienda.' },
  { Icon: ShieldCheck, title: 'Compra segura', description: 'Pago simulado, sin cargos reales.' },
  { Icon: Headphones, title: 'Soporte', description: 'Contáctanos si necesitas ayuda.' }
];

export default function HomePage() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    getArticulos().then(setArticles).catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, []);

  return (
    <main className="home-page">
      <section className="section-block home-category-section page-width" aria-labelledby="home-categories-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow purple">EXPLORA TU PRÓXIMA RUTA</p>
            <h2 id="home-categories-title">Explorar por categoría</h2>
            <p className="section-lead">Encuentra la bicicleta perfecta para tu estilo de vida.</p>
          </div>
          <Link className="text-link" to="/bicicletas">Ver todas <ArrowRight size={16} /></Link>
        </div>
        <div className="home-category-grid">
          {HOME_CATEGORIES.map((category) => (
            <Link
              className="home-category-card"
              to={category.path || `/categoria/${encodeURIComponent(category.slug)}`}
              key={category.slug}
              aria-label={`Explorar categoría ${category.label}`}
            >
              <div className="home-category-photo"><img src={category.image} alt="" loading="lazy" /></div>
              <div className="home-category-copy">
                <div><h3>{category.label}</h3><p>{category.tagline}</p></div>
                <span className="home-category-arrow" aria-hidden="true"><ArrowRight size={17} /></span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="section-block home-featured-section" aria-labelledby="home-featured-title">
        <div className="page-width">
          <div className="section-heading">
            <div>
              <p className="eyebrow purple">LISTAS PARA RODAR</p>
              <h2 id="home-featured-title">Productos destacados</h2>
              <p className="section-lead">Una selección del catálogo BikeGo, con disponibilidad consultada en tiempo real.</p>
            </div>
            <Link className="text-link" to="/catalogo">Ver todos los productos <ArrowRight size={16} /></Link>
          </div>
          {loading ? <div className="loading-line">Cargando productos…</div> : error ? <div className="notice notice-error">No fue posible consultar el catálogo: {error}</div> : articles.length ? <div className="product-grid">{articles.slice(0, 4).map((article, index) => <ProductCard key={article.id_articulo} article={article} index={index} />)}</div> : <div className="empty-catalog"><div className="empty-icon"><Bike size={25} /></div><h3>Pronto habrá nuevos productos</h3><p>Aún no hay artículos publicados. Cuando se carguen en la tienda aparecerán aquí.</p><Link to="/catalogo" className="button button-primary">Explorar catálogo <ArrowRight size={16} /></Link></div>}
        </div>
      </section>

      <section className="home-promo" aria-labelledby="home-promo-title">
        <div className="page-width home-promo-inner">
          <div className="home-promo-copy">
            <p className="eyebrow">ACCESORIOS Y EQUIPO</p>
            <h2 id="home-promo-title">Equípate para llegar más lejos</h2>
            <p>Desde cascos hasta ropa técnica, todo lo que necesitas para una mejor experiencia sobre la bici.</p>
            <Link to="/accesorios" className="button button-light">Ver accesorios <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>

      <section className="home-benefits page-width" aria-labelledby="home-benefits-title">
        <div className="home-benefits-heading">
          <h2 id="home-benefits-title">¿Por qué elegir BikeGo?</h2>
          <p>Más que una tienda, somos una comunidad de ciclistas.</p>
        </div>
        <div className="home-benefits-grid">
          {SHOP_PROMISES.map(({ Icon, title, description }) => (
            <article className="home-benefit" key={title}>
              <span className="home-benefit-icon"><Icon size={20} strokeWidth={1.8} /></span>
              <div><h3>{title}</h3><p>{description}</p></div>
            </article>
          ))}
        </div>
      </section>

      <section className="section-block accessories-section" id="accesorios" aria-labelledby="accessory-categories-title">
        <div className="page-width">
          <div className="section-heading">
            <div>
              <p className="eyebrow purple">EQUÍPATE PARA RODAR</p>
              <h2 id="accessory-categories-title">Explora nuestros accesorios</h2>
              <p className="section-lead">Elige el tipo de accesorio que necesitas para tu próxima salida.</p>
            </div>
            <Link className="text-link" to="/accesorios">Ver accesorios <ArrowRight size={16} /></Link>
          </div>
          <div className="accessory-category-grid">
            {ACCESSORY_CATEGORIES.map((category) => (
              <Link className="accessory-category-card" to={`/categoria/${encodeURIComponent(category.slug)}`} key={category.slug}>
                <img src={category.image} alt={category.label} loading="lazy" />
                <div className="accessory-category-copy"><h3>{category.label}</h3><p>{category.tagline}</p><span className="button button-primary">Ver productos <ArrowRight size={15} /></span></div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
