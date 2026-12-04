import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Key, Link, Save, UserRound } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { getProfile, updateProfile, updatePassword } from '../services/auth.service';
import AccountTabs from '../components/AccountTabs';

const EMPTY = { nombre_completo: '', telefono: '', direccion: '' };
const REQUIRED_MESSAGE = 'Por favor complete todos los campos obligatorios';

function toForm(user) {
  return {
    nombre_completo: user?.nombre_completo || user?.nombre || '',
    telefono: user?.telefono || '',
    direccion: user?.direccion || ''
  };
}

function validPhone(value) {
  const digits = value.replace(/\D/g, '');
  return /^[+\d\s().-]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
}

function validatePassword(password) {
  if (password.length < 8) return 'Mínimo 8 caracteres';
  if (!/[A-Z]/.test(password)) return 'Al menos 1 mayúscula';
  if (!/[a-z]/.test(password)) return 'Al menos 1 minúscula';
  if (!/[0-9]/.test(password)) return 'Al menos 1 número';
  if (!/[^A-Za-z0-9]/.test(password)) return 'Al menos 1 carácter especial';
  return null;
}

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [saved, setSaved] = useState(EMPTY);
  const [form, setForm] = useState(EMPTY);
  const [email, setEmail] = useState(user?.correo || user?.email || '');
  const [avatar, setAvatar] = useState(user?.avatar_url || '');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [invalid, setInvalid] = useState([]);
  const [notice, setNotice] = useState(null);

  // Password change state
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [pwdForm, setPwdForm] = useState({ actual: '', nueva: '', confirmar: '' });
  const [pwdError, setPwdError] = useState('');
  const [pwdSubmitting, setPwdSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    getProfile()
      .then((res) => {
        if (!active) return;
        const data = toForm(res.user);
        setSaved(data);
        setForm(data);
        setEmail(res.user.correo || res.user.email || '');
        setAvatar(res.user.avatar_url || '');
      })
      .catch((err) => active && setNotice({ type: 'error', text: err.message }))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const dirty = Object.keys(EMPTY).some((key) => form[key] !== saved[key]);

  function change(event) {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setInvalid((current) => current.filter((field) => field !== name));
    setNotice(null);
  }

  function cancel() {
    setForm(saved);
    setInvalid([]);
    setNotice(null);
  }

  function fail(fields, text, formElement) {
    setInvalid(fields);
    setNotice({ type: 'error', text });
    formElement.elements[fields[0]]?.focus();
  }

  async function submit(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setNotice(null);

    const empty = Object.keys(EMPTY).filter((key) => !form[key].trim());
    if (empty.length) return fail(empty, REQUIRED_MESSAGE, formElement);
    if (!validPhone(form.telefono.trim())) return fail(['telefono'], 'Ingresa un teléfono válido, de 7 a 15 dígitos', formElement);

    setSubmitting(true);
    try {
      const res = await updateProfile({
        nombre_completo: form.nombre_completo.trim(),
        telefono: form.telefono.trim(),
        direccion: form.direccion.trim()
      });
      const data = toForm(res.user);
      setSaved(data);
      setForm(data);
      setInvalid([]);
      updateUser(res.user);
      setNotice({ type: 'success', text: res.message || 'Perfil actualizado con éxito' });
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function submitPassword(event) {
    event.preventDefault();
    setPwdError('');
    const pwdErr = validatePassword(pwdForm.nueva);
    if (pwdErr) { setPwdError(pwdErr); return; }
    if (pwdForm.nueva !== pwdForm.confirmar) { setPwdError('Las contraseñas no coinciden'); return; }
    setPwdSubmitting(true);
    try {
      await updatePassword(pwdForm.actual, pwdForm.nueva);
      setPwdForm({ actual: '', nueva: '', confirmar: '' });
      setShowPasswordChange(false);
      setNotice({ type: 'success', text: 'Contraseña actualizada correctamente' });
    } catch (err) {
      setPwdError(err.message);
    } finally {
      setPwdSubmitting(false);
    }
  }

  const initial = (saved.nombre_completo || email || '?').trim().charAt(0).toUpperCase();

  return (
    <main className="page-width orders-page profile-page">
      <AccountTabs />
      <div className="page-title">
        <div>
          <p className="eyebrow purple">TU CUENTA</p>
          <h1>Mi perfil</h1>
          <p className="section-lead">Mantén tus datos de contacto al día para que tus envíos lleguen bien.</p>
        </div>
        <UserRound size={29} className="heading-icon" />
      </div>

      {loading ? (
        <div className="loading-line">Cargando tu información…</div>
      ) : (
        <div className="profile-layout">
          <aside className="profile-card">
            {avatar
              ? <img className="profile-avatar" src={avatar} alt="" referrerPolicy="no-referrer" />
              : <span className="profile-avatar profile-avatar-initial" aria-hidden="true">{initial}</span>}
            <strong>{saved.nombre_completo || 'Tu nombre'}</strong>
            <span>{email}</span>
          </aside>

          <form className="checkout-form profile-form" onSubmit={submit} noValidate>
            <div className="checkout-form-heading">
              <span><UserRound size={19} /></span>
              <div>
                <h2>Datos personales y de entrega</h2>
                <p>Usaremos esta información para coordinar tus compras.</p>
              </div>
            </div>

            {notice && (
              <div className={`notice ${notice.type === 'success' ? 'notice-success' : 'notice-error'}`} role={notice.type === 'success' ? 'status' : 'alert'}>
                {notice.type === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
                {notice.text}
              </div>
            )}

            <label>Nombre completo
              <input name="nombre_completo" value={form.nombre_completo} onChange={change} autoComplete="name" maxLength="150" aria-invalid={invalid.includes('nombre_completo')} placeholder="Tu nombre y apellido" />
            </label>
            <label>Correo electrónico
              <input value={email} readOnly disabled aria-describedby="profile-email-note" />
              <small id="profile-email-note" className="profile-hint">El correo identifica tu cuenta y no se puede cambiar.</small>
            </label>
            <label>Teléfono
              <input name="telefono" type="tel" value={form.telefono} onChange={change} autoComplete="tel" maxLength="30" aria-invalid={invalid.includes('telefono')} placeholder="+57 300 000 0000" />
            </label>
            <label>Dirección de entrega
              <input name="direccion" value={form.direccion} onChange={change} autoComplete="street-address" maxLength="255" aria-invalid={invalid.includes('direccion')} placeholder="Calle, número, barrio y ciudad" />
            </label>

            <div className="profile-actions">
              <button type="button" className="button profile-cancel" onClick={cancel} disabled={!dirty || submitting}>Cancelar</button>
              <button type="submit" className="button button-primary" disabled={submitting}>
                <Save size={16} /> {submitting ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          </form>

          {/* Cambio de contraseña */}
          <section className="profile-password-section">
            <h3>Cambiar contraseña</h3>
            {showPasswordChange ? (
              <form className="password-form" onSubmit={submitPassword}>
                {pwdError && <div className="notice notice-error"><AlertCircle size={17} />{pwdError}</div>}
                <label>Contraseña actual
                  <span className="input-icon">
                    <EyeOff size={17} />
                    <input type="password" name="actual" value={pwdForm.actual} onChange={(e) => setPwdForm({...pwdForm, actual: e.target.value})} autoComplete="current-password" required placeholder="Tu contraseña actual" />
                  </span>
                </label>
                <label>Nueva contraseña
                  <span className="input-icon">
                    <Key size={17} />
                    <input type="password" name="nueva" value={pwdForm.nueva} onChange={(e) => setPwdForm({...pwdForm, nueva: e.target.value})} autoComplete="new-password" minLength={8} required placeholder="Mínimo 8 caracteres" />
                  </span>
                </label>
                <label>Confirmar nueva contraseña
                  <span className="input-icon">
                    <Key size={17} />
                    <input type="password" name="confirmar" value={pwdForm.confirmar} onChange={(e) => setPwdForm({...pwdForm, confirmar: e.target.value})} autoComplete="new-password" minLength={8} required placeholder="Repite la nueva contraseña" />
                  </span>
                </label>
                <div className="profile-actions">
                  <button type="button" className="button" onClick={() => { setShowPasswordChange(false); setPwdForm({actual:'', nueva:'', confirmar:''}); setPwdError(''); }}>Cancelar</button>
                  <button type="submit" className="button button-primary" disabled={pwdSubmitting}>
                    <Save size={16} /> {pwdSubmitting ? 'Guardando…' : 'Guardar nueva contraseña'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="password-toggle">
                <button type="button" className="button button-outline" onClick={() => setShowPasswordChange(true)}>
                  <Key size={16} /> Cambiar contraseña
                </button>
                <Link to="/recuperar-password" className="forgot-link">¿Olvidaste tu contraseña actual?</Link>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}