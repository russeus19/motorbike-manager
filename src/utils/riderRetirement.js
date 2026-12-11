import { raceMainRoundsFor } from "../data/categoryCalendar.js";
import { plansToRetire, RETIREMENT_START_AGE } from "./seasonHistory.js";

/* Retirada de los pilotos del jugador.

   Los de los demás equipos lo deciden en el mercado de fin de temporada.
   Los tuyos no pasaban por ahí: mientras les renovases seguían corriendo
   con la edad que fuera. Ahora, a mitad de temporada, el que lo ha
   decidido te lo comunica (rider.retiring): ya no renueva, su plaza cuenta
   como libre para el año que viene y al acabar la temporada cuelga el
   casco, tenga o no contrato. */

/** ¿Ha decidido este piloto tuyo dejarlo a final de temporada? Hasta los
 * 36 cumple el contrato que tenga firmado; a partir de ahí, ni eso. */
export function ownRiderPlansToRetire(rider, seasonNumber) {
  if (!rider) return false;
  if (rider.retiring) return true;
  const nextAge = (rider.age ?? 0) + 1;
  if (nextAge < RETIREMENT_START_AGE) return false;
  if (nextAge < 37 && (rider.contractYears ?? 0) > 1) return false;
  return plansToRetire(rider, seasonNumber, RETIREMENT_START_AGE);
}

/** Primera ronda (semana del calendario principal) en la que se anuncian
 * las retiradas: el ecuador del calendario de la categoría. */
export function retirementNoticeRound(categoryKey) {
  const rounds = raceMainRoundsFor(categoryKey);
  return rounds[Math.floor(rounds.length / 2)] ?? 0;
}

/**
 * Tras cada GP: los pilotos del jugador (y su probador) que han decidido
 * retirarse lo anuncian a partir del ecuador de la temporada. Devuelve la
 * partida con ellos marcados y `retireNotes` ([{ rider, isTestRider }])
 * para las notificaciones.
 */
export function retirementNoticesAfterGp(g) {
  const team = g?.playerTeam;
  if (!team || !Array.isArray(team.riders)) return g;
  if ((g.round ?? 0) < retirementNoticeRound(g.category)) return g;
  const retireNotes = [];
  // Quien ya ha firmado algo esta temporada (una renovación, un fichaje
  // por otro equipo) lo cumple
  const committed = new Set((g.marketNegotiations || [])
    .filter((n) => ["confirmed", "applied"].includes(n.status) && (n.createdSeason ?? g.seasonNumber) === g.seasonNumber)
    .map((n) => n.riderId));
  const mark = (r, isTestRider) => {
    if (!r || r.retiring || committed.has(r.id) || r.releasedAtSeasonEnd || !ownRiderPlansToRetire(r, g.seasonNumber)) return r;
    retireNotes.push({ rider: r, isTestRider });
    return { ...r, retiring: true };
  };
  const riders = team.riders.map((r) => mark(r, false));
  const testRider = team.testRider ? mark(team.testRider, true) : team.testRider;
  if (!retireNotes.length) return g;
  return { ...g, playerTeam: { ...team, riders, testRider }, retireNotes };
}
