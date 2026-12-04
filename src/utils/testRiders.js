import { finalizeRiderEconomics, isFreeAgentEligibleForCategory, overallRating, photoIdFor } from "./riders.js";
import { teamDisplayName } from "./teamNaming.js";
import { tx } from "../i18n/index.js";

/** Which real-world test rider belongs to which MotoGP factory team,
 * matched by the team's own static NAME (see data/teamsMotoGP.js) —
 * every one of these 5 already exists in data/freeAgentLegends.js as a
 * plain free agent, so this only ever needs to find them by name and
 * move them across, never invent new rider data. */
export const MOTOGP_TEST_RIDER_ASSIGNMENTS = {
  "Ducati Lenovo Team": "Michele Pirro",
  "Aprilia Racing": "Lorenzo Savadori",
  "Red Bull KTM Factory Racing": "Pol Espargaró",
  "Monster Energy Yamaha MotoGP": "Augusto Fernández",
  "Honda HRC Castrol": "Takaaki Nakagami",
};

/** Marks a rider as a test rider — the same shape a titular's own
 * contract carries (contractYears/salary/marketValue, via the exact
 * same finalizeRiderEconomics every other signing goes through), plus
 * `role: "probador"` so every other system (MyRidersPanel's own
 * section split, the season-history entry, the injury/substitute
 * mechanic) can tell the two apart with one flat check rather than
 * re-deriving it from context each time. */
export function markAsTestRider(rider, scale = 1, contractYears = 3) {
  const withRole = { ...rider, role: "probador" };
  return finalizeRiderEconomics(withRole, scale, contractYears);
}

/**
 * Bug fixed (feature): every MotoGP factory team's own real test
 * rider (Pirro, Savadori, both Espargarós — no wait, just Pol —,
 * Fernández, Nakagami) already existed in the free-agent legends pool
 * as an ordinary, contract-less rider, exactly like any other veteran
 * free agent — nothing ever placed them at their real team in their
 * real role. Idempotent and safe to call repeatedly (on a fresh new
 * game AND as part of the same load-time repair pass
 * backfillPrestige already runs in App.jsx — see that function's own
 * comment on why static-data-driven fixups live there): a team that
 * already has its own `testRider` set is left completely untouched,
 * and a named legend already signed away is only ever pulled from the
 * CURRENT free-agent pool, never conjured from nothing if they're not
 * there (already hired as a titular somewhere, say — vanishingly
 * unlikely for a 30-something legend but never assumed impossible).
 *
 * Returns { teams: updated MotoGP team list, freeAgents: the pool
 * with any newly-assigned test riders removed } — both always
 * returned even when nothing changed, so every caller can destructure
 * unconditionally.
 */
export function seedMotoGpTestRiders(motogpTeams, freeAgents, scale = 1) {
  let pool = freeAgents || [];
  const teams = (motogpTeams || []).map((team) => {
    if (team.testRider) return team;
    const legendName = MOTOGP_TEST_RIDER_ASSIGNMENTS[team.name];
    if (!legendName) return team;
    const found = pool.find((r) => r.name === legendName);
    if (!found) return team;
    pool = pool.filter((r) => r.id !== found.id);
    return { ...team, testRider: markAsTestRider(found, scale) };
  });
  return { teams, freeAgents: pool };
}

/**
 * Probadores de la IA al acabar la temporada: el que se ha quedado sin
 * contrato (no renovó) vuelve al mercado como un piloto más, en vez de
 * quedarse en el equipo para siempre con 0 años.
 */
export function releaseExpiredAiTestRiders(teams, pool, log, categoryLabel) {
  let nextPool = pool;
  const out = (teams || []).map((t) => {
    const tr = t.testRider;
    if (!tr || (tr.contractYears ?? 0) > 0) return t;
    nextPool = [...nextPool, { ...tr, role: "titular", contractYears: 0, isNewTeamThisSeason: false, releasedAtSeasonEnd: false }];
    log?.push({ type: "salida", riderId: photoIdFor(tr), personId: tr.id, riderName: tr.name, text: tx("{0} deja de ser piloto probador de {1}", tr.name, teamDisplayName(t)), category: categoryLabel });
    return { ...t, testRider: null };
  });
  return { teams: out, pool: nextPool };
}

/**
 * Los equipos de fábrica de MotoGP sin probador fichan a uno entre los
 * agentes libres que han quedado tras el mercado: un veterano de
 * MotoGP, a ser posible, como en la realidad (Pirro, Savadori…).
 */
export function aiSignTestRiders(teams, pool, scale, retiredIds, log, categoryLabel) {
  let nextPool = pool;
  // Un piloto con nivel para ser titular en MotoGP no acepta ser probador:
  // solo los que están por debajo de la media de la parrilla
  const grid = (teams || []).flatMap((t) => t.riders || []).map(overallRating).sort((a, b) => a - b);
  const gridMedian = grid.length ? grid[Math.floor(grid.length / 2)] : Infinity;
  const out = (teams || []).map((t) => {
    if (t.testRider || t.tier !== "Fábrica") return t;
    const candidates = nextPool.filter((r) => !retiredIds?.has?.(r.id) && !r.retired
      && (r.age ?? 0) >= 26 && (r.age ?? 0) <= 40 && overallRating(r) < gridMedian && isFreeAgentEligibleForCategory(r, "motogp"));
    if (!candidates.length) return t;
    const score = (r) => overallRating(r) + ((r.careerRaces?.motogp || 0) > 0 ? 5 : 0) + Math.random() * 4;
    const pick = candidates.map((r) => ({ r, s: score(r) })).sort((a, b) => b.s - a.s)[0].r;
    nextPool = nextPool.filter((r) => r.id !== pick.id);
    const signed = markAsTestRider({ ...pick, isNewTeamThisSeason: true, seasonsUnsigned: 0, releasedAtSeasonEnd: false }, scale, 2);
    log?.push({ type: "fichaje", riderId: photoIdFor(pick), personId: pick.id, riderName: pick.name, text: tx("{0} ficha por {1} como piloto probador", pick.name, teamDisplayName(t)), category: categoryLabel });
    return { ...t, testRider: signed };
  });
  return { teams: out, pool: nextPool };
}
