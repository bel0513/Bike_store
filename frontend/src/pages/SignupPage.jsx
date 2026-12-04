import { useState } from 'react';
import { AlertCircle, ArrowRight, LockKeyhole, Mail, MapPin, Phone, UserRound, Globe } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { register } from '../services/auth.service';
import { useAuth } from '../hooks/useAuth';
import { API_URL } from '../config/env';

export default function SignupPage() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ 
    nombre_completo: '', 
    correo: '', 
    contrasena: '', 
    confirmarContrasena: '',
    direccion: '', 
    telefono: '' 
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  if (isAuthenticated) return <main className="auth-page"><div className="auth-form-wrap" style={{ maxWidth: 420, textAlign: 'center' }}><p className="eyebrow purple">YA TIENES UNA SESIÓN ABIERTA</p><h2>Hola, {user?.nombre_completo || user?.nombre || 'ciclista'}</h2><p className="auth-subtitle">Para crear una cuenta nueva primero cierra la sesión actual.</p><button type="button" className="button button-primary button-wide" onClick={logout}>Cerrar sesión y crear cuenta</button><p className="auth-switch"><Link to="/">Volver a la tienda</Link></p></div></main>;
  function change(event) { setForm({ ...form, [event.target.name]: event.target.value }); setError(''); }
  function validatePassword(password) {
    if (password.length < 8) return 'Mínimo 8 caracteres';
    if (!/[A-Z]/.test(password)) return 'Al menos 1 mayúscula';
    if (!/[a-z]/.test(password)) return 'Al menos 1 minúscula';
    if (!/[0-9]/.test(password)) return 'Al menos 1 número';
    if (!/[^A-Za-z0-9]/.test(password)) return 'Al menos 1 carácter especial';
    return null;
  }
  async function submit(event) {
    event.preventDefault(); setError(''); setSubmitting(true);
    const pwdError = validatePassword(form.contrasena);
    if (pwdError) { setError(pwdError); setSubmitting(false); return; }
    if (form.contrasena !== form.confirmarContrasena) { setError('Las contraseñas no coinciden'); setSubmitting(false); return; }
    try { await register(form); navigate('/login', { replace: true, state: { registered: true } }); }
    catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  }
  return <main className="auth-page"><div className="auth-shell register-shell"><section className="auth-visual"><Link to="/" className="brand auth-brand" aria-label="BikeGo"><img className="brand-image" src="/images/bikego-logo.png" alt="BikeGo" /></Link><div className="auth-visual-copy"><p className="eyebrow">LA PRÓXIMA RUTA</p><h1>Empieza<br />aquí.</h1><p>Crea tu cuenta para guardar tus pedidos y hacer más fácil tu próxima compra.</p></div><div className="auth-visual-note">Una cuenta, muchos caminos.</div></section><section className="auth-panel"><Link className="auth-back" to="/">← Volver a la tienda</Link><div className="auth-form-wrap"><p className="eyebrow purple">ÚNETE A BIKEGO</p><h2>Crea tu cuenta</h2><p className="auth-subtitle">Regístrate como cliente para completar tus pedidos.</p>{error && <div className="notice notice-error"><AlertCircle size={17} />{error}</div>}
            <button type="button" className="button button-google button-wide" onClick={() => { window.location.href = `${API_URL.replace('/api', '')}/auth/google`; }}>
              <Globe size={18} /> Continuar con Google
            </button>
            <div className="auth-divider"><span>o regístrate con tu correo</span></div>
            <form onSubmit={submit} className="auth-form">
              <label>Nombre completo<span className="input-icon"><UserRound size={17} /><input name="nombre_completo" value={form.nombre_completo} onChange={change} placeholder="Tu nombre" autoComplete="name" maxLength="150" required /></span></label>
              <label>Correo electrónico<span className="input-icon"><Mail size={17} /><input name="correo" type="email" value={form.correo} onChange={change} placeholder="tu@correo.com" autoComplete="email" maxLength="254" required /></span></label>
              <label>Contraseña<span className="input-icon"><LockKeyhole size={17} /><input name="contrasena" type="password" value={form.contrasena} onChange={change} placeholder="Mínimo 8 caracteres, mayúscula, minúscula, número, especial" autoComplete="new-password" minLength="8" maxLength="72" required /></span></label>
              <label>Confirmar contraseña<span className="input-icon"><LockKeyhole size={17} /><input name="confirmarContrasena" type="password" value={form.confirmarContrasena} onChange={change} placeholder="Repite la contraseña" autoComplete="new-password" required /></span></label>
              <div className="auth-two-fields">
                <label>Dirección <small>(opcional)</small><span className="input-icon"><MapPin size={17} /><input name="direccion" value={form.direccion} onChange={change} placeholder="Dirección" autoComplete="street-address" maxLength="255" /></span></label>
                <label>Teléfono <small>(opcional)</small><span className="input-icon"><Phone size={17} /><input name="telefono" type="tel" value={form.telefono} onChange={change} placeholder="+57 300 000 0000" autoComplete="tel" maxLength="30" /></span></label>
              </div>
              <button className="button button-primary button-wide" disabled={submitting}>{submitting ? 'Creando cuenta…' : 'Crear cuenta'} <ArrowRight size={17} /></button>
            </form>
            <p className="auth-switch">¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></p>
          </div></section></div></main>;
}