import { productoService } from '../../services/productoService.js';
import { apiExternaService } from '../../services/apiExternaService.js';
import { Modal } from '../../components/ui/Modal.js';
import { showToast } from '../../components/ui/Toast.js';
import { formato } from '../../utils.js';

const CATEGORIAS = ['Periféricos', 'Monitores', 'Almacenamiento', 'Componentes', 'Accesorios', 'Importados'];

function crearElemento(tag, text, className = '') {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

export function ProductosList() {
  const contenedor = document.createElement('section');
  contenedor.className = 'inventory-section';
  let productosActuales = [];
  let filtro = '';

  async function cargar() {
    contenedor.innerHTML = '';
    contenedor.appendChild(crearElemento('p', 'Cargando inventario...', 'muted-text'));
    try {
      productosActuales = await productoService.listar();
      renderizar();
    } catch (error) {
      contenedor.innerHTML = '';
      const alert = crearElemento('div', error.message, 'inline-alert error');
      const retry = crearElemento('button', 'Reintentar', 'btn-primary btn-sm');
      retry.addEventListener('click', cargar);
      contenedor.append(alert, retry);
    }
  }

  function renderizar() {
    contenedor.innerHTML = '';

    const head = crearElemento('div', undefined, 'section-heading');
    const headingGroup = document.createElement('div');
    headingGroup.append(
      crearElemento('h3', 'Catálogo de productos'),
      crearElemento('p', 'Los registros se guardan en SQLite a través de la API REST.', 'muted-text')
    );
    const actions = crearElemento('div', undefined, 'toolbar-actions');
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = 'Buscar por código o nombre...';
    search.value = filtro;
    search.setAttribute('aria-label', 'Buscar productos');
    search.addEventListener('input', () => {
      filtro = search.value.toLowerCase();
      renderTabla();
    });
    const newButton = crearElemento('button', '+ Nuevo producto', 'btn-primary btn-sm');
    newButton.addEventListener('click', () => abrirFormulario());
    const reloadButton = crearElemento('button', '↻ Actualizar', 'btn-secondary btn-sm');
    reloadButton.addEventListener('click', cargar);
    actions.append(search, reloadButton, newButton);
    head.append(headingGroup, actions);
    contenedor.appendChild(head);

    const tableWrap = crearElemento('div', undefined, 'table-wrap');
    tableWrap.id = 'products-table-wrap';
    contenedor.appendChild(tableWrap);
    renderTabla();
    cargarCatalogoExterno();
  }

  function renderTabla() {
    const wrap = contenedor.querySelector('#products-table-wrap');
    if (!wrap) return;
    wrap.innerHTML = '';
    const filtrados = productosActuales.filter(p =>
      `${p.codigo} ${p.nombre} ${p.categoria}`.toLowerCase().includes(filtro)
    );

    if (!filtrados.length) {
      wrap.appendChild(crearElemento('p', 'No se encontraron productos.', 'empty-state'));
      return;
    }

    const table = crearElemento('table', undefined, 'data-table');
    const thead = document.createElement('thead');
    const header = document.createElement('tr');
    ['Código', 'Producto', 'Categoría', 'Precio', 'Stock', 'Stock mínimo', 'Estado', 'Acciones'].forEach(label => {
      header.appendChild(crearElemento('th', label));
    });
    thead.appendChild(header);
    const tbody = document.createElement('tbody');

    filtrados.forEach(product => {
      const row = document.createElement('tr');
      [product.codigo, product.nombre, product.categoria, formato.moneda(product.precio), String(product.stock), String(product.stockMinimo)].forEach(value => {
        row.appendChild(crearElemento('td', value));
      });
      const statusCell = document.createElement('td');
      const lowStock = Number(product.stock) <= Number(product.stockMinimo);
      statusCell.appendChild(crearElemento('span', lowStock ? 'Stock bajo' : 'Disponible', `status-pill ${lowStock ? 'status-low' : 'status-ok'}`));
      row.appendChild(statusCell);

      const actionCell = crearElemento('td', undefined, 'action-cell');
      const editButton = crearElemento('button', 'Editar', 'btn-secondary btn-xs');
      editButton.addEventListener('click', () => abrirFormulario(product));
      const deleteButton = crearElemento('button', 'Eliminar', 'btn-danger btn-xs');
      deleteButton.addEventListener('click', () => eliminarProducto(product));
      actionCell.append(editButton, deleteButton);
      row.appendChild(actionCell);
      tbody.appendChild(row);
    });
    table.append(thead, tbody);
    wrap.appendChild(table);
  }

  function abrirFormulario(product = null, sugerencia = null) {
    const editing = Boolean(product);
    const form = document.createElement('form');
    form.className = 'product-form';

    const fields = [
      { id: 'codigo', label: 'Código del producto', type: 'text', placeholder: 'Ej.: PROD-04', value: product?.codigo || sugerencia?.codigo || '', required: true },
      { id: 'nombre', label: 'Nombre', type: 'text', placeholder: 'Nombre del producto', value: product?.nombre || sugerencia?.nombre || '', required: true },
      { id: 'precio', label: 'Precio (S/)', type: 'number', placeholder: '0.00', value: product?.precio ?? sugerencia?.precio ?? '', min: '0.01', step: '0.01', required: true },
      { id: 'stock', label: 'Stock actual', type: 'number', placeholder: '0', value: product?.stock ?? 0, min: '0', step: '1', required: true },
      { id: 'stockMinimo', label: 'Stock mínimo', type: 'number', placeholder: '5', value: product?.stockMinimo ?? 5, min: '0', step: '1', required: true }
    ];

    const categoryGroup = crearElemento('div', undefined, 'form-group');
    const categoryLabel = crearElemento('label', 'Categoría');
    categoryLabel.htmlFor = 'p-categoria';
    const category = document.createElement('select');
    category.id = 'p-categoria';
    category.required = true;
    CATEGORIAS.forEach(item => {
      const option = document.createElement('option');
      option.value = item;
      option.textContent = item;
      option.selected = (product?.categoria || sugerencia?.categoria || 'Periféricos') === item;
      category.appendChild(option);
    });
    categoryGroup.append(categoryLabel, category);
    form.appendChild(categoryGroup);

    const grid = crearElemento('div', undefined, 'form-grid');
    fields.forEach(field => {
      const group = crearElemento('div', undefined, 'form-group');
      const label = crearElemento('label', field.label);
      label.htmlFor = `p-${field.id}`;
      const input = document.createElement('input');
      input.id = `p-${field.id}`;
      input.name = field.id;
      input.type = field.type;
      input.placeholder = field.placeholder;
      input.value = field.value;
      input.required = field.required;
      if (field.min !== undefined) input.min = field.min;
      if (field.step !== undefined) input.step = field.step;
      group.append(label, input);
      grid.appendChild(group);
    });
    form.appendChild(grid);

    const submit = crearElemento('button', editing ? 'Guardar cambios' : 'Registrar producto', 'btn-primary');
    submit.type = 'submit';
    form.appendChild(submit);
    const modal = Modal({ titulo: editing ? 'Editar producto' : 'Registrar nuevo producto', contenido: form });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      submit.disabled = true;
      submit.textContent = 'Guardando...';
      const data = {
        codigo: form.querySelector('#p-codigo').value.trim(),
        nombre: form.querySelector('#p-nombre').value.trim(),
        categoria: category.value,
        precio: Number(form.querySelector('#p-precio').value),
        stock: Number(form.querySelector('#p-stock').value),
        stockMinimo: Number(form.querySelector('#p-stockMinimo').value)
      };
      try {
        if (editing) await productoService.actualizar(product.id, data);
        else await productoService.crear(data);
        modal.remove();
        showToast(editing ? 'Producto actualizado correctamente.' : 'Producto registrado correctamente.');
        await cargar();
      } catch (error) {
        showToast(error.message, 'error');
        submit.disabled = false;
        submit.textContent = editing ? 'Guardar cambios' : 'Registrar producto';
      }
    });
    document.body.appendChild(modal);
  }

  async function eliminarProducto(product) {
    if (!confirm(`¿Deseas eliminar el producto "${product.nombre}"?`)) return;
    try {
      await productoService.eliminar(product.id);
      showToast('Producto eliminado correctamente.');
      await cargar();
    } catch (error) {
      showToast(error.message, 'error');
    }
  }

  async function cargarCatalogoExterno() {
    const panel = crearElemento('section', undefined, 'external-catalog');
    panel.append(
      crearElemento('h3', 'Catálogo de referencia – API externa'),
      crearElemento('p', 'Consulta productos de demostración desde DummyJSON. Los importes externos se muestran en USD y no se guardan automáticamente.', 'muted-text')
    );
    const content = crearElemento('div', 'Consultando catálogo externo...', 'muted-text');
    panel.appendChild(content);
    contenedor.appendChild(panel);

    try {
      const externalProducts = await apiExternaService.listarProductosReferencia();
      content.innerHTML = '';
      const cards = crearElemento('div', undefined, 'external-grid');
      externalProducts.forEach(item => {
        const card = crearElemento('article', undefined, 'external-card');
        const image = document.createElement('img');
        image.src = item.thumbnail;
        image.alt = item.title;
        image.loading = 'lazy';
        const detail = document.createElement('div');
        detail.append(
          crearElemento('strong', item.title),
          crearElemento('span', `${item.category} · US$ ${Number(item.price).toFixed(2)}`, 'muted-text')
        );
        const useButton = crearElemento('button', 'Usar como referencia', 'btn-secondary btn-xs');
        useButton.addEventListener('click', () => {
          const safeName = String(item.title || '').slice(0, 110);
          const safeCode = `REF-${item.id}`;
          abrirFormulario(null, {
            codigo: safeCode,
            nombre: safeName,
            categoria: 'Importados',
            precio: '',
          });
        });
        card.append(image, detail, useButton);
        cards.appendChild(card);
      });
      content.appendChild(cards);
    } catch (error) {
      content.textContent = error.message;
      content.className = 'inline-alert warning';
    }
  }

  cargar();
  return contenedor;
}
