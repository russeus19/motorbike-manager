/**
 * FIM MotoJunior — calendario real 2026 de Moto3 Junior: 7 rondas y 12
 * carreras (dos por fin de semana salvo Estoril y Magny-Cours, que solo
 * tienen una).
 *
 * Igual que WorldSBK, corre sobre las 22 semanas del calendario principal
 * y solo "tiene carrera" en algunas de ellas: cada ronda se coloca en la
 * semana del calendario principal más cercana a su fecha real. Las fechas
 * que se muestran son las suyas propias (no las del GP de MotoGP de esa
 * semana).
 *
 * Los perfiles de circuito se reutilizan: Barcelona, Jerez, Valencia,
 * Aragón y Misano de data/circuits.js; Estoril y Magny-Cours de
 * data/circuitsSuperbikesOnly.js. Los nombres coinciden con los que ya
 * usa el juego para que el trazado 2D, las fotos y demás se encuentren
 * solos.
 */
import { CIRCUITS, CIRCUIT_PROFILES } from "./circuits.js";
import { SUPERBIKES_ONLY_PROFILES } from "./circuitsSuperbikesOnly.js";

const mainIdx = (needle) => {
  const i = CIRCUITS.findIndex((c) => c.includes(needle));
  if (i === -1) throw new Error(`motoJuniorCalendar.js: no se encontró "${needle}" en data/circuits.js`);
  return i;
};

export const MOTOJUNIOR_CIRCUITS = [
  "Gran Premio de Cataluña — Circuit de Barcelona-Catalunya",
  "Ronda de Portugal — Circuito Estoril",
  "Gran Premio de España — Circuito de Jerez",
  "Ronda de Francia — Circuit de Nevers Magny-Cours",
  "Gran Premio de la Comunitat Valenciana — Valencia",
  "Gran Premio de Aragón — MotorLand Aragón",
  "Gran Premio de San Marino — Misano",
];

export const MOTOJUNIOR_CIRCUIT_PROFILES = [
  CIRCUIT_PROFILES[mainIdx("Barcelona-Catalunya")],
  SUPERBIKES_ONLY_PROFILES.estoril,
  CIRCUIT_PROFILES[mainIdx("Circuito de Jerez")],
  SUPERBIKES_ONLY_PROFILES.magnycours,
  CIRCUIT_PROFILES[mainIdx("Valencia")],
  CIRCUIT_PROFILES[mainIdx("MotorLand Aragón")],
  CIRCUIT_PROFILES[mainIdx("Misano")],
];

/** Carreras de cada ronda (2026: Estoril y Magny-Cours con una sola). */
export const MOTOJUNIOR_RACES_PER_ROUND = [2, 1, 2, 1, 2, 2, 2];
/** Moto2 ECh 2026: 11 carreras, dobles en Cataluña, Estoril, Magny-Cours
 * y Aragón. */
export const MOTO2ECH_RACES_PER_ROUND = [2, 2, 1, 2, 1, 2, 1];
/** Moto4 European Cup 2026: 11 carreras, dobles en Estoril, Jerez,
 * Magny-Cours y Valencia. */
export const MOTO4EC_RACES_PER_ROUND = [1, 2, 2, 2, 2, 1, 1];
/** Stock ECh 2026: una carrera por ronda (7). */
export const STOCKECH_RACES_PER_ROUND = [1, 1, 1, 1, 1, 1, 1];
export const RACES_PER_ROUND_BY_CATEGORY = { moto3junior: MOTOJUNIOR_RACES_PER_ROUND, moto2ech: MOTO2ECH_RACES_PER_ROUND, moto4ec: MOTO4EC_RACES_PER_ROUND, stockech: STOCKECH_RACES_PER_ROUND };

/** Domingo real de cada ronda en 2026 (mes 1-12). */
export const MOTOJUNIOR_DATES = [
  { month: 5, day: 24 },
  { month: 6, day: 14 },
  { month: 7, day: 5 },
  { month: 7, day: 26 },
  { month: 9, day: 6 },
  { month: 9, day: 27 },
  { month: 10, day: 18 },
];

/** Semana del calendario principal (0-21) en la que se corre cada ronda. */
export const MOTOJUNIOR_RACE_MAIN_ROUNDS = [5, 8, 10, 11, 12, 14, 16];

export const MOTOJUNIOR_ROUND_MAP = Array.from({ length: 22 }, (_, mainRound) => {
  const idx = MOTOJUNIOR_RACE_MAIN_ROUNDS.indexOf(mainRound);
  return idx === -1 ? null : idx;
});

export function isMotoJuniorRaceWeek(mainRound) {
  return MOTOJUNIOR_ROUND_MAP[mainRound] != null;
}

export function dateForMotoJuniorRound(roundIndex, seasonNumber = 1) {
  const d = MOTOJUNIOR_DATES[roundIndex] || MOTOJUNIOR_DATES[MOTOJUNIOR_DATES.length - 1];
  return new Date(2026 + (seasonNumber - 1), d.month - 1, d.day);
}

/** Rondas que le quedan a la temporada contando la de esta semana. */
export function motoJuniorRoundsLeft(mainRound) {
  const idx = MOTOJUNIOR_ROUND_MAP[mainRound];
  if (idx != null) return MOTOJUNIOR_RACE_MAIN_ROUNDS.length - idx - 1;
  return MOTOJUNIOR_RACE_MAIN_ROUNDS.filter((r) => r > mainRound).length;
}
