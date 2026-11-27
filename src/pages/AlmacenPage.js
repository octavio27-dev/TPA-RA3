import { KpiCard } from '../components/ui/KpiCard.js';
import { ProductosList } from './listas/ProductosList.js';
import { productoService } from '../services/productoService.js';
import { matematica, formato } from '../utils.js';

export function AlmacenPage() {
  const contenedor = document.createElement('div');
  contenedor.className = 'warehouse-page';

  async function renderizar() {
    contenedor.innerHTML = '<h2>Dashboard de Almacén e Inventario</h2><p class="muted-text">Consultando datos guardados en SQLite...</p>';
    try {
      const productos = await productoService.listar();
      const totalProductos = productos.length;
      const valorInventario = matematica.valorInventario(productos);
      const stockBajo = productos.filter(p => matematica.esStockBajo(p.stock, p.stockMinimo)).length;
      contenedor.innerHTML = '<h2>Dashboard de Almacén e Inventario</h2><p class="muted-text">Indicadores calculados con los registros persistidos en SQLite.</p>';

      const kpiGrid = document.createElement('div');
      kpiGrid.className = 'kpi-grid';
      kpiGrid.appendChild(KpiCard({ titulo: 'Total de productos', valor: String(totalProductos) }));
      kpiGrid.appendChild(KpiCard({ titulo: 'Productos con stock bajo', valor: String(stockBajo) }));
      kpiGrid.appendChild(KpiCard({ titulo: 'Valor del inventario', valor: formato.moneda(valorInventario) }));
      kpiGrid.appendChild(KpiCard({ titulo: 'Categorías registradas', valor: String(new Set(productos.map(p => p.categoria)).size) }));
      contenedor.appendChild(kpiGrid);
      contenedor.appendChild(ProductosList());
    } catch (error) {
      contenedor.innerHTML = '';
      const title = document.createElement('h2');
      title.textContent = 'Dashboard de Almacén e Inventario';
      const warning = document.createElement('div');
      warning.className = 'inline-alert error';
      warning.textContent = error.message;
      const retry = document.createElement('button');
      retry.className = 'btn-primary btn-sm';
      retry.textContent = 'Reintentar conexión';
      retry.addEventListener('click', renderizar);
      contenedor.append(title, warning, retry);
    }
  }

  renderizar();
  return contenedor;
}
