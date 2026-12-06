import { useState } from "react";
import { CATEGORY_DATA } from "../data/categories.js";
import { COLORS } from "../data/colors.js";

/* Logos oficiales de cada campeonato (public/assets/championships/<clave>.webp,
   recortados a su contorno; los originales están en originales/assets/championships).
   Todos están pensados para fondo oscuro.

   Los logos tienen proporciones muy distintas (WCR es una tira de 11:1 y
   Moto3 Junior casi 2:1), así que no se dimensionan por alto ni por ancho
   sino por superficie: con la misma `area` todos pesan lo mismo a la vista. */

const SIZE = {
  motogp: [480, 77], moto2: [480, 84], moto3: [480, 85],
  superbikes: [480, 127], supersport: [480, 46], sportbike: [480, 45], worldwcr: [480, 43], r3cup: [480, 209],
  motojunior: [480, 88], moto3junior: [480, 249], moto2ech: [480, 149], moto4ec: [480, 207], stockech: [480, 155],
};

/** Clave del logo de cada grupo de categorías (pestañas superiores) */
export const LADDER_LOGO = { motogp: "motogp", worldsbk: "superbikes", motojunior: "motojunior" };

const GROUP_LABEL = { motojunior: "MotoJunior" };

export function hasChampionshipLogo(key) {
  return !!SIZE[key];
}

/** Ancho y alto en px para una superficie dada, con un alto máximo opcional */
export function championshipLogoSize(key, area = 1900, maxHeight = Infinity, maxWidth = Infinity) {
  const [w0, h0] = SIZE[key] || [480, 96];
  const ratio = w0 / h0;
  let w = Math.sqrt(area * ratio);
  let h = w / ratio;
  if (h > maxHeight) { h = maxHeight; w = h * ratio; }
  if (w > maxWidth) { w = maxWidth; h = w / ratio; }
  return { width: Math.round(w), height: Math.round(h) };
}

/** Logo de un campeonato. Si la imagen no carga, muestra el nombre. */
export function ChampionshipLogo({ categoryKey, area = 1900, maxHeight, maxWidth, className = "", style = {}, label }) {
  const [broken, setBroken] = useState(false);
  const name = label || CATEGORY_DATA[categoryKey]?.label || GROUP_LABEL[categoryKey] || categoryKey;
  const { width, height } = championshipLogoSize(categoryKey, area, maxHeight, maxWidth);
  if (broken || !SIZE[categoryKey]) {
    return (
      <span className={`font-bold uppercase italic leading-none ${className}`}
        style={{ fontFamily: "Rajdhani, sans-serif", color: COLORS.text, fontSize: Math.max(11, Math.min(height, 22)), ...style }}>
        {name}
      </span>
    );
  }
  return (
    <img src={`/assets/championships/${categoryKey}.webp`} alt={name} title={name}
      width={width} height={height} decoding="async" draggable={false}
      onError={() => setBroken(true)}
      className={`select-none object-contain ${className}`}
      style={{ width, maxWidth: "100%", height: "auto", aspectRatio: `${(SIZE[categoryKey])[0]} / ${(SIZE[categoryKey])[1]}`, ...style }} />
  );
}
