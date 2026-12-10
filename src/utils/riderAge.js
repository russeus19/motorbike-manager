import { seasonYear } from "../data/circuits.js";
import { realBirthYearOf } from "../data/riderBirthYears.js";
import { isRegenRider } from "./riders.js";

/* La edad de un piloto ya no se va sumando: sale de su año de nacimiento
 * (edad = año de la temporada − año de nacimiento). Los reales lo toman de
 * data/riderBirthYears.js y los generados por el juego lo fijan la primera
 * vez que se ven (año de la temporada − la edad con la que nacieron). Así
 * ningún cambio de equipo, cesión, ascenso o partida cargada puede
 * quitarle o darle años a nadie. */

function syncRider(r, year) {
  if (!r || typeof r !== "object" || !Number.isFinite(r.age)) return r;
  const real = isRegenRider(r) ? null : realBirthYearOf(r.name);
  const born = real ?? (Number.isFinite(r.born) ? r.born : year - r.age);
  const age = year - born;
  return r.born === born && r.age === age ? r : { ...r, born, age };
}

function syncList(list, year) {
  if (!Array.isArray(list)) return list;
  let changed = false;
  const out = list.map((r) => { const n = syncRider(r, year); if (n !== r) changed = true; return n; });
  return changed ? out : list;
}

function syncTeam(t, year) {
  if (!t) return t;
  const riders = syncList(t.riders, year);
  const testRider = t.testRider ? syncRider(t.testRider, year) : t.testRider;
  let substitutes = t.substitutes;
  if (substitutes && typeof substitutes === "object") {
    let changed = false;
    const next = {};
    Object.entries(substitutes).forEach(([k, v]) => { next[k] = syncRider(v, year); if (next[k] !== v) changed = true; });
    if (changed) substitutes = next;
  }
  return riders === t.riders && testRider === t.testRider && substitutes === t.substitutes ? t : { ...t, riders, testRider, substitutes };
}

/** Pone la edad de todos los pilotos de la partida de acuerdo con su año
 * de nacimiento. Devuelve el mismo objeto si no hay nada que cambiar. */
export function syncRiderAges(g) {
  if (!g?.playerTeam) return g;
  const year = seasonYear(g.seasonNumber ?? 1);
  const playerTeam = syncTeam(g.playerTeam, year);
  const rivals = (g.rivalTeams || []).map((t) => syncTeam(t, year));
  const rivalTeams = rivals.some((t, i) => t !== g.rivalTeams[i]) ? rivals : g.rivalTeams;
  let otherCategories = g.otherCategories;
  if (otherCategories) {
    let changed = false;
    const next = {};
    Object.entries(otherCategories).forEach(([k, c]) => {
      const teams = (c?.teams || []).map((t) => syncTeam(t, year));
      if (teams.some((t, i) => t !== c.teams[i])) { changed = true; next[k] = { ...c, teams }; } else next[k] = c;
    });
    if (changed) otherCategories = next;
  }
  const freeAgents = syncList(g.freeAgents, year);
  if (playerTeam === g.playerTeam && rivalTeams === g.rivalTeams && otherCategories === g.otherCategories && freeAgents === g.freeAgents) return g;
  return { ...g, playerTeam, rivalTeams, otherCategories, freeAgents };
}
