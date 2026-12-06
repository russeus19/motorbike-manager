/**
 * Un único sitio para saber, de cualquier categoría, en qué calendario
 * corre y qué circuito/ronda le toca cada semana del calendario principal
 * (las 22 semanas de MotoGP que marcan el paso del tiempo en el juego).
 *
 *  - "main":   MotoGP, Moto2 y Moto3 — corren todas las semanas.
 *  - "sbk":    WorldSBK, WorldSSP, WorldSPB y WorldWCR — 12 rondas (WCR 6).
 *  - "junior": FIM MotoJunior (Moto3 Junior y Moto2 ECh) — 7 rondas
 *    (12 y 11 carreras).
 *
 * Antes cada pantalla repetía "si es de Superbikes, mira el calendario de
 * Superbikes; si no, el principal". Con un tercer calendario eso ya no
 * vale: todo pasa por aquí.
 */
import { CIRCUITS, CIRCUIT_PROFILES, dateForRound } from "./circuits.js";
import { SUPERBIKES_CIRCUITS, SUPERBIKES_CIRCUIT_PROFILES } from "./circuitsSuperbikes.js";
import { SUPERBIKES_RACE_MAIN_ROUNDS, SUPERBIKES_ROUND_MAP, dateForSuperbikesRound, isSuperbikesRaceWeek } from "./superbikesCalendar.js";
import { WCR_RACE_MAIN_ROUNDS, WCR_RACE_SBK_ROUNDS, isWorldWcrRaceWeek, wcrRoundsLeftInSeason } from "./wcrCalendar.js";
import { R3_RACE_MAIN_ROUNDS, R3_RACE_SBK_ROUNDS, isR3CupRaceWeek, r3RoundsLeftInSeason } from "./r3Calendar.js";
import {
  MOTOJUNIOR_CIRCUITS, MOTOJUNIOR_CIRCUIT_PROFILES, MOTOJUNIOR_RACES_PER_ROUND, MOTOJUNIOR_RACE_MAIN_ROUNDS, RACES_PER_ROUND_BY_CATEGORY,
  MOTOJUNIOR_ROUND_MAP, dateForMotoJuniorRound, isMotoJuniorRaceWeek, motoJuniorRoundsLeft,
} from "./motoJuniorCalendar.js";

export const SBK_CALENDAR_CATEGORIES = ["superbikes", "supersport", "sportbike", "worldwcr", "r3cup"];
export const JUNIOR_CALENDAR_CATEGORIES = ["moto3junior", "moto2ech", "moto4ec", "stockech"];

export function calendarKindOf(key) {
  if (SBK_CALENDAR_CATEGORIES.includes(key)) return "sbk";
  if (JUNIOR_CALENDAR_CATEGORIES.includes(key)) return "junior";
  return "main";
}
export const isSbkCalendarCategory = (key) => calendarKindOf(key) === "sbk";
export const isJuniorCalendarCategory = (key) => calendarKindOf(key) === "junior";
/** Calendario propio (no corre todas las semanas). */
export const isSideCalendarCategory = (key) => calendarKindOf(key) !== "main";

/** Grupos de campeonatos tal como se muestran en las pestañas. */
export const CATEGORY_GROUPS = {
  motogp: ["motogp", "moto2", "moto3"],
  worldsbk: ["superbikes", "supersport", "sportbike", "worldwcr", "r3cup"],
  motojunior: ["moto3junior", "moto2ech", "moto4ec", "stockech"],
};
export function categoryGroupOf(key) {
  return Object.keys(CATEGORY_GROUPS).find((g) => CATEGORY_GROUPS[g].includes(key)) || "motogp";
}
/** Las categorías del mismo grupo que `key` (las que se ven juntas). */
export function sameGroupCategories(key) {
  return CATEGORY_GROUPS[categoryGroupOf(key)];
}

export function isCategoryRaceWeek(key, mainRound) {
  const kind = calendarKindOf(key);
  if (key === "worldwcr") return isWorldWcrRaceWeek(mainRound);
  if (key === "r3cup") return isR3CupRaceWeek(mainRound);
  if (kind === "sbk") return isSuperbikesRaceWeek(mainRound);
  if (kind === "junior") return isMotoJuniorRaceWeek(mainRound);
  return true;
}

/** Rondas que le quedan después de la de esta semana. */
export function roundsLeftForCategory(key, mainRound) {
  const kind = calendarKindOf(key);
  if (key === "worldwcr") return wcrRoundsLeftInSeason(mainRound);
  if (key === "r3cup") return r3RoundsLeftInSeason(mainRound);
  if (kind === "sbk") return 12 - (SUPERBIKES_ROUND_MAP[mainRound] + 1);
  if (kind === "junior") return motoJuniorRoundsLeft(mainRound);
  return CIRCUITS.length - mainRound;
}

