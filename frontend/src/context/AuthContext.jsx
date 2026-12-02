import { createContext, useMemo, useState, useEffect } from 'react';
import { login as loginService, register as registerService, googleLogin as googleLoginService } from '../services/auth.service';
import { clearSession, getToken, getUser, saveSession } from '../utils/storage';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(getToken());
  const [user, setUser] = useState(getUser());

  async function login(credentials) {
    const result = await loginService(credentials);
    saveSession(result.token, result.user);
    setToken(result.token);
    setUser(result.user);
    return result.user;
  }

  async function register(credentials) {
    const result = await registerService(credentials);
    return result;
  }

  async function googleLogin(token, user) {
    const result = await googleLoginService(token, user);
    if (result.ok && result.user) {
      saveSession(token, result.user);
      setToken(token);
      setUser(result.user);
    }
    return result;
  }

  function logout() {
    clearSession();
    setToken(null);
    setUser(null);
  }

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token && user),
      isAdmin: user?.tipo_usuario === 'administrador' || user?.rol === 'admin',
      login,
      register,
      googleLogin,
      logout
    }),
    [token, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
