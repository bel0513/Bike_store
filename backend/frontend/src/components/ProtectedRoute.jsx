import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

export default function ProtectedRoute({ requiredRole }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (requiredRole && user?.tipo_usuario !== requiredRole) {
    return <Navigate to={user?.tipo_usuario === 'administrador' ? '/admin/articulos' : '/'} replace />;
  }
  return <Outlet />;
}
