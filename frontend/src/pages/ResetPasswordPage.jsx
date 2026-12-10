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
  const [invalidField, setInvalidField] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault(); setError(''); setInvalidField('');
    if (password.length < 8 || /\s/.test(password) || !/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9\s]/.test(password)) { setError('La contraseña debe tener al menos 8 caracteres, no contener espacios y contar con una mayúscula, una minúscula, un número y un carácter especial.'); setInvalidField('password'); return; }
    if (password !== confirm) { setError('Las contraseñas no coinciden.'); setInvalidField('confirm'); return; }
    setSubmitting(true);
    try { await resetPassword(token, password); navigate('/login', { replace: true, state: { passwordReset: true } }); }
    catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  }

  return <main className="auth-page"><div className="auth-shell">
    <section className="auth-visual"><Link to="/" className="brand auth-brand" aria-label="BikeGo"><img className="brand-image" src="/images/bikego-logo.png" alt="BikeGo" /></Link><div className="auth-visual-copy"><p className="eyebrow">NUEVA CONTRASEÑA</p><h1>Elige una clave<br />que recuerdes.</h1><p>Usa al menos 8 caracteres.</p></div><div className="auth-visual-note"><ShieldCheck size={17} /> Tu clave anterior dejará de funcionar.</div></section>
    <section className="auth-panel"><Link className="auth-back" to="/login">← Volver a iniciar sesión</Link><div className="auth-form-wrap"><p className="eyebrow purple">RESTABLECER</p><h2>Nueva contraseña</h2>
      {!token ? <><div className="notice notice-error"><AlertCircle size={17} />El enlace no es válido. Solicita uno nuevo.</div><p className="auth-switch"><Link to="/olvide-contrasena">Solicitar otro enlace</Link></p></> : <>
        {error && <div className="notice notice-error"><AlertCircle size={17} />{error}</div>}
        <form onSubmit={submit} className="auth-form"><label>Nueva contraseña<span className="input-icon"><LockKeyhole size={17} /><input type="password" value={password} onChange={(e) => { setPassword(e.target.value); if (invalidField === 'password') setInvalidField(''); }} minLength={8} autoComplete="new-password" aria-invalid={invalidField === 'password'} required /></span></label><label>Repite la contraseña<span className="input-icon"><LockKeyhole size={17} /><input type="password" value={confirm} onChange={(e) => { setConfirm(e.target.value); if (invalidField === 'confirm') setInvalidField(''); }} minLength={8} autoComplete="new-password" aria-invalid={invalidField === 'confirm'} required /></span></label><button className="button button-primary button-wide" disabled={submitting}>{submitting ? 'Guardando…' : 'Guardar contraseña'} <ArrowRight size={17} /></button></form>
        <p className="auth-switch">¿El enlace caducó? <Link to="/olvide-contrasena">Solicita otro</Link></p></>}
    </div></section></div></main>;
}
