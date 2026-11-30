"""Local test server for Havoc Bay: Land Battle.

Serves the repository root on http://localhost:8765 and tells the browser not to cache,
so a plain reload always picks up the latest files.

    python havoc-bay/land/tools/serve.py
"""

import functools
import http.server
import os
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript',
        '.mjs': 'text/javascript',
        '.wasm': 'application/wasm',
    }

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


def main():
    handler = functools.partial(NoCacheHandler, directory=ROOT)
    with http.server.ThreadingHTTPServer(('127.0.0.1', PORT), handler) as httpd:
        print('Serving', ROOT)
        print('Open http://localhost:%d/havoc-bay/land/' % PORT)
        httpd.serve_forever()


if __name__ == '__main__':
    main()
