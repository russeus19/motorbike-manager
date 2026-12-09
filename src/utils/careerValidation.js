import { BIKE_AREA_KEYS } from "../data/bikeAreas.js";
import { ROOKIE_ELIGIBLE_CATEGORIES } from "../data/categories.js";
import { WAREHOUSE_PARTS } from "../data/warehouseParts.js";
import { ensureRD, migrateTechBaseScale } from "./bikeDevelopment.js";
import { ensureSportingStaff, ensureTeamStaff, syncCrewToRiders } from "./staff.js";
import { ensureSportingDirector } from "./scouting.js";
import { makeRookie } from "./riderGeneration.js";
import { initWarehouse } from "./warehouseEngine.js";
import { rosterSize } from "./riders.js";
import { tx } from "../i18n/index.js";

/**
 * Whole-game integrity check, run once at the very end of a season
 * transition, after every other piece of market/roster logic has had
 * its say. Independent of *why* something might have gone wrong — this
 * doesn't care whether the cause was a duplicate negotiation, a stale
 * save, or a bug nobody's found yet. It only cares about one invariant:
 * every rider must exist in exactly one place — one team's roster, or
 * the free-agent pool — never zero, never two or more.
 *
 * If the same rider ID is found in more than one location, only the
 * FIRST one encountered (player team, then rivals, then each background
 * category in order, then free agents) is kept; every later occurrence
 * is dropped as a duplicate. This can never make a rider disappear —
 * disappearing riders are caught separately, by comparing against a
 * snapshot taken before the transition started (see App.jsx's
 * runSeasonTransition) — this function's only job is refusing to let
 * the same rider exist twice.
 */
export function validateGlobalRiderIntegrity({ playerTeam, rivalTeams, otherCategories, freeAgents }) {
  const seenAt = new Map();
  const issues = [];

  function claim(rider, location) {
    if (seenAt.has(rider.id)) {
      issues.push(tx("Piloto duplicado detectado: {0} ({1}) ya estaba en {2}, también encontrado en {3} — se ha eliminado la copia duplicada.", rider.name, rider.id, seenAt.get(rider.id), location));
      return false;
    }
    seenAt.set(rider.id, location);
    return true;
  }

  const cleanedPlayerTeam = { ...playerTeam, riders: playerTeam.riders.filter((r) => claim(r, tx("tu equipo"))) };
  const cleanedRivalTeams = rivalTeams.map((t) => ({ ...t, riders: t.riders.filter((r) => claim(r, tx("equipo rival {0}", t.name))) }));
  const cleanedOtherCategories = {};
  Object.entries(otherCategories || {}).forEach(([key, catState]) => {
    cleanedOtherCategories[key] = {
      ...catState,
      teams: catState.teams.map((t) => ({ ...t, riders: t.riders.filter((r) => claim(r, `${key}/${t.name}`)) })),
    };
  });
  // Probadores y sustitutos tienen equipo: nunca pueden estar además en
  // el mercado de libres (un probador que se colaba ahí acababa fichado
  // como sustituto por otro equipo y corría dos veces en el mismo GP)
  const allTeams = [playerTeam, ...rivalTeams, ...Object.values(otherCategories || {}).flatMap((c) => c.teams || [])].filter(Boolean);
  const heldIds = new Set();
  allTeams.forEach((t) => {
    if (t.testRider) heldIds.add(t.testRider.id);
    Object.values(t.substitutes || {}).forEach((s) => s && heldIds.add(s.id));
  });
  const cleanedFreeAgents = (freeAgents || []).filter((r) => {
    if (heldIds.has(r.id)) {
      issues.push(tx("Piloto duplicado detectado: {0} ({1}) ya estaba en {2}, también encontrado en {3} — se ha eliminado la copia duplicada.", r.name, r.id, tx("un equipo (probador o sustituto)"), tx("agentes libres")));
      return false;
    }
    return claim(r, tx("agentes libres"));
  });

  // Un sustituto que en realidad es el probador de OTRO equipo (o un
  // titular de otro equipo) se descarta: esa plaza vuelve a quedar libre
  const testerTeamById = new Map();
  allTeams.forEach((t) => { if (t.testRider) testerTeamById.set(t.testRider.id, t.id); });
  const rosterIds = new Set(seenAt.keys());
  const cleanSubs = (t) => {
    const subs = t.substitutes || {};
    const kept = {};
    let changed = false;
    Object.entries(subs).forEach(([ownerId, sub]) => {
      const otherTester = sub && testerTeamById.has(sub.id) && testerTeamById.get(sub.id) !== t.id;
      // Un cedido (utils/riderLoans.js) corre aquí con una copia y sigue en
      // la plantilla de su equipo: no es un duplicado
      const rostered = sub && !sub.loan && rosterIds.has(sub.id);
      if (!sub || otherTester || rostered) {
        changed = true;
        if (sub) issues.push(tx("Piloto duplicado detectado: {0} ({1}) ya estaba en {2}, también encontrado en {3} — se ha eliminado la copia duplicada.", sub.name, sub.id, tx("otro equipo"), t.name));
        return;
      }
      kept[ownerId] = sub;
    });
    return changed ? { ...t, substitutes: kept } : t;
  };

  // Un probador es de un solo equipo y no es titular de ninguno: si el
  // mismo piloto aparece otra vez, la plaza de probador repetida queda libre
  const testerSeen = new Set();
  const cleanTester = (t) => {
    const tr = t.testRider;
    if (!tr) return t;
    if (rosterIds.has(tr.id) || testerSeen.has(tr.id)) {
      issues.push(tx("Piloto duplicado detectado: {0} ({1}) ya estaba en {2}, también encontrado en {3} — se ha eliminado la copia duplicada.", tr.name, tr.id, tx("otro equipo"), t.name));
      return { ...t, testRider: null };
    }
    testerSeen.add(tr.id);
    return t;
  };
  const clean = (t) => cleanSubs(cleanTester(t));

  return {
    playerTeam: clean(cleanedPlayerTeam),
    rivalTeams: cleanedRivalTeams.map(clean),
    otherCategories: Object.fromEntries(Object.entries(cleanedOtherCategories).map(([k, c]) => [k, { ...c, teams: c.teams.map(clean) }])),
    freeAgents: cleanedFreeAgents,
    issues,
  };
}

