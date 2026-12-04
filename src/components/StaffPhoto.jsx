import { useEffect, useState } from "react";
import { retryOriginal, webpOf } from "../utils/imageSrc.js";
import { staffPhotoSlug, staffRegenFacePath } from "../utils/staff.js";
import { tx } from "../i18n/index.js";

const PHOTO_BASE = "/assets/staff";
const DEFAULT_PHOTO = "/assets/riders/default.png";

/**
 * Foto de un miembro del personal técnico, igual que RiderPhoto: se
 * busca `/assets/staff/<nombre-en-minúsculas-con-guiones>.png` (primero
 * su .webp) y, si no existe, la silueta por defecto. Añadir una foto es
 * soltar el archivo con ese nombre (ver public/assets/staff/README.md).
 */
export function StaffPhoto({ member, size = 40, className = "" }) {
  // Personal real: su foto por nombre.
  const slug = member?.real ? staffPhotoSlug(member) : null;
  // El inventado usa una cara genérica de su región y edad (si ya la hay)
  const original = slug ? `${PHOTO_BASE}/${slug}.png` : staffRegenFacePath(member);
  const [src, setSrc] = useState(original ? webpOf(original) : DEFAULT_PHOTO);
  useEffect(() => { setSrc(original ? webpOf(original) : DEFAULT_PHOTO); }, [original]);
  return (
    <img
      src={src}
      alt={member?.name ? tx("Foto de {0}", member.name) : ""}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={className}
      style={{ width: size, height: size, objectFit: "cover", borderRadius: 8, flexShrink: 0 }}
      onError={() => {
        if (retryOriginal(src, original, setSrc)) return;
        if (src !== DEFAULT_PHOTO) setSrc(DEFAULT_PHOTO);
      }}
    />
  );
}
