import { EVAL_LABELS } from "../data/evaluationLabels.js";
import { bikeAvg } from "./bikeDevelopment.js";
import { evolveRiderPrestigeForSeason } from "./prestige.js";
import { clamp } from "./random.js";
import { overallRating, teammatePointsOf } from "./riders.js";
import { teamDisplayName } from "./teamNaming.js";

/** La clasificación arranca con una fila a cero para cada titular: quien
 * no llegó a correr (lesionado todo el año, fichado sin debutar) no ha
 * hecho esa temporada (solo si la partida ya cuenta las carreras: si
 * alguna fila las tiene). */
function racedInStandings(standingsForCategory, riderId) {
  const row = standingsForCategory?.[riderId];
  if (!row) return false;
  const tracked = Object.values(standingsForCategory).some((x) => Number.isFinite(x?.starts));
  return !tracked || (row.starts || 0) > 0 || (row.points || 0) > 0;
}

/** Standalone version of the ranking buildHistoryEntryIfRaced does
 * internally, usable for a single rider against any standings object —
 * needed when a rider's season has to be recorded against a DIFFERENT
 * category's standings than the one their current team races in (see
 * utils/marketNegotiations.js's applyConfirmedNegotiations, for a
 * player signing that promotes/relegates someone directly). Returns
 * null if the rider has no entry in that standings object (never
 * raced there this season). */
export function buildSeasonHistoryEntry(riderId, teamName, standingsForCategory, categoryKey, seasonNum) {
  if (!racedInStandings(standingsForCategory, riderId)) return null;
  const sorted = Object.entries(standingsForCategory).sort((a, b) => b[1].points - a[1].points);
  const pos = sorted.findIndex(([id]) => id === riderId) + 1;
  if (!pos) return null;
  const points = standingsForCategory[riderId]?.points ?? 0;
  const badge = pos === 1 ? "campeon" : pos === 2 ? "subcampeon" : pos === 3 ? "tercero" : null;
  const log = standingsForCategory[riderId]?.log;
  return { season: seasonNum, category: categoryKey, position: pos, teamName, points, badge, ...(log ? { log } : {}) };
}

/* Builds this season's history entry for a single rider, if they actually
   have a standings entry (i.e. they raced at least once this season under
   this category/team). Shared by both titular riders and substitutes below
   so the exact same rules apply to either — no duplicated logic. */
function buildHistoryEntryIfRaced(rider, teamName, standingsForCategory, posById, categoryKey, seasonNum) {
  const { _racedForTeamName, _pendingHistoryEntry, ...cleanRider } = rider;
  // A cross-category signing (e.g. a player promoting a Moto2 rider
  // straight into their MotoGP team) already had its entry computed
  // against the rider's ORIGINAL category's standings at the moment the
  // negotiation was applied — this category's own standings would never
  // contain them (they never raced a round here), so the normal lookup
  // below could never find them on its own.
  if (_pendingHistoryEntry) {
    return { ...cleanRider, history: [...(cleanRider.history || []), _pendingHistoryEntry] };
  }
  const pos = posById[cleanRider.id];
  if (!pos) return cleanRider;
  if (!racedInStandings(standingsForCategory, cleanRider.id)) return cleanRider;
  const points = standingsForCategory[cleanRider.id]?.points ?? 0;
  const badge = pos === 1 ? "campeon" : pos === 2 ? "subcampeon" : pos === 3 ? "tercero" : null;
  // Resultado de cada carrera del año (utils/raceLog.js)
  const log = standingsForCategory[cleanRider.id]?.log;
  const entry = { season: seasonNum, category: categoryKey, position: pos, teamName: _racedForTeamName || teamName, points, badge, ...(log ? { log } : {}) };
  return { ...cleanRider, history: [...(cleanRider.history || []), entry] };
}

/* Every rider who raced at least one Grand Prix this season under this
   category — titular or substitute — gets a history entry for it. A
   substitute's points and final standing already belong to them (not to
   the rider they replaced), so they must be recorded exactly the same
   way a titular rider is. This runs once per category, so a rider who
   competed in two categories in the same season (e.g. substituting in
   both) naturally ends up with two separate entries — one per call —
   never overwriting each other. */
