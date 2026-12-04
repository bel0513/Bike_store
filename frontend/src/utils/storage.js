const TOKEN_KEY = 'bikego_token';
const USER_KEY = 'bikego_user';
const memoryStorage = new Map();
let persistentStorageAvailable = true;
let storageWarningShown = false;

function useMemoryStorage(error) {
  persistentStorageAvailable = false;
  if (!storageWarningShown) {
    storageWarningShown = true;
    console.warn('BikeGo: no se puede usar el almacenamiento local. La sesión y el carrito solo durarán mientras la página permanezca abierta.', error);
  }
}

// Si el navegador bloquea localStorage, la tienda funciona en memoria durante la visita.
export const safeStorage = {
  getItem(key) {
    if (persistentStorageAvailable) {
      try {
        const value = localStorage.getItem(key);
        if (value !== null) memoryStorage.set(key, value);
        return value;
      } catch (error) {
        useMemoryStorage(error);
      }
    }
    return memoryStorage.get(key) ?? null;
  },
  setItem(key, value) {
    const text = String(value);
    memoryStorage.set(key, text);
    if (persistentStorageAvailable) {
      try {
        localStorage.setItem(key, text);
      } catch (error) {
        useMemoryStorage(error);
      }
    }
  },
  removeItem(key) {
    memoryStorage.delete(key);
    try {
      // La eliminación todavía puede funcionar aunque una escritura haya fallado por cuota.
      localStorage.removeItem(key);
    } catch (error) {
      useMemoryStorage(error);
    }
  }
};

export function saveSession(token, user) {
  safeStorage.setItem(TOKEN_KEY, token);
  safeStorage.setItem(USER_KEY, JSON.stringify(user));
}
export function getToken() {
  return safeStorage.getItem(TOKEN_KEY);
}
export function getUser() {
  const value = safeStorage.getItem(USER_KEY);
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    clearSession();
    return null;
  }
}
export function clearSession() {
  safeStorage.removeItem(TOKEN_KEY);
  safeStorage.removeItem(USER_KEY);
}
