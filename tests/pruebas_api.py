"""Pruebas de integración de EmpresaPro RA3. Requiere backend/server.py activo."""
import json
import sqlite3
import sys
import urllib.error
import urllib.request
from pathlib import Path

BASE = "http://127.0.0.1:8000/api"
DB_PATH = Path(__file__).resolve().parents[1] / "backend" / "data" / "empresa_pro.db"
passed = 0
failed = 0
created_product_id = None
created_sale_id = None
created_purchase_id = None
created_delivery_id = None


def call(method, path, payload=None):
    data = None if payload is None else json.dumps(payload).encode("utf-8")
    request = urllib.request.Request(
        BASE + path,
        data=data,
        headers={"Content-Type": "application/json"},
        method=method,
    )
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            body = json.loads(response.read().decode("utf-8"))
            return response.status, body
    except urllib.error.HTTPError as exc:
        body = json.loads(exc.read().decode("utf-8"))
        return exc.code, body


def check(name, condition, detail=""):
    global passed, failed
    if condition:
        passed += 1
        print(f"[OK]   {name}" + (f" – {detail}" if detail else ""))
    else:
        failed += 1
        print(f"[FALLO] {name}" + (f" – {detail}" if detail else ""))


def cleanup():
    # Se eliminan únicamente los registros temporales creados por esta prueba.
    try:
        with sqlite3.connect(DB_PATH) as db:
            if created_delivery_id:
                db.execute("DELETE FROM entregas WHERE id = ?", (created_delivery_id,))
            if created_purchase_id:
                db.execute("DELETE FROM compras WHERE id = ?", (created_purchase_id,))
            if created_sale_id:
                db.execute("DELETE FROM ventas WHERE id = ?", (created_sale_id,))
            if created_product_id:
                db.execute("DELETE FROM productos WHERE id = ?", (created_product_id,))
    except sqlite3.Error as exc:
        print(f"[AVISO] No se pudieron limpiar todos los datos temporales: {exc}")


def main():
    global created_product_id, created_sale_id, created_purchase_id, created_delivery_id
    print("\nPRUEBAS DE INTEGRACIÓN – EMPRESAPRO RA3")
    print("-" * 64)
    try:
        status, health = call("GET", "/health")
        check("API disponible", status == 200 and health.get("status") == "ok")

        status, listing = call("GET", "/productos")
        check("READ – listar productos", status == 200 and isinstance(listing.get("datos"), list))

        product = {
            "codigo": "TEST-RA3-9001",
            "nombre": "Producto temporal para pruebas",
            "categoria": "Periféricos",
            "precio": 29.90,
            "stock": 10,
            "stockMinimo": 2,
        }
        status, created = call("POST", "/productos", product)
        created_product_id = created.get("datos", {}).get("id")
        check("CREATE – registrar producto", status == 201 and created_product_id is not None)

        status, duplicate = call("POST", "/productos", product)
        check("Validación – código duplicado", status == 409)

        invalid = {**product, "codigo": "TEST-RA3-9002", "precio": 0}
        status, _ = call("POST", "/productos", invalid)
        check("Validación – precio no positivo", status == 400)

        status, detail = call("GET", f"/productos/{created_product_id}")
        check("READ – consultar por ID", status == 200 and detail.get("datos", {}).get("nombre") == product["nombre"])

        updated = {**product, "nombre": "Producto temporal actualizado", "stock": 10}
        status, changed = call("PUT", f"/productos/{created_product_id}", updated)
        check("UPDATE – modificar producto", status == 200 and changed.get("datos", {}).get("stock") == 10)

        # Venta: confirma el descuento de existencias.
        status, sale = call("POST", "/ventas", {
            "cliente": "Cliente de prueba RA3", "documento": "", "productoId": created_product_id, "cantidad": 2
        })
        created_sale_id = sale.get("datos", {}).get("id")
        check("Ventas – registrar operación", status == 201 and created_sale_id is not None)
        status, product_after_sale = call("GET", f"/productos/{created_product_id}")
        check("Ventas – descontar existencias", status == 200 and product_after_sale["datos"]["stock"] == 8)
        status, sales_list = call("GET", "/ventas")
        check("Ventas – consultar historial", status == 200 and any(row["id"] == created_sale_id for row in sales_list["datos"]))

        # Compra: no aumenta stock hasta que se marca recibida.
        status, purchase = call("POST", "/compras", {
            "proveedor": "Proveedor temporal", "ruc": "", "productoId": created_product_id,
            "cantidad": 4, "costoUnitario": 20.5
        })
        created_purchase_id = purchase.get("datos", {}).get("id")
        check("Compras – crear orden", status == 201 and created_purchase_id is not None)
        status, product_pending = call("GET", f"/productos/{created_product_id}")
        check("Compras – no sumar stock antes de recibir", status == 200 and product_pending["datos"]["stock"] == 8)
        status, received = call("PUT", f"/compras/{created_purchase_id}", {"estado": "Recibida"})
        check("Compras – confirmar recepción", status == 200 and received["datos"]["estado"] == "Recibida")
        status, product_received = call("GET", f"/productos/{created_product_id}")
        check("Compras – aumentar stock al recibir", status == 200 and product_received["datos"]["stock"] == 12)
        status, repeated = call("PUT", f"/compras/{created_purchase_id}", {"estado": "Recibida"})
        check("Compras – evitar doble recepción", status == 409)

        # Delivery: creación y actualización de estado.
        status, delivery = call("POST", "/entregas", {
            "cliente": "Destinatario de prueba", "direccion": "Calle de prueba 123",
            "telefono": "987654321", "fechaProgramada": "2026-12-01", "observaciones": "Prueba automatizada"
        })
        created_delivery_id = delivery.get("datos", {}).get("id")
        check("Delivery – programar entrega", status == 201 and created_delivery_id is not None)
        status, deliveries = call("GET", "/entregas")
        check("Delivery – consultar entregas", status == 200 and any(row["id"] == created_delivery_id for row in deliveries["datos"]))
        status, updated_delivery = call("PUT", f"/entregas/{created_delivery_id}", {"estado": "En camino"})
        check("Delivery – actualizar estado", status == 200 and updated_delivery["datos"]["estado"] == "En camino")

        status, missing = call("GET", "/productos/99999999")
        check("Errores – ID inexistente", status == 404)

        if not health.get("geminiEnabled"):
            status, assistant = call("POST", "/ia/analisis", {
                "productos": [{"nombre": "Mouse de prueba", "precio": 40, "stock": 1, "stockMinimo": 4}],
                "consulta": "¿Qué producto debo revisar?"
            })
            check("Asistente – modo local de respaldo", status == 200 and assistant.get("modo") == "local")
        else:
            print("[OMITIDA] IA local: GEMINI_API_KEY está configurada.")

        print("-" * 64)
        print(f"Resultado: {passed} aprobadas | {failed} fallidas")
        return 0 if failed == 0 else 1
    except Exception as exc:
        print(f"No se pudo completar la prueba: {exc}")
        return 2
    finally:
        cleanup()


if __name__ == "__main__":
    sys.exit(main())
