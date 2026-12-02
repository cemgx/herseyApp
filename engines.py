import os
import re
import io
import math
import time
import base64
import struct
import hashlib
import secrets
import string
import tempfile
import subprocess
from pathlib import Path

import fitz  # PyMuPDF (C engine)
from PIL import Image, ImageOps, ExifTags
import shutil
import qrcode
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

def _find_ffmpeg() -> str:
    found = shutil.which("ffmpeg")
    if found:
        return found
    for candidate in (r"C:\ffmpeg\bin\ffmpeg.exe", r"C:\ffmpeg\ffmpeg.exe"):
        if os.path.isfile(candidate):
            return candidate
    if os.path.isdir(r"C:\ffmpeg"):
        for p in Path(r"C:\ffmpeg").rglob("ffmpeg.exe"):
            return str(p)
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        return "ffmpeg"

FFMPEG = _find_ffmpeg()
NO_WINDOW = subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0


def ensure_dir(path: str) -> str:
    os.makedirs(path, exist_ok=True)
    return path


def unique_out(out_dir: str, stem: str, ext: str) -> str:
    ensure_dir(out_dir)
    safe_stem = re.sub(r'[\\/:*?"<>|]+', "_", stem).strip() or "cikti"
    ext = ext.lstrip(".")
    candidate = os.path.join(out_dir, f"{safe_stem}.{ext}")
    if not os.path.exists(candidate):
        return candidate
    idx = 2
    while True:
        candidate = os.path.join(out_dir, f"{safe_stem}_{idx}.{ext}")
        if not os.path.exists(candidate):
            return candidate
        idx += 1


def total_size(paths) -> int:
    total = 0
    for p in paths:
        if p and os.path.isfile(p):
            total += os.path.getsize(p)
    return total


def parse_page_ranges(spec: str, max_pages: int) -> list[int]:
    if not spec or not spec.strip():
        return list(range(max_pages))
    pages = []
    seen = set()
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part:
            a_str, b_str = part.split("-", 1)
            a = max(1, int(a_str.strip()))
            b = min(max_pages, int(b_str.strip()))
            step = 1 if a <= b else -1
            for p in range(a, b + step, step):
                idx = p - 1
                if 0 <= idx < max_pages and idx not in seen:
                    seen.add(idx)
                    pages.append(idx)
        else:
            p = int(part)
            idx = p - 1
            if 0 <= idx < max_pages and idx not in seen:
                seen.add(idx)
                pages.append(idx)
    if not pages:
        raise ValueError("Geçerli bir sayfa aralığı bulunamadı. Örnek: 1-3, 5")
    return pages


def parse_timestamp(ts: str) -> str:
    if ts is None:
        return ""
    ts = str(ts).strip().replace(",", ".")
    if not ts:
        return ""
    if re.match(r"^\d+(\.\d+)?$", ts):
        return ts
    if re.match(r"^\d{1,2}:\d{1,2}(\.\d+)?$", ts):
        return f"00:{ts}"
    if re.match(r"^\d{1,2}:\d{1,2}:\d{1,2}(\.\d+)?$", ts):
        return ts
    raise ValueError(f"Geçersiz zaman formatı: {ts} (Örnek: 00:01:25 veya 85)")


def run_ffmpeg(args: list[str]):
    cmd = [FFMPEG, "-y", "-hide_banner", "-loglevel", "error"] + args
    proc = subprocess.run(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        creationflags=NO_WINDOW,
    )
    if proc.returncode != 0:
        err = proc.stderr.decode("utf-8", errors="ignore").strip()
        raise RuntimeError(f"FFmpeg hatası: {err or 'İşlem tamamlanamadı.'}")


def pick_windows_font() -> str | None:
    for c in [
        r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\arial.ttf",
        r"C:\Windows\Fonts\calibri.ttf",
    ]:
        if os.path.exists(c):
            return c
    return None


# ==========================================
# PDF MOTORU (PyMuPDF - Saf C Hızı)
# ==========================================

def pdf_merge(files, options, out_dir):
    if len(files) < 2:
        raise ValueError("Birleştirmek için en az 2 PDF seçmelisiniz.")
    name = (options.get("output_name") or "").strip() or "birlesmis_pdf"
    out_path = unique_out(out_dir, name, "pdf")
    merged = fitz.open()
    try:
        for f in files:
            with fitz.open(f) as src:
                merged.insert_pdf(src)
        merged.save(out_path, garbage=3, deflate=True)
    finally:
        merged.close()
    return {
        "message": f"{len(files)} PDF başarıyla birleştirildi.",
        "output_files": [out_path],
        "stats": {"before_size": total_size(files), "after_size": total_size([out_path])},
    }


