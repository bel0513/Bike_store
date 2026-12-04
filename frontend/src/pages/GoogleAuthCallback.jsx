import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { AlertCircle, Loader } from 'lucide-react';
import { safeStorage } from '../utils/storage';

export default function GoogleAuthCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { googleLogin, isAuthenticated } = useAuth();
  const [status, setStatus] = useState('loading'); // loading | success | error
  const [error, setError] = useState('');
  const handled = useRef(false); // evita verificar dos veces el mismo token

  useEffect(() => {
    async function handleCallback() {
      if (handled.current) return;
      handled.current = true;
      const token = searchParams.get('token');
      const userParam = searchParams.get('user');

      if (!token || !userParam) {
        setError('Parámetros de autenticación incompletos');
        setStatus('error');
        setTimeout(() => navigate('/login?error=auth_failed'), 3000);
        return;
      }

      try {
        let user;
        try {
          user = JSON.parse(userParam);
        } catch {
          throw new Error('Datos de usuario inválidos');
        }

        const result = await googleLogin(token, user);
        
        if (result.ok && result.user) {
          setStatus('success');
          // Redirigir según tipo de usuario
          const next = safeStorage.getItem('bikego_post_login');
          safeStorage.removeItem('bikego_post_login');
          const safeNext = typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') ? next : null;
          const destination = result.user.rol === 'admin'
            ? '/admin/articulos'
            : (safeNext || (result.isNewUser ? '/' : '/mis-pedidos'));
          setTimeout(() => navigate(destination, { replace: true }), 500);
        } else {
          throw new Error(result.message || 'Error al autenticar con Google');
        }
      } catch (err) {
        console.error('Google Auth Error:', err);
        setError(err.message || 'Error en autenticación con Google');
        setStatus('error');
        setTimeout(() => navigate('/login?error=google_auth_failed'), 3000);
      }
    }

    handleCallback();
  }, [searchParams, navigate, googleLogin]);

  if (status === 'loading') {
    return (
      <main className="auth-page">
        <div className="auth-form-wrap" style={{ textAlign: 'center', padding: '3rem' }}>
          <Loader size={48} className="animate-spin" style={{ margin: '0 auto 1rem' }} />
          <p className="eyebrow">Iniciando sesión con Google...</p>
          <p style={{ color: 'var(--muted)' }}>Por favor espera un momento.</p>
        </div>
      </main>
    );
  }

  if (status === 'error') {
    return (
      <main className="auth-page">
        <div className="auth-form-wrap" style={{ maxWidth: 420, padding: '2rem' }}>
          <AlertCircle size={48} style={{ color: 'var(--danger)', margin: '0 auto 1rem' }} />
          <p className="eyebrow red">ERROR DE AUTENTICACIÓN</p>
          <h2>No se pudo iniciar sesión</h2>
          <p className="notice notice-error" style={{ marginTop: '1rem' }}>{error}</p>
          <button 
            type="button" 
            className="button button-primary button-wide"
            style={{ marginTop: '1.5rem' }}
            onClick={() => navigate('/login')}
          >
            Volver al login
          </button>
        </div>
      </main>
    );
  }

  return null; // Redirect happens in useEffect
}