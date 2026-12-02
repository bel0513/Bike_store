import { MapPin, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="site-footer" id="contacto">
      <div className="page-width footer-main">
        <div className="footer-brand"><Link to="/" className="brand footer-logo" aria-label="BikeGo"><img className="brand-image" src="/images/bikego-logo.png" alt="BikeGo" /></Link><p>Encuentra tu próxima bicicleta. Diseñada para acompañarte en cada kilómetro.</p><div className="socials"><a href="https://www.instagram.com/" aria-label="Instagram">ig</a><a href="https://www.facebook.com/" aria-label="Facebook">f</a></div></div>
        <div><h3>Explora</h3><Link to="/bicicletas">Bicicletas</Link><Link to="/accesorios">Accesorios</Link><Link to="/categoria/carretera">Ruta / Carretera</Link><Link to="/categoria/urbana">Urbana / Paseo</Link><Link to="/categoria/eléctrica">Eléctricas</Link><Link to="/categoria/montaña">MTB / Montaña</Link></div>
        <div><h3>Te ayudamos</h3><Link to="/mantenimiento">Mantenimiento</Link><Link to="/nosotros">Nosotros</Link><Link to="/contacto">Contacto</Link><Link to="/mis-pedidos">Mis pedidos</Link><Link to="/registro">Crear cuenta</Link></div>
        <div className="footer-promise"><h3>Pedalea con confianza</h3><p><Truck size={17} /> Envíos a toda Colombia</p><p><ShieldCheck size={17} /> Compra segura</p><p><MapPin size={17} /> Hecho para tus rutas</p><Link to="/contacto">Contáctanos</Link></div>
      </div>
      <div className="footer-bottom"><div className="page-width"><span>© {new Date().getFullYear()} BikeGo. Todos los derechos reservados.</span><span>El precio final y la disponibilidad se confirman al crear tu pedido.</span></div></div>
    </footer>
  );
}
