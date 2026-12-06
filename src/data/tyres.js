import { tx } from "../i18n/index.js";

/**
 * Neumáticos de cada categoría, según los suministradores reales:
 * - MotoGP: Michelin. Slicks blando, medio y duro (delante los tres;
 *   detrás dos especificaciones por GP, más blandas o más duras según
 *   el circuito) y dos compuestos de lluvia.
 * - Moto2 y Moto3: Pirelli. SC0 (blando), SC1 y SC2 (más duros) y el
 *   de lluvia SCR1.
 * - WorldSBK, WorldSSP, WorldSPB y WorldWCR: Pirelli. Delante SC1/SC2;
 *   detrás SCX (supersoft), SC0 y SC1, el SCQ (extrasoft) solo en la
 *   Superpole Race de WorldSBK, más intermedio y de lluvia.
 *
 * `soft` va de 0 (más duro) a ~1,15 (más blando): más agarre al
 * principio, más desgaste y una temperatura de trabajo más baja.
 */
export const COMPOUNDS = {
  // Michelin (MotoGP)
  "mi-soft": { label: tx("Blando"), short: "S", soft: 0.8, kind: "dry", color: "#F2F2F2" },
  "mi-medium": { label: tx("Medio"), short: "M", soft: 0.5, kind: "dry", color: "#8B92A0" },
  "mi-hard": { label: tx("Duro"), short: "H", soft: 0.2, kind: "dry", color: "#E3C327" },
  "mi-rain-soft": { label: tx("Lluvia blando"), short: "RS", soft: 0.8, kind: "wet", color: "#2F6FD6" },
  "mi-rain-medium": { label: tx("Lluvia medio"), short: "RM", soft: 0.5, kind: "wet", color: "#9CC3F0" },
  // Pirelli (Moto2, Moto3 y Mundial de Superbikes)
  "pi-scq": { label: "SCQ", short: "Q", soft: 1.15, kind: "dry", color: "#B25CE6" },
  "pi-scx": { label: "SCX", short: "X", soft: 1.0, kind: "dry", color: "#E5484D" },
  "pi-sc0": { label: "SC0", short: "0", soft: 0.75, kind: "dry", color: "#F2F2F2" },
  "pi-sc1": { label: "SC1", short: "1", soft: 0.5, kind: "dry", color: "#E3C327" },
  "pi-sc2": { label: "SC2", short: "2", soft: 0.25, kind: "dry", color: "#8B92A0" },
  "pi-scr1": { label: "SCR1", short: "R", soft: 0.6, kind: "wet", color: "#2F6FD6" },
  "pi-inter": { label: tx("Intermedio"), short: "I", soft: 0.6, kind: "inter", color: "#4CAF7D" },
  "pi-rain": { label: tx("Lluvia"), short: "R", soft: 0.6, kind: "wet", color: "#2F6FD6" },
};

export const TYRE_KIND_LABEL = {
  dry: tx("Seco (slick)"),
  inter: tx("Intermedio"),
  wet: tx("Lluvia"),
};

/**
 * Neumáticos disponibles para una categoría en un GP concreto.
 * `hardEvent`: circuito caluroso o abrasivo, donde el suministrador
 * lleva compuestos más duros. `superpole`: Superpole Race de WorldSBK.
 */
