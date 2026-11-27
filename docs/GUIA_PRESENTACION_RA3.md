# Guía de desarrollo y exposición – RA3 EmpresaPro

## 1. Relación entre RA2 y RA3

El punto de partida es el prototipo RA2 del Sistema de Gestión Empresarial EmpresaPro. Se conservó su estructura de JavaScript modular, el diseño, el acceso por roles, el panel de inicio y la gestión de almacén. Al revisar los archivos originales se detectó que Compras, Delivery y Seguridad todavía eran pantallas provisionales y que Ventas solo presentaba indicadores fijos. En esta ampliación esos módulos reciben funciones de trabajo.

El RA3 incorpora persistencia SQLite, CRUD completo para productos, API REST, consumo de DummyJSON, un asistente de análisis de inventario y pruebas automatizadas. También se ampliaron las funciones de Ventas, Compras y Delivery. Seguridad permite administrar las cuentas de demostración y sus roles.

## 2. Objetivo del proyecto

Desarrollar una versión beta del Sistema de Gestión Empresarial EmpresaPro que permita administrar productos y operaciones básicas de una empresa, mantener los registros principales en SQLite, comunicarse mediante API REST y utilizar un servicio externo y un módulo de inteligencia artificial para apoyar el análisis del inventario.

## 3. Módulos del sistema

| Módulo | Funciones implementadas |
|---|---|
| Barra superior | Busca módulos permitidos por el rol e inicia la navegación directa. |
| Inicio | Indicadores dinámicos de ventas del día, ventas registradas, productos con stock bajo y entregas en proceso. |
| Almacén | CRUD de productos, búsqueda, indicadores de inventario y catálogo externo DummyJSON. |
| Ventas | Registrar una venta, calcular subtotal e IGV, consultar el historial y descontar el stock disponible. Esta beta registra un producto por operación. |
| Compras | Crear órdenes de compra a proveedores; confirmar recepción y sumar las unidades recibidas al stock. Evita confirmar dos veces una misma orden. |
| Delivery | Programar entregas con cliente, teléfono, dirección y fecha; actualizar su estado de seguimiento. |
| Seguridad | Consultar usuarios y roles, crear cuentas, asignar roles y activar o desactivar usuarios. |
| Asistente IA | Analizar existencias y detectar productos cuyo stock está en o por debajo del mínimo. Con clave válida utiliza Gemini; sin ella activa un respaldo de reglas locales. |

## 4. Modelo de datos

La base de datos se encuentra en `backend/data/empresa_pro.db` y se crea automáticamente cuando se inicia el backend.

### Entidad Producto

| Atributo | Tipo | Descripción |
|---|---|---|
| id | INTEGER, PK | Identificador autoincremental |
| codigo | TEXT, UNIQUE | Código único del producto |
| nombre | TEXT | Nombre comercial |
| categoria | TEXT | Categoría |
| precio | REAL | Precio unitario en soles |
| stock | INTEGER | Unidades disponibles |
| stock_minimo | INTEGER | Umbral de alerta |
| creado_en | TEXT | Fecha de registro |
| actualizado_en | TEXT | Fecha de modificación |

### Entidad Venta

Registra cliente, documento opcional, fecha, producto vendido, cantidad, precio unitario, subtotal, IGV, total y estado. Al confirmar una venta, el backend comprueba el stock disponible y descuenta las unidades en la misma operación de base de datos.

### Entidad Compra

Registra proveedor, RUC opcional, fecha, producto, cantidad solicitada, costo unitario, total y estado. La creación de la orden no aumenta el stock. Al marcarla como «Recibida», el sistema incrementa las existencias una sola vez.

### Entidad Entrega

Registra cliente, dirección, teléfono, fecha programada, estado, observaciones y, opcionalmente, el identificador de una venta. El usuario puede actualizar el seguimiento entre Pendiente, En preparación, En camino, Entregada, Incidencia y Cancelada.

### Diagrama lógico de datos

