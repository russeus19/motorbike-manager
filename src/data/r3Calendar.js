/**
 * FIM Yamaha R3 bLU cRU World Cup 2026: corre en 6 de los 12 fines de
 * semana de WorldSBK (Balaton Park, Aragón, Donington, Magny-Cours,
 * Cremona y Estoril), con dos carreras en cada uno. Igual que WorldWCR
 * (data/wcrCalendar.js), se mapea sobre las rondas de WorldSBK.
 *
 * R3_RACE_SBK_ROUNDS son índices de SUPERBIKES_CIRCUITS
 * (data/circuitsSuperbikes.js): 3=Balaton Park, 5=Aragón, 7=Donington,
 * 8=Magny-Cours, 9=Cremona, 10=Estoril.
 */
import { SUPERBIKES_ROUND_MAP, SUPERBIKES_RACE_MAIN_ROUNDS } from "./superbikesCalendar.js";

export const R3_RACE_SBK_ROUNDS = [3, 5, 7, 8, 9, 10];

export const R3_ROUND_MAP = Array.from({ length: 12 }, (_, sbkRound) => {
  const idx = R3_RACE_SBK_ROUNDS.indexOf(sbkRound);
  return idx === -1 ? null : idx;
});

/** ¿Hay ronda de la R3 World Cup esta semana del calendario principal? */
export function isR3CupRaceWeek(mainRound) {
  const sbkRound = SUPERBIKES_ROUND_MAP[mainRound];
  return sbkRound != null && R3_ROUND_MAP[sbkRound] != null;
}

/** Semanas del calendario principal en las que corre. */
export const R3_RACE_MAIN_ROUNDS = SUPERBIKES_RACE_MAIN_ROUNDS.filter((mainRound) => isR3CupRaceWeek(mainRound));

/** Rondas que le quedan después de la de esta semana. */
export function r3RoundsLeftInSeason(mainRound) {
  const idx = R3_RACE_MAIN_ROUNDS.indexOf(mainRound);
  if (idx !== -1) return R3_RACE_MAIN_ROUNDS.length - idx - 1;
  return R3_RACE_MAIN_ROUNDS.filter((r) => r > mainRound).length;
}