export function recordSeasonHistory(teams, standingsForCategory, categoryKey, seasonNum) {
  const sorted = Object.entries(standingsForCategory).sort((a, b) => b[1].points - a[1].points);
  const posById = {};
  sorted.forEach(([id], i) => { posById[id] = i + 1; });
  const totalRiders = sorted.length;
  return teams.map((t) => {
    const riders = t.riders.map((r) => {
      const withHistory = buildHistoryEntryIfRaced(r, teamDisplayName(t), standingsForCategory, posById, categoryKey, seasonNum);
      const lastEntry = withHistory.history?.[withHistory.history.length - 1];
      // A cross-category signing already has its real season captured in
      // _pendingHistoryEntry (built against their ORIGINAL category's
      // standings) — use that season's actual result for the prestige
      // evolution too, instead of this category's standings, which
      // would never contain them and would otherwise read as "didn't
      // race at all this season".
      const usingPending = !!r._pendingHistoryEntry;
      // Solo cuenta si de verdad corrió aquí este año (la entrada recién apuntada)
      const racedHere = usingPending || (lastEntry?.season === seasonNum && lastEntry?.category === categoryKey);
      const pos = usingPending ? r._pendingHistoryEntry.position : racedHere ? posById[r.id] : undefined;
      const teammatePoints = teammatePointsOf(t.riders, r.id, standingsForCategory) ?? undefined;
      const prestige = evolveRiderPrestigeForSeason(withHistory, {
        position: pos, totalRiders, points: usingPending ? r._pendingHistoryEntry.points : (standingsForCategory[r.id]?.points ?? 0),
        teammatePoints: usingPending ? null : teammatePoints, badge: pos ? lastEntry?.badge : null,
        crashes: r.crashesThisSeason || 0, categoryKey, racedThisCategory: usingPending ? true : !!pos,
      });
      return { ...withHistory, prestige };
    });
    const substitutes = {};
    Object.entries(t.substitutes || {}).forEach(([ownerId, sub]) => {
      substitutes[ownerId] = buildHistoryEntryIfRaced(sub, teamDisplayName(t), standingsForCategory, posById, categoryKey, seasonNum);
    });
    // Bug fixed (feature): a MotoGP factory team's own test rider (see
    // utils/testRiders.js) never got a season history entry at all —
    // titulares and substitutes both went through
    // buildHistoryEntryIfRaced above, but that function only ever adds
    // an entry when the rider actually shows up in this category's
    // standings (i.e. they raced), which is exactly backwards for a
    // probador: being one is itself the thing worth recording, whether
    // or not they ever had to step in for an injury. `role: "probador"`
    // marks every one of their entries this way, every season, whether
    // or not `position`/`points` end up meaningful this time —
    // position/points only get set when they genuinely raced (via
    // buildHistoryEntryIfRaced's own logic, since a probador who never
    // subbed in has no standings entry to read from at all), so the
    // display layer can tell "fue probador, no llegó a correr" apart
    // from "fue probador, y corrió N carreras" using the exact same
    // entry shape.
    let testRider = t.testRider;
    if (testRider) {
      const raced = !!posById[testRider.id];
      const entry = {
        season: seasonNum, category: categoryKey, teamName: teamDisplayName(t), role: "probador",
        position: raced ? posById[testRider.id] : null,
        points: raced ? (standingsForCategory[testRider.id]?.points ?? 0) : 0,
        races: raced ? (testRider.seasonRaceStarts || 0) : 0,
        badge: null,
        ...(raced && standingsForCategory[testRider.id]?.log ? { log: standingsForCategory[testRider.id].log } : {}),
      };
      testRider = { ...testRider, history: [...(testRider.history || []), entry], seasonRaceStarts: 0 };
    }
    return { ...t, riders, substitutes, testRider };
  });
}

/* A free agent can rack up a real result this season and still be back
   in the pool by the time recordSeasonHistory runs for each category —
   the most common case is a substitute stint that ended mid-season
   (injury recovered, or the original rider's ban lifted), which sends
   them straight back to the pool well before the season wraps up. At
   that point they're on no team's roster in any category, so the
   normal per-team history pass never reaches them, and a real result
   sitting unused in that category's standings would otherwise be lost
   entirely. This checks every category's standings for every pool
   member and adds an entry for each one where they actually raced —
   so someone who filled in across two different categories the same
   year ends up with both results recorded, never just one. */
export function applyPoolHistory(pool, standingsByCategory, seasonNum) {
  return pool.map((rider) => {
    let next = rider;
    Object.entries(standingsByCategory).forEach(([categoryKey, standingsForCategory]) => {
      if (!racedInStandings(standingsForCategory, rider.id)) return;
      const sorted = Object.entries(standingsForCategory).sort((a, b) => b[1].points - a[1].points);
      const pos = sorted.findIndex(([id]) => id === rider.id) + 1;
      const points = standingsForCategory[rider.id].points ?? 0;
      const teamName = standingsForCategory[rider.id].teamName || "Agente libre";
      const badge = pos === 1 ? "campeon" : pos === 2 ? "subcampeon" : pos === 3 ? "tercero" : null;
      const log = standingsForCategory[rider.id].log;
      const entry = { season: seasonNum, category: categoryKey, position: pos, teamName, points, badge, ...(log ? { log } : {}) };
      // Never double-record the same season+category if this rider was
      // somehow already captured elsewhere (e.g. finalizePlayerDepartureHistory
      // already ran for them this exact transition).
      const alreadyHas = (next.history || []).some((h) => h.season === seasonNum && h.category === categoryKey);
      if (alreadyHas) return;
      next = { ...next, history: [...(next.history || []), entry] };
    });
    return next;
  });
}