```mermaid
erDiagram
    PRODUCTO ||--o{ VENTA : "se vende en"
    PRODUCTO ||--o{ COMPRA : "se repone mediante"
    VENTA o|--o| ENTREGA : "puede asociarse a"
    PRODUCTO {
        int id PK
        string codigo UK
        string nombre
        string categoria
        decimal precio
        int stock
        int stock_minimo
    }
    VENTA {
        int id PK
        string cliente
        date fecha
        int producto_id
        int cantidad
        decimal subtotal
        decimal igv
        decimal total
        string estado
    }
    COMPRA {
        int id PK
        string proveedor
        date fecha
        int producto_id
        int cantidad
        decimal costo_unitario
        decimal total
        string estado
    }
    ENTREGA {
        int id PK
        int venta_id
        string cliente
        string direccion
        string telefono
        date fecha_programada
        string estado
    }
```

**Nota:** el diagrama representa las relaciones lógicas entre los registros. La beta no implementa todavía un módulo separado de clientes o proveedores ni una autenticación empresarial en el backend.

## 5. Arquitectura del sistema

```mermaid
flowchart LR
    U[Usuario] --> F[Frontend JavaScript + Vite]
    F -->|HTTP / fetch| A[API REST Python]
    A -->|SQL| DB[(SQLite)]
    F -->|GET HTTPS| X[DummyJSON]
    F -->|POST HTTP| A
    A -->|HTTPS con clave privada| G[Gemini API]
    G --> A
    A --> F
```

- **Frontend:** JavaScript modular, HTML y CSS; Vite sirve la aplicación en el puerto 3000.
- **Backend:** `backend/server.py` implementa la API REST usando la biblioteca estándar de Python y escucha en el puerto 8000.
- **Base de datos:** SQLite almacena productos, ventas, compras y entregas.
- **Servicios de frontend:** `src/services/` encapsula las solicitudes `fetch` al backend y a servicios externos.
- **Usuarios y roles:** las cuentas de demostración y sus modificaciones se guardan en el `localStorage` del navegador, no en SQLite.

## 6. CRUD de productos

| Operación | Método | Endpoint | Acción de la interfaz |
|---|---|---|---|
| Create | POST | `/api/productos` | Registrar producto |
| Read | GET | `/api/productos` | Listar productos |
| Read individual | GET | `/api/productos/{id}` | Consultar producto |
| Update | PUT | `/api/productos/{id}` | Editar producto |
| Delete | DELETE | `/api/productos/{id}` | Eliminar producto |

Las validaciones comprueban campos obligatorios, código único, precio positivo y stock no negativo. Los errores se devuelven con códigos HTTP y mensajes que el frontend presenta al usuario.

## 7. API REST de los módulos

| Recurso | Método | Endpoint | Función |
|---|---|---|---|
| Ventas | GET | `/api/ventas` | Consultar historial |
| Ventas | POST | `/api/ventas` | Registrar venta y descontar stock |
| Compras | GET | `/api/compras` | Consultar órdenes |
| Compras | POST | `/api/compras` | Crear orden pendiente |
| Compras | PUT | `/api/compras/{id}` | Confirmar recepción y sumar stock |
| Entregas | GET | `/api/entregas` | Consultar entregas |
| Entregas | POST | `/api/entregas` | Programar entrega |
| Entregas | PUT | `/api/entregas/{id}` | Actualizar estado |
| Estado | GET | `/api/health` | Verificar API y configuración del asistente |
| IA | POST | `/api/ia/analisis` | Enviar inventario y consulta para análisis |

El backend valida cantidades y existencia del producto antes de registrar una venta o compra. Si el stock no es suficiente, una venta responde con HTTP 409. La recepción repetida de una compra también responde HTTP 409 y no vuelve a incrementar las existencias.

## 8. API externa: DummyJSON

La aplicación consulta el catálogo público mediante:

`GET https://dummyjson.com/products?limit=8&select=id,title,description,category,price,thumbnail`

El usuario puede utilizar un resultado como referencia para empezar el registro de un producto en su inventario local. DummyJSON es una API de demostración: no representa a los proveedores reales de la empresa y los precios externos se muestran en dólares estadounidenses.

## 9. Inteligencia artificial

### Flujo con Gemini

1. El usuario abre el módulo «Asistente IA».
2. El frontend consulta productos guardados en SQLite.
3. Envía la lista y la consulta a `POST /api/ia/analisis`.
4. El backend procesa la solicitud y, si existe una clave válida, consulta Gemini.
5. La respuesta se muestra en el frontend, indicando el modo y el modelo utilizado.

La clave `GEMINI_API_KEY` se configura en el archivo `.env` del backend. No debe escribirse en JavaScript ni compartirse públicamente.