def pdf_split(files, options, out_dir):
    if not files:
        raise ValueError("Bir PDF dosyası seçin.")
    src_path = files[0]
    mode = options.get("mode", "range")
    pages_spec = options.get("pages", "")
    stem = Path(src_path).stem
    outputs = []

    with fitz.open(src_path) as doc:
        total = len(doc)
        if mode == "all":
            sub_dir = ensure_dir(os.path.join(out_dir, f"{stem}_sayfalar"))
            for i in range(total):
                out_p = unique_out(sub_dir, f"{stem}_sayfa_{i+1}", "pdf")
                new_doc = fitz.open()
                new_doc.insert_pdf(doc, from_page=i, to_page=i)
                new_doc.save(out_p, garbage=3, deflate=True)
                new_doc.close()
                outputs.append(out_p)
            msg = f"PDF toplam {total} ayrı sayfaya bölündü."
        else:
            idxs = parse_page_ranges(pages_spec, total)
            out_p = unique_out(out_dir, f"{stem}_secili_sayfalar", "pdf")
            new_doc = fitz.open()
            for idx in idxs:
                new_doc.insert_pdf(doc, from_page=idx, to_page=idx)
            new_doc.save(out_p, garbage=3, deflate=True)
            new_doc.close()
            outputs.append(out_p)
            msg = f"{len(idxs)} sayfa yeni PDF olarak çıkarıldı."

    return {
        "message": msg,
        "output_files": outputs,
        "stats": {"before_size": total_size([src_path]), "after_size": total_size(outputs)},
    }


def pdf_compress(files, options, out_dir):
    if not files:
        raise ValueError("Sıkıştırmak için en az 1 PDF seçin.")
    level = options.get("level", "medium")
    outputs = []

    img_cfg = {
        "low": None,
        "medium": (1400, 72),
        "high": (1000, 50),
    }.get(level, (1400, 72))

    for src_path in files:
        stem = Path(src_path).stem
        out_p = unique_out(out_dir, f"{stem}_sikistirilmis", "pdf")
        with fitz.open(src_path) as doc:
            if img_cfg is not None:
                max_dim, quality = img_cfg
                seen_xrefs = set()
                for page in doc:
                    for info in page.get_images(full=True):
                        xref = info[0]
                        if xref in seen_xrefs:
                            continue
                        seen_xrefs.add(xref)
                        try:
                            base = doc.extract_image(xref)
                            img_bytes = base.get("image")
                            if not img_bytes or len(img_bytes) < 25_000:
                                continue
                            with Image.open(io.BytesIO(img_bytes)) as im:
                                if im.mode in ("RGBA", "LA", "P"):
                                    bg = Image.new("RGB", im.size, (255, 255, 255))
                                    im_rgba = im.convert("RGBA")
                                    bg.paste(im_rgba, mask=im_rgba.split()[-1])
                                    im = bg
                                elif im.mode != "RGB":
                                    im = im.convert("RGB")
                                if max(im.size) > max_dim:
                                    im.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
                                buf = io.BytesIO()
                                im.save(buf, format="JPEG", quality=quality, optimize=True)
                                new_bytes = buf.getvalue()
                                if len(new_bytes) < len(img_bytes):
                                    page.replace_image(xref, stream=new_bytes)
                        except Exception:
                            continue
            doc.save(out_p, garbage=4, deflate=True, clean=True)
        outputs.append(out_p)

    return {
        "message": f"{len(outputs)} PDF sıkıştırıldı.",
        "output_files": outputs,
        "stats": {"before_size": total_size(files), "after_size": total_size(outputs)},
    }


def pdf_security(files, options, out_dir):
    if not files:
        raise ValueError("Bir PDF dosyası seçin.")
    action = options.get("action", "encrypt")
    password = options.get("password", "")
    if not password:
        raise ValueError("Lütfen bir parola girin.")

    src_path = files[0]
    stem = Path(src_path).stem

    if action == "encrypt":
        out_p = unique_out(out_dir, f"{stem}_sifreli", "pdf")
        with fitz.open(src_path) as doc:
            if doc.is_encrypted:
                raise ValueError("Bu PDF zaten şifreli.")
            perm = (
                fitz.PDF_PERM_ACCESSIBILITY
                | fitz.PDF_PERM_PRINT
                | fitz.PDF_PERM_COPY
            )
            doc.save(
                out_p,
                encryption=fitz.PDF_ENCRYPT_AES_256,
                user_pw=password,
                owner_pw=password,
                permissions=perm,
                garbage=3,
                deflate=True,
            )
        msg = "PDF AES-256 ile şifrelendi."
    else:
        out_p = unique_out(out_dir, f"{stem}_sifresiz", "pdf")
        with fitz.open(src_path) as doc:
            if doc.is_encrypted:
                if not doc.authenticate(password):
                    raise ValueError("Girilen PDF parolası hatalı.")
            doc.save(out_p, encryption=fitz.PDF_ENCRYPT_NONE, garbage=3, deflate=True)
        msg = "PDF şifresi başarıyla kaldırıldı."

    return {
        "message": msg,
        "output_files": [out_p],
        "stats": {"before_size": total_size([src_path]), "after_size": total_size([out_p])},
    }


