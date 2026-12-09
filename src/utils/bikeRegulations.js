import { BIKE_AREA_KEYS, BIKE_LABELS } from "../data/bikeAreas.js";
import { raceMainRoundsFor } from "../data/categoryCalendar.js";
import { clamp } from "./random.js";
import { staffLevelOf } from "./staff.js";
import { tx } from "../i18n/index.js";
import { concessionRulesFor } from "./motogpConcessions.js";

/* ======================================================================
   REGLAMENTO TÉCNICO POR CATEGORÍA
   ======================================================================
   Qué se puede desarrollar en cada campeonato, como en la realidad:

   - MotoGP: prototipos. El motor queda congelado durante la temporada
     (se investiga el del año que viene) y la aerodinámica solo admite una
     actualización al año. Una marca con concesiones queda libre de ambas.
   - Moto2 (y su Europeo): motor Triumph y electrónica únicos para todos;
     solo se trabaja el chasis, la aerodinámica y los frenos.
   - Moto3 (y JuniorGP): motor congelado en temporada y centralita única.
   - WorldSBK, WorldSSP, WorldSPB y Stock: motos de calle homologadas. Se
     desarrollan poco (la mitad) y, en los tres mundiales, el equilibrado
     de prestaciones ajusta el motor de cada marca a lo largo del año.
   - Copas monomarca (Moto4 EC, R3 Cup, WorldWCR): la misma moto para
     todos y sin desarrollo. La diferencia es la puesta a punto, que sale
     del personal técnico y la fábrica de cada equipo (±2 puntos). */
export const BIKE_REGULATIONS = {
  motogp: { frozenInSeason: ["motor"], aeroUpdatesPerSeason: 1 },
  moto2: { spec: ["motor", "electronica"] },
  moto2ech: { spec: ["motor", "electronica"] },
  moto3: { frozenInSeason: ["motor"], spec: ["electronica"] },
  moto3junior: { frozenInSeason: ["motor"], spec: ["electronica"] },
  superbikes: { production: true, gainMult: 0.5, bop: true },
  supersport: { production: true, gainMult: 0.5, bop: true },
  sportbike: { production: true, gainMult: 0.5, bop: true },
  stockech: { production: true, gainMult: 0.5 },
  moto4ec: { singleMake: true },
  r3cup: { singleMake: true },
  worldwcr: { singleMake: true },
};

export function regulationsFor(categoryKey) {
  return BIKE_REGULATIONS[categoryKey] || {};
}

export function teamCategoryKey(team) {
  if (team?.categoryKey) return team.categoryKey;
  const m = /^([a-z0-9]+)-team-/.exec(team?.id || "");
  return m ? m[1] : null;
}

const hasConcessions = (team) => (team?.concessions?.seasonsLeft ?? 0) > 0;

/** Áreas que nadie desarrolla en esa categoría (piezas únicas). */
export function specAreas(categoryKey) {
  const r = regulationsFor(categoryKey);
  return r.singleMake ? [...BIKE_AREA_KEYS] : (r.spec || []);
}

/** Por qué el reglamento no deja empezar ese proyecto, o null si se puede. */
export function projectBlockReason(team, area, kind, categoryKey = teamCategoryKey(team)) {
  const r = regulationsFor(categoryKey);
  if (r.singleMake) return tx("Copa monomarca: todos llevan la misma moto");
  if ((r.spec || []).includes(area)) {
    if (area === "motor") return tx("Motor único para toda la parrilla");
    if (area === "electronica") return tx("Electrónica única para toda la parrilla");
    return tx("Pieza única para toda la parrilla");
  }
  if (kind !== "dev" || hasConcessions(team)) return null;
  // Concesiones de MotoGP (utils/motogpConcessions.js): en el rango D el
  // motor no se congela y hay dos actualizaciones aerodinámicas
  const conc = categoryKey === "motogp" ? concessionRulesFor(team, categoryKey) : null;
  if ((r.frozenInSeason || []).includes(area) && !conc?.freeEngine) return tx("Motor congelado durante la temporada: investiga el del año que viene");
  const aeroLimit = conc?.aeroUpdates ?? r.aeroUpdatesPerSeason;
  if (area === "aero" && aeroLimit != null) {
    const used = (team.aeroUpdatesUsed || 0)
      + (team.activeProjects || []).filter((p) => p.area === "aero" && p.kind === "dev").length
      + (team.pendingPackages || []).filter((p) => p.area === "aero").length;
    if (used >= aeroLimit) return aeroLimit > 1 ? tx("Ya habéis usado las {0} actualizaciones aerodinámicas de este año", aeroLimit) : tx("Ya habéis usado la actualización aerodinámica de este año");
  }
  return null;
}

