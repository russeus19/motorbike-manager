"""
Genera versiones .webp ligeras de las imágenes del juego.

Las originales (.png/.jpg) no se despliegan en Vercel: viven en
`originales/`, con la misma estructura de carpetas que `public/`, y en
`public/` solo queda la .webp. Para añadir una imagen nueva basta con
dejar la .png/.jpg en su carpeta de `public/assets/...` y ejecutar este
script: crea la .webp y mueve la original a `originales/`. (Hasta
entonces el juego carga la original, así que también funciona sin
convertir.)

Uso (desde la raíz del proyecto, con Python 3 y Pillow):
    python scripts/optimizar_imagenes.py           # imágenes nuevas
    python scripts/optimizar_imagenes.py --todo    # regenera todas las .webp
"""
import os
import sys
from PIL import Image

PROJECT = os.path.normpath(os.path.join(os.path.dirname(__file__), ".."))
PUBLIC = os.path.join(PROJECT, "public")
ORIGINALS = os.path.join(PROJECT, "originales")
ROOT = os.path.join(PUBLIC, "assets")

# carpeta (relativa a public/assets), tamaño máximo y si se mira dentro de subcarpetas
TARGETS = [
    ("riders", {"max_side": 400}, True),            # se ven a 32–110 px; también las caras genéricas (regen/)
    ("sponsors", {"max_side": 512}, False),         # logos de patrocinador, a 24–80 px de alto
    ("staff", {"max_side": 400}, True),             # personal técnico: reales y caras genéricas (regen/)
    ("bikes", {"max_width": 800}, False),           # fichas y portadas de equipo
    ("teams", {"max_side": 256}, False),
    ("numbers", {"max_side": 256}, True),          # también los comunes por número (std/)
    ("manufacturer-bike-reveal", {"max_width": 1920}, False),
    ("circuits", {"max_width": 1920}, True),        # fotos de fondo de cada circuito
    (".", {"max_width": 1920}, False),              # fondos del menú principal
]
QUALITY = 80
# Imágenes por defecto que el juego usa tal cual (sin pasar por la .webp)
KEEP_IN_PUBLIC = {"default.png", "default_female.png"}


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


def originals_for(folder, recursive):
    """Originales a convertir: las nuevas que hay en public/ y las ya
    guardadas en originales/, con la .webp que les corresponde en public/."""
    for root in (PUBLIC, ORIGINALS):
        base = os.path.normpath(os.path.join(root, "assets", folder))
        if not os.path.isdir(base):
            continue
        walker = os.walk(base) if recursive else [(base, [], os.listdir(base))]
        for d, _, files in walker:
            for f in files:
                if f.lower().endswith((".png", ".jpg", ".jpeg")):
                    src = os.path.join(d, f)
                    rel = os.path.relpath(src, root)
                    yield root == PUBLIC, src, os.path.join(PUBLIC, os.path.splitext(rel)[0] + ".webp"), rel


def main():
    redo = "--todo" in sys.argv
    done = skipped = moved = 0
    before = after = 0
    for folder, opts, recursive in TARGETS:
        for is_new, src, dst, rel in originals_for(folder, recursive):
            # Las de originales/ solo se convierten si falta su .webp (o con --todo)
            keep_here = is_new and os.path.basename(src).lower() in KEEP_IN_PUBLIC
            fresh = os.path.exists(dst) and (not keep_here or os.path.getmtime(dst) >= os.path.getmtime(src))
            if (not is_new or keep_here) and not redo and fresh:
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
            if is_new and not keep_here:
                # La original sale de public/ para no desplegarla
                keep = os.path.join(ORIGINALS, rel)
                os.makedirs(os.path.dirname(keep), exist_ok=True)
                os.replace(src, keep)
                moved += 1
    print(f"Convertidas {done} imágenes ({before / 1e6:.1f} MB -> {after / 1e6:.1f} MB), "
          f"{moved} originales movidas a originales/; {skipped} ya estaban al día.")


if __name__ == "__main__":
    main()