def pdf_rotate(files, options, out_dir):
    if not files:
        raise ValueError("En az 1 PDF seçin.")
    angle = int(options.get("angle", 90))
    pages_spec = options.get("pages", "")
    outputs = []

    for src_path in files:
        stem = Path(src_path).stem
        out_p = unique_out(out_dir, f"{stem}_dondurulmus", "pdf")
        with fitz.open(src_path) as doc:
            idxs = parse_page_ranges(pages_spec, len(doc))
            for idx in idxs:
                page = doc[idx]
                page.set_rotation((page.rotation + angle) % 360)
            doc.save(out_p, garbage=3, deflate=True)
        outputs.append(out_p)

    return {
        "message": f"{len(outputs)} PDF {angle}° döndürüldü.",
        "output_files": outputs,
        "stats": {"before_size": total_size(files), "after_size": total_size(outputs)},
    }


def pdf_from_images(files, options, out_dir):
    if not files:
        raise ValueError("PDF oluşturmak için en az 1 görsel seçin.")
    page_size = options.get("page_size", "fit")
    name = (options.get("output_name") or "").strip() or "gorsellerden_pdf"
    out_p = unique_out(out_dir, name, "pdf")

    doc = fitz.open()
    try:
        for img_path in files:
            with Image.open(img_path) as im:
                im = ImageOps.exif_transpose(im)
                if im.mode in ("RGBA", "LA", "P"):
                    bg = Image.new("RGB", im.size, (255, 255, 255))
                    im_rgba = im.convert("RGBA")
                    bg.paste(im_rgba, mask=im_rgba.split()[-1])
                    im = bg
                elif im.mode != "RGB":
                    im = im.convert("RGB")
                w, h = im.size
                buf = io.BytesIO()
                im.save(buf, format="JPEG", quality=92)
                img_bytes = buf.getvalue()

            if page_size == "a4":
                pw, ph = 595.0, 842.0
                margin = 24.0
                page = doc.new_page(width=pw, height=ph)
                avail_w, avail_h = pw - 2 * margin, ph - 2 * margin
                scale = min(avail_w / w, avail_h / h)
                dw, dh = w * scale, h * scale
                x0 = (pw - dw) / 2
                y0 = (ph - dh) / 2
                page.insert_image(fitz.Rect(x0, y0, x0 + dw, y0 + dh), stream=img_bytes)
            else:
                page = doc.new_page(width=w, height=h)
                page.insert_image(fitz.Rect(0, 0, w, h), stream=img_bytes)

        doc.save(out_p, garbage=3, deflate=True)
    finally:
        doc.close()

    return {
        "message": f"{len(files)} görsel tek PDF haline getirildi.",
        "output_files": [out_p],
        "stats": {"before_size": total_size(files), "after_size": total_size([out_p])},
    }


def pdf_to_images(files, options, out_dir):
    if not files:
        raise ValueError("Bir PDF dosyası seçin.")
    src_path = files[0]
    fmt = options.get("fmt", "png").lower()
    dpi = int(options.get("dpi", 200))
    stem = Path(src_path).stem
    sub_dir = ensure_dir(os.path.join(out_dir, f"{stem}_gorseller"))
    outputs = []

    zoom = dpi / 72.0
    mat = fitz.Matrix(zoom, zoom)

    with fitz.open(src_path) as doc:
        for i, page in enumerate(doc):
            pix = page.get_pixmap(matrix=mat, alpha=False)
            out_p = unique_out(sub_dir, f"{stem}_sayfa_{i+1}", fmt)
            if fmt == "jpg":
                pix.pil_save(out_p, format="JPEG", quality=92)
            else:
                pix.save(out_p)
            outputs.append(out_p)

    return {
        "message": f"PDF'in {len(outputs)} sayfası {fmt.upper()} olarak dışa aktarıldı.",
        "output_files": outputs,
        "stats": {"before_size": total_size([src_path]), "after_size": total_size(outputs)},
    }


def pdf_extract_text(files, options, out_dir):
    if not files:
        raise ValueError("Bir PDF dosyası seçin.")
    src_path = files[0]
    save_txt = bool(options.get("save_txt", True))
    chunks = []
    with fitz.open(src_path) as doc:
        for i, page in enumerate(doc):
            t = page.get_text("text").strip()
            chunks.append(f"--- Sayfa {i+1} ---\n{t}")
    full_text = "\n\n".join(chunks).strip()
    outputs = []
    if save_txt:
        out_p = unique_out(out_dir, f"{Path(src_path).stem}_metin", "txt")
        with open(out_p, "w", encoding="utf-8") as f:
            f.write(full_text)
        outputs.append(out_p)

    return {
        "message": "PDF metni başarıyla çıkarıldı.",
        "output_files": outputs,
        "data": {"text": full_text or "(Bu PDF'de seçilebilir metin bulunamadı; taranmış görsel olabilir.)"},
    }


