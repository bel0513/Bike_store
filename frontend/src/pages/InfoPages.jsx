import { ArrowRight, Mail, MapPin, Phone } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatCOP } from '../utils/catalog';

const teamMembers = [
  { initials: 'SR', name: 'Samuel Ramírez' },
  { initials: 'DC', name: 'Daniel S. Cabezas' },
  { initials: 'ÁT', name: 'Ángel A. Toledo' }
];

export function AboutPage() {
  return (
    <main className="about-page">
      <section className="about-intro page-width">
        <div className="about-logo-panel">
          <img src="/images/bikego-logo.png" alt="Logo de BikeGo" />
        </div>
        <div className="about-intro-copy">
          <p className="eyebrow purple">SOBRE NOSOTROS</p>
          <h1>Sobre Nosotros</h1>
          <p>BikeGo es tu tienda de bicicletas y accesorios en Palmira, Valle del Cauca. Nacimos con la pasión por el ciclismo y el deseo de ofrecer las mejores bicicletas y accesorios para todos los niveles. Desde principiantes hasta ciclistas profesionales, en BikeGo encontrarás todo lo que necesitas para disfrutar del camino.</p>
        </div>
      </section>

      <section className="about-mission page-width" aria-labelledby="about-mission-title">
        <p className="eyebrow" id="about-mission-title">NUESTRA MISIÓN</p>
        <p>Promover el ciclismo como estilo de vida saludable y sostenible, brindando productos de calidad y un servicio excepcional a nuestra comunidad ciclista.</p>
      </section>

      <section className="about-team page-width" aria-labelledby="about-team-title">
        <p className="eyebrow purple">NUESTRO EQUIPO</p>
        <h2 id="about-team-title">Conoce a los que hacen que BikeGo funcione</h2>
        <p className="about-team-intro">Somos personas capaces de aprender y esta página la hicimos con el fin de desarrollar habilidades para ejercerlas en la etapa productiva.</p>
        <div className="about-team-grid">
          {teamMembers.map((member) => (
            <article className="about-team-card" key={member.initials}>
              <span className="about-team-avatar" aria-hidden="true">{member.initials}</span>
              <strong>{member.name}</strong>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

export function ContactPage() {
  return (
    <main className="contact-page">
      <section className="contact-hero">
        <div className="page-width">
          <p className="eyebrow">ESTAMOS PARA AYUDARTE</p>
          <h1>Hablemos de tu<br />próxima ruta.</h1>
          <p>¿Tienes preguntas sobre una bicicleta, un pedido o el cuidado de tu equipo? Estos son los canales de atención de BikeGo.</p>
        </div>
      </section>
      <section className="page-width contact-cards">
        <a href="tel:+573001015269" className="contact-card"><span><Phone size={21} /></span><div><small>LLÁMANOS</small><h2>+57 300 101 5269</h2><p>Atención para tus consultas sobre la tienda.</p></div></a>
        <a href="mailto:info@bikego.com" className="contact-card"><span><Mail size={21} /></span><div><small>ESCRÍBENOS</small><h2>info@bikego.com</h2><p>Cuéntanos cómo podemos ayudarte.</p></div></a>
        <div className="contact-card"><span><MapPin size={21} /></span><div><small>UBICACIÓN</small><h2>Palmira, Valle del Cauca</h2><p>BikeGo, tu tienda de bicicletas y accesorios.</p></div></div>
      </section>
      <section className="page-width contact-note">
        <p>También puedes consultar el estado de tus compras desde tu cuenta.</p>
        <Link to="/mis-pedidos" className="button button-primary">Ver mis pedidos <ArrowRight size={16} /></Link>
      </section>
    </main>
  );
}

const WHATSAPP_NUMBER = '573001015269';

const maintenancePlans = [
  {
    id: 'basico',
    name: 'Basico',
    image: '/images/mantenimiento/basico.jpg',
    frequency: '1 a 2 meses',
    includes: [
      'Limpieza superficial y desengrase de la cadena.',
      'Lubricación de transmisión. Revisión de presión y estado de los neumáticos.',
      'Verificación rápida del frenado.'
    ],
    price: 80000
  },
  {
    id: 'intermedio',
    name: 'Intermedio',
    image: '/images/mantenimiento/intermedio.jpg',
    frequency: '4 a 6 meses',
    includes: [
      'Ajuste de cambios y revisión de cables o fundas.',
      'Verificación del desgaste de pastillas de freno o purgado de frenos hidráulicos.',
      'Ajuste de dirección y centrado básico de ruedas.',
      'Revisión de tornillería general.'
    ],
    price: 150000
  },
  {
    id: 'completo',
    name: 'Completo o General',
    image: '/images/mantenimiento/completo.jpg',
    frequency: 'Una vez al año',
    includes: [
      'Desarme completo de la bicicleta pieza por pieza.',
      'Limpieza profunda de todos los componentes.',
      'Cambio de grasa en rodamientos del eje de pedalier, dirección y masas de ruedas.',
      'Sustitución de cables, fundas, líquido tubeless o retenes de suspensión si lo requieren.'
    ],
    price: 350000
  }
];

function scheduleLink(plan) {
  const text = `Hola BikeGo, quiero agendar el mantenimiento ${plan.name}.`;
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

export function MaintenancePage() {
  return (
    <main className="info-page maintenance-page">
      <section className="mnt-hero page-width" style={{ '--mnt-hero-image': "url('/images/mantenimiento/banner.jpg')" }}>
        <h1>¿Sabes en que  estado esta tu bicicleta?</h1>
      </section>
      <section className="mnt-plans page-width" aria-label="Planes de mantenimiento">
        {maintenancePlans.map((plan) => (
          <article className="mnt-card" key={plan.id}>
            <img src={plan.image} alt={`Mantenimiento ${plan.name.toLowerCase()}`} loading="lazy" />
            <div className="mnt-card-body">
              <small className="mnt-tag">MANTENIMIENTO</small>
              <h2>{plan.name}</h2>
              <h3>Cuándo se hace:</h3>
              <p className="mnt-frequency">{plan.frequency}</p>
              <h3>Qué incluye:</h3>
              <ul>{plan.includes.map((item) => <li key={item}>{item}</li>)}</ul>
              <strong className="mnt-price">{formatCOP(plan.price)}</strong>
              <a className="mnt-button" href={scheduleLink(plan)} target="_blank" rel="noreferrer">Agendar <ArrowRight size={18} /></a>
            </div>
          </article>
        ))}
      </section>
    </main>
  );
}
