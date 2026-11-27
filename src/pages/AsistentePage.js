import { productoService } from '../services/productoService.js';
import { iaService } from '../services/iaService.js';
import { showToast } from '../components/ui/Toast.js';

export function AsistentePage() {
  const container = document.createElement('div');
  container.className = 'assistant-page';
  container.innerHTML = `
    <div class="page-intro">
      <span class="eyebrow">INTELIGENCIA DE NEGOCIOS</span>
      <h2>Asistente inteligente de inventario</h2>
      <p>Analiza los niveles de stock y recibe recomendaciones para apoyar la gestión del almacén.</p>
    </div>
    <section class="assistant-card">
      <div class="assistant-status" id="assistant-status">Comprobando conexión con el servicio...</div>
      <label for="assistant-question">¿Qué deseas analizar?</label>
      <textarea id="assistant-question" rows="3" placeholder="Ej.: ¿Qué productos requieren atención prioritaria y qué debería revisar antes de reponerlos?"></textarea>
      <button id="assistant-run" class="btn-primary">✦ Analizar inventario</button>
      <div id="assistant-result" class="assistant-result" aria-live="polite">
        <span class="muted-text">Aquí aparecerá el análisis del inventario.</span>
      </div>
    </section>
    <p class="disclaimer">El asistente ofrece apoyo orientativo. Verifica los datos de ventas, proveedores y demanda antes de tomar decisiones de compra.</p>
  `;

  const status = container.querySelector('#assistant-status');
  const button = container.querySelector('#assistant-run');
  const result = container.querySelector('#assistant-result');
  const question = container.querySelector('#assistant-question');

  productoService.estadoAPI()
    .then(info => {
      status.textContent = info.geminiEnabled
        ? '● Gemini conectado · el análisis se generará con IA.'
        : '● API y SQLite conectadas · Gemini no está configurado; se usará el análisis local de respaldo.';
      status.className = `assistant-status ${info.geminiEnabled ? 'connected' : 'local-mode'}`;
    })
    .catch(() => {
      status.textContent = '● No se detecta el servidor API. Inicia backend/server.py.';
      status.className = 'assistant-status disconnected';
    });

  button.addEventListener('click', async () => {
    button.disabled = true;
    button.textContent = 'Analizando inventario...';
    result.textContent = 'Procesando los datos del inventario...';
    result.classList.add('is-loading');
    try {
      const products = await productoService.listar();
      const answer = await iaService.analizarInventario(products, question.value.trim());
      result.classList.remove('is-loading');
      result.innerHTML = '';
      const mode = document.createElement('div');
      mode.className = 'assistant-mode';
      mode.textContent = answer.modo === 'gemini'
        ? `Generado por Gemini · ${answer.modelo}`
        : answer.modo === 'local-respaldo'
          ? 'Análisis local de respaldo'
          : 'Análisis automático local';
      const text = document.createElement('pre');
      text.textContent = answer.respuesta;
      result.append(mode, text);
      status.textContent = answer.modo === 'gemini'
        ? '● Gemini respondió correctamente.'
        : '● Modo local activo; el servicio IA externo no fue utilizado.';
      status.className = `assistant-status ${answer.modo === 'gemini' ? 'connected' : 'local-mode'}`;
    } catch (error) {
      result.classList.remove('is-loading');
      result.textContent = error.message;
      showToast(error.message, 'error');
    } finally {
      button.disabled = false;
      button.textContent = '✦ Analizar inventario';
    }
  });

  return container;
}