def pdf_watermark(files, options, out_dir):
    if not files:
        raise ValueError("En az 1 PDF seçin.")
    text = (options.get("text") or "").strip()
    if not text:
        raise ValueError("Filigran metni boş olamaz.")
    opacity = float(options.get("opacity", 0.25))
    opacity = max(0.05, min(0.85, opacity))
    font_size = int(options.get("font_size", 42))
    angle = float(options.get("angle", 45))

    font_path = pick_windows_font()
    font = fitz.Font(fontfile=font_path) if font_path else fitz.Font("helv")
    outputs = []

    for src_path in files:
        stem = Path(src_path).stem
        out_p = unique_out(out_dir, f"{stem}_filigranli", "pdf")
        with fitz.open(src_path) as doc:
            for page in doc:
                cx, cy = page.rect.width / 2.0, page.rect.height / 2.0
                tw = font.text_length(text, fontsize=font_size)
                writer = fitz.TextWriter(page.rect, opacity=opacity, color=(0.45, 0.45, 0.45))
                writer.append(
                    fitz.Point(cx - tw / 2.0, cy + font_size / 3.0),
                    text,
                    font=font,
                    fontsize=font_size,
                )
                writer.write_text(page, morph=(fitz.Point(cx, cy), fitz.Matrix(-angle)))
            doc.save(out_p, garbage=3, deflate=True)
        outputs.append(out_p)

    return {
        "message": f"{len(outputs)} PDF'e filigran eklendi.",
        "output_files": outputs,
        "stats": {"before_size": total_size(files), "after_size": total_size(outputs)},
    }


# ==========================================
# VİDEO MOTORU (FFmpeg)
# ==========================================

def video_trim(files, options, out_dir):
    if not files:
        raise ValueError("Bir video dosyası seçin.")
    src_path = files[0]
    start = parse_timestamp(options.get("start", ""))
    end = parse_timestamp(options.get("end", ""))
    mode = options.get("mode", "lossless")
    if not start and not end:
        raise ValueError("En az bir başlangıç veya bitiş zamanı girin.")

    ext = Path(src_path).suffix.lstrip(".") or "mp4"
    out_p = unique_out(out_dir, f"{Path(src_path).stem}_kirpilmis", ext)

    args = []
    if start:
        args += ["-ss", start]
    if end:
        args += ["-to", end]
    args += ["-i", src_path]

    if mode == "lossless":
        args += ["-c", "copy", "-avoid_negative_ts", "make_zero", out_p]
    else:
        args += ["-c:v", "libx264", "-crf", "18", "-preset", "fast", "-c:a", "aac", "-b:a", "192k", out_p]

    run_ffmpeg(args)
    return {
        "message": "Video başarıyla kırpıldı." + (" (Kayıpsız)" if mode == "lossless" else " (Hassas kesim)"),
        "output_files": [out_p],
        "stats": {"before_size": total_size([src_path]), "after_size": total_size([out_p])},
    }


def video_merge(files, options, out_dir):
    if len(files) < 2:
        raise ValueError("Birleştirmek için en az 2 video seçin.")
    mode = options.get("mode", "lossless")
    name = (options.get("output_name") or "").strip() or "birlesmis_video"
    ext = Path(files[0]).suffix.lstrip(".") or "mp4"
    out_p = unique_out(out_dir, name, "mp4" if mode == "reencode" else ext)

    with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False, encoding="utf-8") as tf:
        list_path = tf.name
        for f in files:
            norm = os.path.abspath(f).replace("\\", "/").replace("'", "'\\''")
            tf.write(f"file '{norm}'\n")
    try:
        if mode == "lossless":
            run_ffmpeg(["-f", "concat", "-safe", "0", "-i", list_path, "-c", "copy", out_p])
        else:
            run_ffmpeg([
                "-f", "concat", "-safe", "0", "-i", list_path,
                "-c:v", "libx264", "-crf", "20", "-preset", "fast",
                "-c:a", "aac", "-b:a", "192k", out_p
            ])
    finally:
        if os.path.exists(list_path):
            os.remove(list_path)

    return {
        "message": f"{len(files)} video birleştirildi.",
        "output_files": [out_p],
        "stats": {"before_size": total_size(files), "after_size": total_size([out_p])},
    }


def video_compress(files, options, out_dir):
    if not files:
        raise ValueError("Bir video seçin.")
    src_path = files[0]
    preset = options.get("preset", "balanced")
    res = options.get("resolution", "keep")
    crf = {"high": "20", "balanced": "25", "small": "30"}.get(preset, "25")
    out_p = unique_out(out_dir, f"{Path(src_path).stem}_sikistirilmis", "mp4")

    args = ["-i", src_path]
    if res in ("1080", "720", "480"):
        args += ["-vf", f"scale=-2:min({res}\\,ih)"]
    args += [
        "-c:v", "libx264", "-crf", crf, "-preset", "medium",
        "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", out_p
    ]
    run_ffmpeg(args)
    return {
        "message": "Video başarıyla sıkıştırıldı.",
        "output_files": [out_p],
        "stats": {"before_size": total_size([src_path]), "after_size": total_size([out_p])},
    }


def video_to_gif(files, options, out_dir):
    if not files:
        raise ValueError("Bir video seçin.")
    src_path = files[0]
    start = parse_timestamp(options.get("start", ""))
    end = parse_timestamp(options.get("end", ""))
    fps = int(options.get("fps", 15))
    width = int(options.get("width", 480))
    out_p = unique_out(out_dir, f"{Path(src_path).stem}_gif", "gif")

    args = []
    if start:
        args += ["-ss", start]
    if end:
        args += ["-to", end]
    vf = f"fps={fps},scale={width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse"
    args += ["-i", src_path, "-vf", vf, "-loop", "0", out_p]
    run_ffmpeg(args)
    return {
        "message": "Video yüksek kaliteli GIF'e dönüştürüldü.",
        "output_files": [out_p],
        "stats": {"before_size": total_size([src_path]), "after_size": total_size([out_p])},
    }


