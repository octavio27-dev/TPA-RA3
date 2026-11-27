const API_BASE = 'http://127.0.0.1:8000/api';

export const iaService = {
  async analizarInventario(productos, consulta) {
    let response;
    try {
      response = await fetch(`${API_BASE}/ia/analisis`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productos, consulta })
      });
    } catch {
      throw new Error('No se pudo contactar con el módulo de análisis. Verifica el servidor API.');
    }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'No se pudo generar el análisis.');
    return result;
  }
};