export function teamExpectationTier(team) {
  const avg = bikeAvg(team.bike);
  const topTier = team.tier === "Fábrica" || team.tier === "Puntero";
  if (topTier && avg >= 78) return "title";
  if (topTier || avg >= 62) return "midfield";
  return "backmarker";
}


export function evaluateRiderSeason(rider, points, teammatePoints, tier, crashes) {
  let score = 2; // start at "Aceptable"
  if (tier === "title") {
    if (points > 200) score += 2;
    else if (points > 120) score += 1;
    else if (points < 60) score -= 1;
    else if (points < 25) score -= 2;
  } else if (tier === "midfield") {
    if (points > 130) score += 2;
    else if (points > 70) score += 1;
    else if (points < 20) score -= 1;
  } else {
    if (points > 60) score += 2;
    else if (points > 20) score += 1;
    else if (points < 5) score -= 1;
  }
  if (points > teammatePoints * 1.4) score += 1;
  else if (points < teammatePoints * 0.55) score -= 1;
  if (crashes >= 6) score -= 1;
  if (crashes >= 10) score -= 1;
  return EVAL_LABELS[clamp(score, 0, 4)];
}

/* Retirement is never a hard cutoff — from 35 onward each rider rolls a
   probability that climbs with age and is shaped by their career: a
   still-competitive, in-demand rider can race on to 40-42 as a genuine
   exception (Rossi, Biaggi, Checa, Bautista); an ageing rider adrift
   without a seat, out of form, or fresh off a bad injury is far more
   likely to call it a day. Nobody races at the top level at 44-45. */


export function retirementChance(rider, ctx = {}) {
  const age = rider.age;
  // Empieza a los 33 (antes a los 35): con el declive desde los 31, la
  // mitad de la parrilla se retiraba hacia los 39-40 y en partidas largas
  // seguía en MotoGP la generación de 2026 con 37-40 años. En la realidad
  // se retiran entre los 33 y los 37.
  if (age < RETIREMENT_START_AGE) return 0;
  let chance = 0.03 + (age - RETIREMENT_START_AGE) * 0.055;
  // Desde los 37 la curva se empina: un piloto del montón ya no llega a
  // los 40, y a los 42 no queda prácticamente nadie
  if (age >= 37) chance += (age - 36) * 0.075;

  // Factors that push a rider toward retirement
  if (ctx.lostSeat) chance += 0.05;
  chance += clamp((rider.seasonsUnsigned || 0) * 0.06, 0, 0.3);
  if (ctx.seasonRating === "Mala") chance += 0.05;
  if (ctx.seasonRating === "Desastrosa") chance += 0.09;
  if (overallRating(rider) < 65) chance += 0.06;
  if (ctx.recentSevereInjury) chance += 0.12;

  // Factors that keep a rider on the grid. Pesan cada vez menos con la
  // edad: a los 36 un piloto que gana sigue sin dudarlo; a los 41 ni las
  // victorias le convencen (antes una estrella tenía más de un 50% de
  // opciones de seguir corriendo con 44).
  let keep = 0;
  if (ctx.seasonRating === "Excelente") keep += 0.12;
  else if (ctx.seasonRating === "Buena") keep += 0.07;
  if (ctx.isOfficial) keep += 0.05;
  if ((ctx.wins || 0) >= 1) keep += 0.06;
  if ((ctx.podiums || 0) >= 2) keep += 0.03;
  if (rider.morale >= 70) keep += 0.04;
  chance -= keep * clamp(1 - (age - 36) * 0.16, 0.2, 1);

  return clamp(chance, 0.01, age >= 41 ? 0.99 : 0.85);
}
export const RETIREMENT_START_AGE = 33;


/* Número 0-1 fijo para cada piloto y temporada: la decisión de retirarse
   es una sola por año, la misma a mitad de temporada (cuando decide si
   escucha ofertas) que al acabarla. */
function retirementRoll(rider, seasonNumber) {
  let h = 2166136261;
  const str = `${rider.id}|retiro|${seasonNumber}`;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/* Un veterano que ya tiene decidido dejarlo a final de año no renueva ni
   ficha por nadie durante la temporada. Sin esto, los acuerdos cerrados
   durante el año (que nunca se rompen) le libraban de retirarse: bastaba
   con que su equipo le renovase cada verano para verle correr con 44. */
export function plansToRetire(rider, seasonNumber, fromAge = 37) {
  if (rider?.retiring) return true; // ya lo ha anunciado
  const age = (rider?.age ?? 0) + 1; // la edad con la que correría el año que viene
  if (age < fromAge) return false;
  return retirementRoll(rider, seasonNumber) < retirementChance({ ...rider, age }, {});
}


export function shouldRetire(rider, ctx = {}) {
  if (rider.age < RETIREMENT_START_AGE) return false;
  const roll = rider.age >= 37 && ctx.seasonNumber != null ? retirementRoll(rider, ctx.seasonNumber) : Math.random();
  return roll < retirementChance(rider, ctx);
}

/* Whether an AI team renews an out-of-contract rider: young, high-upside
   riders survive poor seasons; ageing, low-upside, expensive riders don't
   survive good ones. */