def video_audio_ops(files, options, out_dir):
    if not files:
        raise ValueError("Bir video seçin.")
    src_path = files[0]
    action = options.get("action", "extract_mp3")
    stem = Path(src_path).stem

    if action == "mute":
        ext = Path(src_path).suffix.lstrip(".") or "mp4"
        out_p = unique_out(out_dir, f"{stem}_sessiz", ext)
        run_ffmpeg(["-i", src_path, "-c:v", "copy", "-an", out_p])
        msg = "Videonun sesi kayıpsız olarak kaldırıldı."
    elif action == "extract_wav":
        out_p = unique_out(out_dir, f"{stem}_ses", "wav")
        run_ffmpeg(["-i", src_path, "-vn", "-acodec", "pcm_s16le", out_p])
        msg = "Videodan WAV ses çıkarıldı."
    else:
        out_p = unique_out(out_dir, f"{stem}_ses", "mp3")
        run_ffmpeg(["-i", src_path, "-vn", "-c:a", "libmp3lame", "-b:a", "192k", out_p])
        msg = "Videodan MP3 ses çıkarıldı."

    return {
        "message": msg,
        "output_files": [out_p],
        "stats": {"before_size": total_size([src_path]), "after_size": total_size([out_p])},
    }


def video_convert(files, options, out_dir):
    if not files:
        raise ValueError("Bir video seçin.")
    src_path = files[0]
    fmt = options.get("fmt", "mp4").lower()
    out_p = unique_out(out_dir, f"{Path(src_path).stem}_donusmus", fmt)

    if fmt == "webm":
        args = ["-i", src_path, "-c:v", "libvpx-vp9", "-crf", "30", "-b:v", "0", "-c:a", "libopus", out_p]
    else:
        args = ["-i", src_path, "-c:v", "libx264", "-crf", "20", "-preset", "fast", "-c:a", "aac", "-b:a", "192k", out_p]

    run_ffmpeg(args)
    return {
        "message": f"Video {fmt.upper()} formatına dönüştürüldü.",
        "output_files": [out_p],
        "stats": {"before_size": total_size([src_path]), "after_size": total_size([out_p])},
    }


# ==========================================
# SES / MP3 MOTORU (FFmpeg)
# ==========================================

def audio_trim(files, options, out_dir):
    if not files:
        raise ValueError("Bir ses dosyası seçin.")
    src_path = files[0]
    start = parse_timestamp(options.get("start", ""))
    end = parse_timestamp(options.get("end", ""))
    mode = options.get("mode", "lossless")
    if not start and not end:
        raise ValueError("Başlangıç veya bitiş zamanı girin.")

    ext = Path(src_path).suffix.lstrip(".") or "mp3"
    out_p = unique_out(out_dir, f"{Path(src_path).stem}_kirpilmis", ext)

    args = []
    if start:
        args += ["-ss", start]
    if end:
        args += ["-to", end]
    args += ["-i", src_path]
    if mode == "lossless":
        args += ["-c", "copy", out_p]
    else:
        args += ["-c:a", "libmp3lame" if ext == "mp3" else "aac", "-b:a", "192k", out_p]
    run_ffmpeg(args)

    return {
        "message": "Ses dosyası kırpıldı.",
        "output_files": [out_p],
        "stats": {"before_size": total_size([src_path]), "after_size": total_size([out_p])},
    }


def audio_merge(files, options, out_dir):
    if len(files) < 2:
        raise ValueError("Birleştirmek için en az 2 ses dosyası seçin.")
    fmt = options.get("fmt", "mp3").lower()
    name = (options.get("output_name") or "").strip() or "birlesmis_ses"
    out_p = unique_out(out_dir, name, fmt)

    args = []
    for f in files:
        args += ["-i", f]
    n = len(files)
    filter_str = "".join(f"[{i}:a]" for i in range(n)) + f"concat=n={n}:v=0:a=1[outa]"
    args += ["-filter_complex", filter_str, "-map", "[outa]"]
    if fmt == "mp3":
        args += ["-c:a", "libmp3lame", "-b:a", "192k"]
    elif fmt == "wav":
        args += ["-c:a", "pcm_s16le"]
    elif fmt == "m4a":
        args += ["-c:a", "aac", "-b:a", "192k"]
    args.append(out_p)
    run_ffmpeg(args)

    return {
        "message": f"{len(files)} ses dosyası birleştirildi.",
        "output_files": [out_p],
        "stats": {"before_size": total_size(files), "after_size": total_size([out_p])},
    }


