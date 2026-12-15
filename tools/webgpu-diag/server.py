#!/usr/bin/env python3
"""Tiny static server + result collector for the WebGPU/WebLLM diagnostic.
Usage: python server.py [port=8765]   (binds 127.0.0.1 only)
Serves the folder this file lives in. POST /result appends one JSON line to results.jsonl."""
import http.server
import json
import os
import sys
import threading

ROOT = os.path.dirname(os.path.abspath(__file__))
RESULTS = os.path.join(ROOT, "results.jsonl")
LOCK = threading.Lock()


def ascii_(s):
    return str(s).encode("ascii", "replace").decode("ascii")


def summary_line(o):
    s = o.get("summary") or {}
    probe = s.get("probe")
    failed = s.get("failedWgsl")
    return "[result] label=%s%s adapter=%s probe=%s ok=%s failedWgsl=%s" % (
        o.get("label"), " (partial)" if o.get("partial") else "",
        ascii_(s.get("adapter")), ascii_(json.dumps(probe)), s.get("ok"),
        ascii_(", ".join(failed) if failed else "none"))


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map)
    extensions_map.update({
        ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8", ".json": "application/json",
        ".jsonl": "text/plain; charset=utf-8", ".wasm": "application/wasm", ".css": "text/css",
    })

    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass  # keep the console readable; result lines are printed explicitly

    def do_POST(self):
        if self.path.split("?")[0] != "/result":
            self.send_error(404)
            return
        try:
            n = int(self.headers.get("Content-Length") or 0)
            obj = json.loads(self.rfile.read(n).decode("utf-8"))
            line = json.dumps(obj, separators=(",", ":"), ensure_ascii=True)
            with LOCK:
                with open(RESULTS, "a", encoding="utf-8", newline="\n") as f:
                    f.write(line + "\n")
            print(summary_line(obj if isinstance(obj, dict) else {}), flush=True)
            body = b'{"ok":true}'
            self.send_response(200)
        except Exception as e:  # noqa
            print("[server] bad POST:", ascii_(e), flush=True)
            body = b'{"ok":false}'
            self.send_response(400)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print("[server] http://127.0.0.1:%d/diag.html  serving %s  results -> %s" % (port, ascii_(ROOT), ascii_(RESULTS)), flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
