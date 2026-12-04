import { useState } from 'react';
import { AlertCircle, ArrowRight, Mail, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { forgotPassword } from '../services/auth.service';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault(); setError(''); setMessage(''); setSubmitting(true);
    try { const result = await forgotPassword(email); setMessage(result.message); }
    catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  }

  return <main className="auth-page"><div className="auth-shell">
    <section className="auth-visual"><Link to="/" className="brand auth-brand" aria-label="BikeGo"><img className="brand-image" src="/images/bikego-logo.png" alt="BikeGo" /></Link><div className="auth-visual-copy"><p className="eyebrow">RECUPERAR ACCESO</p><h1>Pasa a veces.<br />Te ayudamos a volver.</h1><p>Te enviaremos un enlace seguro para elegir una nueva contraseña.</p></div><div className="auth-visual-note"><ShieldCheck size={17} /> El enlace funciona una sola vez y caduca en 1 hora.</div></section>
    <section className="auth-panel"><Link className="auth-back" to="/login">← Volver a iniciar sesión</Link><div className="auth-form-wrap"><p className="eyebrow purple">CONTRASEÑA OLVIDADA</p><h2>Recupera tu cuenta</h2><p className="auth-subtitle">Escribe el correo con el que te registraste.</p>
      {error && <div className="notice notice-error"><AlertCircle size={17} />{error}</div>}
      {message && <div className="notice notice-success">{message}</div>}
      <form onSubmit={submit} className="auth-form"><label>Correo electrónico<span className="input-icon"><Mail size={17} /><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" autoComplete="email" required /></span></label><button className="button button-primary button-wide" disabled={submitting}>{submitting ? 'Enviando…' : 'Enviar enlace'} <ArrowRight size={17} /></button></form>
      <small className="auth-legal">Solo aplica a cuentas de cliente. Si entras con Google, usa el botón «Continuar con Google».</small>
    </div></section></div></main>;
}