def audio_convert(files, options, out_dir):
    if not files:
        raise ValueError("En az 1 ses dosyası seçin.")
    fmt = options.get("fmt", "mp3").lower()
    bitrate = options.get("bitrate", "192k")
    outputs = []

    codec_map = {
        "mp3": ["-c:a", "libmp3lame", "-b:a", bitrate],
        "wav": ["-c:a", "pcm_s16le"],
        "flac": ["-c:a", "flac"],
        "ogg": ["-c:a", "libvorbis", "-b:a", bitrate],
        "m4a": ["-c:a", "aac", "-b:a", bitrate],
    }

    for src_path in files:
        out_p = unique_out(out_dir, f"{Path(src_path).stem}", fmt)
        run_ffmpeg(["-i", src_path] + codec_map.get(fmt, []) + [out_p])
        outputs.append(out_p)

    return {
        "message": f"{len(outputs)} ses dosyası {fmt.upper()} formatına çevrildi.",
        "output_files": outputs,
        "stats": {"before_size": total_size(files), "after_size": total_size(outputs)},
    }


def audio_adjust(files, options, out_dir):
    if not files:
        raise ValueError("Bir ses dosyası seçin.")
    src_path = files[0]
    vol_db = float(options.get("volume_db", 0))
    speed = float(options.get("speed", 1.0))
    speed = max(0.5, min(2.0, speed))

    ext = Path(src_path).suffix.lstrip(".").lower()
    out_ext = ext if ext in ("mp3", "wav", "m4a", "ogg") else "mp3"
    out_p = unique_out(out_dir, f"{Path(src_path).stem}_duzenlenmis", out_ext)

    af = f"volume={vol_db}dB,atempo={speed}"
    args = ["-i", src_path, "-af", af]
    if out_ext == "mp3":
        args += ["-c:a", "libmp3lame", "-b:a", "192k"]
    args.append(out_p)
    run_ffmpeg(args)

    return {
        "message": f"Ses ayarlandı (Ses: {vol_db:+.1f} dB, Hız: {speed}x).",
        "output_files": [out_p],
        "stats": {"before_size": total_size([src_path]), "after_size": total_size([out_p])},
    }


# ==========================================
# GÖRSEL MOTORU (Pillow - C Hızı)
# ==========================================

def img_convert(files, options, out_dir):
    if not files:
        raise ValueError("En az 1 görsel seçin.")
    fmt = options.get("fmt", "webp").lower()
    quality = int(options.get("quality", 90))
    outputs = []

    pil_fmt = {
        "jpg": "JPEG",
        "jpeg": "JPEG",
        "png": "PNG",
        "webp": "WEBP",
        "bmp": "BMP",
        "ico": "ICO",
    }.get(fmt, "PNG")

    for src_path in files:
        out_p = unique_out(out_dir, Path(src_path).stem, fmt)
        with Image.open(src_path) as im:
            im = ImageOps.exif_transpose(im)
            if pil_fmt == "JPEG":
                if im.mode in ("RGBA", "LA", "P"):
                    bg = Image.new("RGB", im.size, (255, 255, 255))
                    im_rgba = im.convert("RGBA")
                    bg.paste(im_rgba, mask=im_rgba.split()[-1])
                    im = bg
                elif im.mode != "RGB":
                    im = im.convert("RGB")
                im.save(out_p, format="JPEG", quality=quality, optimize=True)
            elif pil_fmt == "ICO":
                im = im.convert("RGBA")
                im.save(out_p, format="ICO", sizes=[(256, 256), (128, 128), (64, 64), (32, 32), (16, 16)])
            elif pil_fmt == "WEBP":
                im.save(out_p, format="WEBP", quality=quality, method=6)
            else:
                im.save(out_p, format=pil_fmt)
        outputs.append(out_p)

    return {
        "message": f"{len(outputs)} görsel {fmt.upper()} formatına dönüştürüldü.",
        "output_files": outputs,
        "stats": {"before_size": total_size(files), "after_size": total_size(outputs)},
    }


def img_compress(files, options, out_dir):
    if not files:
        raise ValueError("En az 1 görsel seçin.")
    quality = int(options.get("quality", 75))
    max_width = int(options.get("max_width") or 0)
    outputs = []

    for src_path in files:
        ext = Path(src_path).suffix.lstrip(".").lower()
        save_ext = "jpg" if ext in ("jpg", "jpeg") else ("webp" if ext == "webp" else "jpg")
        out_p = unique_out(out_dir, f"{Path(src_path).stem}_sikistirilmis", save_ext)
        with Image.open(src_path) as im:
            im = ImageOps.exif_transpose(im)
            if max_width > 0 and im.width > max_width:
                ratio = max_width / float(im.width)
                new_h = max(1, int(im.height * ratio))
                im = im.resize((max_width, new_h), Image.Resampling.LANCZOS)
            if save_ext == "jpg":
                if im.mode in ("RGBA", "LA", "P"):
                    bg = Image.new("RGB", im.size, (255, 255, 255))
                    im_rgba = im.convert("RGBA")
                    bg.paste(im_rgba, mask=im_rgba.split()[-1])
                    im = bg
                elif im.mode != "RGB":
                    im = im.convert("RGB")
                im.save(out_p, format="JPEG", quality=quality, optimize=True)
            else:
                im.save(out_p, format="WEBP", quality=quality, method=6)
        outputs.append(out_p)

    return {
        "message": f"{len(outputs)} görsel optimize edildi.",
        "output_files": outputs,
        "stats": {"before_size": total_size(files), "after_size": total_size(outputs)},
    }


