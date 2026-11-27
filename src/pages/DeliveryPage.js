import { KpiCard } from '../components/ui/KpiCard.js';
import { Modal } from '../components/ui/Modal.js';
import { showToast } from '../components/ui/Toast.js';
import { entregasService } from '../services/entregasService.js';
import { formato } from '../utils.js';

const ESTADOS = ['Pendiente', 'En preparación', 'En camino', 'Entregada', 'Incidencia', 'Cancelada'];
const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  if (className) node.className = className;
  return node;
};

export function DeliveryPage() {
  const container = el('div', undefined, 'module-page');

  async function render() {
    container.innerHTML = '<h2>Gestión de delivery</h2><p class="muted-text">Cargando entregas...</p>';
    try {
      const deliveries = await entregasService.listar();
      const pending = deliveries.filter(item => !['Entregada', 'Cancelada'].includes(item.estado)).length;
      const completed = deliveries.filter(item => item.estado === 'Entregada').length;
      const inRoute = deliveries.filter(item => item.estado === 'En camino').length;
      container.innerHTML = '';
      const heading = el('div', undefined, 'section-heading');
      const intro = el('div');
      intro.append(el('h2', 'Gestión de delivery'), el('p', 'Programa pedidos, registra direcciones y actualiza el estado de las entregas.', 'muted-text'));
      const add = el('button', '+ Programar entrega', 'btn-primary btn-sm');
      add.addEventListener('click', openForm);
      heading.append(intro, add);
      container.appendChild(heading);
      const cards = el('div', undefined, 'kpi-grid');
      cards.append(
        KpiCard({ titulo: 'Entregas registradas', valor: String(deliveries.length) }),
        KpiCard({ titulo: 'En proceso', valor: String(pending) }),
        KpiCard({ titulo: 'En camino', valor: String(inRoute) }),
        KpiCard({ titulo: 'Entregadas', valor: String(completed) })
      );
      container.appendChild(cards);

      const section = el('section', undefined, 'inventory-section');
      section.append(el('h3', 'Seguimiento de entregas'), el('p', 'Actualiza el estado a medida que avanza el pedido.', 'muted-text'));
      if (!deliveries.length) section.appendChild(el('p', 'No hay entregas programadas todavía.', 'empty-state'));
      else {
        const wrap = el('div', undefined, 'table-wrap');
        const table = el('table', undefined, 'data-table');
        const head = el('thead'); const header = el('tr');
        ['N.º', 'Fecha programada', 'Cliente', 'Teléfono', 'Dirección', 'Estado', 'Actualizar'].forEach(label => header.appendChild(el('th', label)));
        head.appendChild(header);
        const body = el('tbody');
        deliveries.forEach(delivery => {
          const row = el('tr');
          [
            `D-${String(delivery.id).padStart(4, '0')}`,
            formato.fecha(delivery.fecha_programada), delivery.cliente,
            delivery.telefono, delivery.direccion, delivery.estado
          ].forEach(value => row.appendChild(el('td', value)));
          const action = el('td');
          const select = el('select', undefined, 'status-select');
          ESTADOS.forEach(state => {
            const option = el('option', state); option.value = state; option.selected = state === delivery.estado; select.appendChild(option);
          });
          select.addEventListener('change', async () => {
            select.disabled = true;
            try { await entregasService.actualizarEstado(delivery.id, select.value); showToast('Estado de entrega actualizado.'); await render(); }
            catch (error) { showToast(error.message, 'error'); select.value = delivery.estado; select.disabled = false; }
          });
          action.appendChild(select); row.appendChild(action); body.appendChild(row);
        });
        table.append(head, body); wrap.appendChild(table); section.appendChild(wrap);
      }
      container.appendChild(section);
    } catch (error) {
      container.innerHTML = ''; container.append(el('h2', 'Gestión de delivery'), el('div', error.message, 'inline-alert error'));
      const retry = el('button', 'Reintentar', 'btn-primary btn-sm'); retry.addEventListener('click', render); container.appendChild(retry);
    }
  }

  function openForm() {
    const form = el('form', undefined, 'product-form');
    const cliente = field('Cliente', 'text', 'Nombre del destinatario', true);
    const telefono = field('Teléfono', 'tel', 'Ej.: 987654321', true);
    const direccion = field('Dirección de entrega', 'text', 'Calle, número, distrito', true);
    const fecha = field('Fecha programada', 'date', '', true);
    const today = new Date();
    fecha.input.value = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const observaciones = field('Observaciones', 'text', 'Referencia o indicación (opcional)');
    form.append(cliente.group, telefono.group, direccion.group, fecha.group, observaciones.group);
    const submit = el('button', 'Guardar entrega', 'btn-primary'); submit.type = 'submit'; form.appendChild(submit);
    const modal = Modal({ titulo: 'Programar entrega', contenido: form });
    form.addEventListener('submit', async event => {
      event.preventDefault(); submit.disabled = true;
      try {
        await entregasService.crear({ cliente: cliente.input.value.trim(), telefono: telefono.input.value.trim(), direccion: direccion.input.value.trim(), fechaProgramada: fecha.input.value, observaciones: observaciones.input.value.trim() });
        modal.remove(); showToast('Entrega programada correctamente.'); await render();
      } catch (error) { showToast(error.message, 'error'); submit.disabled = false; }
    });
    document.body.appendChild(modal);
  }

  function field(labelText, type, placeholder = '', required = false) {
    const group = el('div', undefined, 'form-group'); group.appendChild(el('label', labelText));
    const input = el('input'); input.type = type; input.placeholder = placeholder; input.required = required; group.appendChild(input);
    return { group, input };
  }

  render();
  return container;
}
