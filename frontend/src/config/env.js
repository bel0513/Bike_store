// En desarrollo (npm run dev) la API Express local escucha en :3000.
// En producción (Cloudflare) el Worker sirve la API en el mismo dominio, bajo /api.
// Puedes forzar otra URL con VITE_API_URL.
export const API_URL =
  import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? 'http://localhost:3000/api' : '/api');

export const SERVER_URL = API_URL.replace(/\/api\/?$/, '');
