import { KpiCard } from '../components/ui/KpiCard.js';
import { Modal } from '../components/ui/Modal.js';
import { showToast } from '../components/ui/Toast.js';
import { comprasService } from '../services/comprasService.js';
import { productoService } from '../services/productoService.js';
import { formato } from '../utils.js';

const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  if (className) node.className = className;
  return node;
};

export function ComprasPage() {
  const container = el('div', undefined, 'module-page');

  async function render() {
    container.innerHTML = '<h2>Gestión de compras</h2><p class="muted-text">Consultando órdenes de compra...</p>';
    try {
      const purchases = await comprasService.listar();
      const total = purchases.reduce((sum, row) => sum + Number(row.total || 0), 0);
      const pending = purchases.filter(row => row.estado !== 'Recibida').length;
      container.innerHTML = '';
      const heading = el('div', undefined, 'section-heading');
      const intro = el('div');
      intro.append(el('h2', 'Gestión de compras'), el('p', 'Registra órdenes a proveedores y confirma la recepción para aumentar el stock.', 'muted-text'));
      const add = el('button', '+ Nueva compra', 'btn-primary btn-sm');
      add.addEventListener('click', openForm);
      heading.append(intro, add);
      container.appendChild(heading);

      const cards = el('div', undefined, 'kpi-grid');
      cards.append(
        KpiCard({ titulo: 'Órdenes registradas', valor: String(purchases.length) }),
        KpiCard({ titulo: 'Compras acumuladas', valor: formato.moneda(total) }),
        KpiCard({ titulo: 'Pendientes de recepción', valor: String(pending) })
      );
      container.appendChild(cards);

      const section = el('section', undefined, 'inventory-section');
      section.append(el('h3', 'Órdenes de compra'), el('p', 'Una orden pendiente no modifica el inventario hasta que se confirme su recepción.', 'muted-text'));
      if (!purchases.length) {
        section.appendChild(el('p', 'No hay compras registradas todavía.', 'empty-state'));
      } else {
        const wrap = el('div', undefined, 'table-wrap');
        const table = el('table', undefined, 'data-table');
        const head = el('thead');
        const hr = el('tr');
        ['N.º', 'Fecha', 'Proveedor', 'Producto', 'Cantidad', 'Total', 'Estado', 'Acción'].forEach(value => hr.appendChild(el('th', value)));
        head.appendChild(hr);
        const body = el('tbody');
        purchases.forEach(purchase => {
          const row = el('tr');
          [
            `C-${String(purchase.id).padStart(4, '0')}`,
            formato.fecha(purchase.fecha), purchase.proveedor, purchase.nombre_producto,
            String(purchase.cantidad), formato.moneda(purchase.total), purchase.estado
          ].forEach(value => row.appendChild(el('td', value)));
          const action = el('td');
          if (purchase.estado !== 'Recibida') {
            const receive = el('button', 'Confirmar recepción', 'btn-primary btn-xs');
            receive.addEventListener('click', async () => {
              if (!confirm(`¿Confirmas la recepción de ${purchase.cantidad} unidades de ${purchase.nombre_producto}?`)) return;
              receive.disabled = true;
              try {
                await comprasService.recibir(purchase.id);
                showToast('Compra recibida. El stock del producto aumentó.');
                await render();
              } catch (error) {
                showToast(error.message, 'error');
                receive.disabled = false;
              }
            });
            action.appendChild(receive);
          } else {
            action.appendChild(el('span', 'Completada', 'status-pill status-ok'));
          }
          row.appendChild(action);
          body.appendChild(row);
        });
        table.append(head, body);
        wrap.appendChild(table);
        section.appendChild(wrap);
      }
      container.appendChild(section);
    } catch (error) {
      container.innerHTML = '';
      container.append(el('h2', 'Gestión de compras'), el('div', error.message, 'inline-alert error'));
      const retry = el('button', 'Reintentar', 'btn-primary btn-sm');
      retry.addEventListener('click', render);
      container.appendChild(retry);
    }
  }

  async function openForm() {
    let products;
    try { products = await productoService.listar(); }
    catch (error) { showToast(error.message, 'error'); return; }
    if (!products.length) { showToast('Registra productos en Almacén antes de crear una compra.', 'error'); return; }

    const form = el('form', undefined, 'product-form');
    const supplier = field('Proveedor', 'text', 'Nombre del proveedor', true);
    const ruc = field('RUC (opcional)', 'text', 'RUC del proveedor');
    const productGroup = el('div', undefined, 'form-group');
    productGroup.appendChild(el('label', 'Producto que se repondrá'));
    const select = el('select');
    select.required = true;
    products.forEach(product => {
      const option = el('option', `${product.codigo} · ${product.nombre} (stock actual: ${product.stock})`);
      option.value = product.id;
      select.appendChild(option);
    });
    productGroup.appendChild(select);
    const qty = field('Cantidad solicitada', 'number', '1', true);
    qty.input.min = '1'; qty.input.step = '1'; qty.input.value = '1';
    const cost = field('Costo unitario (S/)', 'number', '0.00', true);
    cost.input.min = '0.01'; cost.input.step = '0.01';
    const preview = el('div', 'Total estimado: S/ 0.00', 'inline-alert');
    const refreshTotal = () => preview.textContent = `Total estimado: ${formato.moneda((Number(qty.input.value) || 0) * (Number(cost.input.value) || 0))}`;
    qty.input.addEventListener('input', refreshTotal);
    cost.input.addEventListener('input', refreshTotal);
    form.append(supplier.group, ruc.group, productGroup, qty.group, cost.group, preview);
    const submit = el('button', 'Registrar orden de compra', 'btn-primary');
    submit.type = 'submit';
    form.appendChild(submit);
    const modal = Modal({ titulo: 'Nueva orden de compra', contenido: form });
    form.addEventListener('submit', async event => {
      event.preventDefault(); submit.disabled = true;
      try {
        await comprasService.crear({ proveedor: supplier.input.value.trim(), ruc: ruc.input.value.trim(), productoId: Number(select.value), cantidad: Number(qty.input.value), costoUnitario: Number(cost.input.value) });
        modal.remove(); showToast('Orden registrada. Confirma la recepción cuando llegue el producto.'); await render();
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
