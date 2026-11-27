import { authService } from '../../services/authService.js';
import { showToast } from '../ui/Toast.js';

const MODULOS = [
  { id: 'inicio', nombre: 'Inicio', ruta: '#/inicio' },
  { id: 'almacen', nombre: 'Almacén', ruta: '#/almacen' },
  { id: 'inteligencia', nombre: 'Asistente IA', ruta: '#/inteligencia' },
  { id: 'compras', nombre: 'Compras', ruta: '#/compras' },
  { id: 'ventas', nombre: 'Ventas', ruta: '#/ventas' },
  { id: 'delivery', nombre: 'Delivery', ruta: '#/delivery' },
  { id: 'seguridad', nombre: 'Seguridad', ruta: '#/seguridad' }
];

export function Topbar() {
  const topbar = document.createElement('header');
  topbar.className = 'topbar';
  const usuario = authService.obtenerUsuarioActual();
  const permisos = usuario?.permisos || [];

  topbar.innerHTML = `
    <div class="topbar-search">
      <input type="search" aria-label="Buscar módulo" placeholder="Buscar módulo..." />
    </div>
    <div class="topbar-user">
      <div class="topbar-user-info" style="text-align:right;">
        <div class="topbar-user-name" style="font-weight:600; font-size:0.9rem;"></div>
        <div class="topbar-user-role" style="font-size:0.75rem; color:var(--text-muted);"></div>
      </div>
      <button id="btn-logout-top" class="btn-primary" style="padding:0.4rem 0.8rem; font-size:0.85rem;">Cerrar Sesión</button>
    </div>
  `;

  topbar.querySelector('.topbar-user-name').textContent = usuario?.nombre || 'Usuario';
  topbar.querySelector('.topbar-user-role').textContent = usuario?.rol || '';

  const search = topbar.querySelector('.topbar-search input');
  search.addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    const term = search.value.trim().toLocaleLowerCase('es');
    if (!term) return;
    const found = MODULOS.find(module =>
      (module.id === 'inicio' || permisos.includes(module.id)) &&
      (module.nombre.toLocaleLowerCase('es').includes(term) || module.id.includes(term))
    );
    if (found) window.location.hash = found.ruta;
    else showToast('No se encontró un módulo disponible con ese nombre.', 'error');
    search.value = '';
  });

  topbar.querySelector('#btn-logout-top').addEventListener('click', () => {
    authService.logout();
    window.location.hash = '#/login';
  });

  return topbar;
}
