/**
 * Imágenes optimizadas: junto a cada .png/.jpg pesada hay una .webp
 * mucho más ligera (scripts/optimizar_imagenes.py). Se carga primero la
 * .webp y, si no existe (una imagen nueva que aún no se ha convertido),
 * la original.
 */
export function webpOf(path) {
  return path ? path.replace(/\.(png|jpe?g)$/i, ".webp") : path;
}

/** Al fallar la .webp, pasa a la original. Devuelve true si lo ha hecho. */
export function retryOriginal(src, original, setSrc) {
  if (original && src === webpOf(original) && src !== original) {
    setSrc(original);
    return true;
  }
  return false;
}
