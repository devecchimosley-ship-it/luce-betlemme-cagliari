#!/usr/bin/env python3
"""
Server Web + API REST + Database SQLite per:
Luce della Pace di Betlemme a Cagliari — I.I.S. "Asproni - Fermi" (Iglesias) · 5ª A Informatici
"""

import csv
import io
import json
import os
import secrets
import sqlite3
from datetime import datetime, timezone
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "luce_betlemme.db"
DEFAULT_TOTAL_STOCK = 50
PASSING_SCORE = 3
# PIN per l'area gestionale della 5ª A Informatici (puoi cambiarlo qui)
ADMIN_PIN = os.environ.get("LUCE_ADMIN_PIN", "5AI2026")


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS vouchers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                code TEXT UNIQUE NOT NULL,
                student_name TEXT NOT NULL,
                student_class TEXT NOT NULL,
                score INTEGER NOT NULL,
                delivered INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                delivered_at TEXT
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            )
            """
        )
        conn.execute(
            "INSERT OR IGNORE INTO settings (key, value) VALUES ('total_stock', ?)",
            (str(DEFAULT_TOTAL_STOCK),),
        )
        conn.commit()


def get_stats(conn: sqlite3.Connection) -> dict:
    row = conn.execute("SELECT value FROM settings WHERE key = 'total_stock'").fetchone()
    total_stock = int(row["value"]) if row else DEFAULT_TOTAL_STOCK
    claimed_count = conn.execute("SELECT COUNT(*) AS c FROM vouchers").fetchone()["c"]
    delivered_count = conn.execute("SELECT COUNT(*) AS c FROM vouchers WHERE delivered = 1").fetchone()["c"]
    remaining_stock = max(0, total_stock - claimed_count)
    return {
        "totalStock": total_stock,
        "claimedCount": claimed_count,
        "deliveredCount": delivered_count,
        "remainingStock": remaining_stock,
        "passingScore": PASSING_SCORE,
    }


def generate_unique_code(conn: sqlite3.Connection) -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    for _ in range(25):
        part_a = "".join(secrets.choice(alphabet) for _ in range(4))
        part_b = "".join(secrets.choice(alphabet) for _ in range(4))
        code = f"LBC-5AI-{part_a}-{part_b}"
        exists = conn.execute("SELECT 1 FROM vouchers WHERE code = ?", (code,)).fetchone()
        if not exists:
            return code
    raise RuntimeError("Impossibile generare un codice univoco")


class LuceRequestHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_json_body(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length).decode("utf-8")
        return json.loads(raw)

    def _is_authorized_admin(self) -> bool:
        pin = self.headers.get("X-Admin-Pin", "")
        return pin == ADMIN_PIN

    def do_GET(self) -> None:
        parsed = urlparse(self.path)

        if parsed.path == "/api/status":
            with get_connection() as conn:
                return self._send_json(HTTPStatus.OK, get_stats(conn))

        if parsed.path == "/api/admin/vouchers":
            if not self._is_authorized_admin():
                return self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "PIN non valido"})
            with get_connection() as conn:
                rows = conn.execute(
                    """
                    SELECT id, code, student_name, student_class, score, delivered, created_at, delivered_at
                    FROM vouchers
                    ORDER BY id DESC
                    """
                ).fetchall()
                vouchers = [
                    {
                        "id": r["id"],
                        "code": r["code"],
                        "studentName": r["student_name"],
                        "studentClass": r["student_class"],
                        "score": r["score"],
                        "delivered": bool(r["delivered"]),
                        "createdAt": r["created_at"],
                        "deliveredAt": r["delivered_at"],
                    }
                    for r in rows
                ]
                return self._send_json(
                    HTTPStatus.OK,
                    {"stats": get_stats(conn), "vouchers": vouchers},
                )

        if parsed.path == "/api/admin/export":
            if not self._is_authorized_admin():
                return self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "PIN non valido"})
            with get_connection() as conn:
                rows = conn.execute(
                    """
                    SELECT code, student_name, student_class, score, delivered, created_at, delivered_at
                    FROM vouchers
                    ORDER BY id DESC
                    """
                ).fetchall()
            output = io.StringIO()
            writer = csv.writer(output, delimiter=";")
            writer.writerow(["Codice", "Studente", "Classe", "Punteggio", "Stato", "Creato il", "Consegnato il"])
            for r in rows:
                writer.writerow(
                    [
                        r["code"],
                        r["student_name"],
                        r["student_class"],
                        r["score"],
                        "Consegnato" if r["delivered"] else "Da consegnare",
                        r["created_at"],
                        r["delivered_at"] or "",
                    ]
                )
            csv_bytes = output.getvalue().encode("utf-8-sig")
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "text/csv; charset=utf-8")
            self.send_header("Content-Disposition", 'attachment; filename="codici_luce_betlemme.csv"')
            self.send_header("Content-Length", str(len(csv_bytes)))
            self.end_headers()
            self.wfile.write(csv_bytes)
            return

        # Evita di servire direttamente il file .db o server.py
        if parsed.path.endswith(".db") or parsed.path.endswith(".py"):
            self.send_error(HTTPStatus.FORBIDDEN, "Accesso negato")
            return

        super().do_GET()

    def do_POST(self) -> None:
        parsed = urlparse(self.path)

        try:
            data = self._read_json_body()
        except Exception:
            return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "JSON non valido"})

        if parsed.path == "/api/claim":
            student_name = str(data.get("studentName", "")).strip()
            student_class = str(data.get("studentClass", "")).strip()
            score = int(data.get("score", 0))

            if not student_name or not student_class:
                return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Inserisci nome e classe"})

            if score < PASSING_SCORE:
                return self._send_json(
                    HTTPStatus.BAD_REQUEST,
                    {"error": f"Servono almeno {PASSING_SCORE} risposte esatte"},
                )

            with get_connection() as conn:
                stats = get_stats(conn)
                if stats["remainingStock"] <= 0:
                    return self._send_json(
                        HTTPStatus.CONFLICT,
                        {"error": "Premi esauriti!", "stats": stats},
                    )

                code = generate_unique_code(conn)
                created_at = datetime.now(timezone.utc).isoformat()
                conn.execute(
                    """
                    INSERT INTO vouchers (code, student_name, student_class, score, delivered, created_at)
                    VALUES (?, ?, ?, ?, 0, ?)
                    """,
                    (code, student_name, student_class, score, created_at),
                )
                conn.commit()
                new_stats = get_stats(conn)

            return self._send_json(
                HTTPStatus.CREATED,
                {
                    "voucher": {
                        "code": code,
                        "studentName": student_name,
                        "studentClass": student_class,
                        "score": score,
                        "delivered": False,
                        "createdAt": created_at,
                    },
                    "stats": new_stats,
                },
            )

        if parsed.path == "/api/admin/login":
            pin = str(data.get("pin", ""))
            if pin != ADMIN_PIN:
                return self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "PIN errato"})
            return self._send_json(HTTPStatus.OK, {"ok": True})

        if parsed.path == "/api/admin/deliver":
            if not self._is_authorized_admin():
                return self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "PIN non valido"})
            code = str(data.get("code", "")).strip()
            delivered = bool(data.get("delivered", True))
            delivered_at = datetime.now(timezone.utc).isoformat() if delivered else None

            with get_connection() as conn:
                cur = conn.execute(
                    "UPDATE vouchers SET delivered = ?, delivered_at = ? WHERE code = ?",
                    (1 if delivered else 0, delivered_at, code),
                )
                conn.commit()
                if cur.rowcount == 0:
                    return self._send_json(HTTPStatus.NOT_FOUND, {"error": "Codice non trovato"})
                return self._send_json(HTTPStatus.OK, {"ok": True, "stats": get_stats(conn)})

        if parsed.path == "/api/admin/delete":
            if not self._is_authorized_admin():
                return self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "PIN non valido"})
            code = str(data.get("code", "")).strip()
            if not code:
                return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Codice mancante"})

            with get_connection() as conn:
                cur = conn.execute("DELETE FROM vouchers WHERE code = ?", (code,))
                conn.commit()
                if cur.rowcount == 0:
                    return self._send_json(HTTPStatus.NOT_FOUND, {"error": "Codice non trovato"})
                return self._send_json(HTTPStatus.OK, {"ok": True, "stats": get_stats(conn)})

        if parsed.path == "/api/admin/stock":
            if not self._is_authorized_admin():
                return self._send_json(HTTPStatus.UNAUTHORIZED, {"error": "PIN non valido"})
            try:
                new_stock = int(data.get("totalStock", DEFAULT_TOTAL_STOCK))
                if new_stock < 0:
                    raise ValueError()
            except ValueError:
                return self._send_json(HTTPStatus.BAD_REQUEST, {"error": "Valore scorte non valido"})

            with get_connection() as conn:
                conn.execute(
                    "INSERT OR REPLACE INTO settings (key, value) VALUES ('total_stock', ?)",
                    (str(new_stock),),
                )
                conn.commit()
                return self._send_json(HTTPStatus.OK, {"ok": True, "stats": get_stats(conn)})

        return self._send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint non trovato"})


def main() -> None:
    init_db()
    port = int(os.environ.get("PORT", "4173"))
    server = ThreadingHTTPServer(("0.0.0.0", port), LuceRequestHandler)
    print(f"Server attivo su http://localhost:{port} (Database: {DB_PATH})")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer arrestato.")


if __name__ == "__main__":
    main()
