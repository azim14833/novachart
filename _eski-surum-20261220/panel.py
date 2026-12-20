#!/usr/bin/env python3
"""LİNA — yerel site + şifreli yönetim paneli.

Kullanım:
    python panel.py            # http://localhost:8777
    python panel.py 8080       # başka port

Site   : http://localhost:8777/
Panel  : http://localhost:8777/panel.html   (şifre gerekir)
İlk açılışta /login.html üzerinden panel şifresi belirlenir.

Şifreyi unutursanız assets/data/admin.json dosyasını silin;
ilk kurulum ekranı yeniden gelir.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import mimetypes
import os
import re
import secrets
import sys
import threading
import time
import uuid
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs, unquote

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(ROOT, "assets", "data")
CONTENT = os.path.join(DATA_DIR, "content.json")
AUTH_FILE = os.path.join(DATA_DIR, "admin.json")
IMG_DIR = os.path.join(ROOT, "assets", "img")
VIDEO_DIR = os.path.join(ROOT, "assets", "video")

MAX_IMAGE = 20 * 1024 * 1024      # 20 MB
MAX_VIDEO = 400 * 1024 * 1024     # 400 MB
SESSION_HOURS = 12
PBKDF_ROUNDS = 260_000

IMAGE_EXT = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}
VIDEO_EXT = {".mp4", ".webm", ".mov", ".m4v"}
BLOCKED_FILES = {"admin.json", "content.json.bak", "admin.json.tmp"}
# Sunucunun kaynağı ve yedekleri asla dışarı verilmez.
BLOCKED_EXT = {".py", ".pyc", ".pyo", ".bak", ".tmp", ".log", ".env", ".ini"}
BLOCKED_DIRS = {".git", ".github", "__pycache__", ".vscode", ".idea", ".venv", "venv"}

LOCK = threading.Lock()
SESSIONS: dict[str, float] = {}          # token -> bitiş zamanı (epoch)
FAILS: dict[str, list[float]] = {}       # ip -> başarısız deneme zamanları

mimetypes.add_type("video/mp4", ".mp4")
mimetypes.add_type("video/webm", ".webm")
mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("image/avif", ".avif")


# ---------------------------------------------------------------- şifre
def auth_configured() -> bool:
    try:
        with open(AUTH_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        return bool(data.get("hash") and data.get("salt"))
    except (OSError, json.JSONDecodeError):
        return False


def hash_password(password: str, salt: bytes) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF_ROUNDS).hex()


def write_password(password: str) -> None:
    salt = secrets.token_bytes(16)
    payload = {
        "version": 1,
        "salt": salt.hex(),
        "hash": hash_password(password, salt),
        "rounds": PBKDF_ROUNDS,
        "updated": time.strftime("%Y-%m-%d %H:%M:%S"),
    }
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp = AUTH_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    os.replace(tmp, AUTH_FILE)
    try:
        os.chmod(AUTH_FILE, 0o600)
    except OSError:
        pass


def check_password(password: str) -> bool:
    try:
        with open(AUTH_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        salt = bytes.fromhex(data["salt"])
        expected = data["hash"]
        return hmac.compare_digest(hash_password(password, salt), expected)
    except (OSError, KeyError, ValueError, json.JSONDecodeError):
        return False


# ---------------------------------------------------------------- yardımcı
def safe_stem(name: str) -> tuple[str, str]:
    name = unquote(name or "").replace("\\", "/").split("/")[-1]
    stem, ext = os.path.splitext(name)
    ext = ext.lower()[:10]
    table = str.maketrans("çğıöşüÇĞİÖŞÜâîû", "cgiosuCGIOSUaiu")
    stem = stem.translate(table)
    stem = re.sub(r"[^A-Za-z0-9._-]+", "-", stem).strip("-._")
    return (stem[:60] or "dosya"), ext


def hero_image_path(value) -> str:
    """Kapak görseli yalnızca kendi assets klasörümüzden olabilir."""
    text = str(value or "").strip().replace("\\", "/")
    if not text or ".." in text or not text.startswith("assets/"):
        return ""
    if not text.lower().endswith(tuple(IMAGE_EXT | {".svg"})):
        return ""
    return text[:200]


class Handler(SimpleHTTPRequestHandler):
    server_version = "LinaPanel/2.0"

    # ---------- cevaplar ----------
    def _json(self, data, status=HTTPStatus.OK, extra_headers=None):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        for key, value in (extra_headers or []):
            self.send_header(key, value)
        self.end_headers()
        self.wfile.write(body)

    def _error(self, message, status=HTTPStatus.BAD_REQUEST):
        self._json({"error": message}, status)

    def _redirect(self, location: str):
        self.send_response(HTTPStatus.SEE_OTHER)
        self.send_header("Location", location)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _read_body(self, limit: int) -> bytes:
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0:
            raise ValueError("Boş istek")
        if length > limit:
            raise ValueError("Dosya çok büyük")
        return self.rfile.read(length)

    def _json_body(self, limit=8 * 1024 * 1024):
        raw = self._read_body(limit)
        try:
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise ValueError("Geçersiz JSON")
        if not isinstance(data, dict):
            raise ValueError("Geçersiz istek")
        return data

    # ---------- oturum ----------
    def _token(self) -> str:
        raw = self.headers.get("Cookie") or ""
        for part in raw.split(";"):
            key, _, value = part.strip().partition("=")
            if key == "lina_session":
                return value
        return ""

    def _authed(self) -> bool:
        token = self._token()
        if not token:
            return False
        expiry = SESSIONS.get(token)
        if not expiry:
            return False
        if expiry < time.time():
            SESSIONS.pop(token, None)
            return False
        return True

    def _require_auth(self) -> bool:
        if self._authed():
            return True
        self._error("Oturum gerekli. Panele tekrar giriş yapın.", HTTPStatus.UNAUTHORIZED)
        return False

    def _client_ip(self) -> str:
        return self.client_address[0] if self.client_address else "?"

    def _too_many_fails(self) -> bool:
        now = time.time()
        tries = [t for t in FAILS.get(self._client_ip(), []) if now - t < 120]
        FAILS[self._client_ip()] = tries
        return len(tries) >= 8

    def _note_fail(self) -> None:
        FAILS.setdefault(self._client_ip(), []).append(time.time())

    def _session_cookie(self, token: str, max_age: int) -> tuple[str, str]:
        return ("Set-Cookie", f"lina_session={token}; Path=/; HttpOnly; SameSite=Strict; Max-Age={max_age}")

    # ---------- yönlendirme / koruma ----------
    def _forbidden(self, path: str) -> bool:
        """Kaynak kod, yedek ve gizli klasörler dışarı verilmesin."""
        parts = [p for p in path.split("/") if p]
        if any(p in BLOCKED_DIRS for p in parts):
            return True
        name = parts[-1] if parts else ""
        if name in BLOCKED_FILES or name.startswith("."):
            return True
        return os.path.splitext(name)[1].lower() in BLOCKED_EXT

    def list_directory(self, path):
        # Klasör listesi gösterilmez (dosya adları sızmasın).
        # Not: send_error mesajı HTTP başlığına yazıldığı için ASCII olmalı.
        self.send_error(HTTPStatus.NOT_FOUND, "Not Found")
        return None

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith("/api/"):
            return self.api_get(parsed)

        # kaynak / gizli dosyalar
        if self._forbidden(path):
            return self._error("Erişim yok", HTTPStatus.FORBIDDEN)

        # panel sayfası şifre ister
        if path in ("/panel.html", "/panel", "/panel/"):
            if not self._authed():
                return self._redirect("/login.html")
            return super().do_GET()

        if path in ("/login.html", "/login") and self._authed():
            return self._redirect("/panel.html")

        return super().do_GET()

    def api_get(self, parsed):
        if parsed.path == "/api/session":
            return self._json({"authenticated": self._authed(), "configured": auth_configured()})

        if parsed.path == "/api/content":
            if not self._require_auth():
                return
            try:
                with open(CONTENT, "r", encoding="utf-8") as f:
                    data = json.load(f)
            except FileNotFoundError:
                data = {"contact": {}, "site": {}, "testimonials": [], "faq": [], "works": []}
            except json.JSONDecodeError as exc:
                return self._error(f"content.json bozuk: {exc}", HTTPStatus.INTERNAL_SERVER_ERROR)
            return self._json(data)

        return self._error("Bulunamadı", HTTPStatus.NOT_FOUND)

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/setup":
            return self.api_setup()
        if path == "/api/login":
            return self.api_login()
        if path == "/api/logout":
            return self.api_logout()
        if path == "/api/password":
            return self.api_password()

        if path == "/api/content":
            if not self._require_auth():
                return
            return self.api_save_content()
        if path == "/api/upload":
            if not self._require_auth():
                return
            return self.api_upload(parse_qs(parsed.query))

        return self._error("Bulunamadı", HTTPStatus.NOT_FOUND)

    def do_DELETE(self):
        parsed = urlparse(self.path)
        if parsed.path != "/api/upload":
            return self._error("Bulunamadı", HTTPStatus.NOT_FOUND)
        if not self._require_auth():
            return
        return self.api_delete(parse_qs(parsed.query))

    # ---------- kimlik ----------
    def api_setup(self):
        if auth_configured():
            return self._error("Şifre zaten belirlenmiş. Giriş yapın.", HTTPStatus.CONFLICT)
        try:
            body = self._json_body()
            password = str(body.get("password") or "")
            if len(password) < 6:
                raise ValueError("Şifre en az 6 karakter olmalı.")
            write_password(password)
            token = self._new_session()
            self._json({"ok": True}, extra_headers=[self._session_cookie(token, SESSION_HOURS * 3600)])
        except ValueError as exc:
            self._error(str(exc))

    def api_login(self):
        if not auth_configured():
            return self._error("Panel şifresi henüz belirlenmedi.", HTTPStatus.CONFLICT)
        if self._too_many_fails():
            return self._error("Çok fazla hatalı deneme. Birkaç dakika sonra tekrar deneyin.", HTTPStatus.TOO_MANY_REQUESTS)
        try:
            body = self._json_body(64 * 1024)
        except ValueError as exc:
            return self._error(str(exc))

        password = str(body.get("password") or "")
        if not check_password(password):
            self._note_fail()
            return self._error("Şifre hatalı.", HTTPStatus.UNAUTHORIZED)

        FAILS.pop(self._client_ip(), None)
        token = self._new_session()
        self._json({"ok": True}, extra_headers=[self._session_cookie(token, SESSION_HOURS * 3600)])

    def api_logout(self):
        token = self._token()
        SESSIONS.pop(token, None)
        self._json({"ok": True}, extra_headers=[("Set-Cookie", "lina_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0")])

    def api_password(self):
        if not self._require_auth():
            return
        try:
            body = self._json_body(64 * 1024)
            current = str(body.get("current") or "")
            new = str(body.get("next") or "")
            if not check_password(current):
                raise PermissionError("Mevcut şifre hatalı.")
            if len(new) < 6:
                raise ValueError("Yeni şifre en az 6 karakter olmalı.")
            write_password(new)
            SESSIONS.clear()
            token = self._new_session()
            self._json({"ok": True}, extra_headers=[self._session_cookie(token, SESSION_HOURS * 3600)])
        except PermissionError as exc:
            self._error(str(exc), HTTPStatus.UNAUTHORIZED)
        except ValueError as exc:
            self._error(str(exc))

    def _new_session(self) -> str:
        token = secrets.token_urlsafe(32)
        SESSIONS[token] = time.time() + SESSION_HOURS * 3600
        # süresi geçenleri temizle
        now = time.time()
        for key in [k for k, v in SESSIONS.items() if v < now]:
            SESSIONS.pop(key, None)
        return token

    # ---------- içerik ----------
    def api_save_content(self):
        try:
            data = self._json_body()
            if not isinstance(data.get("works"), list):
                raise ValueError("Beklenen biçim: { contact, site, works[] }")

            works = []
            for w in data["works"]:
                if not isinstance(w, dict) or not str(w.get("title", "")).strip():
                    continue
                works.append({
                    "id": str(w.get("id") or uuid.uuid4().hex[:10]),
                    "category": w.get("category") if w.get("category") in ("kapi", "dolap", "tesisat") else "kapi",
                    "media": "video" if w.get("media") == "video" else "photo",
                    "src": str(w.get("src") or ""),
                    "poster": str(w.get("poster") or ""),
                    "ratio": str(w.get("ratio") or "4 / 3")[:12],
                    "title": str(w.get("title", "")).strip()[:120],
                    "place": str(w.get("place") or "").strip()[:80],
                    "detail": str(w.get("detail") or "").strip()[:600],
                    "alt": str(w.get("alt") or "").strip()[:160],
                })

            contact = data.get("contact") if isinstance(data.get("contact"), dict) else {}
            site = data.get("site") if isinstance(data.get("site"), dict) else {}

            site_out = {
                "eyebrow": str(site.get("eyebrow") or "")[:80],
                "heroLines": [str(x).strip()[:90] for x in (site.get("heroLines") or []) if str(x).strip()][:4],
                "lead": str(site.get("lead") or "")[:900],
                "assure": [str(x).strip()[:90] for x in (site.get("assure") or []) if str(x).strip()][:6],
                "areas": [str(x).strip()[:40] for x in (site.get("areas") or []) if str(x).strip()][:24],
                "services": [],
                "steps": [],
                "promise": {
                    "line": str((site.get("promise") or {}).get("line") or "")[:400],
                    "sub": str((site.get("promise") or {}).get("sub") or "")[:400],
                },
                "footerClaim": str(site.get("footerClaim") or "")[:200],
                "heroImage": hero_image_path(site.get("heroImage")),
                "heroCaption": str(site.get("heroCaption") or "")[:120],
            }

            for sv in (site.get("services") or [])[:4]:
                if not isinstance(sv, dict) or not str(sv.get("title") or "").strip():
                    continue
                site_out["services"].append({
                    "title": str(sv.get("title")).strip()[:60],
                    "desc": str(sv.get("desc") or "").strip()[:400],
                    "items": [str(i).strip()[:120] for i in (sv.get("items") or []) if str(i).strip()][:5],
                })

            for st in (site.get("steps") or [])[:5]:
                if not isinstance(st, dict) or not str(st.get("title") or "").strip():
                    continue
                site_out["steps"].append({
                    "title": str(st.get("title")).strip()[:60],
                    "text": str(st.get("text") or "").strip()[:400],
                })

            testimonials = []
            for t in (data.get("testimonials") or []):
                if not isinstance(t, dict):
                    continue
                if not str(t.get("text") or "").strip() and not str(t.get("name") or "").strip():
                    continue
                testimonials.append({
                    "name": str(t.get("name") or "").strip()[:60],
                    "job": str(t.get("job") or "").strip()[:80],
                    "text": str(t.get("text") or "").strip()[:600],
                })

            faq = []
            for f in (data.get("faq") or []):
                if not isinstance(f, dict) or not str(f.get("q") or "").strip():
                    continue
                faq.append({
                    "q": str(f.get("q")).strip()[:220],
                    "a": str(f.get("a") or "").strip()[:900],
                })

            payload = {
                "contact": contact,
                "site": site_out,
                "testimonials": testimonials[:20],
                "faq": faq[:30],
                "works": works,
            }

            with LOCK:
                os.makedirs(DATA_DIR, exist_ok=True)
                if os.path.exists(CONTENT):
                    try:
                        with open(CONTENT, "r", encoding="utf-8") as f:
                            old = f.read()
                        with open(CONTENT + ".bak", "w", encoding="utf-8") as f:
                            f.write(old)
                    except OSError:
                        pass
                tmp = CONTENT + ".tmp"
                with open(tmp, "w", encoding="utf-8") as f:
                    json.dump(payload, f, ensure_ascii=False, indent=2)
                os.replace(tmp, CONTENT)

            self._json({"ok": True, "count": len(works)})
        except ValueError as exc:
            self._error(str(exc))
        except Exception as exc:  # noqa: BLE001
            self._error(f"Kaydedilemedi: {exc}", HTTPStatus.INTERNAL_SERVER_ERROR)

    # ---------- dosya ----------
    def api_upload(self, query):
        name = (query.get("name") or [""])[0]
        stem, ext = safe_stem(name)
        if ext in (".heic", ".heif"):
            return self._error(
                "iPhone HEIC fotoğrafı tarayıcıda görünmez. Telefonda Ayarlar → Kamera → Biçimler → "
                "'En Uyumlu' seçip tekrar yükleyin ya da fotoğrafı JPG olarak gönderin."
            )
        if ext not in IMAGE_EXT and ext not in VIDEO_EXT:
            return self._error("Desteklenmeyen dosya türü. JPG, PNG, WEBP, MP4, WEBM, MOV kullanın.")

        is_video = ext in VIDEO_EXT
        target_dir = VIDEO_DIR if is_video else IMG_DIR

        try:
            body = self._read_body(MAX_VIDEO if is_video else MAX_IMAGE)
        except ValueError as exc:
            return self._error(str(exc), HTTPStatus.REQUEST_ENTITY_TOO_LARGE)

        if not body:
            return self._error("Dosya boş.")

        os.makedirs(target_dir, exist_ok=True)
        filename = f"{stem}-{uuid.uuid4().hex[:6]}{ext}"
        full = os.path.join(target_dir, filename)

        try:
            with open(full, "wb") as f:
                f.write(body)
        except OSError as exc:
            return self._error(f"Yazılamadı: {exc}", HTTPStatus.INTERNAL_SERVER_ERROR)

        kinds = "video" if is_video else "img"
        self._json({"ok": True, "url": f"assets/{kinds}/{filename}", "bytes": len(body)})

    def api_delete(self, query):
        raw = (parse_qs(urlparse(self.path).query).get("path") or [""])[0]
        if not raw.startswith("assets/"):
            return self._error("Bu dosya silinemez.")
        target = os.path.normpath(os.path.join(ROOT, raw))
        allowed = [os.path.normpath(IMG_DIR), os.path.normpath(VIDEO_DIR)]
        if not any(target.startswith(d + os.sep) for d in allowed):
            return self._error("Bu dosya silinemez.")
        try:
            if os.path.exists(target):
                os.remove(target)
            self._json({"ok": True})
        except OSError as exc:
            self._error(f"Silinemedi: {exc}", HTTPStatus.INTERNAL_SERVER_ERROR)

    # ---------- önbellek + günlük ----------
    def end_headers(self):
        path = urlparse(self.path).path.lower()
        if path.endswith((".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".svg", ".mp4", ".webm", ".mov", ".m4v", ".woff2")):
            self.send_header("Cache-Control", "public, max-age=604800")
        else:
            self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()

    def log_message(self, fmt, *args):
        if self.path.startswith("/api/"):
            sys.stderr.write("  panel: " + (fmt % args) + "\n")


def local_ips() -> list[str]:
    """Bu bilgisayarın yerel ağ adresleri (telefondan açmak için)."""
    ips: list[str] = []
    try:
        import socket
        host = socket.gethostname()
        for info in socket.getaddrinfo(host, None, socket.AF_INET):
            ip = info[4][0]
            if ip.startswith("127.") or ip in ips:
                continue
            ips.append(ip)
    except OSError:
        pass
    if not ips:
        try:
            import socket
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.connect(("8.8.8.8", 80))
            ips.append(s.getsockname()[0])
            s.close()
        except OSError:
            pass
    return ips


def main():
    port = 8777
    lan = False

    for arg in sys.argv[1:]:
        if arg in ("--lan", "-l", "--telefon"):
            lan = True
        elif arg.startswith("--port="):
            try:
                port = int(arg.split("=", 1)[1])
            except ValueError:
                pass
        else:
            try:
                port = int(arg)
            except ValueError:
                pass

    host = "0.0.0.0" if lan else "127.0.0.1"

    for folder in (IMG_DIR, VIDEO_DIR, DATA_DIR):
        os.makedirs(folder, exist_ok=True)

    os.chdir(ROOT)
    try:
        httpd = ThreadingHTTPServer((host, port), Handler)
    except OSError as exc:
        print(f"\n  HATA: {port} portu kullanılamıyor ({exc}).")
        print("  Başka bir port deneyin:  python panel.py 8080 --lan")
        print("  Ya da açık olan eski sunucuyu kapatın.\n")
        sys.exit(1)
    httpd.daemon_threads = True

    lock = "=" * 62
    print(lock)
    print("  LİNA — site ve panel hazır")
    print(f"  Bu bilgisayar : http://localhost:{port}/")
    print(f"  Panel         : http://localhost:{port}/panel.html")

    if lan:
        ips = local_ips()
        if ips:
            print("  Telefon (aynı Wi-Fi) :")
            for ip in ips:
                print(f"      Site  http://{ip}:{port}/")
                print(f"      Panel http://{ip}:{port}/panel.html")
        else:
            print("  Telefon adresi bulunamadı; ağ bağlantısını kontrol edin.")
    else:
        print("  Telefondan açmak için: python panel.py --lan")
        ips = local_ips()
        if ips:
            print(f"      (o zaman adres: http://{ips[0]}:{port}/)")

    print("  Panel şifresi: " + ("belirlenmiş" if auth_configured() else "HENÜZ YOK — ilk açılışta belirleyin"))
    print("  Kapatmak için: Ctrl + C")
    print(lock)

    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nSunucu kapatıldı.")
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
