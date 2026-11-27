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

export const comprasService = {
  async listar() { return (await request('/compras')).datos; },
  async crear(data) { return (await request('/compras', { method: 'POST', body: JSON.stringify(data) })).datos; },
  async recibir(id) { return (await request(`/compras/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ estado: 'Recibida' }) })).datos; }
};
