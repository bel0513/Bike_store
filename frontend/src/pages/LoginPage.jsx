import { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Globe } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { API_URL } from '../config/env';
import { safeStorage } from '../utils/storage';
import { hasMinimumPasswordLength, PASSWORD_MIN_LENGTH_MESSAGE } from '../utils/password';

export default function LoginPage() {
  const { login, isAuthenticated, isAdmin, googleLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [invalid, setInvalid] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  if (isAuthenticated) return <Navigate to={location.state?.from || (isAdmin ? '/admin/articulos' : '/mi-perfil')} replace />;
  function change(event) { const { name, value } = event.target; setForm({ ...form, [name]: value }); if (invalid.includes(name)) setError(''); setInvalid((list) => list.filter((field) => field !== name)); }
  async function submit(event) {
    event.preventDefault(); setError('');
    // Campos obligatorios: se bloquea el envío y se resaltan los que faltan.
    const missing = ['email', 'password'].filter((field) => !form[field].trim());
    if (missing.length) { setInvalid(missing); setError('Completa los campos obligatorios: ' + missing.map((field) => (field === 'email' ? 'correo electrónico' : 'contraseña')).join(' y ') + '.'); return; }
    if (!hasMinimumPasswordLength(form.password)) { setInvalid(['password']); setError(PASSWORD_MIN_LENGTH_MESSAGE); return; }
    setInvalid([]); setSubmitting(true);
    try { const user = await login({ ...form, email: form.email.trim() }); const destination = location.state?.from || (user.tipo_usuario === 'administrador' ? '/admin/articulos' : '/mi-perfil'); navigate(destination, { replace: true }); }
    catch (err) { if (/al menos 8 caracteres/i.test(err.message)) setInvalid(['password']); setError(err.message); }
    finally { setSubmitting(false); }
  }

  function handleGoogleLogin() {
    // Google nos devuelve a otra página; guardamos a dónde volver (p. ej. /checkout).
    if (location.state?.from) safeStorage.setItem('bikego_post_login', location.state.from);
    else safeStorage.removeItem('bikego_post_login');
    window.location.href = `${API_URL.replace('/api', '')}/auth/google`;
  }
  return <main className="auth-page"><div className="auth-shell"><section className="auth-visual"><Link to="/" className="brand auth-brand" aria-label="BikeGo"><img className="brand-image" src="/images/bikego-logo.png" alt="BikeGo" /></Link><div className="auth-visual-copy"><p className="eyebrow">BIENVENIDO DE VUELTA</p><h1>Tu próxima ruta<br />te está esperando.</h1><p>Inicia sesión y sigue descubriendo nuevas formas de moverte.</p></div><div className="auth-visual-note"><ShieldCheck size={17} /> Tu cuenta y pedidos, en un solo lugar.</div></section><section className="auth-panel"><Link className="auth-back" to="/">← Volver a la tienda</Link><div className="auth-form-wrap"><p className="eyebrow purple">ACCESO A BIKEGO</p><h2>Inicia sesión</h2><p className="auth-subtitle">Ingresa con los datos de tu cuenta.</p>{location.state?.registered && <div className="notice notice-success">Tu cuenta fue creada. Ya puedes iniciar sesión.</div>}{location.state?.passwordReset && <div className="notice notice-success">Contraseña actualizada. Ya puedes iniciar sesión.</div>}{error && <div className="notice notice-error" role="alert"><AlertCircle size={17} />{error}</div>}

            {/* Botón de Google Sign-In */}
            <button type="button" className="button button-google button-wide" onClick={handleGoogleLogin}>
              <Globe size={18} /> Continuar con Google
            </button>

            <div className="auth-divider"><span>o inicia sesión con tu correo</span></div>

            <form onSubmit={submit} className="auth-form" noValidate><label>Correo electrónico<span className="input-icon"><Mail size={17} /><input name="email" type="email" value={form.email} onChange={change} placeholder="tu@correo.com" autoComplete="username" aria-invalid={invalid.includes('email')} aria-required="true" /></span></label><label>Contraseña<span className="input-icon"><LockKeyhole size={17} /><input className="password-input" name="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={change} placeholder="Tu contraseña" autoComplete="current-password" aria-invalid={invalid.includes('password')} aria-required="true" /><button type="button" className="password-toggle" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label><button className="button button-primary button-wide" disabled={submitting}>{submitting ? 'Ingresando…' : 'Ingresar'} <ArrowRight size={17} /></button></form><p className="auth-switch"><Link to="/olvide-contrasena">¿Olvidaste tu contraseña?</Link></p><p className="auth-switch">¿Aún no tienes cuenta? <Link to="/registro">Crear cuenta</Link></p><small className="auth-legal">La contraseña se envía únicamente a la API del servidor para autenticarte.</small></div></section></div></main>;
}
