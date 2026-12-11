import { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, MapPin, Phone, UserRound, Globe } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { register } from '../services/auth.service';
import { useAuth } from '../hooks/useAuth';
import { API_URL } from '../config/env';
import { isStrongPassword, PASSWORD_RULES_MESSAGE } from '../utils/password';

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;

function validate(form) {
  const errors = {};
  if (!form.nombre_completo.trim()) errors.nombre_completo = 'El nombre es obligatorio.';
  if (!form.correo.trim()) errors.correo = 'El correo electrónico es obligatorio.';
  else if (!EMAIL_FORMAT.test(form.correo.trim())) errors.correo = 'Correo electrónico inválido.';
  if (!form.contrasena) errors.contrasena = 'La contraseña es obligatoria.';
  else if (!isStrongPassword(form.contrasena)) errors.contrasena = PASSWORD_RULES_MESSAGE;
  if (!form.confirmar_contrasena) errors.confirmar_contrasena = 'Confirma tu contraseña.';
  else if (form.contrasena !== form.confirmar_contrasena) errors.confirmar_contrasena = 'Las contraseñas no coinciden.';
  return errors;
}

export default function SignupPage() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ nombre_completo: '', correo: '', contrasena: '', confirmar_contrasena: '', direccion: '', telefono: '' });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  if (isAuthenticated) return <main className="auth-page"><div className="auth-form-wrap" style={{ maxWidth: 420, textAlign: 'center' }}><p className="eyebrow purple">YA TIENES UNA SESIÓN ABIERTA</p><h2>Hola, {user?.nombre_completo || user?.nombre || 'ciclista'}</h2><p className="auth-subtitle">Para crear una cuenta nueva primero cierra la sesión actual.</p><button type="button" className="button button-primary button-wide" onClick={logout}>Cerrar sesión y crear cuenta</button><p className="auth-switch"><Link to="/">Volver a la tienda</Link></p></div></main>;
  function change(event) { const { name, value } = event.target; setForm({ ...form, [name]: value }); setFieldErrors((current) => { const { [name]: _removed, ...rest } = current; return rest; }); }
  async function submit(event) {
    event.preventDefault(); setError('');
    const errors = validate(form);
    if (Object.keys(errors).length) { setFieldErrors(errors); return; }
    setFieldErrors({}); setSubmitting(true);
    try { await register({ ...form, nombre_completo: form.nombre_completo.trim(), correo: form.correo.trim() }); navigate('/login', { replace: true, state: { registered: true } }); }
    catch (err) { if (/correo/i.test(err.message)) setFieldErrors({ correo: err.message }); else if (/contraseñas no coinciden/i.test(err.message)) setFieldErrors({ confirmar_contrasena: err.message }); else if (/contraseña/i.test(err.message)) setFieldErrors({ contrasena: err.message }); else setError(err.message); }
    finally { setSubmitting(false); }
  }
  return <main className="auth-page"><div className="auth-shell register-shell"><section className="auth-visual"><Link to="/" className="brand auth-brand" aria-label="BikeGo"><img className="brand-image" src="/images/bikego-logo.png" alt="BikeGo" /></Link><div className="auth-visual-copy"><p className="eyebrow">LA PRÓXIMA RUTA</p><h1>Empieza<br />aquí.</h1><p>Crea tu cuenta para guardar tus pedidos y hacer más fácil tu próxima compra.</p></div><div className="auth-visual-note">Una cuenta, muchos caminos.</div></section><section className="auth-panel"><Link className="auth-back" to="/">← Volver a la tienda</Link><div className="auth-form-wrap"><p className="eyebrow purple">ÚNETE A BIKEGO</p><h2>Crea tu cuenta</h2><p className="auth-subtitle">Regístrate como cliente para completar tus pedidos.</p>{error && <div className="notice notice-error"><AlertCircle size={17} />{error}</div>}

            {/* Botón de Google Sign-In */}
            <button type="button" className="button button-google button-wide" onClick={() => { window.location.href = `${API_URL.replace('/api', '')}/auth/google`; }}>
              <Globe size={18} /> Continuar con Google
            </button>

            <div className="auth-divider"><span>o regístrate con tu correo</span></div>

            <form onSubmit={submit} className="auth-form" noValidate><label>Nombre de usuario<span className="input-icon"><UserRound size={17} /><input name="nombre_completo" value={form.nombre_completo} onChange={change} placeholder="Tu nombre" autoComplete="name" maxLength="150" aria-invalid={Boolean(fieldErrors.nombre_completo)} /></span>{fieldErrors.nombre_completo && <small className="field-error" role="alert">{fieldErrors.nombre_completo}</small>}</label><label>Correo electrónico<span className="input-icon"><Mail size={17} /><input name="correo" value={form.correo} onChange={change} placeholder="tu@correo.com" autoComplete="email" maxLength="254" aria-invalid={Boolean(fieldErrors.correo)} /></span>{fieldErrors.correo && <small className="field-error" role="alert">{fieldErrors.correo}</small>}</label><label>Contraseña<span className="input-icon"><LockKeyhole size={17} /><input className="password-input" name="contrasena" type={showPassword ? 'text' : 'password'} value={form.contrasena} onChange={change} placeholder="Mínimo 8 caracteres" autoComplete="new-password" maxLength="31" aria-invalid={Boolean(fieldErrors.contrasena)} /><button type="button" className="password-toggle" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>{fieldErrors.contrasena && <small className="field-error" role="alert">{fieldErrors.contrasena}</small>}<small className="field-hint">Entre 8 y 30 caracteres, con mayúscula, minúscula, número y carácter especial.</small></label><label>Confirmar contraseña<span className="input-icon"><LockKeyhole size={17} /><input className="password-input" name="confirmar_contrasena" type={showConfirmPassword ? 'text' : 'password'} value={form.confirmar_contrasena} onChange={change} placeholder="Repite tu contraseña" autoComplete="new-password" maxLength="31" aria-invalid={Boolean(fieldErrors.confirmar_contrasena)} /><button type="button" className="password-toggle" aria-label={showConfirmPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showConfirmPassword} onClick={() => setShowConfirmPassword((visible) => !visible)}>{showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>{fieldErrors.confirmar_contrasena && <small className="field-error" role="alert">{fieldErrors.confirmar_contrasena}</small>}</label><div className="auth-two-fields"><label>Dirección <small>(opcional)</small><span className="input-icon"><MapPin size={17} /><input name="direccion" value={form.direccion} onChange={change} placeholder="Dirección" autoComplete="street-address" maxLength="255" /></span></label><label>Teléfono <small>(opcional)</small><span className="input-icon"><Phone size={17} /><input name="telefono" type="tel" value={form.telefono} onChange={change} placeholder="+57 300 000 0000" autoComplete="tel" maxLength="30" /></span></label></div><button className="button button-primary button-wide" disabled={submitting}>{submitting ? 'Creando cuenta…' : 'Crear cuenta'} <ArrowRight size={17} /></button></form><p className="auth-switch">¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></p></div></section></div></main>;
}
