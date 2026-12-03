"""
Genera versiones .webp ligeras de las imágenes del juego, junto a las
originales (que no se tocan). El juego carga primero la .webp y, si no
existe, la original: así basta con dejar una .png/.jpg nueva en su
carpeta y, cuando se quiera, volver a ejecutar este script.

Uso (desde la raíz del proyecto, con Python 3 y Pillow):
    python scripts/optimizar_imagenes.py

Solo procesa las imágenes nuevas o cambiadas desde la última vez.
"""
import os
import sys
from PIL import Image

ROOT = os.path.join(os.path.dirname(__file__), "..", "public", "assets")

# carpeta (relativa a public/assets), tamaño máximo y si se mira dentro de subcarpetas
TARGETS = [
    ("riders", {"max_side": 400}, False),           # se ven a 32–110 px
    ("bikes", {"max_width": 800}, False),           # fichas y portadas de equipo
    ("teams", {"max_side": 256}, False),
    ("numbers", {"max_side": 256}, False),
    ("manufacturer-bike-reveal", {"max_width": 1920}, False),
    ("circuits", {"max_width": 1920}, True),        # fotos de fondo de cada circuito
    (".", {"max_width": 1920}, False),              # fondos del menú principal
]
QUALITY = 80


def convert(src, dst, max_side=None, max_width=None):
    im = Image.open(src)
    w, h = im.size
    s = 1.0
    if max_side:
        s = min(s, max_side / max(w, h))
    if max_width:
        s = min(s, max_width / w)
    if s < 1:
        im = im.resize((round(w * s), round(h * s)), Image.LANCZOS)
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGBA" if "A" in im.getbands() or im.mode == "P" else "RGB")
    im.save(dst, "WEBP", quality=QUALITY, method=6)


def main():
    done = skipped = 0
    before = after = 0
    for folder, opts, recursive in TARGETS:
        base = os.path.normpath(os.path.join(ROOT, folder))
        walker = os.walk(base) if recursive else [(base, [], os.listdir(base))]
        for d, _, files in walker:
            for f in files:
                if not f.lower().endswith((".png", ".jpg", ".jpeg")):
                    continue
                src = os.path.join(d, f)
                dst = os.path.splitext(src)[0] + ".webp"
                if os.path.exists(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
                    skipped += 1
                    continue
                try:
                    convert(src, dst, **opts)
                except Exception as e:  # imagen dañada o formato raro: se deja la original
                    print("  no se pudo convertir", src, e, file=sys.stderr)
                    continue
                before += os.path.getsize(src)
                after += os.path.getsize(dst)
                done += 1
    print(f"Convertidas {done} imágenes ({before / 1e6:.1f} MB -> {after / 1e6:.1f} MB); {skipped} ya estaban al día.")


if __name__ == "__main__":
    main()
