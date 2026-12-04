import { useState } from 'react';
import { AlertCircle, ArrowRight, LockKeyhole, Mail, ShieldCheck, Globe } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { API_URL } from '../config/env';
import { safeStorage } from '../utils/storage';

export default function LoginPage() {
  const { login, isAuthenticated, isAdmin, googleLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '', tipo_usuario: 'cliente' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  if (isAuthenticated) return <Navigate to={location.state?.from || (isAdmin ? '/admin/articulos' : '/mis-pedidos')} replace />;
  function change(event) { setForm({ ...form, [event.target.name]: event.target.value }); }
  async function submit(event) {
    event.preventDefault(); setError(''); setSubmitting(true);
    try { const user = await login(form); const destination = location.state?.from || (user.tipo_usuario === 'administrador' ? '/admin/articulos' : '/'); navigate(destination, { replace: true }); }
    catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  }

  function handleGoogleLogin() {
    // Google nos devuelve a otra página; guardamos a dónde volver (p. ej. /checkout).
    if (location.state?.from) safeStorage.setItem('bikego_post_login', location.state.from);
    else safeStorage.removeItem('bikego_post_login');
    window.location.href = `${API_URL.replace('/api', '')}/auth/google`;
  }
  return <main className="auth-page"><div className="auth-shell"><section className="auth-visual"><Link to="/" className="brand auth-brand" aria-label="BikeGo"><img className="brand-image" src="/images/bikego-logo.png" alt="BikeGo" /></Link><div className="auth-visual-copy"><p className="eyebrow">BIENVENIDO DE VUELTA</p><h1>Tu próxima ruta<br />te está esperando.</h1><p>Inicia sesión y sigue descubriendo nuevas formas de moverte.</p></div><div className="auth-visual-note"><ShieldCheck size={17} /> Tu cuenta y pedidos, en un solo lugar.</div></section><section className="auth-panel"><Link className="auth-back" to="/">← Volver a la tienda</Link><div className="auth-form-wrap"><p className="eyebrow purple">ACCESO A BIKEGO</p><h2>Inicia sesión</h2><p className="auth-subtitle">Ingresa con los datos de tu cuenta.</p>{location.state?.registered && <div className="notice notice-success">Tu cuenta fue creada. Ya puedes iniciar sesión.</div>}{error && <div className="notice notice-error"><AlertCircle size={17} />{error}</div>}

            {/* Botón de Google Sign-In */}
            <button type="button" className="button button-google button-wide" onClick={handleGoogleLogin}>
              <Globe size={18} /> Continuar con Google
            </button>

            <div className="auth-divider"><span>o inicia sesión con tu correo</span></div>

            <form onSubmit={submit} className="auth-form"><label>Tipo de cuenta<select name="tipo_usuario" value={form.tipo_usuario} onChange={change}><option value="cliente">Cliente</option><option value="administrador">Administrador</option></select></label><label>Correo electrónico<span className="input-icon"><Mail size={17} /><input name="email" type="email" value={form.email} onChange={change} placeholder="tu@correo.com" autoComplete="username" required /></span></label><label>Contraseña<span className="input-icon"><LockKeyhole size={17} /><input name="password" type="password" value={form.password} onChange={change} placeholder="Tu contraseña" autoComplete="current-password" required /></span></label><button className="button button-primary button-wide" disabled={submitting}>{submitting ? 'Ingresando…' : 'Ingresar'} <ArrowRight size={17} /></button></form><p className="auth-switch">¿Aún no tienes cuenta? <Link to="/registro">Crear cuenta</Link></p><small className="auth-legal">La contraseña se envía únicamente a la API del servidor para autenticarte.</small></div></section></div></main>;
}
