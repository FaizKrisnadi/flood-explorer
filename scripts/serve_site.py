"""Preview site/ locally with the headers from site/_headers. Standard library only."""

from __future__ import annotations

import functools
import http.server
import sys
from fnmatch import fnmatch
from pathlib import Path

SITE = Path(__file__).resolve().parents[1] / "site"


def read_rules(path: Path) -> list[tuple[str, list[tuple[str, str]]]]:
    rules: list[tuple[str, list[tuple[str, str]]]] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if line and not line[0].isspace():
            rules.append((line.strip(), []))
        elif line.strip():
            key, value = line.strip().split(":", 1)
            rules[-1][1].append((key, value.strip()))
    return rules


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    rules = read_rules(SITE / "_headers")

    def end_headers(self) -> None:
        for pattern, headers in self.rules:
            if fnmatch(self.path.split("?")[0], pattern):
                for key, value in headers:
                    if key != "Cache-Control":
                        self.send_header(key, value)
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *args: object) -> None:
        pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128
    daemon_threads = True


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 4173
    print(f"http://localhost:{port}/")
    Server(("127.0.0.1", port), functools.partial(Handler, directory=str(SITE))).serve_forever()
