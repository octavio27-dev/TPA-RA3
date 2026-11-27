# EmpresaPro – RA3 (evolución funcional del RA2)

Aplicación web de gestión empresarial basada en el prototipo RA2. Conserva el acceso por roles y amplía el sistema con inventario persistente, CRUD de productos, API REST, ventas, compras, delivery, administración de usuarios y asistente de análisis.

## 1. Requisitos

- Windows 10/11, macOS o Linux.
- Python 3.10 o superior.
- Node.js 18 o superior y npm.
- Internet para descargar dependencias la primera vez y consultar el catálogo externo / Gemini.

## 2. Abrir y ejecutar desde la terminal integrada de Visual Studio Code

**No necesitas ejecutar `start.bat`.** El proyecto se inicia con dos terminales dentro de VS Code.

1. Descarga y descomprime `EmpresaPro_RA3.zip`.
2. En VS Code, selecciona **Archivo → Abrir carpeta** y abre la carpeta raíz `EmpresaPro_RA3` (la que contiene `backend`, `src`, `package.json` y `README.md`).
3. Abre **Terminal → Nuevo terminal**. Comprueba que la ruta actual termina en `EmpresaPro_RA3`.
4. En la **Terminal 1**, inicia la API y la base de datos:

   En Windows:
   ```powershell
   py -3 backend/server.py
   ```
   Si `py` no está disponible, usa:
   ```powershell
   python backend/server.py
   ```
   En macOS/Linux, normalmente:
   ```bash
   python3 backend/server.py
   ```

   Debes ver un mensaje indicando que la API está disponible en `http://127.0.0.1:8000`. Mantén esta terminal abierta.

5. Abre una segunda terminal con el botón **+** del panel Terminal. En la **Terminal 2**, ejecuta:

   ```bash
   npm install
   npm run dev
   ```

   `npm install` se realiza la primera vez o cuando cambian las dependencias. En las siguientes ejecuciones basta con `npm run dev`.

6. Abre en Chrome:

   `http://127.0.0.1:3000`

7. Para detener el sistema, pulsa `Ctrl + C` en cada terminal.

### Si la terminal no está en la carpeta correcta

Puedes entrar manualmente con `cd`. Por ejemplo, si descomprimiste el proyecto en Descargas:

```powershell
cd $HOME\Downloads\EmpresaPro_RA3
```

Después ejecuta los comandos anteriores.

## 3. Cuentas de demostración

| Rol | Usuario | Contraseña | Opciones visibles |
|---|---|---|---|
| Administrador | `admin` | `Admin123` | Inicio, Almacén, Asistente IA, Compras, Ventas, Delivery y Seguridad |
| Vendedor | `vendedor` | `Venta123` | Inicio, Ventas y Delivery |
| Almacenero | `almacenero` | `Alma123` | Inicio, Almacén, Asistente IA y Compras |

## 4. Módulos funcionales

- **Barra superior:** permite buscar un módulo disponible para el rol e ir directamente a esa pantalla.
- **Inicio:** indicadores dinámicos de ventas, ventas registradas, stock bajo y entregas activas.
- **Almacén:** productos guardados en SQLite; permite crear, listar, buscar, editar y eliminar productos. Incluye catálogo público de referencia DummyJSON.
- **Ventas:** registra ventas, calcula subtotal e IGV (18%), consulta el historial y descuenta automáticamente del stock. No permite vender más unidades que las disponibles.
- **Compras:** registra órdenes a proveedores. El stock no aumenta hasta pulsar **Confirmar recepción**; esa acción suma las unidades al producto. Una compra recibida no se puede recibir dos veces.
- **Delivery:** programa entregas y permite cambiar su estado (Pendiente, En preparación, En camino, Entregada, Incidencia o Cancelada).
- **Seguridad:** permite crear cuentas, asignar roles, cambiar roles y activar/desactivar usuarios. Los cambios de rol se aplican al usuario cuando vuelve a iniciar sesión.
- **Asistente IA:** analiza inventario con Gemini cuando se configura una clave. Sin clave utiliza un análisis local por reglas y lo identifica expresamente como tal.

## 5. Persistencia y API REST

SQLite crea automáticamente `backend/data/empresa_pro.db` al iniciar el backend.

| Recurso | Método | Endpoint | Función |
|---|---|---|---|
| Productos | GET | `/api/productos` | Listar productos |
| Productos | GET | `/api/productos/{id}` | Consultar producto |
| Productos | POST | `/api/productos` | Registrar producto |
| Productos | PUT | `/api/productos/{id}` | Editar producto |
| Productos | DELETE | `/api/productos/{id}` | Eliminar producto |
| Ventas | GET / POST | `/api/ventas` | Consultar y registrar ventas |
| Compras | GET / POST | `/api/compras` | Consultar y crear órdenes |
| Compras | PUT | `/api/compras/{id}` | Confirmar recepción |
| Entregas | GET / POST | `/api/entregas` | Consultar y programar entregas |
| Entregas | PUT | `/api/entregas/{id}` | Actualizar estado |
| IA | POST | `/api/ia/analisis` | Analizar inventario |
| Estado | GET | `/api/health` | Verificar API y configuración Gemini |

## 6. Activar Gemini (opcional)

1. Crea una clave desde Google AI Studio y mantenla privada.
2. Copia `.env.example` como `.env` en la raíz del proyecto.
3. Completa `GEMINI_API_KEY=` con tu clave.
4. Detén y vuelve a iniciar la Terminal 1 (`backend/server.py`).
5. Abre **Asistente IA** y verifica el indicador de conexión.

No escribas la clave en archivos JavaScript ni la subas a un repositorio público. Sin clave, el módulo muestra un análisis local por reglas, que no es IA generativa.

## 7. Pruebas

Con el backend encendido, abre una tercera terminal y ejecuta:

```powershell
py -3 tests/pruebas_api.py
```

O utiliza `python tests/pruebas_api.py`. El conjunto verifica CRUD de productos, operaciones de ventas, compras, recepción de stock, delivery y el análisis local. La salida esperada se registra en `docs/PRUEBAS_RA3.md`.

Para revisar sintaxis:

```powershell
py -3 -m py_compile backend/server.py tests/pruebas_api.py
```

Para compilar el frontend:

```bash
npm run build
```

## 8. Consideraciones y alcance académico

- El inventario, ventas, compras y entregas se guardan en SQLite.
- Las cuentas y los cambios de rol de Seguridad se guardan en `localStorage` del navegador. La autenticación sigue siendo simulada y no debe considerarse protección real de una aplicación empresarial.
- Para un despliegue real se necesitaría autenticación en el servidor, contraseñas con hash seguro, autorización por endpoint, auditoría, copias de seguridad y política CORS estricta.
- DummyJSON es un catálogo de demostración, no un proveedor.
- En el registro de ventas de esta versión beta se procesa un producto por operación.
