import { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { resetPassword } from '../services/auth.service';
import { isStrongPassword, PASSWORD_RULES_MESSAGE } from '../utils/password';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [invalidField, setInvalidField] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault(); setError(''); setInvalidField('');
    if (!isStrongPassword(password)) { setError(PASSWORD_RULES_MESSAGE); setInvalidField('password'); return; }
    if (password !== confirm) { setError('Las contraseñas no coinciden.'); setInvalidField('confirm'); return; }
    setSubmitting(true);
    try { await resetPassword(token, password); navigate('/login', { replace: true, state: { passwordReset: true } }); }
    catch (err) { setError(err.message); }
    finally { setSubmitting(false); }
  }

  return <main className="auth-page"><div className="auth-shell">
    <section className="auth-visual"><Link to="/" className="brand auth-brand" aria-label="BikeGo"><img className="brand-image" src="/images/bikego-logo.png" alt="BikeGo" /></Link><div className="auth-visual-copy"><p className="eyebrow">NUEVA CONTRASEÑA</p><h1>Elige una clave<br />que recuerdes.</h1><p>Usa entre 8 y 30 caracteres.</p></div><div className="auth-visual-note"><ShieldCheck size={17} /> Tu clave anterior dejará de funcionar.</div></section>
    <section className="auth-panel"><Link className="auth-back" to="/login">← Volver a iniciar sesión</Link><div className="auth-form-wrap"><p className="eyebrow purple">RESTABLECER</p><h2>Nueva contraseña</h2>
      {!token ? <><div className="notice notice-error"><AlertCircle size={17} />El enlace no es válido. Solicita uno nuevo.</div><p className="auth-switch"><Link to="/olvide-contrasena">Solicitar otro enlace</Link></p></> : <>
        {error && <div className="notice notice-error"><AlertCircle size={17} />{error}</div>}
        <form onSubmit={submit} className="auth-form" noValidate><label>Nueva contraseña<span className="input-icon"><LockKeyhole size={17} /><input className="password-input" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => { setPassword(e.target.value); if (invalidField === 'password') setInvalidField(''); }} minLength={8} maxLength={31} autoComplete="new-password" aria-invalid={invalidField === 'password'} required /><button type="button" className="password-toggle" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label><label>Repite la contraseña<span className="input-icon"><LockKeyhole size={17} /><input className="password-input" type={showConfirmPassword ? 'text' : 'password'} value={confirm} onChange={(e) => { setConfirm(e.target.value); if (invalidField === 'confirm') setInvalidField(''); }} minLength={8} maxLength={31} autoComplete="new-password" aria-invalid={invalidField === 'confirm'} required /><button type="button" className="password-toggle" aria-label={showConfirmPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showConfirmPassword} onClick={() => setShowConfirmPassword((visible) => !visible)}>{showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span></label><button className="button button-primary button-wide" disabled={submitting}>{submitting ? 'Guardando…' : 'Guardar contraseña'} <ArrowRight size={17} /></button></form>
        <p className="auth-switch">¿El enlace caducó? <Link to="/olvide-contrasena">Solicita otro</Link></p></>}
    </div></section></div></main>;
}
