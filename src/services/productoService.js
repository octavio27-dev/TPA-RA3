const API_BASE = 'http://127.0.0.1:8000/api';

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });
  } catch {
    throw new Error('No se pudo conectar con la API. Comprueba que backend/server.py esté ejecutándose.');
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `La solicitud falló (HTTP ${response.status}).`);
  }
  return payload;
}

export const productoService = {
  async listar() {
    const result = await request('/productos');
    return result.datos;
  },

  async obtener(id) {
    const result = await request(`/productos/${encodeURIComponent(id)}`);
    return result.datos;
  },

  async crear(data) {
    const result = await request('/productos', {
      method: 'POST',
      body: JSON.stringify(data)
    });
    return result.datos;
  },

  async actualizar(id, data) {
    const result = await request(`/productos/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
    return result.datos;
  },

  async eliminar(id) {
    return request(`/productos/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async estadoAPI() {
    return request('/health');
  }
};
