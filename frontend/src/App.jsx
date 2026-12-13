import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ThemeProvider } from './context/ThemeContext';
import StoreLayout from './components/StoreLayout';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import CategoryPage from './pages/CategoryPage';
import ProductPage from './pages/ProductPage';
import { AboutPage, ContactPage, MaintenancePage } from './pages/InfoPages';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import GoogleAuthCallback from './pages/GoogleAuthCallback';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import OrderPage from './pages/OrderPage';
import PaymentPage from './pages/PaymentPage';
import OrdersPage from './pages/OrdersPage';
import ProfilePage from './pages/ProfilePage';
import AdminPage from './pages/AdminPage';
import './assets/styles.css';

export default function App() {
  return <BrowserRouter><ThemeProvider><ScrollToTop /><AuthProvider><CartProvider><Routes>
    <Route element={<StoreLayout />}>
      <Route index element={<HomePage />} />
      <Route path="bicicletas" element={<CategoryPage family="bicycle" />} />
      <Route path="accesorios" element={<CategoryPage family="accessory" />} />
      <Route path="catalogo" element={<CategoryPage allCategories />} />
      <Route path="categoria/:slug" element={<CategoryPage />} />
      <Route path="articulo/:id" element={<ProductPage />} />
      <Route path="nosotros" element={<AboutPage />} />
      <Route path="contacto" element={<ContactPage />} />
      <Route path="mantenimiento" element={<MaintenancePage />} />
      <Route path="login" element={<LoginPage />} />
      <Route path="registro" element={<SignupPage />} />
      <Route path="olvide-contrasena" element={<ForgotPasswordPage />} />
      <Route path="restablecer-contrasena" element={<ResetPasswordPage />} />
      <Route path="google-callback" element={<GoogleAuthCallback />} />
      <Route path="auth/google/callback" element={<GoogleAuthCallback />} />
      <Route path="carrito" element={<CartPage />} />
      <Route path="checkout" element={<ProtectedRoute requiredRole="cliente" />}>
        <Route index element={<CheckoutPage />} />
      </Route>
      <Route element={<ProtectedRoute requiredRole="cliente" />}>
        <Route path="mi-perfil" element={<ProfilePage />} />
        <Route path="mis-pedidos" element={<OrdersPage />} />
        <Route path="pago/:orderId" element={<PaymentPage />} />
        <Route path="pedido/:id/pago" element={<PaymentPage />} />
        <Route path="pedido/:id" element={<OrderPage />} />
      </Route>
      <Route element={<ProtectedRoute requiredRole="administrador" />}>
        <Route path="admin/articulos" element={<AdminPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Route>
  </Routes></CartProvider></AuthProvider></ThemeProvider></BrowserRouter>;
}
