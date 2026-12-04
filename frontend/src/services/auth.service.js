import { api } from './api';

export function register(data) {
  return api('/auth/register', {
    method: 'POST',
    body: JSON.stringify(data)
  });
}

export function login(data) {
  return api('/auth/login', {
    method: 'POST',
    body: JSON.stringify(data)
  });
}

export function googleLogin(token, user) {
  // Enviar el token y usuario desde el callback de Google al backend para validar
  return api('/auth/google/verify', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ token, user })
  });
}

export function getProfile() {
  return api('/auth/me');
}

export function updateProfile(data) {
  return api('/auth/me', {
    method: 'PUT',
    body: JSON.stringify(data)
  });
}

export function forgotPassword(correo) {
  return api('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ correo })
  });
}

export function resetPassword(token, contrasena) {
  return api('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, contrasena })
  });
}