/** Lista de circuitos de su propio calendario, en orden. */
export function circuitListFor(key) {
  const kind = calendarKindOf(key);
  if (key === "worldwcr") return WCR_RACE_SBK_ROUNDS.map((i) => SUPERBIKES_CIRCUITS[i]);
  if (key === "r3cup") return R3_RACE_SBK_ROUNDS.map((i) => SUPERBIKES_CIRCUITS[i]);
  if (kind === "sbk") return SUPERBIKES_CIRCUITS;
  if (kind === "junior") return MOTOJUNIOR_CIRCUITS;
  return CIRCUITS;
}
export function circuitProfileListFor(key) {
  const kind = calendarKindOf(key);
  if (key === "worldwcr") return WCR_RACE_SBK_ROUNDS.map((i) => SUPERBIKES_CIRCUIT_PROFILES[i]);
  if (key === "r3cup") return R3_RACE_SBK_ROUNDS.map((i) => SUPERBIKES_CIRCUIT_PROFILES[i]);
  if (kind === "sbk") return SUPERBIKES_CIRCUIT_PROFILES;
  if (kind === "junior") return MOTOJUNIOR_CIRCUIT_PROFILES;
  return CIRCUIT_PROFILES;
}
/** Semana del calendario principal de cada una de sus rondas. */
export function raceMainRoundsFor(key) {
  const kind = calendarKindOf(key);
  if (key === "worldwcr") return WCR_RACE_MAIN_ROUNDS;
  if (key === "r3cup") return R3_RACE_MAIN_ROUNDS;
  if (kind === "sbk") return SUPERBIKES_RACE_MAIN_ROUNDS;
  if (kind === "junior") return MOTOJUNIOR_RACE_MAIN_ROUNDS;
  return CIRCUITS.map((_, i) => i);
}
export function seasonRoundCountFor(key) {
  return raceMainRoundsFor(key).length;
}

/** Circuito (nombre/perfil) que corresponde a esta semana. En las de
 * calendario propio, cuando no hay carrera esa semana, el de la ronda
 * anterior más cercana (para que nunca quede vacío). */
function localIndexFor(key, mainRound) {
  const kind = calendarKindOf(key);
  if (kind === "main") return mainRound;
  const rounds = kind === "sbk" ? SUPERBIKES_RACE_MAIN_ROUNDS : MOTOJUNIOR_RACE_MAIN_ROUNDS;
  const map = kind === "sbk" ? SUPERBIKES_ROUND_MAP : MOTOJUNIOR_ROUND_MAP;
  if (map[mainRound] != null) return map[mainRound];
  let idx = 0;
  rounds.forEach((r, i) => { if (r <= mainRound) idx = i; });
  return idx;
}
export function circuitNameFor(key, mainRound) {
  const kind = calendarKindOf(key);
  const i = localIndexFor(key, mainRound);
  if (kind === "sbk") return SUPERBIKES_CIRCUITS[i];
  if (kind === "junior") return MOTOJUNIOR_CIRCUITS[i];
  return CIRCUITS[i];
}
export function circuitProfileFor(key, mainRound) {
  const kind = calendarKindOf(key);
  const i = localIndexFor(key, mainRound);
  if (kind === "sbk") return SUPERBIKES_CIRCUIT_PROFILES[i];
  if (kind === "junior") return MOTOJUNIOR_CIRCUIT_PROFILES[i];
  return CIRCUIT_PROFILES[i];
}

/** ¿Hay una "Carrera 1" antes de la carrera principal este fin de semana?
 * Las del calendario de Superbikes siempre; las de MotoJunior solo en
 * sus rondas de dos carreras. */
export function hasRace1Session(key, mainRound) {
  const kind = calendarKindOf(key);
  if (kind === "sbk") return true;
  if (kind === "junior") {
    const idx = MOTOJUNIOR_ROUND_MAP[mainRound];
    return idx != null && (RACES_PER_ROUND_BY_CATEGORY[key] || MOTOJUNIOR_RACES_PER_ROUND)[idx] >= 2;
  }
  return false;
}

/** Foto de fondo del circuito (carpeta /assets/circuits/<ladder>/<n>):
 * Moto3 Junior reutiliza las fotos de los mismos circuitos. */
const JUNIOR_ASSETS = [
  { ladder: "motogp", index: CIRCUITS.findIndex((c) => c.includes("Barcelona-Catalunya")) },
  { ladder: "superbikes", index: SUPERBIKES_CIRCUITS.findIndex((c) => c.includes("Estoril")) },
  { ladder: "motogp", index: CIRCUITS.findIndex((c) => c.includes("Circuito de Jerez")) },
  { ladder: "superbikes", index: SUPERBIKES_CIRCUITS.findIndex((c) => c.includes("Magny-Cours")) },
  { ladder: "motogp", index: CIRCUITS.findIndex((c) => c.includes("Valencia")) },
  { ladder: "motogp", index: CIRCUITS.findIndex((c) => c.includes("MotorLand Aragón")) },
  { ladder: "motogp", index: CIRCUITS.findIndex((c) => c.includes("Misano")) },
];
export function circuitAssetFor(key, mainRound) {
  const kind = calendarKindOf(key);
  const i = localIndexFor(key, mainRound);
  if (kind === "sbk") return { ladder: "superbikes", index: i };
  if (kind === "junior") return JUNIOR_ASSETS[i];
  return { ladder: "motogp", index: i };
}

/** Fecha real de una ronda de su propio calendario (índice local). */
export function dateForCategoryRound(key, localRound, seasonNumber = 1) {
  const kind = calendarKindOf(key);
  if (key === "worldwcr") return dateForSuperbikesRound(WCR_RACE_SBK_ROUNDS[localRound], seasonNumber);
  if (key === "r3cup") return dateForSuperbikesRound(R3_RACE_SBK_ROUNDS[localRound], seasonNumber);
  if (kind === "sbk") return dateForSuperbikesRound(localRound, seasonNumber);
  if (kind === "junior") return dateForMotoJuniorRound(localRound, seasonNumber);
  return dateForRound(localRound, seasonNumber);
}
/** Fecha del fin de semana de carrera de esta semana del calendario principal. */
export function dateForCategoryWeek(key, mainRound, seasonNumber = 1) {
  if (calendarKindOf(key) === "junior" && MOTOJUNIOR_ROUND_MAP[mainRound] != null) {
    return dateForMotoJuniorRound(MOTOJUNIOR_ROUND_MAP[mainRound], seasonNumber);
  }
  return dateForRound(mainRound, seasonNumber);
}