/** Cuánto rinde un proyecto según el reglamento (motos de calle: la mitad). */
export function projectGainMult(team) {
  return regulationsFor(teamCategoryKey(team)).gainMult ?? 1;
}

/** Cuánto cambia la moto de un año a otro (monomarca: nada). */
export function rolloverScale(categoryKey) {
  const r = regulationsFor(categoryKey);
  if (r.singleMake) return 0;
  return r.production ? 0.5 : 1;
}

/** Puesta a punto de una copa monomarca: -2…+2 según personal y fábrica. */
export function setupBonus(team) {
  const staff = Array.isArray(team?.staffMembers) && team.staffMembers.length ? staffLevelOf(team) : (team?.staff?.level ?? 40);
  const factory = team?.factory?.level ?? 40;
  return clamp(Math.round(((staff + factory) / 2 - 50) / 10), -2, 2);
}

/**
 * Iguala las piezas únicas de una categoría: todos con el valor medio de
 * la parrilla (en las monomarca, toda la moto, más su puesta a punto). Se
 * aplica al crear la partida, al cargarla y en cada cambio de temporada.
 */
export function equalizeRegulatedBikes(teams, categoryKey, referenceTeams = null) {
  const areas = specAreas(categoryKey);
  if (!areas.length || !teams?.length) return teams;
  const single = regulationsFor(categoryKey).singleMake;
  // Con equipos de referencia (los datos de partida de la categoría), la
  // pieza única vuelve siempre a su nivel de origen: no deriva con los años
  const ref = (referenceTeams || []).filter((t) => t.bike);
  const withBike = ref.length ? ref : teams.filter((t) => t.bike);
  if (!withBike.length) return teams;
  const mean = {};
  areas.forEach((k) => { mean[k] = Math.round(withBike.reduce((s, t) => s + (t.bike[k] ?? 60), 0) / withBike.length); });
  return teams.map((t) => {
    if (!t.bike) return t;
    const bonus = single ? setupBonus(t) : 0;
    const bike = { ...t.bike };
    const techBase = t.techBase ? { ...t.techBase } : null;
    areas.forEach((k) => {
      bike[k] = clamp(mean[k] + bonus, 1, 99);
      if (techBase) techBase[k] = clamp(mean[k], 0, 99);
    });
    return { ...t, bike, ...(techBase ? { techBase } : {}) };
  });
}

/* ======================================================================
   EQUILIBRADO DE PRESTACIONES (WorldSBK, WorldSSP, WorldSPB)
   ======================================================================
   Como en el Mundial real, tras el primer cuarto, la mitad y los tres
   cuartos del calendario se revisa el rendimiento de cada marca (la media
   de puntos de sus dos mejores pilotos) y se ajusta su motor: a la que
   domina se le recorta (límite de revoluciones) y a la que va muy por
   detrás se le da margen. Se acumula durante el año (como mucho ±4) y se
   deshace con la moto nueva de cada invierno (rolloverBike). */
const BOP_MAX = 4;

function bopCheckpoints(categoryKey) {
  const n = raceMainRoundsFor(categoryKey).length;
  if (n < 4) return [];
  return [...new Set([Math.round(n / 4), Math.round(n / 2), Math.round((3 * n) / 4)])].filter((x) => x > 0 && x < n);
}

/** Ajuste de cada marca según su rendimiento frente a la media. */
export function balanceOfPerformance(teams, riderStandings) {
  const byBrand = {};
  teams.forEach((t) => {
    if (!t.manufacturer) return;
    const pts = (t.riders || []).map((r) => riderStandings?.[r.id]?.points ?? 0);
    (byBrand[t.manufacturer] ||= []).push(...pts);
  });
  const brands = Object.keys(byBrand);
  if (brands.length < 2) return {};
  const score = {};
  brands.forEach((b) => {
    const top = byBrand[b].sort((x, y) => y - x).slice(0, 2);
    score[b] = top.reduce((s, x) => s + x, 0) / Math.max(1, top.length);
  });
  const mean = brands.reduce((s, b) => s + score[b], 0) / brands.length;
  if (mean <= 0) return {};
  const delta = {};
  brands.forEach((b) => {
    const ratio = score[b] / mean;
    const d = ratio >= 1.5 ? -2 : ratio >= 1.2 ? -1 : ratio <= 0.5 ? 2 : ratio <= 0.8 ? 1 : 0;
    if (d) delta[b] = d;
  });
  return delta;
}

