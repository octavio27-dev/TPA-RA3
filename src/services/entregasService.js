const API_BASE = 'http://127.0.0.1:8000/api';

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }
    });
  } catch {
    throw new Error('No se pudo conectar con la API. Inicia primero backend/server.py.');
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || `Error HTTP ${response.status}.`);
  return payload;
}

export const entregasService = {
  async listar() { return (await request('/entregas')).datos; },
  async crear(data) { return (await request('/entregas', { method: 'POST', body: JSON.stringify(data) })).datos; },
  async actualizarEstado(id, estado) {
    return (await request(`/entregas/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ estado }) })).datos;
  }
};
