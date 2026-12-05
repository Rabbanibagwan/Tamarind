#!/usr/bin/env python3
"""Simple SPA static server with index.html fallback for Expo web export."""
from __future__ import annotations

import http.server
import os
import socketserver
import sys
from pathlib import Path

ROOT = Path(sys.argv[1] if len(sys.argv) > 1 else "dist-web").resolve()
PORT = int(sys.argv[2] if len(sys.argv) > 2 else 8080)


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):  # noqa: N802
        path = self.path.split("?", 1)[0]
        fs = ROOT / path.lstrip("/")
        if path != "/" and not fs.exists():
            self.path = "/index.html"
        return super().do_GET()


os.chdir(ROOT)
with socketserver.TCPServer(("127.0.0.1", PORT), Handler) as httpd:
    print(f"Serving {ROOT} on http://127.0.0.1:{PORT}")
    httpd.serve_forever()
