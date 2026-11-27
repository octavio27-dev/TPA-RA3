import { authService } from '../services/authService.js';
import { KpiCard } from '../components/ui/KpiCard.js';
import { productoService } from '../services/productoService.js';
import { ventasService } from '../services/ventasService.js';
import { entregasService } from '../services/entregasService.js';
import { formato } from '../utils.js';

export function InicioPage() {
  const user = authService.obtenerUsuarioActual();
  const container = document.createElement('div');
  container.className = 'home-dashboard';

  async function render() {
    container.innerHTML = '<p class="muted-text">Resumen actualizado de la operación de EmpresaPro.</p><p class="muted-text">Consultando indicadores...</p>';
    const greeting = document.createElement('h1');
    greeting.textContent = `¡Bienvenido de nuevo, ${user ? user.nombre : 'Usuario'}!`;
    container.prepend(greeting);
    try {
      const results = await Promise.allSettled([productoService.listar(), ventasService.listar(), entregasService.listar()]);
      const products = results[0].status === 'fulfilled' ? results[0].value : [];
      const sales = results[1].status === 'fulfilled' ? results[1].value : [];
      const deliveries = results[2].status === 'fulfilled' ? results[2].value : [];
      const lowStock = products.filter(p => Number(p.stock) <= Number(p.stockMinimo)).length;
      const currentDate = new Date();
      const today = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`;
      const dailySales = sales.filter(s => s.fecha === today).reduce((sum, sale) => sum + Number(sale.total || 0), 0);
      const activeDeliveries = deliveries.filter(d => !['Entregada', 'Cancelada'].includes(d.estado)).length;
      container.innerHTML = '';
      const title = document.createElement('div');
      title.className = 'page-intro';
      title.innerHTML = '<span class="eyebrow">PANEL GENERAL</span><h2>Resumen de operaciones</h2><p>Indicadores calculados a partir de los registros del sistema.</p>';
      const welcome = document.createElement('p');
      welcome.className = 'welcome-line';
      welcome.textContent = `¡Bienvenido, ${user ? user.nombre : 'Usuario'}!`;
      const grid = document.createElement('div');
      grid.className = 'kpi-grid';
      grid.append(
        KpiCard({ titulo: 'Ventas de hoy', valor: formato.moneda(dailySales) }),
        KpiCard({ titulo: 'Ventas registradas', valor: String(sales.length) }),
        KpiCard({ titulo: 'Productos con stock bajo', valor: String(lowStock) }),
        KpiCard({ titulo: 'Entregas en proceso', valor: String(activeDeliveries) })
      );
      container.append(title, welcome, grid);
      if (results.some(item => item.status === 'rejected')) {
        const warning = document.createElement('div');
        warning.className = 'inline-alert warning';
        warning.textContent = 'Algunos indicadores no se pudieron consultar. Verifica que la API esté encendida y utiliza Actualizar para intentar nuevamente.';
        container.appendChild(warning);
      }
      const refresh = document.createElement('button');
      refresh.className = 'btn-secondary btn-sm';
      refresh.textContent = '↻ Actualizar indicadores';
      refresh.addEventListener('click', render);
      container.appendChild(refresh);
    } catch (error) {
      container.innerHTML = '';
      const title = document.createElement('h2');
      title.textContent = 'Panel general';
      const warning = document.createElement('div');
      warning.className = 'inline-alert error';
      warning.textContent = error.message;
      container.append(title, warning);
    }
  }

  render();
  return container;
}
