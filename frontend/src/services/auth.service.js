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
  return api('/auth/google/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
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

export function forgotPassword(email) {
  return api('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email })
  });
}

export function updatePassword(currentPassword, newPassword) {
  return api('/auth/me/password', {
    method: 'PUT',
    body: JSON.stringify({ currentPassword, newPassword })
  });
}

export function resetPassword(token, password) {
  return api('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, password })
  });
}