/**
 * Repairs a single team's economic/roster state so it can never leave the
 * season-end market transition in a state that would freeze the game:
 * budget floored at 0, exactly 2 valid/unique riders, valid contracts,
 * valid warehouse stock.
 *
 * This is a safety net, not the fix itself — the actual causes (running
 * costs that could go negative, unchecked AI renewals/signings) are fixed
 * at their source in raceWeekend.js and transferMarket.js. This function
 * exists so that (a) nothing new can slip through in the future, and
 * (b) existing save files that already drifted into a broken state before
 * those fixes get pulled back into a valid one the moment a new season
 * starts, instead of staying stuck forever.
 */
export function validateAndRepairTeam(team, scale, { padRosterTo2 = true, categoryKey = null } = {}) {
  const repaired = { ...team };
  const issues = [];
  // Cada equipo sabe en qué categoría corre (reglamento técnico, ver
  // utils/bikeRegulations.js): las partidas anteriores no lo guardaban
  if (categoryKey) repaired.categoryKey = categoryKey;

  if (!Number.isFinite(repaired.budget) || repaired.budget < 0) {
    issues.push(tx("presupuesto inválido ({0}) corregido a 0", repaired.budget));
    repaired.budget = 0;
  }

  let riders = Array.isArray(repaired.riders) ? [...repaired.riders] : [];
  const seenIds = new Set();
  riders = riders.filter((r) => {
    if (!r || !r.id || seenIds.has(r.id)) {
      issues.push(tx("piloto duplicado o inválido eliminado"));
      return false;
    }
    seenIds.add(r.id);
    return true;
  });
  while (padRosterTo2 && riders.length < rosterSize(team)) {
    // Bug fixed: this emergency-fill rookie always defaulted to male,
    // even for WorldWCR — the one category in the game that requires
    // every rider to be female. Harmless everywhere else, but a real
    // problem here: a team ending up short a rider (a load-time repair,
    // a data glitch) would silently get a man handed a WorldWCR seat.
    // Bug fixed: this also used to generate a brand-new rookie for ANY
    // category, including MotoGP/Moto2/WorldSBK — but nobody debuts
    // directly into those three in real life. Unlike the season-end
    // market engine (transferMarket.js), this function only ever sees
    // ONE isolated team — it has no visibility into other categories'
    // rosters to pull an existing rider up from instead. So for these
    // three, it simply doesn't fabricate anyone here at all; the team
    // is left short a rider rather than handed an implausible new
    // debutant, and the next real season transition's market engine
    // (which CAN see the whole grid) fills the seat properly with
    // someone who actually exists.
    if (categoryKey && !ROOKIE_ELIGIBLE_CATEGORIES.includes(categoryKey)) {
      issues.push(tx("plaza vacía sin cubrir (categoría sin generación de debutantes) — se resolverá en la próxima transición de temporada"));
      break;
    }
    riders.push(makeRookie(scale ?? 1, categoryKey, categoryKey === "worldwcr" ? "F" : "M"));
    issues.push(tx("plaza vacía cubierta con un piloto de emergencia"));
  }
  if (riders.length > rosterSize(team)) {
    riders = riders.slice(0, rosterSize(team));
    issues.push(tx("exceso de pilotos recortado a las plazas del equipo"));
  }
  riders = riders.map((r) => (
    (!Number.isFinite(r.contractYears) || r.contractYears < 0) ? { ...r, contractYears: 1 } : r
  ));
  repaired.riders = riders;

  const warehouse = { ...(repaired.warehouse || initWarehouse()) };
  WAREHOUSE_PARTS.forEach((part) => {
    const p = warehouse[part];
    if (!p || !Number.isFinite(p.stock) || p.stock < 0 || !Array.isArray(p.orders)) {
      issues.push(tx("inventario de {0} inválido, restablecido", part));
      warehouse[part] = { stock: 2, orders: [] };
    }
  });
  repaired.warehouse = warehouse;

  // R&D fields introduced by the Base Tecnológica redesign: older saves
  // won't have techBase/factory/staff at all, and even newer ones could
  // in principle end up with a malformed value (missing area, corrupt
  // level, stray upgrade object) after an interrupted save. ensureRD
  // already knows how to fill in sensible defaults for anything missing,
  // so repairing here is just "trust its output, always".
  // Base Tecnológica en la escala de la moto (partidas antiguas: al 85 %)
  if (!(repaired.rdVersion >= 2)) {
    if (repaired.techBase) Object.assign(repaired, migrateTechBaseScale(repaired));
    else repaired.rdVersion = 2;
  }
  // Personal técnico con nombre: una partida anterior lo recibe una vez
  if (categoryKey && !Array.isArray(repaired.staffMembers)) {
    repaired.staffMembers = ensureTeamStaff(repaired, categoryKey).staffMembers;
  }
  // Dirección deportiva con personas: una partida anterior la recibe una
  // vez, acorde al nivel de Director Deportivo que tenía el equipo
  if (categoryKey && Array.isArray(repaired.staffMembers) && !(repaired.sdVersion >= 2)) {
    // Una ampliación que estuviera en marcha cuenta como terminada
    const oldSd = ensureSportingDirector({ ...repaired, categoryKey: repaired.categoryKey || categoryKey });
    const withSd = ensureSportingStaff(repaired, categoryKey, Math.min(99, (oldSd.level ?? 30) + (oldSd.upgrading?.gain || 0)));
    repaired.staffMembers = withSd.staffMembers;
    repaired.sdVersion = 2;
  }
  // Cada jefe de mecánicos con su piloto, aunque haya cambiado la plantilla
  if (Array.isArray(repaired.staffMembers)) repaired.staffMembers = syncCrewToRiders(repaired).staffMembers;
  const { techBase, factory, staff } = ensureRD(repaired);
  const validTechBase = BIKE_AREA_KEYS.every((k) => Number.isFinite(team.techBase?.[k]));
  const validFactory = team.factory && Number.isFinite(team.factory.level);
  const validStaff = team.staff && Number.isFinite(team.staff.level);
  if (!validTechBase) issues.push(tx("base tecnológica inválida o ausente, reconstruida a partir de la moto actual"));
  if (!validFactory) issues.push(tx("nivel de Fábrica inválido o ausente, restablecido"));
  if (!validStaff) issues.push(tx("nivel de Staff inválido o ausente, restablecido"));
  repaired.techBase = techBase;
  repaired.factory = factory;
  repaired.staff = staff;

  return { team: repaired, issues };
}

/** Runs validateAndRepairTeam across a whole category's teams. Returns the
 * repaired team list plus a flat list of {team, issues} for anything that
 * needed fixing (useful for a debug notification later; safe to ignore). */
export function validateAndRepairTeams(teams, scale, categoryKey) {
  const allIssues = [];
  const repaired = (teams || []).map((t) => {
    const { team, issues } = validateAndRepairTeam(t, scale, { categoryKey });
    if (issues.length) allIssues.push({ team: t.name, issues });
    return team;
  });
  return { teams: repaired, allIssues };
}
