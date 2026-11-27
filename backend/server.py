"""API REST de EmpresaPro RA3. Requiere solamente Python 3.10+ (biblioteca estándar)."""
from __future__ import annotations

import json
import os
import re
import sqlite3
import urllib.error
import urllib.request
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "backend" / "data"
DB_PATH = DATA_DIR / "empresa_pro.db"
PORT = int(os.getenv("API_PORT", "8000"))


def load_dotenv() -> None:
    """Carga variables de un .env sencillo sin instalar paquetes adicionales."""
    env_file = ROOT / ".env"
    if not env_file.exists():
        return
    for raw_line in env_file.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def db_connection() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def initialize_database() -> None:
    with db_connection() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS productos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                codigo TEXT NOT NULL UNIQUE,
                nombre TEXT NOT NULL,
                categoria TEXT NOT NULL,
                precio REAL NOT NULL CHECK(precio > 0),
                stock INTEGER NOT NULL CHECK(stock >= 0),
                stock_minimo INTEGER NOT NULL CHECK(stock_minimo >= 0),
                creado_en TEXT NOT NULL,
                actualizado_en TEXT NOT NULL
            )
        """)
        total = db.execute("SELECT COUNT(*) AS total FROM productos").fetchone()["total"]
        if total == 0:
            now = datetime.now(timezone.utc).isoformat()
            seed = [
                ("PROD-01", "Teclado Mecánico RGB", "Periféricos", 150.00, 25, 5),
                ("PROD-02", "Monitor IPS 25 300Hz", "Monitores", 890.00, 8, 3),
                ("PROD-03", "Mouse Inalámbrico", "Periféricos", 85.00, 2, 5),
            ]
            db.executemany("""
                INSERT INTO productos (codigo, nombre, categoria, precio, stock, stock_minimo, creado_en, actualizado_en)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """, [(*row, now, now) for row in seed])
        db.executescript("""
            CREATE TABLE IF NOT EXISTS ventas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                cliente TEXT NOT NULL,
                documento TEXT DEFAULT '',
                fecha TEXT NOT NULL,
                producto_id INTEGER NOT NULL,
                codigo_producto TEXT NOT NULL,
                nombre_producto TEXT NOT NULL,
                cantidad INTEGER NOT NULL CHECK(cantidad > 0),
                precio_unitario REAL NOT NULL CHECK(precio_unitario > 0),
                subtotal REAL NOT NULL,
                igv REAL NOT NULL,
                total REAL NOT NULL,
                estado TEXT NOT NULL DEFAULT 'Registrada',
                creado_en TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS compras (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                proveedor TEXT NOT NULL,
                ruc TEXT DEFAULT '',
                fecha TEXT NOT NULL,
                producto_id INTEGER NOT NULL,
                codigo_producto TEXT NOT NULL,
                nombre_producto TEXT NOT NULL,
                cantidad INTEGER NOT NULL CHECK(cantidad > 0),
                costo_unitario REAL NOT NULL CHECK(costo_unitario > 0),
                total REAL NOT NULL,
                estado TEXT NOT NULL DEFAULT 'Pendiente de recepción',
                creado_en TEXT NOT NULL,
                recibido_en TEXT
            );
            CREATE TABLE IF NOT EXISTS entregas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                venta_id INTEGER,
                cliente TEXT NOT NULL,
                direccion TEXT NOT NULL,
                telefono TEXT NOT NULL,
                fecha_programada TEXT NOT NULL,
                estado TEXT NOT NULL DEFAULT 'Pendiente',
                observaciones TEXT DEFAULT '',
                creado_en TEXT NOT NULL,
                actualizado_en TEXT NOT NULL
            );
        """)


def product_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    result = dict(row)
    result["stockMinimo"] = result.pop("stock_minimo")
    result["creadoEn"] = result.pop("creado_en")
    result["actualizadoEn"] = result.pop("actualizado_en")
    return result


def validate_product(data: Any) -> dict[str, Any]:
    if not isinstance(data, dict):
        raise ValueError("El cuerpo de la solicitud debe ser un objeto JSON.")

    codigo = str(data.get("codigo", "")).strip().upper()
    nombre = str(data.get("nombre", "")).strip()
    categoria = str(data.get("categoria", "")).strip()
    try:
        precio = round(float(data.get("precio")), 2)
        stock = int(data.get("stock"))
        stock_minimo = int(data.get("stockMinimo", data.get("stock_minimo")))
    except (TypeError, ValueError):
        raise ValueError("Precio, stock y stock mínimo deben ser valores numéricos.")

    if not codigo or len(codigo) > 30:
        raise ValueError("El código es obligatorio y debe tener como máximo 30 caracteres.")
    if not nombre or len(nombre) > 120:
        raise ValueError("El nombre es obligatorio y debe tener como máximo 120 caracteres.")
    if not categoria:
        raise ValueError("Selecciona una categoría.")
    if precio <= 0:
        raise ValueError("El precio debe ser mayor que cero.")
    if stock < 0 or stock_minimo < 0:
        raise ValueError("El stock y el stock mínimo no pueden ser negativos.")

    return {
        "codigo": codigo,
        "nombre": nombre,
        "categoria": categoria,
        "precio": precio,
        "stock": stock,
        "stock_minimo": stock_minimo,
    }


class APIHandler(BaseHTTPRequestHandler):
    server_version = "EmpresaProAPI/1.0"

    def log_message(self, fmt: str, *args: Any) -> None:
        print(f"[{self.log_date_time_string()}] {fmt % args}")

    def send_json(self, status: int, payload: Any) -> None:
        raw = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()
        self.wfile.write(raw)

    def read_json(self) -> Any:
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            raise ValueError("Longitud de contenido inválida.")
        if size <= 0:
            raise ValueError("Se requiere un cuerpo JSON.")
        if size > 1_000_000:
            raise ValueError("La solicitud supera el tamaño permitido.")
        try:
            return json.loads(self.rfile.read(size).decode("utf-8"))
        except (json.JSONDecodeError, UnicodeDecodeError):
            raise ValueError("El cuerpo no contiene JSON válido.")

    def do_OPTIONS(self) -> None:  # noqa: N802
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()

    def do_GET(self) -> None:  # noqa: N802
        path = urlparse(self.path).path.rstrip("/") or "/"
        try:
            if path == "/api/health":
                self.send_json(200, {
                    "status": "ok",
                    "servicio": "EmpresaPro API",
                    "baseDatos": "SQLite",
                    "geminiEnabled": bool(os.getenv("GEMINI_API_KEY")),
                    "fecha": datetime.now(timezone.utc).isoformat(),
                })
                return

            if path == "/api/productos":
                with db_connection() as db:
                    rows = db.execute("SELECT * FROM productos ORDER BY id DESC").fetchall()
                self.send_json(200, {"ok": True, "total": len(rows), "datos": [product_to_dict(r) for r in rows]})
                return

            match = re.fullmatch(r"/api/productos/(\d+)", path)
            if match:
                product_id = int(match.group(1))
                with db_connection() as db:
                    row = db.execute("SELECT * FROM productos WHERE id = ?", (product_id,)).fetchone()
                if row is None:
                    self.send_json(404, {"ok": False, "error": "Producto no encontrado."})
                else:
                    self.send_json(200, {"ok": True, "datos": product_to_dict(row)})
                return

            collections = {"/api/ventas": "ventas", "/api/compras": "compras", "/api/entregas": "entregas"}
            if path in collections:
                with db_connection() as db:
                    rows = db.execute(f"SELECT * FROM {collections[path]} ORDER BY id DESC").fetchall()
                self.send_json(200, {"ok": True, "total": len(rows), "datos": [dict(row) for row in rows]})
                return

            self.send_json(404, {"ok": False, "error": "Ruta no encontrada."})
        except sqlite3.Error as exc:
            self.send_json(500, {"ok": False, "error": f"Error de base de datos: {exc}"})

    def do_POST(self) -> None:  # noqa: N802
        path = urlparse(self.path).path.rstrip("/")
        try:
            payload = self.read_json()
            if path == "/api/productos":
                product = validate_product(payload)
                now = datetime.now(timezone.utc).isoformat()
                try:
                    with db_connection() as db:
                        cursor = db.execute("""
                            INSERT INTO productos (codigo, nombre, categoria, precio, stock, stock_minimo, creado_en, actualizado_en)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """, (product["codigo"], product["nombre"], product["categoria"], product["precio"], product["stock"], product["stock_minimo"], now, now))
                        row = db.execute("SELECT * FROM productos WHERE id = ?", (cursor.lastrowid,)).fetchone()
                except sqlite3.IntegrityError:
                    self.send_json(409, {"ok": False, "error": "Ya existe un producto con ese código."})
                    return
                self.send_json(201, {"ok": True, "mensaje": "Producto registrado correctamente.", "datos": product_to_dict(row)})
                return

            if path == "/api/ventas":
                if not isinstance(payload, dict):
                    raise ValueError("Los datos de la venta no son válidos.")
                cliente = str(payload.get("cliente", "")).strip()
                documento = str(payload.get("documento", "")).strip()
                try:
                    product_id = int(payload.get("productoId"))
                    cantidad = int(payload.get("cantidad"))
                except (TypeError, ValueError):
                    raise ValueError("Selecciona un producto y una cantidad válida.")
                if not cliente or len(cliente) > 120:
                    raise ValueError("El nombre del cliente es obligatorio (máximo 120 caracteres).")
                if cantidad < 1:
                    raise ValueError("La cantidad debe ser al menos 1.")
                now = datetime.now(timezone.utc).isoformat()
                with db_connection() as db:
                    product = db.execute("SELECT * FROM productos WHERE id = ?", (product_id,)).fetchone()
                    if product is None:
                        self.send_json(404, {"ok": False, "error": "El producto seleccionado no existe."})
                        return
                    if int(product["stock"]) < cantidad:
                        self.send_json(409, {"ok": False, "error": f"Stock insuficiente. Disponible: {product['stock']} unidades."})
                        return
                    subtotal = round(float(product["precio"]) * cantidad, 2)
                    igv = round(subtotal * 0.18, 2)
                    total = round(subtotal + igv, 2)
                    db.execute("UPDATE productos SET stock = stock - ?, actualizado_en = ? WHERE id = ?", (cantidad, now, product_id))
                    cursor = db.execute("""
                        INSERT INTO ventas (cliente, documento, fecha, producto_id, codigo_producto, nombre_producto,
                            cantidad, precio_unitario, subtotal, igv, total, estado, creado_en)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Registrada', ?)
                    """, (cliente, documento, datetime.now().date().isoformat(), product_id, product["codigo"], product["nombre"], cantidad, product["precio"], subtotal, igv, total, now))
                    row = db.execute("SELECT * FROM ventas WHERE id = ?", (cursor.lastrowid,)).fetchone()
                self.send_json(201, {"ok": True, "mensaje": "Venta registrada y stock actualizado.", "datos": dict(row)})
                return

            if path == "/api/compras":
                if not isinstance(payload, dict):
                    raise ValueError("Los datos de la compra no son válidos.")
                proveedor = str(payload.get("proveedor", "")).strip()
                ruc = str(payload.get("ruc", "")).strip()
                try:
                    product_id = int(payload.get("productoId"))
                    cantidad = int(payload.get("cantidad"))
                    costo = round(float(payload.get("costoUnitario")), 2)
                except (TypeError, ValueError):
                    raise ValueError("Producto, cantidad y costo unitario deben ser válidos.")
                if not proveedor or len(proveedor) > 120:
                    raise ValueError("El proveedor es obligatorio (máximo 120 caracteres).")
                if cantidad < 1 or costo <= 0:
                    raise ValueError("La cantidad y el costo unitario deben ser mayores que cero.")
                now = datetime.now(timezone.utc).isoformat()
                with db_connection() as db:
                    product = db.execute("SELECT * FROM productos WHERE id = ?", (product_id,)).fetchone()
                    if product is None:
                        self.send_json(404, {"ok": False, "error": "El producto seleccionado no existe."})
                        return
                    total = round(cantidad * costo, 2)
                    cursor = db.execute("""
                        INSERT INTO compras (proveedor, ruc, fecha, producto_id, codigo_producto, nombre_producto,
                            cantidad, costo_unitario, total, estado, creado_en)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente de recepción', ?)
                    """, (proveedor, ruc, datetime.now().date().isoformat(), product_id, product["codigo"], product["nombre"], cantidad, costo, total, now))
                    row = db.execute("SELECT * FROM compras WHERE id = ?", (cursor.lastrowid,)).fetchone()
                self.send_json(201, {"ok": True, "mensaje": "Orden de compra registrada. El stock aumentará al recibirla.", "datos": dict(row)})
                return

            if path == "/api/entregas":
                if not isinstance(payload, dict):
                    raise ValueError("Los datos de la entrega no son válidos.")
                cliente = str(payload.get("cliente", "")).strip()
                direccion = str(payload.get("direccion", "")).strip()
                telefono = str(payload.get("telefono", "")).strip()
                fecha_programada = str(payload.get("fechaProgramada", "")).strip()
                observaciones = str(payload.get("observaciones", "")).strip()
                venta_id = payload.get("ventaId")
                if not cliente or not direccion or not telefono or not fecha_programada:
                    raise ValueError("Completa cliente, dirección, teléfono y fecha de entrega.")
                if len(telefono) < 6 or len(telefono) > 20:
                    raise ValueError("El teléfono debe tener entre 6 y 20 caracteres.")
                now = datetime.now(timezone.utc).isoformat()
                with db_connection() as db:
                    cursor = db.execute("""
                        INSERT INTO entregas (venta_id, cliente, direccion, telefono, fecha_programada, estado, observaciones, creado_en, actualizado_en)
                        VALUES (?, ?, ?, ?, ?, 'Pendiente', ?, ?, ?)
                    """, (int(venta_id) if venta_id not in (None, "") else None, cliente, direccion, telefono, fecha_programada, observaciones, now, now))
                    row = db.execute("SELECT * FROM entregas WHERE id = ?", (cursor.lastrowid,)).fetchone()
                self.send_json(201, {"ok": True, "mensaje": "Entrega programada correctamente.", "datos": dict(row)})
                return

            if path == "/api/ia/analisis":
                if not isinstance(payload, dict):
                    raise ValueError("El cuerpo de la solicitud no es válido.")
                products = payload.get("productos", [])
                query = str(payload.get("consulta", "Analiza el inventario y recomienda acciones.")).strip()
                if not isinstance(products, list):
                    raise ValueError("La lista de productos no es válida.")
                result = analyze_inventory(products, query)
                self.send_json(200, {"ok": True, **result})
                return

            self.send_json(404, {"ok": False, "error": "Ruta no encontrada."})
        except ValueError as exc:
            self.send_json(400, {"ok": False, "error": str(exc)})
        except sqlite3.Error as exc:
            self.send_json(500, {"ok": False, "error": f"Error de base de datos: {exc}"})

    def do_PUT(self) -> None:  # noqa: N802
        path = urlparse(self.path).path.rstrip("/")
        purchase_match = re.fullmatch(r"/api/compras/(\d+)", path)
        if purchase_match:
            purchase_id = int(purchase_match.group(1))
            try:
                payload = self.read_json()
                estado = str(payload.get("estado", "")).strip() if isinstance(payload, dict) else ""
                if estado != "Recibida":
                    self.send_json(400, {"ok": False, "error": "La única acción disponible es marcar la compra como Recibida."})
                    return
                now = datetime.now(timezone.utc).isoformat()
                with db_connection() as db:
                    purchase = db.execute("SELECT * FROM compras WHERE id = ?", (purchase_id,)).fetchone()
                    if purchase is None:
                        self.send_json(404, {"ok": False, "error": "Orden de compra no encontrada."})
                        return
                    if purchase["estado"] == "Recibida":
                        self.send_json(409, {"ok": False, "error": "Esta compra ya fue recibida; el stock no se modificó nuevamente."})
                        return
                    db.execute("UPDATE productos SET stock = stock + ?, actualizado_en = ? WHERE id = ?", (purchase["cantidad"], now, purchase["producto_id"]))
                    db.execute("UPDATE compras SET estado = 'Recibida', recibido_en = ? WHERE id = ?", (now, purchase_id))
                    row = db.execute("SELECT * FROM compras WHERE id = ?", (purchase_id,)).fetchone()
                self.send_json(200, {"ok": True, "mensaje": "Compra recibida y stock actualizado.", "datos": dict(row)})
            except ValueError as exc:
                self.send_json(400, {"ok": False, "error": str(exc)})
            except sqlite3.Error as exc:
                self.send_json(500, {"ok": False, "error": f"Error de base de datos: {exc}"})
            return

        delivery_match = re.fullmatch(r"/api/entregas/(\d+)", path)
        if delivery_match:
            delivery_id = int(delivery_match.group(1))
            try:
                payload = self.read_json()
                estado = str(payload.get("estado", "")).strip() if isinstance(payload, dict) else ""
                allowed = {"Pendiente", "En preparación", "En camino", "Entregada", "Incidencia", "Cancelada"}
                if estado not in allowed:
                    raise ValueError("Selecciona un estado de entrega válido.")
                now = datetime.now(timezone.utc).isoformat()
                with db_connection() as db:
                    cursor = db.execute("UPDATE entregas SET estado = ?, actualizado_en = ? WHERE id = ?", (estado, now, delivery_id))
                    if cursor.rowcount == 0:
                        self.send_json(404, {"ok": False, "error": "Entrega no encontrada."})
                        return
                    row = db.execute("SELECT * FROM entregas WHERE id = ?", (delivery_id,)).fetchone()
                self.send_json(200, {"ok": True, "mensaje": "Estado de entrega actualizado.", "datos": dict(row)})
            except ValueError as exc:
                self.send_json(400, {"ok": False, "error": str(exc)})
            except sqlite3.Error as exc:
                self.send_json(500, {"ok": False, "error": f"Error de base de datos: {exc}"})
            return

        match = re.fullmatch(r"/api/productos/(\d+)", path)
        if not match:
            self.send_json(404, {"ok": False, "error": "Ruta no encontrada."})
            return
        try:
            product_id = int(match.group(1))
            product = validate_product(self.read_json())
            now = datetime.now(timezone.utc).isoformat()
            try:
                with db_connection() as db:
                    cursor = db.execute("""
                        UPDATE productos
                        SET codigo = ?, nombre = ?, categoria = ?, precio = ?, stock = ?, stock_minimo = ?, actualizado_en = ?
                        WHERE id = ?
                    """, (product["codigo"], product["nombre"], product["categoria"], product["precio"], product["stock"], product["stock_minimo"], now, product_id))
                    if cursor.rowcount == 0:
                        self.send_json(404, {"ok": False, "error": "Producto no encontrado."})
                        return
                    row = db.execute("SELECT * FROM productos WHERE id = ?", (product_id,)).fetchone()
            except sqlite3.IntegrityError:
                self.send_json(409, {"ok": False, "error": "Otro producto ya utiliza ese código."})
                return
            self.send_json(200, {"ok": True, "mensaje": "Producto actualizado correctamente.", "datos": product_to_dict(row)})
        except ValueError as exc:
            self.send_json(400, {"ok": False, "error": str(exc)})
        except sqlite3.Error as exc:
            self.send_json(500, {"ok": False, "error": f"Error de base de datos: {exc}"})

    def do_DELETE(self) -> None:  # noqa: N802
        path = urlparse(self.path).path.rstrip("/")
        match = re.fullmatch(r"/api/productos/(\d+)", path)
        if not match:
            self.send_json(404, {"ok": False, "error": "Ruta no encontrada."})
            return
        product_id = int(match.group(1))
        try:
            with db_connection() as db:
                cursor = db.execute("DELETE FROM productos WHERE id = ?", (product_id,))
            if cursor.rowcount == 0:
                self.send_json(404, {"ok": False, "error": "Producto no encontrado."})
            else:
                self.send_json(200, {"ok": True, "mensaje": "Producto eliminado correctamente."})
        except sqlite3.Error as exc:
            self.send_json(500, {"ok": False, "error": f"Error de base de datos: {exc}"})


def local_inventory_analysis(products: list[dict[str, Any]], question: str) -> str:
    """Respaldo determinista para que el módulo siga funcionando sin clave de Gemini."""
    if not products:
        return "El inventario está vacío. Registra productos para generar un análisis."

    low = []
    value_total = 0.0
    for item in products:
        try:
            stock = int(item.get("stock", 0))
            minimum = int(item.get("stockMinimo", item.get("stock_minimo", 0)))
            price = float(item.get("precio", 0))
        except (TypeError, ValueError):
            continue
        value_total += stock * price
        if stock <= minimum:
            low.append((str(item.get("nombre", "Producto")), stock, minimum))

    lines = [
        "ANÁLISIS AUTOMÁTICO DEL INVENTARIO",
        f"Productos evaluados: {len(products)}",
        f"Valor estimado del inventario: S/ {value_total:,.2f}",
        f"Productos con stock bajo o en el mínimo: {len(low)}",
    ]
    if low:
        lines.append("Prioriza revisar estos productos:")
        for name, stock, minimum in low[:8]:
            lines.append(f"• {name}: quedan {stock} unidades; stock mínimo configurado: {minimum}.")
        lines.append("Recomendación: verifica la demanda reciente y programa una reposición antes de confirmar una compra.")
    else:
        lines.append("No se detectaron productos por debajo de su umbral mínimo. Mantén el seguimiento periódico.")
    if question:
        lines.append(f"Consulta registrada: {question}")
    lines.append("Modo actual: análisis local por reglas; configura GEMINI_API_KEY para activar el modelo generativo Gemini.")
    return "\n".join(lines)


def analyze_inventory(products: list[dict[str, Any]], question: str) -> dict[str, Any]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return {"modo": "local", "modelo": "Reglas de inventario", "respuesta": local_inventory_analysis(products, question)}

    model = os.getenv("GEMINI_MODEL", "gemini-3.8-flash").strip()
    compact_products = []
    for item in products[:100]:
        compact_products.append({
            "nombre": str(item.get("nombre", ""))[:100],
            "categoria": str(item.get("categoria", ""))[:60],
            "precio": item.get("precio", 0),
            "stock": item.get("stock", 0),
            "stockMinimo": item.get("stockMinimo", item.get("stock_minimo", 0)),
        })
    prompt = (
        "Actúa como asistente de análisis de inventario para una pequeña empresa peruana. "
        "Responde en español claro, con observaciones basadas únicamente en los datos proporcionados. "
        "No inventes ventas, tendencias ni demanda histórica. Distingue hallazgos de recomendaciones. "
        "No ordenes compras automáticamente; sugiere verificar la demanda antes de reponer.\n\n"
        f"Consulta del usuario: {question or 'Analiza el inventario y recomienda acciones.'}\n"
        f"Inventario en JSON: {json.dumps(compact_products, ensure_ascii=False)}"
    )
    body = json.dumps({"model": model, "input": prompt}, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(
        "https://generativelanguage.googleapis.com/v1beta/interactions",
        data=body,
        headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=35) as response:
            result = json.loads(response.read().decode("utf-8"))
        texts: list[str] = []
        for step in result.get("steps", []):
            if step.get("type") == "model_output":
                for content in step.get("content", []):
                    if content.get("type") == "text" and content.get("text"):
                        texts.append(content["text"])
        answer = "\n".join(texts).strip() or result.get("output_text", "").strip()
        if not answer:
            raise RuntimeError("Gemini no devolvió texto en la respuesta.")
        return {"modo": "gemini", "modelo": model, "respuesta": answer}
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, RuntimeError) as exc:
        # Fallback visible: el usuario sabe que el modelo externo no respondió.
        backup = local_inventory_analysis(products, question)
        return {
            "modo": "local-respaldo",
            "modelo": model,
            "respuesta": backup + f"\n\nAviso: Gemini no estuvo disponible en esta solicitud ({exc}).",
        }


if __name__ == "__main__":
    load_dotenv()
    initialize_database()
    server = ThreadingHTTPServer(("127.0.0.1", PORT), APIHandler)
    print("=" * 58)
    print("EmpresaPro RA3 – API REST + SQLite")
    print(f"API disponible en: http://127.0.0.1:{PORT}")
    print(f"Base de datos: {DB_PATH}")
    print(f"Gemini: {'habilitado' if os.getenv('GEMINI_API_KEY') else 'sin configurar (modo local)'}")
    print("Presiona Ctrl+C para detener el servidor.")
    print("=" * 58)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor detenido.")
    finally:
        server.server_close()
