// src/utils.js - Configuración y utilidades consolidadas
export const CONFIG = {
  API_BASE_URL: 'https://api.empresa-ejemplo.com/v1',
  MONEDA: 'S/',
  IGV_TASA: 0.18,
  SESSION_TIMEOUT_MINUTES: 60
};

// Objeto formato y funciones individuales compatibles
export const formato = {
  moneda: (valor) => {
    const numero = Number(valor) || 0;
    return `${CONFIG.MONEDA} ${numero.toFixed(2)}`;
  },
  fecha: (fechaStr) => {
    if (!fechaStr) return '';
    let fecha;
    // Las fechas YYYY-MM-DD se interpretan como fecha local para evitar desfases UTC.
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(fechaStr))) {
      const [year, month, day] = String(fechaStr).split('-').map(Number);
      fecha = new Date(year, month - 1, day);
    } else {
      fecha = new Date(fechaStr);
    }
    return isNaN(fecha.getTime()) ? fechaStr : fecha.toLocaleDateString('es-PE');
  }
};

export function formatearMoneda(valor) {
  return formato.moneda(valor);
}

export function formatearFecha(fechaStr) {
  return formato.fecha(fechaStr);
}

// Reglas de validación para formularios y datos
export const validadores = {
  requerido: (valor) => {
    if (typeof valor === 'string') return valor.trim().length > 0;
    return valor !== null && valor !== undefined;
  },

  correo: (correo) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(String(correo).toLowerCase());
  },

  usuario: (usuario) => {
    const re = /^\S{4,}$/;
    return re.test(usuario);
  },

  contrasena: (pass) => {
    const re = /^(?=.*[A-Z])(?=.*\d).{8,}$/;
    return re.test(pass);
  },

  rucPeru: (ruc) => {
    if (!/^(10|15|17|20)\d{9}$/.test(ruc)) return false;
    const factores = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
    let suma = 0;
    for (let i = 0; i < 10; i++) {
      suma += parseInt(ruc.charAt(i)) * factores[i];
    }
    const residuo = suma % 11;
    const digitoVerificador = 11 - residuo;
    let digitoFinal = digitoVerificador;
    if (digitoVerificador === 10) digitoFinal = 0;
    else if (digitoVerificador === 11) digitoFinal = 1;

    return digitoFinal === parseInt(ruc.charAt(10));
  },

  dniPeru: (dni) => {
    return /^\d{8}$/.test(dni);
  }
};

// Principios matemáticos aplicados (Funciones puras)
export const matematica = {
  variacionPorcentual(actual, anterior) {
    if (!anterior || anterior === 0) return actual > 0 ? 100 : 0;
    return Number((((actual - anterior) / anterior) * 100).toFixed(2));
  },

  calcularImpuestos(subtotal) {
    const sub = Number(subtotal) || 0;
    const igv = Number((sub * CONFIG.IGV_TASA).toFixed(2));
    const total = Number((sub + igv).toFixed(2));
    return { subtotal: sub, igv, total };
  },

  ticketPromedio(sumaVentas, cantidadVentas) {
    if (!cantidadVentas || cantidadVentas === 0) return 0;
    return Number((sumaVentas / cantidadVentas).toFixed(2));
  },

  valorInventario(productos) {
    if (!Array.isArray(productos)) return 0;
    return productos.reduce((acc, p) => acc + (Number(p.precio) || 0) * (Number(p.stock) || 0), 0);
  },

  esStockBajo(stock, stockMinimo) {
    return Number(stock) <= Number(stockMinimo);
  }
};