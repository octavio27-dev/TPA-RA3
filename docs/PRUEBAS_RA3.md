# Reporte de pruebas – EmpresaPro RA3

**Fecha:** 27 de noviembre de 2026  
**Versión:** RA3 ampliado 3.0.0  
**Entorno de pruebas:** Python 3.13.5, SQLite y Node.js 22.16.0.

## Resultado de las pruebas de integración del backend


| N.º | Caso de prueba | Resultado esperado | Resultado obtenido | Estado |
|---:|---|---|---|---|
| 1 | API disponible | HTTP 200 | HTTP 200 | Aprobada |
| 2 | Listar productos | HTTP 200 y lista JSON | Correcto | Aprobada |
| 3 | Crear producto | HTTP 201 | Registro temporal creado | Aprobada |
| 4 | Código duplicado | HTTP 409 | HTTP 409 | Aprobada |
| 5 | Precio no positivo | HTTP 400 | HTTP 400 | Aprobada |
| 6 | Consultar producto por ID | HTTP 200 | HTTP 200 | Aprobada |
| 7 | Actualizar producto | HTTP 200 | HTTP 200 | Aprobada |
| 8 | Registrar venta | HTTP 201 | Venta creada | Aprobada |
| 9 | Descontar stock de venta | Stock disminuye | 10 a 8 unidades | Aprobada |
| 10 | Consultar historial de ventas | HTTP 200 | Venta localizada | Aprobada |
| 11 | Crear orden de compra | HTTP 201 | Orden creada | Aprobada |
| 12 | Compra pendiente | Stock no cambia | Se mantuvo en 8 unidades | Aprobada |
| 13 | Confirmar recepción | HTTP 200 | Compra marcada recibida | Aprobada |
| 14 | Aumentar stock recibido | Stock aumenta | 8 a 12 unidades | Aprobada |
| 15 | Evitar recepción doble | HTTP 409 | HTTP 409 | Aprobada |
| 16 | Programar entrega | HTTP 201 | Entrega creada | Aprobada |
| 17 | Consultar entregas | HTTP 200 | Entrega localizada | Aprobada |
| 18 | Actualizar estado de entrega | HTTP 200 | Estado cambiado a «En camino» | Aprobada |
| 19 | Consultar ID inexistente | HTTP 404 | HTTP 404 | Aprobada |
| 20 | Asistente en modo local | HTTP 200 y modo local | Respuesta generada por reglas | Aprobada |

**Resultado:** 20 pruebas aprobadas y 0 fallidas.

## Verificaciones de sintaxis

- `python -m py_compile backend/server.py tests/pruebas_api.py`: correcto.
- `node --check` sobre los archivos JavaScript de `src/`: correcto.

## Verificaciones que deben completarse en la computadora del estudiante

- Ejecutar `npm install` y `npm run build` en VS Code. La descarga de dependencias no pudo completarse en el entorno de preparación por tiempo de espera del registro npm, por lo que no se declara una compilación local verificada.
- Abrir la aplicación en el navegador y comprobar visualmente cada módulo.
- Confirmar que DummyJSON responde con conexión a Internet.
- Configurar una clave válida de Gemini para demostrar IA generativa; sin ella, el sistema funciona en modo local por reglas.

## Cómo repetir las pruebas

1. Abrir una terminal y ejecutar `py -3 backend/server.py` (o `python backend/server.py`).
2. Abrir una segunda terminal en la carpeta raíz del proyecto.
3. Ejecutar `py -3 tests/pruebas_api.py`.
4. Confirmar que la salida final indica `20 aprobadas | 0 fallidas`.

El script crea datos temporales para probar las operaciones y los limpia al finalizar. Las pruebas son de integración de API; no sustituyen una prueba visual de todas las pantallas ni una auditoría de seguridad.
