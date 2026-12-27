"""Serve the private dashboard and persist authenticated single-reader events."""

from collections import deque
from contextlib import closing
from pathlib import Path
import hmac
import json
import os
import sqlite3
from threading import Lock
import time

from flask import Flask, request
from .protocol import parse

BASE = Path(__file__).resolve().parents[1]
SCHEMA = """
CREATE TABLE IF NOT EXISTS events (
    seq INTEGER PRIMARY KEY,
    device TEXT NOT NULL,
    event_id TEXT NOT NULL,
    received INTEGER NOT NULL,
    alias TEXT NOT NULL,
    packet TEXT NOT NULL,
    UNIQUE(device,event_id)
);
CREATE INDEX IF NOT EXISTS recent ON events(device,alias,received);
"""


def create_app(db, writer, viewer):
    if (
        not all(
            k and len(k) >= 32 and k.isascii() and k.isalnum() for k in (writer, viewer)
        )
        or writer == viewer
    ):
        raise ValueError(
            "Generate distinct alphanumeric device and viewer keys with 32+ characters"
        )
    app = Flask(__name__, static_url_path="", static_folder=str(BASE / "web"))
    app.config.update(MAX_CONTENT_LENGTH=1024, TRUSTED_HOSTS=["localhost", "127.0.0.1"])
    with closing(sqlite3.connect(db)) as con:
        con.executescript(SCHEMA)
    times, lock = deque(), Lock()

    @app.after_request
    def secure(response):
        response.headers["Cache-Control"] = "no-store"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; media-src 'self' blob:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'"
        )
        return response

    @app.get("/")
    def home():
        return app.send_static_file("index.html")

    @app.errorhandler(413)
    def large(_):
        return {"error": "Packet too large"}, 413

    @app.errorhandler(sqlite3.Error)
    def failed(_):
        return {"error": "Storage unavailable"}, 503

    @app.route("/api/v1/events", methods=["GET", "POST"])
    def events():
        key = writer if request.method == "POST" else viewer
        if not hmac.compare_digest(
            request.headers.get("Authorization", "").encode(),
            ("Bearer " + key).encode(),
        ):
            return {"error": "Unauthorized"}, 401
        if request.method == "GET":
            cursor = request.args.get("after", "0")
            if len(cursor) > 16 or not cursor.isascii() or not cursor.isdecimal():
                return {"error": "Invalid cursor"}, 400
            with closing(sqlite3.connect(db)) as con:
                rows = con.execute(
                    "SELECT seq,received,packet FROM events WHERE seq>? ORDER BY seq LIMIT 250",
                    (int(cursor),),
                ).fetchall()
            return {
                "events": [
                    dict(json.loads(raw), seq=n, received=t) for n, t, raw in rows
                ]
            }
        if request.mimetype != "application/json":
            return {"error": "Expected application/json"}, 415
        with lock:
            t = time.monotonic()
            while times and t - times[0] >= 60:
                times.popleft()
            if len(times) >= 120:
                return {"error": "Rate limited"}, 429, {"Retry-After": "5"}
            times.append(t)
        now = time.time()
        try:
            p = parse(request.get_data(), now)
        except ValueError as exc:
            return {"error": str(exc)}, 400
        ms = int(now * 1000)
        with closing(sqlite3.connect(db)) as con, con:
            con.execute("BEGIN IMMEDIATE")
            if con.execute(
                "SELECT 1 FROM events WHERE device=? AND event_id=?",
                (p["device"], p["event_id"]),
            ).fetchone():
                return {"error": "Duplicate event"}, 409
            if (
                p["type"] == "scan"
                and con.execute(
                    "SELECT 1 FROM events WHERE device=? AND alias=? AND received>?",
                    (p["device"], p["alias"], ms - 1500),
                ).fetchone()
            ):
                return {"error": "Repeated tag"}, 409
            seq = con.execute(
                "INSERT INTO events(device,event_id,received,alias,packet) VALUES (?,?,?,?,?)",
                (p["device"], p["event_id"], ms, p["alias"], json.dumps(p)),
            ).lastrowid
        return {"seq": seq, "received": ms}, 201

    return app


if __name__ == "__main__":
    from waitress import serve

    app = create_app(
        BASE / "telemetry.sqlite",
        os.getenv("RFID_DEVICE_KEY"),
        os.getenv("RFID_VIEWER_KEY"),
    )
    print("Open http://127.0.0.1:8765 and select Demo mode > Hardware.")
    serve(app, host="127.0.0.1", port=8765, max_request_body_size=2048)
