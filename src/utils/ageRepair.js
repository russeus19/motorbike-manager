import { CATEGORY_DATA } from "../data/categories.js";
import { seedLegendFreeAgents } from "./riderGeneration.js";

/* Reparación de partidas guardadas (una sola vez): hasta el arreglo de
 * riderEvolution.evolveRoster, cada fichaje cerrado durante la temporada
 * le quitaba un año al piloto al cambiar de temporada. Para los pilotos
 * reales (los que vienen en los datos del juego) la edad correcta es la
 * de los datos más las temporadas que llevan en la partida, contando
 * desde su primera temporada registrada en el historial. Solo se sube la
 * edad (nunca se baja) y a los regens no se les toca. */
let baseAges = null;
function baseAgeByName() {
  if (baseAges) return baseAges;
  baseAges = new Map();
  Object.values(CATEGORY_DATA).forEach((c) => (c.teams || []).forEach((t) => (t.riders || []).forEach((r) => {
    if (Number.isFinite(r.age) && !baseAges.has(r.name)) baseAges.set(r.name, r.age);
  })));
  seedLegendFreeAgents().forEach((r) => {
    if (Number.isFinite(r.age) && !baseAges.has(r.name)) baseAges.set(r.name, r.age);
  });
  return baseAges;
}

function fixRider(r, seasonNumber) {
  if (!r || !Number.isFinite(r.age)) return r;
  const base = baseAgeByName().get(r.name);
  const seasons = (r.history || []).map((h) => h.season).filter(Number.isFinite);
  if (base == null || !seasons.length) return r;
  const expected = base + (seasonNumber - Math.min(...seasons));
  return r.age < expected ? { ...r, age: expected } : r;
}

const fixTeam = (t, s) => (t ? {
  ...t,
  riders: (t.riders || []).map((r) => fixRider(r, s)),
  testRider: t.testRider ? fixRider(t.testRider, s) : t.testRider,
  ...(t.substitutes ? { substitutes: Object.fromEntries(Object.entries(t.substitutes).map(([k, v]) => [k, fixRider(v, s)])) } : {}),
} : t);

export function repairLostRiderAges(g) {
  if (!g || g.ridersAgeRepairV1) return g;
  const s = g.seasonNumber ?? 1;
  return {
    ...g,
    ridersAgeRepairV1: true,
    playerTeam: fixTeam(g.playerTeam, s),
    rivalTeams: (g.rivalTeams || []).map((t) => fixTeam(t, s)),
    otherCategories: Object.fromEntries(Object.entries(g.otherCategories || {}).map(([k, c]) => [k, { ...c, teams: (c.teams || []).map((t) => fixTeam(t, s)) }])),
    freeAgents: (g.freeAgents || []).map((r) => fixRider(r, s)),
  };
}