function applyBopToTeams(teams, delta) {
  return teams.map((t) => {
    const d = delta[t.manufacturer];
    if (!d || !t.bike) return t;
    const current = t.bopMotor || 0;
    const next = clamp(current + d, -BOP_MAX, BOP_MAX);
    const step = next - current;
    if (!step) return t;
    return { ...t, bopMotor: next, bike: { ...t.bike, motor: clamp((t.bike.motor ?? 60) + step, 1, 99) } };
  });
}

function bopText(delta, roundsDone) {
  const parts = Object.entries(delta).map(([brand, d]) => (d < 0 ? tx("{0} pierde {1}", brand, -d) : tx("{0} gana {1}", brand, d)));
  return tx("Equilibrado de prestaciones tras {0} rondas: {1} de motor.", roundsDone, parts.join(", "));
}

/**
 * Tras cada GP (g.round es el GP recién corrido): en los mundiales de
 * motos de calle, si se ha cruzado un punto de revisión, se aplica el
 * equilibrado. Devuelve la partida y, para avisar, `bopNotes`.
 */
export function balanceOfPerformanceAfterGp(g) {
  if (!g) return g;
  // Las revisiones hechas, de esta temporada (cada año empieza de cero)
  const sameSeason = g.bopDone?.season === g.seasonNumber;
  const done = sameSeason ? { ...g.bopDone } : { season: g.seasonNumber };
  const notes = [];
  let playerTeam = g.playerTeam;
  let rivalTeams = g.rivalTeams;
  const otherCategories = { ...(g.otherCategories || {}) };
  const categories = [g.category, ...Object.keys(otherCategories)];
  categories.forEach((ck) => {
    if (!regulationsFor(ck).bop) return;
    const racesDone = raceMainRoundsFor(ck).filter((r) => r <= (g.round ?? 0)).length;
    const due = bopCheckpoints(ck).filter((cp) => racesDone >= cp && !(done[ck] || []).includes(cp));
    if (!due.length) return;
    const cp = Math.max(...due);
    done[ck] = [...(done[ck] || []), ...due];
    const played = ck === g.category;
    const teams = played ? [playerTeam, ...rivalTeams] : (otherCategories[ck]?.teams || []);
    const standings = played ? g.riderStandings : otherCategories[ck]?.riderStandings;
    const delta = balanceOfPerformance(teams, standings);
    if (!Object.keys(delta).length) return;
    const next = applyBopToTeams(teams, delta);
    if (played) { playerTeam = next[0]; rivalTeams = next.slice(1); }
    else otherCategories[ck] = { ...otherCategories[ck], teams: next };
    notes.push({ category: ck, text: bopText(delta, cp), own: played && delta[g.playerTeam?.manufacturer] != null });
  });
  if (!notes.length && sameSeason && JSON.stringify(done) === JSON.stringify(g.bopDone)) return g;
  return { ...g, playerTeam, rivalTeams, otherCategories, bopDone: done, bopNotes: notes };
}

/** Resumen del reglamento de una categoría para la pantalla de I+D. */
export function regulationSummary(categoryKey) {
  const r = regulationsFor(categoryKey);
  if (r.singleMake) return tx("Copa monomarca: todos llevan la misma moto y no hay desarrollo. La diferencia la marca la puesta a punto, que depende de tu personal técnico y tu fábrica.");
  const lines = [];
  if ((r.spec || []).length) lines.push(tx("Piezas únicas para todos: {0}.", r.spec.map((k) => BIKE_LABELS[k]).join(", ")));
  if ((r.frozenInSeason || []).length) lines.push(tx("El motor queda congelado durante la temporada: solo se investiga el del año que viene."));
  if (r.aeroUpdatesPerSeason != null) lines.push(tx("Una sola actualización aerodinámica por temporada."));
  if (r.production) lines.push(tx("Motos de calle homologadas: el desarrollo rinde la mitad."));
  if (r.bop) lines.push(tx("Equilibrado de prestaciones: el motor de cada marca se ajusta según sus resultados a lo largo del año."));
  return lines.join(" ");
}
