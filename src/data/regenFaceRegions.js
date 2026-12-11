// Maps a rookie's nationality flag to the regen-face region folder its
// randomly-assigned photo gets drawn from (see makeRookie in
// utils/riderGeneration.js). Kept as its own file, separate from
// ROOKIE_NAME_POOLS, since it's a purely visual grouping (facial
// resemblance) rather than a naming one — Portugal and Andorra share a
// naming style with Spain, for instance, but all three belong together
// here too, so in this particular case the two groupings happen to
// agree. Every nationality a rookie can currently be generated with
// (see ROOKIE_NAME_POOLS) has an entry here; if a new nationality is
// ever added there without a matching region, getRegenFaceRegion below
// falls back to "europa_occidental" rather than crashing.
export const REGEN_FACE_REGION_BY_NAT = {
  "🇪🇸": "europa_occidental",
  "🇵🇹": "europa_occidental",
  "🇮🇹": "europa_occidental",
  "🇫🇷": "europa_occidental",
  "🇦🇩": "europa_occidental",

  "🇩🇪": "europa_central",
  "🇳🇱": "europa_central",
  "🇬🇧": "europa_central",
  "🇦🇹": "europa_central",
  "🇨🇭": "europa_central",

  "🇫🇮": "europa_nordica",
  "🇪🇪": "europa_nordica",
  "🇩🇰": "europa_nordica",

  "🇨🇿": "europa_este_balcanes",
  "🇬🇷": "europa_este_balcanes",

  "🇹🇷": "turquia",

  "🇯🇵": "asia_oriental",

  "🇮🇩": "sudeste_asiatico",
  "🇲🇾": "sudeste_asiatico",
  "🇹🇭": "sudeste_asiatico",

  "🇦🇺": "oceania",
  "🇳🇿": "oceania",

  "🇧🇷": "latinoamerica",
  "🇦🇷": "latinoamerica",
  "🇨🇴": "latinoamerica",

  "🇺🇸": "norteamerica",

  "🇿🇦": "sudafrica",
};

// Cuántas caras hay DE VERDAD en cada carpeta (1.png … N.png) de
// public/assets/riders/regen/<región>/ y de .../regen/female/<región>/.
// Antes se suponía 20 por región y la mayoría tenía muchas menos: el
// piloto se quedaba con la foto por defecto. Si se añaden caras,
// actualizar aquí el número.
export const REGEN_FACE_COUNTS = {
  europa_occidental: 25,
  europa_central: 10,
  asia_oriental: 15,
  norteamerica: 13,
  sudeste_asiatico: 2,
  latinoamerica: 1,
  sudafrica: 1,
  turquia: 10,
  europa_este_balcanes: 10,
};
export const REGEN_FEMALE_FACE_COUNTS = {
  europa_occidental: 12,
};

// Región de reserva cuando la propia no tiene caras: el parecido más
// razonable (Oceanía, nórdicos y Europa del Este con Europa central;
// Turquía con la Europa mediterránea). Sin reserva → foto por defecto.
const REGEN_FACE_FALLBACK = {
  oceania: "europa_central",
  europa_nordica: "europa_central",
  europa_este_balcanes: "europa_central",
  turquia: "europa_occidental",
  norteamerica: "europa_central",
};
const REGEN_FEMALE_FACE_FALLBACK = {
  europa_central: "europa_occidental",
  europa_nordica: "europa_occidental",
  europa_este_balcanes: "europa_occidental",
  oceania: "europa_occidental",
  norteamerica: "europa_occidental",
  turquia: "europa_occidental",
};

export function getRegenFaceRegion(nat) {
  return REGEN_FACE_REGION_BY_NAT[nat] || "europa_occidental";
}

/** photoId de una cara que existe para esa nacionalidad y sexo, o null
 * (foto por defecto) si no hay ninguna adecuada. */
export function pickRegenFacePhotoId(nat, gender = "M") {
  const female = gender === "F";
  const counts = female ? REGEN_FEMALE_FACE_COUNTS : REGEN_FACE_COUNTS;
  let region = getRegenFaceRegion(nat);
  const fallback = (female ? REGEN_FEMALE_FACE_FALLBACK : REGEN_FACE_FALLBACK)[region];
  if (!counts[region] && fallback && counts[fallback]) region = fallback;
  const n = counts[region] || 0;
  if (!n) return null;
  const idx = 1 + Math.floor(Math.random() * n);
  return female ? `regen/female/${region}/${idx}` : `regen/${region}/${idx}`;
}

/* Caras genéricas del personal (public/assets/staff/regen/<región>/<tramo>/1..N):
   cuántas hay de verdad por región y tramo de edad. Las usan el personal
   inventado (utils/staff.js) y los mánagers (utils/managerProfile.js). */
export const STAFF_REGEN_FACES = {
  europa_occidental: { joven: 20, medio: 20, veterano: 10 },
  latinoamerica: { joven: 0, medio: 0, veterano: 0 },
  europa_central: { joven: 10, medio: 10, veterano: 10 },
  asia_oriental: { joven: 0, medio: 0, veterano: 0 },
};

/* Región de caras del personal para cada región de nacionalidad */
export const STAFF_FACE_REGION = {
  europa_occidental: "europa_occidental",
  latinoamerica: "latinoamerica",
  europa_central: "europa_central",
  europa_nordica: "europa_central",
  europa_este_balcanes: "europa_central",
  turquia: "europa_central",
  oceania: "europa_central",
  norteamerica: "europa_central",
  sudafrica: "europa_central",
  asia_oriental: "asia_oriental",
  sudeste_asiatico: "asia_oriental",
};
