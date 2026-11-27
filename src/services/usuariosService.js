// Usuarios de demostración almacenados en el navegador. No se guardan contraseñas en la vista.
const STORAGE_KEY = 'empresa_pro_usuarios';
const usuariosIniciales = [
  { id: 1, usuario: 'admin', nombre: 'Administrador General', correo: 'admin@empresa.com', rol: 'Administrador', activo: true, passwordHash: 'Admin123' },
  { id: 2, usuario: 'vendedor', nombre: 'Carlos Vendedor', correo: 'vendedor@empresa.com', rol: 'Vendedor', activo: true, passwordHash: 'Venta123' },
  { id: 3, usuario: 'almacenero', nombre: 'Luis Almacén', correo: 'almacen@empresa.com', rol: 'Almacenero', activo: true, passwordHash: 'Alma123' }
];

function leerUsuarios() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Si el almacenamiento está dañado, se restaura el conjunto de demostración.
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(usuariosIniciales));
  return usuariosIniciales.map(user => ({ ...user }));
}

function guardarUsuarios(users) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(users));
}

export const usuariosService = {
  async listar() {
    return leerUsuarios().map(({ passwordHash, ...user }) => ({ ...user }));
  },

  async crear(nuevoUsuario) {
    const users = leerUsuarios();
    const usuario = String(nuevoUsuario.usuario || '').trim();
    const correo = String(nuevoUsuario.correo || '').trim().toLowerCase();
    if (users.some(u => u.usuario.toLowerCase() === usuario.toLowerCase() || u.correo.toLowerCase() === correo)) {
      throw new Error('El usuario o correo ya existe.');
    }
    const nextId = users.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
    const created = { id: nextId, activo: true, ...nuevoUsuario, usuario, correo };
    users.push(created);
    guardarUsuarios(users);
    const { passwordHash, ...safe } = created;
    return safe;
  },

  async actualizar(id, cambios) {
    const users = leerUsuarios();
    const index = users.findIndex(u => Number(u.id) === Number(id));
    if (index < 0) throw new Error('Usuario no encontrado.');
    users[index] = { ...users[index], ...cambios };
    guardarUsuarios(users);
    const { passwordHash, ...safe } = users[index];
    return safe;
  },

  async buscarPorUsuario(nombreUsuario) {
    return leerUsuarios().find(u => u.usuario.toLowerCase() === String(nombreUsuario).trim().toLowerCase()) || null;
  }
};
