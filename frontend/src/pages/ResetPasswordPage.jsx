import { useState } from 'react';
import { AlertCircle, ArrowRight, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { resetPassword } from '../services/auth.service';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  function validatePassword(password) {
    if (password.length < 8) return 'Mínimo 8 caracteres';
    if (!/[A-Z]/.test(password)) return 'Al menos 1 mayúscula';
    if (!/[a-z]/.test(password)) return 'Al menos 1 minúscula';
    if (!/[0-9]/.test(password)) return 'Al menos 1 número';
    if (!/[^A-Za-z0-9]/.test(password)) return 'Al menos 1 carácter especial';
    return null;
  }
  async function submit(event) {
    event.preventDefault(); setError('');
    const pwdError = validatePassword(password);
    if (pwdError) { setError(pwdError); return; }
    if (password !== confirm) { setError('Las contraseñas no coinciden'); return; }
    setSubmitting(true);
    try { await resetPassword(token, password); navigate('/login', { replace: true, state: { passwordReset: true } }); }
    catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  }
  return <main className="auth-page"><div className="auth-shell">
    <section className="auth-visual"><Link to="/" className="brand auth-brand" aria-label="BikeGo"><img className="brand-image" src="/images/bikego-logo.png" alt="BikeGo" /></Link><div className="auth-visual-copy"><p className="eyebrow">NUEVA CONTRASEÑA</p><h1>Elige una clave<br />que recuerdes.</h1><p>Usa al menos 8 caracteres.</p></div><div className="auth-visual-note"><ShieldCheck size={17} /> Tu clave anterior dejará de funcionar.</div></section>
    <section className="auth-panel"><Link className="auth-back" to="/login">← Volver a iniciar sesión</Link><div className="auth-form-wrap"><p className="eyebrow purple">RESTABLECER</p><h2>Nueva contraseña</h2>
      {!token ? (
        <>
          <div className="notice notice-error"><AlertCircle size={17} />El enlace no es válido. Solicita uno nuevo.</div>
          <p className="auth-switch"><Link to="/recuperar-password">Solicitar otro enlace</Link></p>
        </>
      ) : (
        <>
          {error && <div className="notice notice-error"><AlertCircle size={17} />{error}</div>}
          <form onSubmit={submit} className="auth-form">
            <label>Nueva contraseña<span className="input-icon"><LockKeyhole size={17} /><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={8} autoComplete="new-password" required /></span></label>
            <label>Repite la contraseña<span className="input-icon"><LockKeyhole size={17} /><input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} minLength={8} autoComplete="new-password" required /></span></label>
            <button className="button button-primary button-wide" disabled={submitting}>{submitting ? 'Guardando…' : 'Guardar contraseña'} <ArrowRight size={17} /></button>
          </form>
          <p className="auth-switch">¿El enlace caducó? <Link to="/recuperar-password">Solicita otro</Link></p>
        </>
      )}
    </div></section></div></main>;
}