def img_strip_exif(files, options, out_dir):
    if not files:
        raise ValueError("En az 1 görsel seçin.")
    outputs = []
    report = []

    for src_path in files:
        ext = Path(src_path).suffix.lstrip(".").lower()
        out_ext = ext if ext in ("jpg", "jpeg", "png", "webp") else "png"
        out_p = unique_out(out_dir, f"{Path(src_path).stem}_temiz", out_ext)

        found_tags = []
        with Image.open(src_path) as im:
            exif = im.getexif()
            if exif:
                for tag_id, val in exif.items():
                    tag_name = ExifTags.TAGS.get(tag_id, str(tag_id))
                    found_tags.append(f"{tag_name}: {str(val)[:60]}")
            im = ImageOps.exif_transpose(im)
            clean = Image.frombytes(im.mode, im.size, im.tobytes())
            if out_ext in ("jpg", "jpeg"):
                if clean.mode != "RGB":
                    clean = clean.convert("RGB")
                clean.save(out_p, format="JPEG", quality=94)
            elif out_ext == "webp":
                clean.save(out_p, format="WEBP", quality=94)
            else:
                clean.save(out_p, format="PNG")

        outputs.append(out_p)
        report.append({
            "file": os.path.basename(src_path),
            "removed_count": len(found_tags),
            "tags": found_tags[:20],
        })

    return {
        "message": f"{len(outputs)} görselin tüm EXIF / GPS gizli verileri temizlendi.",
        "output_files": outputs,
        "stats": {"before_size": total_size(files), "after_size": total_size(outputs)},
        "data": {"exif_report": report},
    }


def img_transform(files, options, out_dir):
    if not files:
        raise ValueError("En az 1 görsel seçin.")
    action = options.get("action", "rot90")
    outputs = []

    for src_path in files:
        ext = Path(src_path).suffix.lstrip(".").lower()
        out_ext = ext if ext in ("jpg", "jpeg", "png", "webp") else "png"
        out_p = unique_out(out_dir, f"{Path(src_path).stem}_duzenli", out_ext)
        with Image.open(src_path) as im:
            im = ImageOps.exif_transpose(im)
            if action == "rot90":
                im = im.rotate(-90, expand=True)
            elif action == "rot180":
                im = im.rotate(180, expand=True)
            elif action == "rot270":
                im = im.rotate(90, expand=True)
            elif action == "flip_h":
                im = ImageOps.mirror(im)
            elif action == "flip_v":
                im = ImageOps.flip(im)
            if out_ext in ("jpg", "jpeg") and im.mode != "RGB":
                im = im.convert("RGB")
            im.save(out_p)
        outputs.append(out_p)

    return {
        "message": f"{len(outputs)} görsel dönüştürüldü.",
        "output_files": outputs,
        "stats": {"before_size": total_size(files), "after_size": total_size(outputs)},
    }


# ==========================================
# GİZLİLİK & GÜNLÜK ARAÇLAR
# ==========================================

MAGIC = b"LVLT1"


def _derive_key(password: str, salt: bytes) -> bytes:
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=480_000,
    )
    return kdf.derive(password.encode("utf-8"))


def file_encrypt(files, options, out_dir):
    if not files:
        raise ValueError("En az 1 dosya seçin.")
    action = options.get("action", "encrypt")
    password = options.get("password", "")
    if not password:
        raise ValueError("Lütfen bir parola girin.")
    outputs = []

    for src_path in files:
        if action == "encrypt":
            with open(src_path, "rb") as f:
                plaintext = f.read()
            salt = os.urandom(16)
            nonce = os.urandom(12)
            key = _derive_key(password, salt)
            ct = AESGCM(key).encrypt(nonce, plaintext, None)
            orig_ext = Path(src_path).suffix.encode("utf-8")
            header = MAGIC + salt + nonce + struct.pack(">H", len(orig_ext)) + orig_ext
            out_p = unique_out(out_dir, Path(src_path).stem, "lvault")
            with open(out_p, "wb") as f:
                f.write(header + ct)
            outputs.append(out_p)
        else:
            with open(src_path, "rb") as f:
                blob = f.read()
            if len(blob) < 35 or blob[:5] != MAGIC:
                raise ValueError(f"'{os.path.basename(src_path)}' geçerli bir LocalVault (.lvault) şifreli dosyası değil.")
            salt = blob[5:21]
            nonce = blob[21:33]
            ext_len = struct.unpack(">H", blob[33:35])[0]
            orig_ext = blob[35:35 + ext_len].decode("utf-8", errors="ignore").lstrip(".") or "bin"
            ct = blob[35 + ext_len:]
            key = _derive_key(password, salt)
            try:
                plaintext = AESGCM(key).decrypt(nonce, ct, None)
            except Exception:
                raise ValueError("Parola hatalı veya dosya bozulmuş!")
            out_p = unique_out(out_dir, f"{Path(src_path).stem}_cozulmus", orig_ext)
            with open(out_p, "wb") as f:
                f.write(plaintext)
            outputs.append(out_p)

    msg = (
        f"{len(outputs)} dosya AES-256-GCM ile şifrelendi (.lvault)."
        if action == "encrypt"
        else f"{len(outputs)} dosyanın şifresi başarıyla çözüldü."
    )
    return {
        "message": msg,
        "output_files": outputs,
        "stats": {"before_size": total_size(files), "after_size": total_size(outputs)},
    }


