import { CATEGORY_DATA } from "../../data/categories.js";
import { teamDisplayName } from "../../utils/teamNaming.js";
import { INITIAL_SPONSORS_BY_CATEGORY } from "../../data/initialSponsors.js";

const files = new Set(typeof __SPONSOR_FILES__ === "undefined" ? [] : __SPONSOR_FILES__);
const teamFiles = new Set(typeof __TEAM_LOGO_FILES__ === "undefined" ? [] : __TEAM_LOGO_FILES__);
const nameOf = contract => typeof contract === "string" ? contract : contract?.name || null;

// Los huecos son significativos. La lista vacía es un equipo sin contratos.
// Solo usamos los datos de inicio cuando la partida no guardó esta información.
export function teamSponsorNames(info, category) {
  const seed = INITIAL_SPONSORS_BY_CATEGORY[category]?.[info?.teamName];
  const slots = info?.teamSponsors ?? [seed?.main, seed?.secondary];
  // En repeticiones antiguas se eliminaban los huecos. Recuperar la
  // posición cuando la única marca coincide con la secundaria de origen.
  if (slots.length === 1 && seed?.secondary && nameOf(slots[0]) === nameOf(seed.secondary)) {
    return [null, nameOf(slots[0])];
  }
  return [nameOf(slots[0]), nameOf(slots[1])];
}

export function sponsorFile(id) {
  return [id + ".webp", id + ".png"].find(f => files.has(f));
}

// En repeticiones anteriores al guardado del identificador solo queda el
// nombre de la parrilla, que puede haber perdido el patrocinador del título.
export function teamLogoFile(info, category) {
  const id = info.teamLogoId || (info.teamName && CATEGORY_DATA[category]?.teams.find(team =>
    team.name === info.teamName || teamDisplayName(team) === info.teamName
  )?.logoId);
  if (!id) return;
  return [id + ".webp", id + ".png"].find(file => teamFiles.has(file));
}

// Recortar una sola vez por imagen. Conservar su proporción y medir el
// brillo de la tinta visible en vallas, patrocinadores y dorsales.
export function logoProbe() {
  const swatch = document.createElement("canvas");
  swatch.width = 96;
  swatch.height = 48;
  const probe = swatch.getContext("2d", { willReadFrequently: true });
  return logo => {
    probe.clearRect(0, 0, 96, 48);
    probe.drawImage(logo, 0, 0, 96, 48);
    const rgba = probe.getImageData(0, 0, 96, 48).data;
    let l = 96, r = 0, t = 48, b = 0, lum = 0, pixels = 0;
    for (let p = 0; p < rgba.length; p += 4) {
      if (rgba[p + 3] < 90) continue;
      const u = p / 4 % 96, v = Math.floor(p / 384);
      l = Math.min(l, u); r = Math.max(r, u + 1);
      t = Math.min(t, v); b = Math.max(b, v + 1);
      lum += .21 * rgba[p] + .72 * rgba[p + 1] + .07 * rgba[p + 2];
      pixels++;
    }
    if (!pixels) return null;
    const sx = logo.width / 96, sy = logo.height / 48;
    return { x: l*sx, y: t*sy, w: (r-l)*sx, h: (b-t)*sy, light: lum/pixels };
  };
}
