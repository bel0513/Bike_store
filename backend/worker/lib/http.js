export class AppError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = 'AppError';
    this.status = status;
  }
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers }
  });
}

export async function readJson(request, limit = 1_000_000) {
  const text = await request.text();
  if (text.length > limit) throw new AppError('La solicitud supera el tamaño permitido', 413);
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw new AppError('El cuerpo JSON no es válido', 400);
  }
}
