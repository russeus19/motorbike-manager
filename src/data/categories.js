import { MOTOGP_TEAMS_DATA } from "./teamsMotoGP.js";
import { MOTO2_TEAMS_DATA } from "./teamsMoto2.js";
import { MOTO3_TEAMS_DATA } from "./teamsMoto3.js";
import { SUPERBIKES_TEAMS_DATA } from "./teamsSuperbikes.js";
import { SUPERSPORT_TEAMS_DATA } from "./teamsSupersport.js";
import { SPORTBIKE_TEAMS_DATA } from "./teamsSportbike.js";
import { WORLDWCR_TEAMS_DATA } from "./teamsWorldWCR.js";
import { MOTO3JUNIOR_TEAMS_DATA } from "./teamsMoto3Junior.js";
import { MOTO2ECH_TEAMS_DATA } from "./teamsMoto2ECH.js";
import { MOTO4EC_TEAMS_DATA } from "./teamsMoto4EC.js";
import { R3CUP_TEAMS_DATA } from "./teamsR3Cup.js";
import { STOCKECH_TEAMS_DATA } from "./teamsStockECH.js";

export const CATEGORY_DATA = {
  motogp: { key: "motogp", label: "MotoGP", lower: "moto2", scale: 1, teams: MOTOGP_TEAMS_DATA },
  moto2: { key: "moto2", label: "Moto2", lower: "moto3", scale: 0.55, teams: MOTO2_TEAMS_DATA },
  superbikes: { key: "superbikes", label: "WorldSBK", lower: "supersport", scale: 0.5, teams: SUPERBIKES_TEAMS_DATA },
  supersport: { key: "supersport", label: "WorldSSP", lower: "sportbike", scale: 0.38, teams: SUPERSPORT_TEAMS_DATA },
  // Moto3 se nutre de Moto3 Junior (FIM MotoJunior)
  moto3: { key: "moto3", label: "Moto3", lower: "moto3junior", scale: 0.32, teams: MOTO3_TEAMS_DATA },
  // WorldSPB — el escalón de acceso por debajo de WorldSSP/WorldSBK,
  // equivalente a lo que Moto3 es para Moto2/MotoGP. Comparte fin de
  // semana y circuitos con Superbikes/Supersport (ver
  // data/superbikesCalendar.js) — de ahí que también cuente como
  // "categoría de calendario SBK" en todos los sitios que ya
  // distinguían superbikes/supersport de MotoGP/Moto2/Moto3.
  // Su cantera es la R3 bLU cRU World Cup
  sportbike: { key: "sportbike", label: "WorldSPB", lower: "r3cup", scale: 0.25, teams: SPORTBIKE_TEAMS_DATA },
  // WorldWCR — campeonato monomarca exclusivamente femenino (Yamaha R7
  // única para todas), sin categoría "lower" que alimente pilotos hacia
  // arriba. Comparte fin de semana con Superbikes/Supersport/Sportbike,
  // pero solo en 6 de sus 12 rondas — ver data/wcrCalendar.js, que
  // mapea sobre el propio espacio de rondas de Superbikes, no
  // directamente sobre las 22 del calendario principal.
  worldwcr: { key: "worldwcr", label: "WorldWCR", lower: null, scale: 0.15, teams: WORLDWCR_TEAMS_DATA },
  // FIM MotoJunior — Moto3 Junior: la cantera de todo, el primer paso
  // antes de Moto3 o de WorldSPB/WorldSSP. Calendario propio de 7 rondas
  // y 12 carreras (data/motoJuniorCalendar.js).
  // Su cantera es Moto4 EC
  moto3junior: { key: "moto3junior", label: "Moto3 Junior", lower: "moto4ec", scale: 0.18, teams: MOTO3JUNIOR_TEAMS_DATA },
  // FIM MotoJunior — Moto2 European Championship: campeonato propio, no un
  // escalón de Moto3 Junior. Pilotos algo mayores que buscan Moto2 o una
  // salida en WorldSBK/WorldSSP/WorldSPB. Mismas 7 rondas que Moto3
  // Junior, con 11 carreras (data/motoJuniorCalendar.js).
  moto2ech: { key: "moto2ech", label: "Moto2 ECh", lower: null, scale: 0.22, teams: MOTO2ECH_TEAMS_DATA },
  // FIM MotoJunior — Moto4 European Cup: el escalón anterior a Moto3
  // Junior (13-17 años, Honda NSF250R). Mismas 7 rondas, 11 carreras.
  moto4ec: { key: "moto4ec", label: "Moto4 EC", lower: null, scale: 0.12, teams: MOTO4EC_TEAMS_DATA },
  // FIM Yamaha R3 bLU cRU World Cup: la cantera de WorldSBK (de aquí se
  // sube a WorldSPB). 6 rondas de WorldSBK con 2 carreras (data/r3Calendar.js)
  r3cup: { key: "r3cup", label: "R3 World Cup", lower: null, scale: 0.1, teams: R3CUP_TEAMS_DATA },
  // FIM MotoJunior — Stock European Championship: motos de serie de 600,
  // 7 rondas con una carrera. Sobre todo la puerta de Moto2 ECh
  stockech: { key: "stockech", label: "Stock ECh", lower: null, scale: 0.2, teams: STOCKECH_TEAMS_DATA },
};
/** Campeonatos del Mundo (el resto son europeos o copas): para no llamar
 * "Mundial" ni "Campeón del Mundo" a lo que no lo es. */
const WORLD_CHAMPIONSHIPS = new Set(["motogp", "moto2", "moto3", "superbikes", "supersport", "sportbike", "worldwcr", "moto3junior"]);
export function isWorldChampionship(categoryKey) {
  return WORLD_CHAMPIONSHIPS.has(categoryKey);
}
const EUROPEAN_CHAMPIONSHIPS = new Set(["moto2ech", "stockech", "moto4ec"]);
export function isEuropeanChampionship(categoryKey) {
  return EUROPEAN_CHAMPIONSHIPS.has(categoryKey);
}

export const CATEGORY_ORDER = ["motogp", "moto2", "moto3", "superbikes", "supersport", "sportbike", "worldwcr", "moto3junior", "moto2ech", "moto4ec", "r3cup", "stockech"];

// Nobody debuts straight into MotoGP, Moto2 or WorldSBK — every real
// rider works their way up through an entry-level category first.
// These four are the only ones a brand-new regen can ever be created
// in directly; the other three only ever receive riders who were
// already racing somewhere below them.
// Moto3 ya no: desde que existe FIM MotoJunior, los chavales nuevos
// llegan a Moto3 ascendiendo desde Moto3 Junior
// Solo se debuta en las categorías de entrada; el resto se nutre de las de abajo
export const ROOKIE_ELIGIBLE_CATEGORIES = ["moto4ec", "moto3junior", "r3cup", "worldwcr"];