def qr_generate(files, options, out_dir):
    content = (options.get("content") or "").strip()
    if not content:
        raise ValueError("QR kod için bir metin, bağlantı, IBAN veya Wi-Fi bilgisi girin.")
    box_size = int(options.get("box_size", 10))
    save_file = bool(options.get("save_file", True))

    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=max(4, min(20, box_size)),
        border=3,
    )
    qr.add_data(content)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#09090b", back_color="#ffffff")

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    png_bytes = buf.getvalue()
    b64 = base64.b64encode(png_bytes).decode("ascii")

    outputs = []
    if save_file:
        out_p = unique_out(out_dir, "localvault_qr", "png")
        with open(out_p, "wb") as f:
            f.write(png_bytes)
        outputs.append(out_p)

    return {
        "message": "QR kod tamamen çevrimdışı olarak oluşturuldu.",
        "output_files": outputs,
        "data": {"qr_base64": f"data:image/png;base64,{b64}"},
    }


def password_gen(files, options, out_dir):
    length = max(6, min(128, int(options.get("length", 20))))
    use_upper = bool(options.get("upper", True))
    use_lower = bool(options.get("lower", True))
    use_digits = bool(options.get("digits", True))
    use_symbols = bool(options.get("symbols", True))

    alphabet = ""
    guaranteed = []
    if use_upper:
        alphabet += string.ascii_uppercase
        guaranteed.append(secrets.choice(string.ascii_uppercase))
    if use_lower:
        alphabet += string.ascii_lowercase
        guaranteed.append(secrets.choice(string.ascii_lowercase))
    if use_digits:
        alphabet += string.digits
        guaranteed.append(secrets.choice(string.digits))
    if use_symbols:
        syms = "!@#$%^&*()-_=+[]{}<>?"
        alphabet += syms
        guaranteed.append(secrets.choice(syms))

    if not alphabet:
        raise ValueError("En az bir karakter grubu seçmelisiniz.")

    rest = [secrets.choice(alphabet) for _ in range(max(0, length - len(guaranteed)))]
    chars = guaranteed + rest
    secrets.SystemRandom().shuffle(chars)
    pwd = "".join(chars[:length])

    entropy = round(length * math.log2(len(alphabet)), 1)
    return {
        "message": "Kriptografik olarak güvenli parola üretildi.",
        "output_files": [],
        "data": {"password": pwd, "entropy": entropy},
    }


def file_hash(files, options, out_dir):
    if not files:
        raise ValueError("Hash hesaplamak için bir dosya seçin.")
    src_path = files[0]
    compare = (options.get("compare_hash") or "").strip().lower()

    h_md5 = hashlib.md5()
    h_sha1 = hashlib.sha1()
    h_sha256 = hashlib.sha256()
    h_sha512 = hashlib.sha512()

    with open(src_path, "rb") as f:
        while chunk := f.read(1024 * 1024):
            h_md5.update(chunk)
            h_sha1.update(chunk)
            h_sha256.update(chunk)
            h_sha512.update(chunk)

    hashes_dict = {
        "md5": h_md5.hexdigest(),
        "sha1": h_sha1.hexdigest(),
        "sha256": h_sha256.hexdigest(),
        "sha512": h_sha512.hexdigest(),
    }
    match = None
    if compare:
        match = compare in hashes_dict.values()

    return {
        "message": "Dosya özetleri (Hash) hesaplandı.",
        "output_files": [],
        "data": {
            "filename": os.path.basename(src_path),
            "size": os.path.getsize(src_path),
            "hashes": hashes_dict,
            "match": match,
        },
    }


TOOLS = {
    "pdf_merge": pdf_merge,
    "pdf_split": pdf_split,
    "pdf_compress": pdf_compress,
    "pdf_security": pdf_security,
    "pdf_rotate": pdf_rotate,
    "pdf_from_images": pdf_from_images,
    "pdf_to_images": pdf_to_images,
    "pdf_extract_text": pdf_extract_text,
    "pdf_watermark": pdf_watermark,
    "video_trim": video_trim,
    "video_merge": video_merge,
    "video_compress": video_compress,
    "video_to_gif": video_to_gif,
    "video_audio_ops": video_audio_ops,
    "video_convert": video_convert,
    "audio_trim": audio_trim,
    "audio_merge": audio_merge,
    "audio_convert": audio_convert,
    "audio_adjust": audio_adjust,
    "img_convert": img_convert,
    "img_compress": img_compress,
    "img_strip_exif": img_strip_exif,
    "img_transform": img_transform,
    "file_encrypt": file_encrypt,
    "qr_generate": qr_generate,
    "password_gen": password_gen,
    "file_hash": file_hash,
}


def dispatch(tool_id: str, files: list[str], options: dict, out_dir: str) -> dict:
    fn = TOOLS.get(tool_id)
    if not fn:
        raise ValueError(f"Bilinmeyen araç: {tool_id}")
    return fn(files, options or {}, out_dir)

