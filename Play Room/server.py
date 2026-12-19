"""Loopback-only HTTP interface and desktop launcher for Mr. Bits."""
from __future__ import annotations

import argparse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
from pathlib import Path
import secrets
import subprocess
import threading
from time import monotonic
from urllib.parse import parse_qs, urlsplit
import urllib.request
import webbrowser

from game import Room, StalePosition, pgn
from storage import Store

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"
PORT = 8767


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, data, kind="application/json", code=200, filename=None):
        if kind == "application/json":
            data = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()
        elif isinstance(data, str):
            data = data.encode()
        self.send_response(code)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "private, max-age=86400" if kind.startswith(("image/", "font/")) else "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; style-src 'self' 'unsafe-inline'")
        if filename:
            self.send_header("Content-Disposition", f'attachment; filename="{filename}"')
        self.end_headers()
        try:
            self.wfile.write(data)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def allowed(self):
        host = f"127.0.0.1:{self.server.server_port}"
        return (self.headers.get("Host") == host and
                self.headers.get("Origin") in (None, "http://" + host) and
                self.headers.get("Sec-Fetch-Site") not in ("cross-site", "same-site"))

    def do_GET(self):
        if not self.allowed():
            return self.reply({"error": "Local access only."}, code=403)
        request = urlsplit(self.path)
        path = request.path
        query = {k: v[0] for k, v in parse_qs(request.query).items()}
        room = self.server.room
        if path == "/":
            self.server.last_visit = monotonic()
            page = (STATIC / "index.html").read_text(encoding="utf-8")
            return self.reply(page.replace("{{session}}", self.server.key), "text/html; charset=utf-8")
        if path == "/health":
            return self.reply({"app": "MrBits.PlayRoom"})
        try:
            if path == "/api/state":
                self.server.last_visit = monotonic()
                return self.reply(room.state(int(query.get("after", -1))))
            if path == "/api/history":
                return self.reply(room.db.history(limit=30, offset=int(query.get("offset", 0)),
                                                  query=query.get("q", "")[:100],
                                                  scope=query.get("scope", "all")))
            if path in ("/api/game", "/api/pgn"):
                game = room.db.load(int(query["id"]))
                if not game:
                    return self.reply({"error": "Game not found."}, code=404)
                if path == "/api/pgn":
                    name = game["name"][:19].replace(" ", "_").replace(":", "-")
                    return self.reply(pgn(game), "application/x-chess-pgn; charset=utf-8",
                                      filename=f"Mr-Bits_{name}_{game['id']}.pgn")
                return self.reply(game)
        except (KeyError, ValueError, OverflowError):
            return self.reply({"error": "Invalid game or history request."}, code=400)
        asset = (STATIC / path.lstrip("/")).resolve()
        if asset.is_relative_to(STATIC) and asset.is_file() and asset.suffix in (".js", ".css", ".woff2", ".svg"):
            mime = {".js": "text/javascript", ".woff2": "font/woff2", ".svg": "image/svg+xml"}
            return self.reply(asset.read_bytes(), mime.get(asset.suffix, mimetypes.guess_type(path)[0]))
        self.reply({"error": "Not found."}, code=404)

    def do_POST(self):
        if (not self.allowed() or self.path not in ("/api/action", "/api/preview") or
                self.headers.get("X-Play-Room") != self.server.key):
            return self.reply({"error": "Please reload the playing room."}, code=403)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 8192:
                raise ValueError("Invalid request size.")
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise ValueError("Invalid command.")
            self.server.last_visit = monotonic()
            if self.path == "/api/preview":
                self.reply(self.server.room.review_scores(data))
            else:
                self.reply(self.server.room.action(data))
        except StalePosition as exc:
            self.reply({"error": str(exc)}, code=409)
        except (KeyError, ValueError, TypeError) as exc:
            self.reply({"error": str(exc)}, code=400)


def open_app(url):
    if os.name == "nt":
        for root in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"):
            edge = Path(os.environ.get(root, "")) / "Microsoft/Edge/Application/msedge.exe"
            if edge.is_file():
                subprocess.Popen([str(edge), "--app=" + url, "--window-size=1370,945"])
                return
    webbrowser.open(url)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--no-browser", action="store_true")
    parser.add_argument("--port", type=int, default=PORT)
    parser.add_argument("--database", type=Path, default=ROOT / "runtime/games.sqlite3")
    args = parser.parse_args()
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    except OSError:
        if not args.no_browser and args.port == PORT:
            url = f"http://127.0.0.1:{PORT}/"
            with urllib.request.urlopen(url + "health", timeout=2) as result:
                if json.load(result).get("app") == "MrBits.PlayRoom":
                    open_app(url)
                    return
        raise
    server.key = secrets.token_urlsafe()
    server.room = Room(Store(args.database))
    server.last_visit = monotonic()
    server.timeout = 1
    url = f"http://127.0.0.1:{server.server_port}/"
    print("Mr. Bits Play Room", url, flush=True)
    if not args.no_browser:
        open_app(url)
    try:
        while args.no_browser or monotonic() - server.last_visit < 75:
            server.handle_request()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        server.room.close()


if __name__ == "__main__":
    main()
