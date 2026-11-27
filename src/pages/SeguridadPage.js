import { Modal } from '../components/ui/Modal.js';
import { showToast } from '../components/ui/Toast.js';
import { usuariosService } from '../services/usuariosService.js';
import { rolesService } from '../services/rolesService.js';
import { authService } from '../services/authService.js';
import { validadores } from '../utils.js';

const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = text;
  if (className) node.className = className;
  return node;
};

export function SeguridadPage() {
  const container = el('div', undefined, 'module-page');

  async function render() {
    container.innerHTML = '<h2>Seguridad y usuarios</h2><p class="muted-text">Cargando cuentas y roles...</p>';
    try {
      const [users, roles] = await Promise.all([usuariosService.listar(), rolesService.listar()]);
      container.innerHTML = '';
      const heading = el('div', undefined, 'section-heading');
      const intro = el('div');
      intro.append(el('h2', 'Seguridad y usuarios'), el('p', 'Administra las cuentas de demostración, sus roles y el acceso a los módulos.', 'muted-text'));
      const add = el('button', '+ Crear usuario', 'btn-primary btn-sm'); add.addEventListener('click', () => openForm(roles));
      heading.append(intro, add); container.appendChild(heading);

      const summary = el('div', undefined, 'kpi-grid');
      summary.append(
        metric('Usuarios registrados', String(users.length)),
        metric('Cuentas activas', String(users.filter(user => user.activo).length)),
        metric('Roles disponibles', String(roles.length))
      );
      container.appendChild(summary);

      const roleSection = el('section', undefined, 'inventory-section');
      roleSection.append(el('h3', 'Roles y permisos'), el('p', 'Los permisos determinan qué opciones aparecen en el menú lateral.', 'muted-text'));
      const roleGrid = el('div', undefined, 'role-grid');
      roles.forEach(role => {
        const card = el('article', undefined, 'role-card');
        card.append(el('strong', role.nombre), el('p', role.descripcion, 'muted-text'));
        const permissions = el('div', undefined, 'permission-tags');
        role.modulosPermitidos.forEach(permission => permissions.appendChild(el('span', permission)));
        card.appendChild(permissions); roleGrid.appendChild(card);
      });
      roleSection.appendChild(roleGrid); container.appendChild(roleSection);

      const userSection = el('section', undefined, 'inventory-section');
      userSection.append(el('h3', 'Cuentas del sistema'), el('p', 'Las cuentas se conservan en el almacenamiento local del navegador para esta versión académica.', 'muted-text'));
      const wrap = el('div', undefined, 'table-wrap');
      const table = el('table', undefined, 'data-table');
      const head = el('thead'); const header = el('tr');
      ['Usuario', 'Nombre', 'Correo', 'Rol', 'Estado', 'Acciones'].forEach(label => header.appendChild(el('th', label)));
      head.appendChild(header);
      const body = el('tbody');
      users.forEach(user => {
        const row = el('tr');
        [user.usuario, user.nombre, user.correo].forEach(value => row.appendChild(el('td', value)));
        const roleCell = el('td');
        const roleSelect = el('select', undefined, 'status-select');
        roles.forEach(role => {
          const option = el('option', role.nombre); option.value = role.nombre; option.selected = role.nombre === user.rol; roleSelect.appendChild(option);
        });
        roleCell.appendChild(roleSelect); row.appendChild(roleCell);
        row.appendChild(el('td', user.activo ? 'Activa' : 'Inactiva', `status-pill ${user.activo ? 'status-ok' : 'status-low'}`));
        const actions = el('td');
        const saveRole = el('button', 'Guardar rol', 'btn-secondary btn-xs');
        saveRole.addEventListener('click', async () => {
          const current = authService.obtenerUsuarioActual();
          if (current?.usuario === user.usuario && roleSelect.value !== 'Administrador') {
            showToast('No puedes quitarte el rol de Administrador durante esta sesión.', 'error');
            roleSelect.value = user.rol;
            return;
          }
          if (user.rol === 'Administrador' && user.activo && roleSelect.value !== 'Administrador' && users.filter(item => item.rol === 'Administrador' && item.activo).length <= 1) {
            showToast('Debe permanecer al menos un administrador activo.', 'error');
            roleSelect.value = user.rol;
            return;
          }
          saveRole.disabled = true;
          try { await usuariosService.actualizar(user.id, { rol: roleSelect.value }); showToast('Rol actualizado. El usuario debe volver a iniciar sesión para aplicar sus permisos.'); await render(); }
          catch (error) { showToast(error.message, 'error'); saveRole.disabled = false; }
        });
        const toggle = el('button', user.activo ? 'Desactivar' : 'Activar', user.activo ? 'btn-danger btn-xs' : 'btn-secondary btn-xs');
        toggle.addEventListener('click', async () => {
          const current = authService.obtenerUsuarioActual();
          if (current?.usuario === user.usuario && user.activo) { showToast('No puedes desactivar la cuenta con la que has iniciado sesión.', 'error'); return; }
          if (user.rol === 'Administrador' && user.activo && users.filter(item => item.rol === 'Administrador' && item.activo).length <= 1) { showToast('Debe permanecer al menos un administrador activo.', 'error'); return; }
          try { await usuariosService.actualizar(user.id, { activo: !user.activo }); showToast(user.activo ? 'Cuenta desactivada.' : 'Cuenta activada.'); await render(); }
          catch (error) { showToast(error.message, 'error'); }
        });
        actions.append(saveRole, toggle); row.appendChild(actions); body.appendChild(row);
      });
      table.append(head, body); wrap.appendChild(table); userSection.appendChild(wrap); container.appendChild(userSection);
    } catch (error) {
      container.innerHTML = ''; container.append(el('h2', 'Seguridad y usuarios'), el('div', error.message, 'inline-alert error'));
    }
  }

  function metric(title, value) {
    const card = el('article', undefined, 'kpi-card');
    card.append(el('div', title, 'kpi-title'), el('div', value, 'kpi-value'));
    return card;
  }

  function openForm(roles) {
    const form = el('form', undefined, 'product-form');
    const name = field('Nombre completo', 'text', 'Nombres y apellidos', true);
    const username = field('Nombre de usuario', 'text', 'usuario123', true);
    const email = field('Correo electrónico', 'email', 'correo@empresa.com', true);
    const password = field('Contraseña temporal', 'password', 'Mínimo 8 caracteres, una mayúscula y un número', true);
    const roleGroup = el('div', undefined, 'form-group'); roleGroup.appendChild(el('label', 'Rol asignado'));
    const roleSelect = el('select');
    roles.forEach(role => { const option = el('option', role.nombre); option.value = role.nombre; option.selected = role.nombre === 'Vendedor'; roleSelect.appendChild(option); });
    roleGroup.appendChild(roleSelect);
    form.append(name.group, username.group, email.group, password.group, roleGroup);
    const note = el('p', 'La contraseña no se muestra en la tabla de usuarios. Para producción debe usarse autenticación segura en el servidor.', 'muted-text'); form.appendChild(note);
    const submit = el('button', 'Crear cuenta', 'btn-primary'); submit.type = 'submit'; form.appendChild(submit);
    const modal = Modal({ titulo: 'Registrar usuario', contenido: form });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!validadores.usuario(username.input.value.trim())) { showToast('El usuario debe tener al menos 4 caracteres y no contener espacios.', 'error'); return; }
      if (!validadores.correo(email.input.value.trim())) { showToast('Ingresa un correo válido.', 'error'); return; }
      if (!validadores.contrasena(password.input.value)) { showToast('La contraseña debe tener 8 caracteres, una mayúscula y un número.', 'error'); return; }
      submit.disabled = true;
      try {
        await usuariosService.crear({ usuario: username.input.value.trim(), nombre: name.input.value.trim(), correo: email.input.value.trim(), rol: roleSelect.value, passwordHash: password.input.value });
        modal.remove(); showToast('Usuario creado correctamente.'); await render();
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