export function tyreAllocation(categoryKey, { hardEvent = false, superpole = false } = {}) {
  switch (categoryKey) {
    case "motogp":
      return {
        brand: "Michelin",
        dry: { front: ["mi-soft", "mi-medium", "mi-hard"], rear: hardEvent ? ["mi-medium", "mi-hard"] : ["mi-soft", "mi-medium"] },
        wet: { front: ["mi-rain-soft", "mi-rain-medium"], rear: ["mi-rain-soft", "mi-rain-medium"] },
      };
    case "moto2":
    case "moto2ech": // Moto2 ECh: mismas gomas que Moto2
      return {
        brand: "Pirelli",
        dry: { front: ["pi-sc1", "pi-sc2"], rear: hardEvent ? ["pi-sc1", "pi-sc2"] : ["pi-sc0", "pi-sc1"] },
        wet: { front: ["pi-scr1"], rear: ["pi-scr1"] },
      };
    case "moto3":
    case "moto4ec": // Moto4 EC: mismas gomas que Moto3 Junior
    case "moto3junior": // FIM MotoJunior: mismas gomas que Moto3
      return {
        brand: "Pirelli",
        dry: { front: ["pi-sc1", "pi-sc2"], rear: ["pi-sc1", "pi-sc2"] },
        wet: { front: ["pi-scr1"], rear: ["pi-scr1"] },
      };
    case "superbikes": {
      const rear = hardEvent ? ["pi-sc0", "pi-sc1"] : ["pi-scx", "pi-sc0"];
      return {
        brand: "Pirelli",
        dry: { front: ["pi-sc1", "pi-sc2"], rear: superpole && !hardEvent ? ["pi-scq", ...rear] : rear },
        inter: { front: ["pi-inter"], rear: ["pi-inter"] },
        wet: { front: ["pi-rain"], rear: ["pi-rain"] },
      };
    }
    case "stockech": // Stock ECh: motos de 600, como WorldSSP
    case "supersport":
      return {
        brand: "Pirelli",
        dry: { front: ["pi-sc1", "pi-sc2"], rear: hardEvent ? ["pi-sc0", "pi-sc1"] : ["pi-scx", "pi-sc0"] },
        inter: { front: ["pi-inter"], rear: ["pi-inter"] },
        wet: { front: ["pi-rain"], rear: ["pi-rain"] },
      };
    default: // sportbike y worldwcr
      return {
        brand: "Pirelli",
        dry: { front: ["pi-sc1", "pi-sc2"], rear: ["pi-sc0", "pi-sc1"] },
        inter: { front: ["pi-inter"], rear: ["pi-inter"] },
        wet: { front: ["pi-rain"], rear: ["pi-rain"] },
      };
  }
}

/**
 * Temperatura de asfalto habitual (°C, seco, hora de carrera) en cada
 * circuito en la fecha en que se corre. Son valores aproximados a partir
 * del clima de cada lugar y época: la previsión del fin de semana se
 * mueve alrededor de ellos.
 */
export const TRACK_TEMP_C = {
  "Gran Premio de Tailandia — Chang International Circuit": 50,
  "Gran Premio de Brasil — Autódromo Internacional Ayrton Senna": 46,
  "Gran Premio de las Américas — Circuit of the Americas": 38,
  "Gran Premio de España — Circuito de Jerez": 38,
  "Gran Premio de Francia — Le Mans": 30,
  "Gran Premio de Cataluña — Circuit de Barcelona-Catalunya": 42,
  "Gran Premio de Italia — Mugello": 42,
  "Gran Premio de Hungría — Balaton Park Circuit": 42,
  "Gran Premio de Chequia — Brno": 40,
  "Gran Premio de los Países Bajos — Assen": 33,
  "Gran Premio de Alemania — Sachsenring": 38,
  "Gran Premio de Gran Bretaña — Silverstone": 34,
  "Gran Premio de Aragón — MotorLand Aragón": 42,
  "Gran Premio de San Marino — Misano": 40,
  "Gran Premio de Austria — Red Bull Ring": 40,
  "Gran Premio de Japón — Motegi": 30,
  "Gran Premio de Indonesia — Mandalika": 52,
  "Gran Premio de Australia — Phillip Island": 26,
  "Gran Premio de Malasia — Sepang": 50,
  "Gran Premio de Qatar — Lusail International Circuit": 30,
  "Gran Premio de Portugal — Algarve": 28,
  "Gran Premio de la Comunitat Valenciana — Valencia": 26,
  "Ronda de Australia — Phillip Island Grand Prix Circuit": 40,
  "Ronda de Portugal — Autódromo Internacional do Algarve": 30,
  "Ronda de Países Bajos — TT Circuit Assen": 28,
  "Ronda de Hungría — Balaton Park Circuit": 40,
  "Ronda de Chequia — Autodrom Most": 42,
  "Ronda de Aragón — MotorLand Aragón": 40,
  "Ronda de Emilia-Romaña — Misano Circuit Sic58": 45,
  "Ronda del Reino Unido — Donington Park Circuit": 33,
  "Ronda de Francia — Circuit de Nevers Magny-Cours": 34,
  "Ronda de Italia — Cremona Circuit": 38,
  "Ronda de Portugal — Circuito Estoril": 32,
  "Ronda de España — Circuito de Jerez — Ángel Nieto": 34,
};
