import { KpiCard } from '../components/ui/KpiCard.js';
import { Modal } from '../components/ui/Modal.js';
import { showToast } from '../components/ui/Toast.js';
import { ventasService } from '../services/ventasService.js';
import { productoService } from '../services/productoService.js';
import { formato, matematica } from '../utils.js';

const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  if (className) node.className = className;
  return node;
};

export function VentasPage() {
  const container = el('div', undefined, 'module-page');

  async function render() {
    container.innerHTML = '<h2>Gestión de ventas</h2><p class="muted-text">Cargando ventas registradas...</p>';
    try {
      const sales = await ventasService.listar();
      const totalSales = sales.reduce((sum, item) => sum + Number(item.total || 0), 0);
      const pending = sales.filter(item => item.estado === 'Pendiente').length;
      container.innerHTML = '';

      const heading = el('div', undefined, 'section-heading');
      const intro = el('div');
      intro.append(el('h2', 'Gestión de ventas'), el('p', 'Registra operaciones; el sistema calcula el IGV y descuenta el stock al confirmar.', 'muted-text'));
      const add = el('button', '+ Nueva venta', 'btn-primary btn-sm');
      add.addEventListener('click', openForm);
      heading.append(intro, add);
      container.appendChild(heading);

      const cards = el('div', undefined, 'kpi-grid');
      cards.append(
        KpiCard({ titulo: 'Ventas registradas', valor: String(sales.length) }),
        KpiCard({ titulo: 'Total vendido', valor: formato.moneda(totalSales) }),
        KpiCard({ titulo: 'Promedio por venta', valor: formato.moneda(matematica.ticketPromedio(totalSales, sales.length)) }),
        KpiCard({ titulo: 'Ventas pendientes', valor: String(pending) })
      );
      container.appendChild(cards);

      const section = el('section', undefined, 'inventory-section');
      section.append(el('h3', 'Historial de ventas'), el('p', 'Cada operación queda registrada en SQLite y actualiza las existencias del almacén.', 'muted-text'));
      if (!sales.length) {
        section.appendChild(el('p', 'Todavía no hay ventas. Utiliza “Nueva venta” para registrar la primera operación.', 'empty-state'));
      } else {
        const tableWrap = el('div', undefined, 'table-wrap');
        const table = el('table', undefined, 'data-table');
        const head = el('thead');
        const rowHead = el('tr');
        ['N.º', 'Fecha', 'Cliente', 'Producto', 'Cantidad', 'Subtotal', 'IGV', 'Total', 'Estado'].forEach(label => rowHead.appendChild(el('th', label)));
        head.appendChild(rowHead);
        const body = el('tbody');
        sales.forEach(sale => {
          const row = el('tr');
          [
            `V-${String(sale.id).padStart(4, '0')}`,
            formato.fecha(sale.fecha), sale.cliente, sale.nombre_producto,
            String(sale.cantidad), formato.moneda(sale.subtotal), formato.moneda(sale.igv),
            formato.moneda(sale.total), sale.estado
          ].forEach(value => row.appendChild(el('td', value)));
          body.appendChild(row);
        });
        table.append(head, body);
        tableWrap.appendChild(table);
        section.appendChild(tableWrap);
      }
      container.appendChild(section);
    } catch (error) {
      container.innerHTML = '';
      container.append(el('h2', 'Gestión de ventas'), el('div', error.message, 'inline-alert error'));
      const retry = el('button', 'Reintentar', 'btn-primary btn-sm');
      retry.addEventListener('click', render);
      container.appendChild(retry);
    }
  }

  async function openForm() {
    let products;
    try {
      products = (await productoService.listar()).filter(p => Number(p.stock) > 0);
    } catch (error) {
      showToast(error.message, 'error');
      return;
    }
    if (!products.length) {
      showToast('No hay productos con stock disponible para vender.', 'error');
      return;
    }

    const form = el('form', undefined, 'product-form');
    const customer = field('Cliente', 'text', 'Nombre del cliente', true);
    const documentField = field('Documento (opcional)', 'text', 'DNI o RUC');
    const productGroup = el('div', undefined, 'form-group');
    productGroup.appendChild(el('label', 'Producto'));
    const productSelect = el('select');
    productSelect.required = true;
    products.forEach(product => {
      const option = el('option', `${product.codigo} · ${product.nombre} (stock: ${product.stock})`);
      option.value = product.id;
      productSelect.appendChild(option);
    });
    productGroup.appendChild(productSelect);
    const quantity = field('Cantidad', 'number', '1', true);
    quantity.input.min = '1';
    quantity.input.step = '1';
    quantity.input.value = '1';
    const preview = el('div', '', 'inline-alert');
    function updatePreview() {
      const product = products.find(p => Number(p.id) === Number(productSelect.value));
      const qty = Math.max(0, Number(quantity.input.value) || 0);
      const tax = matematica.calcularImpuestos((product?.precio || 0) * qty);
      quantity.input.max = String(product?.stock || 1);
      preview.textContent = `Subtotal: ${formato.moneda(tax.subtotal)} · IGV (18%): ${formato.moneda(tax.igv)} · Total: ${formato.moneda(tax.total)} · Stock disponible: ${product?.stock ?? 0}`;
    }
    productSelect.addEventListener('change', updatePreview);
    quantity.input.addEventListener('input', updatePreview);
    form.append(customer.group, documentField.group, productGroup, quantity.group, preview);
    const submit = el('button', 'Confirmar venta y descontar stock', 'btn-primary');
    submit.type = 'submit';
    form.appendChild(submit);
    const modal = Modal({ titulo: 'Registrar nueva venta', contenido: form });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      submit.disabled = true;
      try {
        await ventasService.crear({
          cliente: customer.input.value.trim(),
          documento: documentField.input.value.trim(),
          productoId: Number(productSelect.value),
          cantidad: Number(quantity.input.value)
        });
        modal.remove();
        showToast('Venta registrada y stock actualizado.');
        await render();
      } catch (error) {
        showToast(error.message, 'error');
        submit.disabled = false;
      }
    });
    document.body.appendChild(modal);
    updatePreview();
  }

  function field(labelText, type, placeholder = '', required = false) {
    const group = el('div', undefined, 'form-group');
    group.appendChild(el('label', labelText));
    const input = el('input');
    input.type = type;
    input.placeholder = placeholder;
    input.required = required;
    group.appendChild(input);
    return { group, input };
  }

  render();
  return container;
}
