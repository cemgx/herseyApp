import os
import sys
import atexit
import shutil
import socket
import secrets
import tempfile
import threading
import subprocess
import webbrowser
from pathlib import Path

from flask import Flask, render_template, request, jsonify, send_file, abort
import webview

import engines

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SESSION_TOKEN = secrets.token_hex(16)
TEMP_UPLOAD_DIR = tempfile.mkdtemp(prefix="localvault_")
DEFAULT_OUTPUT_DIR = os.path.join(os.path.expanduser("~"), "Desktop", "LocalVault_Ciktilar")
if not os.path.exists(os.path.join(os.path.expanduser("~"), "Desktop")):
    DEFAULT_OUTPUT_DIR = os.path.join(os.path.expanduser("~"), "LocalVault_Ciktilar")

ALLOWED_FILES: set[str] = set()
ALLOWED_DIRS: set[str] = {os.path.abspath(TEMP_UPLOAD_DIR), os.path.abspath(DEFAULT_OUTPUT_DIR)}

atexit.register(lambda: shutil.rmtree(TEMP_UPLOAD_DIR, ignore_errors=True))

app = Flask(
    __name__,
    template_folder=os.path.join(BASE_DIR, "templates"),
    static_folder=os.path.join(BASE_DIR, "static"),
)
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024 * 1024  # 8 GB local limit


def register_file(path: str):
    if path:
        ALLOWED_FILES.add(os.path.abspath(path))


def is_path_allowed(path: str) -> bool:
    abs_p = os.path.abspath(path)
    if abs_p in ALLOWED_FILES:
        return True
    for d in ALLOWED_DIRS:
        try:
            if os.path.commonpath([abs_p, d]) == d:
                return True
        except ValueError:
            continue
    return False


def require_token():
    tok = request.headers.get("X-LV-Token") or request.args.get("token")
    if tok != SESSION_TOKEN:
        abort(403)


@app.route("/")
def index():
    return render_template(
        "index.html",
        session_token=SESSION_TOKEN,
        default_output_dir=DEFAULT_OUTPUT_DIR,
    )


@app.route("/api/upload", methods=["POST"])
def api_upload():
    require_token()
    if "files" not in request.files:
        return jsonify({"ok": False, "error": "Dosya bulunamadı."}), 400
    saved = []
    for f in request.files.getlist("files"):
        if not f.filename:
            continue
        safe_name = os.path.basename(f.filename)
        dest = os.path.join(TEMP_UPLOAD_DIR, f"{secrets.token_hex(4)}_{safe_name}")
        f.save(dest)
        register_file(dest)
        saved.append({
            "path": dest,
            "name": safe_name,
            "size": os.path.getsize(dest),
        })
    return jsonify({"ok": True, "files": saved})


@app.route("/api/stream")
def api_stream():
    require_token()
    path = request.args.get("path", "")
    if not path or not os.path.isfile(path) or not is_path_allowed(path):
        abort(404)
    return send_file(path, conditional=True)


@app.route("/api/run/<tool_id>", methods=["POST"])
def api_run(tool_id):
    require_token()
    payload = request.get_json(silent=True) or {}
    files = payload.get("files", [])
    options = payload.get("options", {})
    out_dir = (payload.get("output_dir") or DEFAULT_OUTPUT_DIR).strip() or DEFAULT_OUTPUT_DIR

    ALLOWED_DIRS.add(os.path.abspath(out_dir))
    for f in files:
        register_file(f)

    try:
        res = engines.dispatch(tool_id, files, options, out_dir)
        for of in res.get("output_files", []):
            register_file(of)
        return jsonify({"ok": True, **res})
    except Exception as exc:
        return jsonify({"ok": False, "error": str(exc)}), 400


@app.route("/api/fs/reveal", methods=["POST"])
def api_reveal():
    require_token()
    path = (request.get_json(silent=True) or {}).get("path", "")
    if not path:
        return jsonify({"ok": False}), 400
    norm = os.path.normpath(path)
    if os.path.isdir(norm):
        os.makedirs(norm, exist_ok=True)
        subprocess.Popen(["explorer", norm])
    elif os.path.isfile(norm):
        subprocess.Popen(["explorer", "/select,", norm])
    else:
        parent = os.path.dirname(norm)
        os.makedirs(parent, exist_ok=True)
        subprocess.Popen(["explorer", parent])
    return jsonify({"ok": True})


@app.route("/api/fs/open", methods=["POST"])
def api_open():
    require_token()
    path = (request.get_json(silent=True) or {}).get("path", "")
    if path and os.path.exists(path):
        os.startfile(os.path.normpath(path))
        return jsonify({"ok": True})
    return jsonify({"ok": False}), 404


class DesktopAPI:
    def __init__(self):
        self.window = None

    def pick_files(self, multiple=True, filter_str="Tüm Dosyalar (*.*)"):
        if not self.window:
            return []
        dlg_enum = getattr(webview, "FileDialog", None)
        open_dlg = dlg_enum.OPEN if dlg_enum else webview.OPEN_DIALOG
        file_types = tuple([filter_str, "Tüm Dosyalar (*.*)"]) if filter_str != "Tüm Dosyalar (*.*)" else ("Tüm Dosyalar (*.*)",)
        result = self.window.create_file_dialog(
            open_dlg,
            allow_multiple=bool(multiple),
            file_types=file_types,
        )
        if not result:
            return []
        items = []
        for p in result:
            if os.path.isfile(p):
                register_file(p)
                items.append({
                    "path": p,
                    "name": os.path.basename(p),
                    "size": os.path.getsize(p),
                })
        return items

    def pick_folder(self):
        if not self.window:
            return ""
        dlg_enum = getattr(webview, "FileDialog", None)
        folder_dlg = dlg_enum.FOLDER if dlg_enum else webview.FOLDER_DIALOG
        result = self.window.create_file_dialog(folder_dlg)
        if result and len(result) > 0:
            folder = result[0]
            ALLOWED_DIRS.add(os.path.abspath(folder))
            return folder
        return ""

    def reveal_in_explorer(self, path):
        norm = os.path.normpath(path)
        if os.path.isdir(norm):
            os.makedirs(norm, exist_ok=True)
            subprocess.Popen(["explorer", norm])
        elif os.path.isfile(norm):
            subprocess.Popen(["explorer", "/select,", norm])
        else:
            os.makedirs(norm, exist_ok=True)
            subprocess.Popen(["explorer", norm])

    def open_file(self, path):
        if path and os.path.exists(path):
            os.startfile(os.path.normpath(path))


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def main():
    port = find_free_port()
    url = f"http://127.0.0.1:{port}"

    server_thread = threading.Thread(
        target=lambda: app.run(host="127.0.0.1", port=port, debug=False, use_reloader=False, threaded=True),
        daemon=True,
    )
    server_thread.start()

    api = DesktopAPI()
    try:
        window = webview.create_window(
            title="LocalVault — %100 Yerel Gizlilik Araçları",
            url=url,
            js_api=api,
            width=1260,
            height=820,
            min_size=(920, 620),
            background_color="#09090b",
        )
        api.window = window
        webview.start(gui="edgechromium")
    except Exception:
        webbrowser.open(url)
        server_thread.join()


if __name__ == "__main__":
    main()