### Respaldo local

Cuando no se configura Gemini, el backend calcula el valor estimado del inventario y detecta productos cuyo stock es igual o menor al mínimo definido. Este respaldo es un análisis automático basado en reglas; no debe presentarse como una respuesta de IA generativa.

## 10. Seguridad y roles

El prototipo incluye tres roles de demostración:

| Rol | Módulos permitidos |
|---|---|
| Administrador | Todos los módulos |
| Vendedor | Inicio, Ventas y Delivery |
| Almacenero | Inicio, Almacén, Asistente IA y Compras |

El módulo Seguridad permite crear cuentas, cambiar el rol asignado y activar/desactivar usuarios. Los cambios se guardan en `localStorage`. Los nuevos permisos se aplican al iniciar sesión nuevamente.

**Limitación importante:** la autenticación y la autorización todavía se simulan en el frontend. No debe afirmarse que la aplicación tiene seguridad de producción. Una versión empresarial debería verificar identidades y permisos en el backend y guardar contraseñas con un algoritmo de hash apropiado.

## 11. Pruebas automatizadas

Con la API ejecutándose en la Terminal 1, abre otra terminal en la raíz del proyecto y ejecuta:

```powershell
py -3 tests/pruebas_api.py
```

En equipos donde se utilice `python`, ejecuta:

```bash
python tests/pruebas_api.py
```

La prueba crea registros temporales y los limpia al finalizar. Comprueba el endpoint de salud, el CRUD de productos, validaciones, ventas, descuento de stock, compras, recepción, protección frente a doble recepción, delivery y asistente local.

## 12. Guion para la exposición (6–8 minutos)

1. **Presentación del RA2 y evolución RA3:** explicar que se conserva EmpresaPro y se implementan funciones que faltaban en los módulos.
2. **Modelo de datos:** presentar Producto, Venta, Compra y Entrega; explicar cómo se relacionan mediante sus identificadores.
3. **Persistencia y CRUD:** crear un producto, editarlo, consultarlo y eliminarlo; reiniciar el backend y comprobar que los datos siguen allí.
4. **Ventas:** registrar una venta y mostrar que el stock disminuye automáticamente, con subtotal e IGV.
5. **Compras:** registrar una orden, verificar que el stock no cambie y luego confirmar su recepción para observar el incremento.
6. **Delivery:** programar una entrega y cambiar su estado a «En camino» y luego «Entregada».
7. **API externa e IA:** abrir DummyJSON y mostrar el análisis del inventario. Aclarar si la respuesta proviene de Gemini o del respaldo local.
8. **Seguridad y pruebas:** revisar roles y usuarios; finalmente ejecutar las pruebas de API y mostrar su resultado.

## 13. Preguntas probables del docente

**¿Qué diferencia hay entre localStorage y SQLite?**  
`localStorage` conserva datos dentro del navegador de un usuario. SQLite guarda los registros del sistema en un archivo administrado por el backend. En esta beta, productos, ventas, compras y entregas usan SQLite; los usuarios de demostración usan `localStorage`.

**¿Qué ocurre al registrar una venta?**  
El backend comprueba que el producto exista y que el stock alcance; calcula subtotal, IGV y total, registra la venta y descuenta las unidades disponibles.

**¿Cuándo aumenta el stock al realizar una compra?**  
Solo cuando se confirma la recepción de la orden. El backend evita aplicar la misma recepción dos veces.

**¿Qué es una API REST?**  
Es una interfaz para intercambiar información mediante HTTP. En el proyecto se usan métodos como GET, POST, PUT y DELETE.

**¿El asistente compra productos automáticamente?**  
No. Analiza las cantidades existentes y formula recomendaciones; la decisión de compra debe validarse con información comercial real.

## 14. Mejoras futuras

- Implementar autenticación y autorización en el servidor.
- Incorporar clientes y proveedores como entidades independientes.
- Permitir varios productos por venta y por orden de compra.
- Añadir reportes imprimibles, auditoría de movimientos y exportación de datos.
- Añadir pruebas automatizadas de interfaz y seguridad.

## 15. Fuentes técnicas

- Documentación de DummyJSON: https://dummyjson.com/docs/products
- Documentación de Gemini API: https://ai.google.dev/gemini-api/docs
- Guía de actividad RA3 proporcionada para el curso Taller de Programación de Aplicaciones.
