import { CATEGORY_DATA, ROOKIE_ELIGIBLE_CATEGORIES } from "../data/categories.js";
import { clamp } from "./random.js";
import { makeRookie } from "./riderGeneration.js";
import { computeContinuityScore, continuityToRenewalProbability, proposedContractYears, riderWantsToStay, scoreCandidateForTeam, teamPullingPower, wouldRiderJoin, isPromisingYoung } from "./marketAI.js";
import { CATEGORY_RANK, DROP_ROUTE, isNaturalDrop, rosterSize, teammatePointsOf, isRealisticSubstitute, assignUniqueNumber, categoryRankDelta, isPoorSeason, computeSalary, crossoverCandidatePoolSize, crossoverPotentialFloor, fireRiderCost, isFreeAgentEligibleForCategory, overallRating, passesCrossoverGate, photoIdFor, substituteHireCost, MIN_RIDER_SALARY, unemployedFairSalary, computeMarketValue, payrollRoom } from "./riders.js";
import { perceivedRiderForAI } from "./scouting.js";
import { applyPoolHistory, evaluateRiderSeason, shouldRetire, teamExpectationTier } from "./seasonHistory.js";
import { teamDisplayName } from "./teamNaming.js";
import { evaluateSeasonVsExpectation } from "./teamExpectations.js";
import { tx } from "../i18n/index.js";

/**
 * The full season-end market pass, across every playable category at
 * once — this is what replaced the old "renew almost everyone, then
 * fill whatever's left with the best-rated candidate" logic.
 *
 * `categoriesData` shape: { motogp: { teams, riderStandings,
 * teamStandings, excludeTeamId }, moto2: {...}, moto3: {...} }.
 * `log` shape: { motogp: [], moto2: [], moto3: [] } (mutated in place).
 * Returns { teamsByCategory, pool } — `pool` is the shared free-agent
 * pool after every renewal/release/signing this pass produced.
 *
 * Runs in three stages, mirroring the design:
 *  1) Continuity + renewal, per rider, per team (fase 1-2) — never a
 *     flat "contract ended → gone", always a two-sided probability
 *     roll (team wants them / they want to stay).
 *  2) Every vacancy across all three categories collected into one
 *     list, ordered by how attractive the buying team is — so the
 *     biggest teams see the deepest pool first and whatever's left
 *     cascades down to smaller ones (the "efecto dominó").
 *  3) Each vacancy walks its own sorted candidate list until someone
 *     actually says yes (wouldRiderJoin), or falls back to a freshly
 *     generated prospect if the whole pool says no.
 */
/**
 * Strips a rider ID out of every team's roster, in every category,
 * except the one team they're about to actually join. Call this right
 * before committing any signing that could plausibly cross categories
 * — without it, a rider who wasn't cleanly detached from their old
 * roster ends up duplicated (old team AND new team both list them),
 * and the season-transition's later cross-category integrity check
 * (which keeps whichever copy it finds first, in category order) can
 * end up favoring the stale copy and silently discarding the very
 * signing the market log just announced.
 */
function stripRiderFromAllRosters(teamsByCategory, riderId, exceptCategoryKey, exceptTeamId) {
  Object.keys(teamsByCategory).forEach((ck) => {
    teamsByCategory[ck] = teamsByCategory[ck].map((t) => {
      if (ck === exceptCategoryKey && t.id === exceptTeamId) return t;
      if (!t.riders.some((r) => r.id === riderId)) return t;
      return { ...t, riders: t.riders.filter((r) => r.id !== riderId) };
    });
  });
}

const GP_LADDER = new Set(["moto4ec", "moto3junior", "moto3", "moto2", "motogp", "moto2ech", "stockech"]);
const SBK_LADDER = new Set(["r3cup", "sportbike", "supersport", "superbikes"]);
/** ¿Tiene talento y edad para acabar en MotoGP? (Moto2 / Moto3) */
/* Puestos de la clasificación con cláusula de ascenso (ver Fase 2) */
const PROMOTION_CLAUSE_TOP = 3;
/* Margen con el que una fábrica prefiere al piloto de un satélite frente al
   suyo que acaba contrato (ver Fase 2) */
const FACTORY_POACH_MARGIN = 8;
/* Llevarse a un piloto con contrato en el cambio de temporada (cláusula de
   ascenso, o una fábrica que se lo quita a un satélite) se paga a su
   equipo: la mitad de su valor si le quedaba un año, el valor entero si le
   quedaban dos o más. Antes salía gratis. */
function contractBuyoutFee(rider, categoryKey) {
  const years = rider?.contractYears ?? 0;
  if (years <= 0) return 0;
  return Math.round(computeMarketValue(rider, CATEGORY_DATA[categoryKey]?.scale ?? 1) * (years >= 2 ? 1 : 0.5));
}
/* Cobra la compensación el equipo que lo pierde */
function payFee(teamsByCategory, categoryKey, teamId, fee) {
  if (!fee) return;
  teamsByCategory[categoryKey] = teamsByCategory[categoryKey].map((x) => (x.id === teamId ? { ...x, budget: (x.budget || 0) + fee } : x));
}

function hasGpFuture(r, fromCategoryKey) {
  const pa = r.pa ?? r.potential ?? 0;
  if (fromCategoryKey === "moto3") return r.age <= 23 && (pa >= 65 || isPromisingYoung(r));
  // Moto3 Junior: chavales con potencial para llegar al Mundial
  if (fromCategoryKey === "moto3junior") return r.age <= 21 && (pa >= 64 || isPromisingYoung(r));
  // Moto2 ECh: el campeonato de Europa es la puerta de Moto2
  if (fromCategoryKey === "moto2ech") return r.age <= 23 && (pa >= 66 || isPromisingYoung(r));
  // Moto4 EC: los chavales con potencial siguen por Moto3 Junior
  if (fromCategoryKey === "moto4ec") return r.age <= 18 && (pa >= 62 || isPromisingYoung(r));
  // Stock ECh: la puerta de Moto2 ECh (y de ahí, de Moto2)
  if (fromCategoryKey === "stockech") return r.age <= 22 && (pa >= 66 || isPromisingYoung(r));
  return r.age <= 26 && (pa >= 70 || isPromisingYoung(r));
}

export function resolveSeasonMarketAcrossCategories(categoriesData, freeAgentPool, retiredIds, log, seasonNumber = 1, lockedDeals = []) {
  // lockedDeals: fichajes y renovaciones cerrados durante la temporada
  // ({ riderId, toTeamId, categoryKey, kind, years, salary }). Lo cerrado
  // es sagrado: esos pilotos no se retiran, no ascienden ni se mueven, y
  // acaban en el equipo con el que firmaron. Este mercado solo resuelve a
  // los que siguen sin equipo.
  const lockedRiderIds = new Set(lockedDeals.map((d) => d.riderId));
  // Categoría en la que corrió cada piloto esta temporada: es la que
  // cuenta para saber cuánto baja, pase por donde pase en este mercado
  const originCatById = {};
  const originTeamById = {};
  Object.entries(categoriesData).forEach(([ck, cd]) => (cd.teams || []).forEach((t) => (t.riders || []).forEach((r) => { originCatById[r.id] = ck; originTeamById[r.id] = t.id; })));
  const fromCatOf = (r) => originCatById[r.id] || r._fromCategoryKey;
  // Cómo se cuenta un fichaje en el resumen: según la categoría en la que
  // corrió el piloto ESTA temporada (asciende, baja o llega de otra
  // escalera); dentro de la misma categoría, el texto de cada fase
  const moveLog = (r, ck, team, sameCatText) => {
    const from = fromCatOf(r);
    if (!from || from === ck || !CATEGORY_DATA[from]) return { type: "fichaje", text: sameCatText };
    const d = categoryRankDelta(ck, from);
    const args = [r.name, CATEGORY_DATA[from].label, CATEGORY_DATA[ck].label, teamDisplayName(team)];
    if (d > 0) return { type: "ascenso", text: tx("{0} asciende de {1} a {2} ({3})", ...args) };
    if (d < 0) return { type: "descenso", text: tx("{0} baja de {1} a {2} ({3})", ...args) };
    return { type: "fichaje", text: tx("{0} pasa de {1} a {2} ({3})", ...args) };
  };
  // ¿Puede este piloto entrar en esta categoría? Igual o más arriba,
  // siempre; más abajo, solo por su salida natural (MotoGP→WorldSBK,
  // Moto2→WorldSSP...), nunca MotoGP→Moto2 ni dos escalones. Quien ha
  // hecho mala temporada baja en cuanto hay plaza; el resto, solo cuando
  // ya no le queda sitio en su categoría (late): antes que el paro, bajar.
  const dropOk = (r, ck, late = true) => {
    const from = fromCatOf(r);
    if (!from || from === ck) return true;
    // Del Mundial (Moto3/Moto2) a la familia Superbike: quien tiene
    // talento para llegar a MotoGP sigue en su escalera mientras haya
    // sitio; solo se pasa al Superbike si no lo encuentra (o si no tiene
    // ese potencial, que es lo normal en el paddock real)
    // Del Superbike a Moto2/Moto3 solo vuelve un chaval (un piloto hecho
    // de WorldSBK no se mete en Moto2)
    if (SBK_LADDER.has(from) && (ck === "moto2" || ck === "moto3") && r.age > 23) return false;
    if (!late && GP_LADDER.has(from) && SBK_LADDER.has(ck)
      && (hasGpFuture(r, from) || (riderPosByIdByCategory[from]?.[r.id] ?? 99) <= 3)) return false;
    if (categoryRankDelta(ck, from) >= 0) return true;
    if (!isNaturalDrop(from, ck)) return false;
    if (late) return true;
    const gridSize = (categoriesData[from]?.teams || []).reduce((n, t) => n + (t.riders?.length || 0), 0);
    // (un joven con recorrido espera antes su sitio en la categoría)
    return isPoorSeason(riderPosByIdByCategory[from]?.[r.id], gridSize) && !isPromisingYoung(r);
  };
  // Lo hecho ESTA temporada al valorar a un candidato (la valoración base
  // mira el año pasado): el puntero de abajo que sube suma su temporada y,
  // si es joven, lo que promete; el de la propia categoría que ha hecho una
  // temporada horrible resta (más pasados los 33), salvo un joven con recorrido
  const seasonAdj = (r, ck) => {
    const from = fromCatOf(r);
    if (!from) return 0;
    const pos = riderPosByIdByCategory[from]?.[r.id];
    if (categoryRankDelta(ck, from) > 0) {
      const ca = overallRating(r);
      let b = !pos ? 0 : pos <= 3 ? 14 : pos <= 6 ? 9 : pos <= 10 ? 4 : 0;
      if (r.age <= 24) b += Math.max(0, Math.min(20, (r.pa ?? ca) - ca)) * 0.4;
      return b;
    }
    const grid = (categoriesData[from]?.teams || []).reduce((n, t) => n + (t.riders?.length || 0), 0);
    if (from === ck && grid && (pos ?? grid) > grid * 0.6 && !isPromisingYoung(r)) return -10 - (r.age >= 33 ? 6 : 0);
    return 0;
  };
  let pool = [...freeAgentPool];
  const teamsByCategory = {};
  const teamExpectationVerdictById = {};
  const riderPosByIdByCategory = {};
  // Full data (not just the id) for every rider who retires this
  // transition — retiredIds alone was only ever enough to say "this
  // rider legitimately left the game", never enough to actually look
  // them up again afterward. See App.jsx, which folds these into a
  // persistent archive so a retired rider's profile stays available
  // for good, exactly like it was the day they hung up their boots.
  const retiredRiders = [];

  // --- Fase 1: retirement only — unaffected by market timing, so this
  // stays a simple independent per-category pass. ---
  Object.entries(categoriesData).forEach(([ck, catData]) => {
    const { teams, riderStandings, teamStandings, excludeTeamId } = catData;
    const teamRows = teams.map((t) => ({ id: t.id, points: teamStandings?.[t.id] || 0 })).sort((a, b) => b.points - a.points);
    const teamPosById = {};
    teamRows.forEach((row, i) => { teamPosById[row.id] = i + 1; });
    const riderRows = Object.entries(riderStandings || {}).sort((a, b) => b[1].points - a[1].points);
    const riderPosById = {};
    riderRows.forEach(([id], i) => { riderPosById[id] = i + 1; });
    riderPosByIdByCategory[ck] = riderPosById;

    teamsByCategory[ck] = teams.map((t) => {
      if (t.id === excludeTeamId) return t;
      teamExpectationVerdictById[`${ck}:${t.id}`] = evaluateSeasonVsExpectation(teamPosById[t.id], t.expectation);
      const tier = teamExpectationTier(t);
      const riders = [];
      t.riders.forEach((r) => {
        const teammatePts = teammatePointsOf(t.riders, r.id, riderStandings) ?? 0;
        const points = riderStandings?.[r.id]?.points || 0;
        const crashes = r.crashesThisSeason || 0;
        const evalLabelForRetire = evaluateRiderSeason(r, points, teammatePts, tier, crashes);
        const retireCtx = {
          lostSeat: false,
          seasonsUnsigned: r.seasonsUnsigned || 0,
          seasonRating: evalLabelForRetire,
          isOfficial: t.tier === "Fábrica" || t.tier === "Puntero",
          recentSevereInjury: !!(r.injury && (r.injury.severity === "grave" || r.injury.severity === "muyGrave")),
          seasonNumber,
        };
        if (!lockedRiderIds.has(r.id) && (r.retiring || shouldRetire(r, retireCtx))) {
          retiredIds?.add(r.id);
          retiredRiders.push({ ...r, retired: true, retiredSeasonNumber: seasonNumber, lastCategoryKey: ck, lastTeamName: teamDisplayName(t) });
          log[ck].push({ type: "retiro", riderId: photoIdFor(r), personId: r.id, riderName: r.name, text: tx("{0} se retira", r.name), category: CATEGORY_DATA[ck].label });
          return;
        }
        // (quien lo anunció pero ya tenía algo firmado sigue: se borra el aviso)
        riders.push(r.retiring ? { ...r, retiring: false } : r);
      });
      return { ...t, riders };
    });
  });

  // --- Fase 1.5: cada acuerdo cerrado, cumplido. Si el piloto no está en
  // el equipo con el que firmó (se quedó libre por el camino, o sigue en
  // otro), se le lleva allí mientras haya plaza ---
  // En dos pasos para que el orden no importe: primero se saca a cada
  // piloto de donde no debe estar; después se le coloca donde firmó.
  const moving = [];
  lockedDeals.forEach((d) => {
    const ck = d.categoryKey;
    const dest = findTeam(teamsByCategory, ck, d.toTeamId);
    if (!dest || dest.id === categoriesData[ck]?.excludeTeamId || retiredIds?.has(d.riderId)) return;
    const onDest = dest.riders.find((r) => r.id === d.riderId);
    if (onDest) {
      if ((onDest.contractYears ?? 0) < 1) {
        teamsByCategory[ck] = teamsByCategory[ck].map((t) => (t.id === dest.id ? { ...t, riders: t.riders.map((r) => (r.id === d.riderId ? { ...r, contractYears: Math.max(1, d.years || 1) } : r)) } : t));
      }
      return;
    }
    let rider = pool.find((r) => r.id === d.riderId) || null;
    if (!rider) {
      Object.entries(teamsByCategory).forEach(([k, ts]) => ts.forEach((t) => {
        if (rider || t.id === categoriesData[k]?.excludeTeamId) return;
        const r = t.riders.find((x) => x.id === d.riderId);
        if (r) rider = r;
      }));
    }
    if (!rider) return;
    pool = pool.filter((r) => r.id !== d.riderId);
    stripRiderFromAllRosters(teamsByCategory, d.riderId, null, null);
    moving.push({ d, rider });
  });
  moving.forEach(({ d, rider }) => {
    const ck = d.categoryKey;
    let dest = findTeam(teamsByCategory, ck, d.toTeamId);
    const { _fromCategoryKey, _fromBikeAvg, ...clean } = rider;
    // La plaza la ocupa todavía alguien que acaba contrato y no tiene nada
    // cerrado: sale él (es justo a quien venía a sustituir)
    while (dest && dest.riders.length >= rosterSize(dest)) {
      const out = dest.riders.filter((r) => (r.contractYears ?? 0) <= 0 && !lockedRiderIds.has(r.id))
        .sort((a, b) => overallRating(a) - overallRating(b))[0];
      if (!out) break;
      teamsByCategory[ck] = teamsByCategory[ck].map((t) => (t.id === dest.id ? { ...t, riders: t.riders.filter((r) => r.id !== out.id) } : t));
      pool.push({ ...out, seasonsUnsigned: 0, _fromCategoryKey: ck, _fromBikeAvg: bikeAvgOf(dest) });
      log[ck].push({ type: "salida", riderId: photoIdFor(out), personId: out.id, riderName: out.name, text: tx("{0} deja {1}, que ya tenía cerrado su relevo", out.name, teamDisplayName(dest)), category: CATEGORY_DATA[ck].label });
      dest = findTeam(teamsByCategory, ck, d.toTeamId);
    }
    if (!dest || dest.riders.length >= rosterSize(dest)) { pool.push(rider); return; }
    applyRiderToTeam(teamsByCategory, ck, dest.id, { ...clean, contractYears: Math.max(1, d.years || clean.contractYears || 1), salary: d.salary || clean.salary, isNewTeamThisSeason: d.kind === "signing", seasonsUnsigned: 0 });
  });

  // Hoisted above Fase 2 (used to live inside Fase 2.5 only) so both
  // phases can share the exact same definition of "which category feeds
  // which" — see the ambition check at the top of Fase 2's renewal
  // decision below, and Fase 2.5's own promotion pass further down.
  // WorldWCR's own promotion path is deliberately two entries, not one:
  // placed BEFORE the Sportbike pair (forEach runs in array order), so
  // an exceptional WorldWCR rider gets first crack at a direct
  // Supersport call-up — a real precedent exists for exactly this
  // (Ana Carrasco, WorldWCR's inaugural champion, later raced in
  // Supersport) — before anyone left over falls through to the normal,
  // far more common step up to Sportbike right after.
  const PROMOTION_PAIRS = [
    { higher: "motogp", lower: "moto2" }, { higher: "moto2", lower: "moto3" },
    { higher: "superbikes", lower: "supersport" }, { higher: "supersport", lower: "sportbike" },
    { higher: "supersport", lower: "worldwcr" }, { higher: "moto3", lower: "worldwcr" }, { higher: "sportbike", lower: "worldwcr" },
    // Moto3 Junior, la cantera: primero Moto3; quien no tenga sitio (o
    // potencial para el Mundial) se va a WorldSPB
    { higher: "moto3", lower: "moto3junior" }, { higher: "sportbike", lower: "moto3junior" },
    // Moto2 ECh: a Moto2 si hay sitio y nivel; si no, al Superbike
    { higher: "moto2", lower: "moto2ech" }, { higher: "supersport", lower: "moto2ech" },
    // Moto4 EC: el salto directo a Moto3 solo para un fuera de serie;
    // lo normal, Moto3 Junior o Moto2 ECh; quien no tenga sitio, WorldSPB
    { higher: "moto3", lower: "moto4ec" }, { higher: "moto3junior", lower: "moto4ec" }, { higher: "moto2ech", lower: "moto4ec" }, { higher: "sportbike", lower: "moto4ec" },
    // R3 World Cup: a WorldSPB (a WorldSSP solo un fuera de serie)
    { higher: "supersport", lower: "r3cup" }, { higher: "sportbike", lower: "r3cup" },
    // Stock ECh: sobre todo a Moto2 ECh; si no, WorldSSP
    { higher: "moto2ech", lower: "stockech" }, { higher: "supersport", lower: "stockech" },
    // Y la Stock ECh se nutre de las canteras (no se debuta en ella)
    { higher: "stockech", lower: "moto3junior" }, { higher: "stockech", lower: "r3cup" }, { higher: "stockech", lower: "moto4ec" },
  ];
  // Reverse lookup: for a given lower category, which higher one(s) it
  // can feed into, in the SAME priority order as PROMOTION_PAIRS itself
  // (WorldWCR's direct-to-Supersport listed before its Sportbike step,
  // matching the "exceptional case first" precedence Fase 2.5 uses).
  const higherCategoriesFor = {};
  PROMOTION_PAIRS.forEach(({ higher, lower }) => {
    (higherCategoriesFor[lower] ||= []).push(higher);
  });
  // How many of a category's own top finishers are genuinely in the
  // running for a call-up — mirrors Fase 2.5's own candidate slice
  // exactly, so a rider only ever gets treated as "ambitious" here if
  // they'd actually be considered there too. WorldWCR uses its own
  // much smaller slice (see crossoverCandidatePoolSize); every other
  // category uses the same Top-10 Fase 2.5 always has.
  function ambitionSliceSize(categoryKey) {
    return categoryKey === "worldwcr" ? crossoverCandidatePoolSize(seasonNumber) : 10;
  }

  // --- Fase 2: continuity-vs-market, ordered by how attractive the team
  // is, across every category at once. A real team's management checks
  // the market BEFORE ever committing to a renewal — not the other way
  // around — so this now does the same: for every rider up for renewal,
  // the team first compares them against the single best candidate
  // already loose on the market (including anyone released mid-pass by
  // an earlier, more attractive team, or manually released by the
  // player from the very start), and only falls back to the normal
  // continuity-based renewal roll if nothing out there is clearly
  // better. Processing the biggest, most ambitious teams first means a
  // genuine star has every chance to be picked up as they cascade down
  // through the grid, instead of only ever being visible to whichever
  // team happens to have an empty seat once every renewal is already
  // decided.
  const MARKET_SWAP_MARGIN = 12;
  // ¿Hay un equipo más atractivo de su categoría con una plaza a su
  // alcance? (una vacante sin comprometer, o un piloto que acaba contrato
  // y es peor que él)
  const hasBetterSeat = (r, t, ck) => {
    const ownPull = teamPullingPower(t, ck);
    const ovr = overallRating(r);
    return (teamsByCategory[ck] || []).some((o) => {
      if (o.id === t.id || teamPullingPower(o, ck) <= ownPull) return false;
      const promised = lockedDeals.filter((d) => d.toTeamId === o.id && d.kind !== "renewal" && !o.riders.some((x) => x.id === d.riderId)).length;
      if (o.riders.length + promised < rosterSize(o)) return true;
      return o.riders.some((x) => (x.contractYears ?? 0) <= 0 && !lockedRiderIds.has(x.id) && overallRating(x) < ovr);
    });
  };
  const teamOrder = [];
  Object.entries(teamsByCategory).forEach(([ck, teams]) => {
    teams.forEach((t) => { if (t.id !== categoriesData[ck].excludeTeamId) teamOrder.push({ ck, teamId: t.id }); });
  });
  teamOrder.sort((a, b) => teamPullingPower(findTeam(teamsByCategory, b.ck, b.teamId), b.ck) - teamPullingPower(findTeam(teamsByCategory, a.ck, a.teamId), a.ck));

  teamOrder.forEach(({ ck, teamId }) => {
    const t = findTeam(teamsByCategory, ck, teamId);
    if (!t) return;
    const tier = teamExpectationTier(t);
    const teamExpectationVerdict = teamExpectationVerdictById[`${ck}:${teamId}`];
    const riderPosById = riderPosByIdByCategory[ck];
    const riderStandings = categoriesData[ck].riderStandings;
    const kept = [];
    // Compensaciones pagadas este cambio de temporada por pilotos con contrato
    let feesPaid = 0;
    t.riders.forEach((r) => {
      // A category's own age ceiling overrides even an active contract
      // — once a rider ages out of eligibility, the category simply
      // isn't an option anymore, contract or not, exactly like a real
      // team wouldn't keep someone past the real-world age cutoff.
      // Driven off isFreeAgentEligibleForCategory (utils/riders.js) so
      // it can never drift out of sync with that function's own
      // per-category rules — currently only Moto3 has an age cap at
      // all; MotoGP/Superbikes/Supersport/Sportbike/WorldWCR have none.
      // Moto2's own age cap (≤30) has only ever been a filter on new
      // signings, never a forced-retirement rule for someone already
      // on the roster — excluded here on purpose, so this doesn't
      // silently start kicking out existing Moto2 riders over 30, a
      // behavior change nobody asked for.
      if (ck !== "moto2" && !isFreeAgentEligibleForCategory(r, ck)) {
        pool.push({ ...r, seasonsUnsigned: 0, _fromCategoryKey: ck, _fromBikeAvg: bikeAvgOf(t) });
        log[ck].push({ type: "salida", riderId: photoIdFor(r), personId: r.id, riderName: r.name, text: tx("{0} deja {1} al superar la edad límite de {2}", r.name, teamDisplayName(t), CATEGORY_DATA[ck].label), category: CATEGORY_DATA[ck].label });
        return;
      }
      // Contract truth: still under contract, no market decision needed.
      // Salvo la cláusula de ascenso: los tres primeros de una categoría
      // con otra por encima pueden irse aunque tengan contrato si les
      // llaman de arriba (Fase 2.5). Si nadie les llama, siguen con su
      // contrato (Fase 2.6). Antes un campeón con contrato no subía nunca
      // (8 de 22 campeones de Moto3 repetían en Moto3; un bicampeón de
      // Moto2 acabó en WorldSSP).
      // (el equipo oficial de una marca que deja MotoGP libera a sus
      // pilotos: pueden irse aunque tengan contrato, como con Suzuki en 2022)
      if ((r.contractYears ?? 0) > 0 && !t.leavingMotoGP) {
        const rank = riderPosByIdByCategory[ck]?.[r.id];
        const clause = rank && rank <= PROMOTION_CLAUSE_TOP && !lockedRiderIds.has(r.id)
          && (higherCategoriesFor[ck] || []).some((hk) => isFreeAgentEligibleForCategory(r, hk));
        kept.push(clause ? { ...r, _awaitingPromotion: "clausula" } : r);
        return;
      }
      // Acuerdo cerrado durante la temporada: se cumple
      if (lockedRiderIds.has(r.id)) { kept.push({ ...r, contractYears: 1 }); return; }

      // Bug fixed: a genuine star having a great season in a lower
      // category almost always just renewed with their own team for
      // several YEARS at a time, instead of ever getting a real shot at
      // moving up — the exact opposite of how an ambitious athlete
      // actually behaves. Running Fase 2.5 before this was tried first
      // and reverted — it backfires the other way, since MotoGP's own
      // vacancies mostly come from ITS OWN release decisions right here
      // in Fase 2, so promoting first just means there's usually
      // nothing open yet to promote INTO. And pulling the rider straight
      // into the free-agent pool from here doesn't work either — Fase
      // 2.5 right after this only looks for candidates still sitting on
      // a lower-category TEAM's roster, so a rider already yanked out
      // into the pool becomes invisible to it.
      // The fix that actually works: a rider who'd genuinely be a Fase
      // 2.5 candidate — ranked in the real contention slice of a
      // category with somewhere higher to go — stays MUCH less willing
      // to just settle for a renewal, and even if they do end up
      // staying, it's for one season only, never multiple years. That
      // keeps them sitting right where Fase 2.5 (immediately after this)
      // can still find and poach them this very transition, AND makes
      // sure they come up for a fresh decision again next season instead
      // of being locked away on a long deal the moment no vacancy
      // happens to be open this exact year.
      const higherOptions = higherCategoriesFor[ck];
      const ownRank = riderPosByIdByCategory[ck]?.[r.id];
      const isAmbitious = higherOptions?.length && ownRank && ownRank <= ambitionSliceSize(ck)
        && higherOptions.some((hk) => isFreeAgentEligibleForCategory(r, hk));

      const teammatePts = teammatePointsOf(t.riders, r.id, riderStandings) ?? 0;
      const points = riderStandings?.[r.id]?.points || 0;
      const crashes = r.crashesThisSeason || 0;

      // Puntero sin contrato de una categoría con otra por encima: antes
      // de decidir nada, espera a ver si le llaman de arriba (Fase 2.5).
      // Si nadie le sube, después se decide si renueva o sale.
      if (isAmbitious) { kept.push({ ...r, _awaitingPromotion: true }); return; }

      // The market gets first look, always — before any renewal roll.
      const eligiblePool = pool.filter((p) => isFreeAgentEligibleForCategory(p, ck) && dropOk(p, ck, false));
      const ownScore = scoreCandidateForTeam(r, t, { categoryKey: ck, teamBudget: t.budget });
      const bestOutside = eligiblePool
        .map((p) => ({ p, score: scoreCandidateForTeam(perceivedRiderForAI(p, t), t, { categoryKey: ck, teamBudget: t.budget }) }))
        .sort((a, b) => b.score - a.score)[0];

      // Ascensos aunque tengan contrato: el equipo de arriba también mira a
      // los cinco mejores de la categoría de abajo (en la realidad sus
      // contratos suelen tener cláusula para subir). Antes solo podía subir
      // quien acababa contrato, así que abajo se acumulaban pilotos mejores
      // que los últimos de la categoría de arriba (en Moto2, pilotos de 88
      // mientras en MotoGP renovaban otros de 64) y el nivel de las
      // categorías inferiores no paraba de subir.
      const promo = PROMOTION_PAIRS.filter((pp) => pp.higher === ck).flatMap(({ lower: lk }) => {
        const ranks = riderPosByIdByCategory[lk] || {};
        return (teamsByCategory[lk] || []).filter((lt) => lt.id !== categoriesData[lk]?.excludeTeamId)
          .flatMap((lt) => lt.riders.map((x) => ({ x, lk, fromTeamId: lt.id })))
          .filter(({ x }) => (ranks[x.id] || 99) <= 5 && !lockedRiderIds.has(x.id) && !x.isNewTeamThisSeason && isFreeAgentEligibleForCategory(x, ck));
      }).map((c) => ({ ...c, score: scoreCandidateForTeam(perceivedRiderForAI(c.x, t), t, { categoryKey: ck, teamBudget: t.budget }) + seasonAdj(c.x, ck) }))
        .sort((a, b) => b.score - a.score)[0];
      if (promo && promo.score > ownScore + MARKET_SWAP_MARGIN && (!bestOutside || promo.score >= bestOutside.score)) {
        const offeredSalary = Math.round(computeSalary(promo.x, CATEGORY_DATA[ck].scale) * (1.15 + Math.random() * 0.25));
        const promoFee = contractBuyoutFee(promo.x, promo.lk);
        if (offeredSalary + promoFee <= t.budget - feesPaid && offeredSalary <= payrollRoom(t, [r.id]) && wouldRiderJoin(promo.x, t, ck, offeredSalary, {
          fromCategoryKey: promo.lk, bikeAvgOffered: bikeAvgOf(t), currentBikeAvg: bikeAvgOf(findTeam(teamsByCategory, promo.lk, promo.fromTeamId)),
        })) {
          teamsByCategory[promo.lk] = teamsByCategory[promo.lk].map((lt) => (lt.id === promo.fromTeamId ? { ...lt, riders: lt.riders.filter((x) => x.id !== promo.x.id) } : lt));
          payFee(teamsByCategory, promo.lk, promo.fromTeamId, promoFee);
          feesPaid += promoFee;
          pool.push({ ...r, seasonsUnsigned: 0, _fromCategoryKey: ck, _fromBikeAvg: bikeAvgOf(t) });
          const { _awaitingPromotion, ...cleanPromo } = promo.x;
          const newRider = { ...cleanPromo, contractYears: proposedContractYears(promo.x, ck), salary: offeredSalary, isNewTeamThisSeason: true, seasonsUnsigned: 0 };
          kept.push(newRider);
          log[ck].push({ type: "ascenso", riderId: photoIdFor(newRider), personId: newRider.id, riderName: newRider.name, text: promoFee ? tx("{0} asciende de {1} a {2} ({3}); su equipo cobra €{4} por su contrato", newRider.name, CATEGORY_DATA[promo.lk].label, CATEGORY_DATA[ck].label, teamDisplayName(t), promoFee.toLocaleString()) : tx("{0} asciende de {1} a {2} ({3})", newRider.name, CATEGORY_DATA[promo.lk].label, CATEGORY_DATA[ck].label, teamDisplayName(t)), category: CATEGORY_DATA[ck].label });
          log[ck].push({ type: "salida", riderId: photoIdFor(r), personId: r.id, riderName: r.name, text: tx("{0} deja {1}: el equipo apuesta por {2}, que sube de {3}", r.name, teamDisplayName(t), newRider.name, CATEGORY_DATA[promo.lk].label), category: CATEGORY_DATA[ck].label });
          return;
        }
      }

      // Equipo de fábrica: antes de renovar a un piloto que acaba contrato
      // mira a los pilotos de los satélites e independientes de su
      // categoría (de su marca o de otra), aunque tengan contrato: un
      // piloto de satélite siempre quiere dar el salto a un oficial
      // (FACTORY_TEAM_APPEAL) y la fábrica paga más. El satélite cubre
      // después su plaza (Fase 2/3). Tus pilotos no se tocan.
      if (t.tier === "Fábrica") {
        const satCand = (teamsByCategory[ck] || [])
          .filter((st) => st.id !== t.id && st.tier !== "Fábrica" && st.id !== categoriesData[ck]?.excludeTeamId)
          .flatMap((st) => st.riders.map((x) => ({ x, st })))
          .filter(({ x }) => !lockedRiderIds.has(x.id) && !x.isNewTeamThisSeason && !x.retiring && x.id !== r.id)
          .map((c) => ({ ...c, score: scoreCandidateForTeam(perceivedRiderForAI(c.x, t), t, { categoryKey: ck, teamBudget: t.budget }) }))
          .sort((a, b) => b.score - a.score)[0];
        if (satCand && satCand.score > ownScore + FACTORY_POACH_MARGIN && (!bestOutside || satCand.score >= bestOutside.score)
          && (!promo || satCand.score >= promo.score)) {
          const offeredSalary = Math.max(satCand.x.salary || 0, Math.round(computeSalary(satCand.x, CATEGORY_DATA[ck].scale) * (1.2 + Math.random() * 0.2)));
          const satFee = contractBuyoutFee(satCand.x, ck);
          if (offeredSalary + satFee <= t.budget - feesPaid && offeredSalary <= payrollRoom(t, [r.id]) && wouldRiderJoin(satCand.x, t, ck, offeredSalary, {
            fromCategoryKey: ck, fromTier: satCand.st.tier, bikeAvgOffered: bikeAvgOf(t), currentBikeAvg: bikeAvgOf(satCand.st),
          })) {
            teamsByCategory[ck] = teamsByCategory[ck].map((st) => (st.id === satCand.st.id ? { ...st, riders: st.riders.filter((x) => x.id !== satCand.x.id), budget: (st.budget || 0) + satFee } : st));
            feesPaid += satFee;
            pool.push({ ...r, seasonsUnsigned: 0, _fromCategoryKey: ck, _fromBikeAvg: bikeAvgOf(t) });
            const { _awaitingPromotion, ...cleanSat } = satCand.x;
            const newRider = { ...cleanSat, contractYears: proposedContractYears(satCand.x, ck), salary: offeredSalary, isNewTeamThisSeason: true, seasonsUnsigned: 0 };
            kept.push(newRider);
            log[ck].push({ type: "fichaje", riderId: photoIdFor(newRider), personId: newRider.id, riderName: newRider.name, text: satFee ? tx("{0} da el salto de {1} al equipo oficial {2}; {1} cobra €{3} por su contrato", newRider.name, teamDisplayName(satCand.st), teamDisplayName(t), satFee.toLocaleString()) : tx("{0} da el salto de {1} al equipo oficial {2}", newRider.name, teamDisplayName(satCand.st), teamDisplayName(t)), category: CATEGORY_DATA[ck].label });
            log[ck].push({ type: "salida", riderId: photoIdFor(r), personId: r.id, riderName: r.name, text: tx("{0} deja {1}: la fábrica apuesta por {2}", r.name, teamDisplayName(t), newRider.name), category: CATEGORY_DATA[ck].label });
            return;
          }
        }
      }

      // Bug fixed: budget only ever nudged a candidate's score down a
      // little (scoreCandidateForTeam), it never actually blocked a
      // signing outright. Now an unaffordable candidate (cash or payroll
      // cap) is simply skipped, the same way a human manager couldn't
      // offer a contract with money they don't have.
      // Bug corregido: antes aquí había un `return` y el piloto que acababa
      // contrato no seguía ni salía al mercado: desaparecía de la partida.
      // Ahora, si no le alcanza, se decide su renovación como siempre.
      const swapSalary = bestOutside ? Math.round(unemployedFairSalary(bestOutside.p, CATEGORY_DATA[ck].scale) * (1.1 + Math.random() * 0.2)) : 0;
      if (bestOutside && bestOutside.score > ownScore + MARKET_SWAP_MARGIN && swapSalary <= t.budget && swapSalary <= payrollRoom(t, [r.id])) {
        const bikeAvgOffered = bikeAvgOf(t);
        const offeredSalary = swapSalary;
        const accepted = wouldRiderJoin(bestOutside.p, t, ck, offeredSalary, {
          fromCategoryKey: bestOutside.p._fromCategoryKey || ck, bikeAvgOffered, currentBikeAvg: bestOutside.p._fromBikeAvg ?? bikeAvgOffered,
          isUnemployed: true, seasonsUnsigned: bestOutside.p.seasonsUnsigned || 0,
        });
        if (accepted) {
          pool = pool.filter((x) => x.id !== bestOutside.p.id);
          pool.push({ ...r, seasonsUnsigned: 0, _fromCategoryKey: ck, _fromBikeAvg: bikeAvgOffered });
          const years = proposedContractYears(bestOutside.p, ck);
          const { _fromCategoryKey, _fromBikeAvg, ...cleanRider } = bestOutside.p;
          const newRider = { ...cleanRider, contractYears: years, salary: offeredSalary, isNewTeamThisSeason: true, seasonsUnsigned: 0 };
          stripRiderFromAllRosters(teamsByCategory, newRider.id, ck, teamId);
          kept.push(newRider);
          const mv = moveLog(bestOutside.p, ck, t, tx("{0} ficha por {1}, que prescinde de {2} tras encontrar una opción mejor en el mercado", newRider.name, teamDisplayName(t), r.name));
          log[ck].push({ type: mv.type, riderId: photoIdFor(newRider), personId: newRider.id, riderName: newRider.name, text: mv.text, category: CATEGORY_DATA[ck].label });
          return;
        }
      }

      // Nothing outside was clearly better (or they said no) — the
      // normal continuity-based renewal roll decides from here.
      const riderExpectationVerdict = t.expectation
        ? evaluateSeasonVsExpectation(riderPosById[r.id], { min: Math.max(1, t.expectation.min * 2 - 1), max: t.expectation.max * 2 })
        : null;
      const continuity = computeContinuityScore(r, t, {
        points, teammatePoints: teammatePts, tier, riderExpectationVerdict, teamExpectationVerdict,
        crashes, injuriesThisSeason: r.injuriesThisSeason || 0, categoryKey: ck, position: riderPosById?.[r.id],
      });
      // Lo que le cabe en la nómina (tope de nómina): si no llega al 80 %
      // de su sueldo justo, no se le puede renovar
      const renewFair = computeSalary(r, CATEGORY_DATA[ck].scale);
      const renewRoom = payrollRoom(t, [r.id]);
      const teamWantsToRenew = renewRoom >= renewFair * 0.8 && Math.random() < continuityToRenewalProbability(continuity);
      // An ambitious rider only settles for staying a fraction as often
      // as a normal one would — most of the time they'd rather test
      // whether somewhere higher comes calling instead of just taking
      // the renewal on offer.
      // Nadie deja su equipo sin tener adónde ir: si quiere irse pero no
      // hay ningún equipo mejor con sitio, se queda
      const riderWillingToStay = teamWantsToRenew ? ((riderWantsToStay(r, t, ck) || !hasBetterSeat(r, t, ck)) && (!isAmbitious || Math.random() < 0.25)) : false;

      if (teamWantsToRenew && riderWillingToStay) {
        const years = isAmbitious ? 1 : proposedContractYears(r, ck);
        kept.push({ ...r, contractYears: years, salary: Math.min(Math.round(renewFair * (0.95 + Math.random() * 0.2)), Math.round(renewRoom)) });
        log[ck].push({ type: "renovacion", riderId: photoIdFor(r), personId: r.id, riderName: r.name, text: tx("{0} renueva con {1} ({2} temporada{3})", r.name, teamDisplayName(t), years, years === 1 ? "" : "s"), category: CATEGORY_DATA[ck].label });
        return;
      }

      pool.push({ ...r, seasonsUnsigned: 0, _fromCategoryKey: ck, _fromBikeAvg: bikeAvgOf(t) });
      const evalLabelForRetire = evaluateRiderSeason(r, points, teammatePts, tier, crashes);
      const lowerKey = CATEGORY_DATA[ck]?.lower;
      // Bug fixed: evaluateRiderSeason's "Mala"/"Desastrosa" label is
      // ENTIRELY relative to the rider's own team's expectation tier —
      // a "title" tier team demands 120-200+ points to avoid a bad
      // grade, meaning a rider who finished 5th in the championship
      // with a genuine race win could still be labeled "Mala" purely
      // for falling short of HIS OWN team's exceptionally high bar,
      // with nothing here ever checking his actual standing. Losing a
      // seat over that is fair (a disappointed factory team letting
      // someone go is realistic); automatically demoting him to a
      // LOWER CATEGORY over the same result is not — plenty of other
      // MotoGP/Moto2 teams would be thrilled to have a top-5, race-
      // winning rider, regardless of what his own team expected of
      // him. Relegation now also requires a genuinely poor absolute
      // result — finishing in the bottom half of the championship,
      // the same bar a real team would actually judge a fallen rider
      // by — on top of the existing team-relative label and age check.
      const totalInCategory = Object.keys(riderPosById || {}).length;
      const ownPosition = riderPosById?.[r.id];
      const genuinelyPoorResult = !ownPosition || !totalInCategory || ownPosition > totalInCategory / 2;
      // (solo si de verdad puede correr abajo: de Moto3 Junior nadie vuelve a Moto4 EC)
      const isRelegation = lowerKey && isFreeAgentEligibleForCategory(r, lowerKey) && r.age <= 26 && genuinelyPoorResult && ["Mala", "Desastrosa"].includes(evalLabelForRetire);
      // (la bajada de categoría, si llega, se cuenta cuando de verdad ficha
      // abajo, con su equipo nuevo; aquí solo sale de su equipo)
      if (renewRoom < renewFair * 0.8 && !isRelegation) {
        log[ck].push({ type: "salida", riderId: photoIdFor(r), personId: r.id, riderName: r.name, text: tx("{0} deja {1}: el equipo no puede pagarle lo que vale", r.name, teamDisplayName(t)), category: CATEGORY_DATA[ck].label });
      } else if (isRelegation || !teamWantsToRenew) {
        log[ck].push({ type: "salida", riderId: photoIdFor(r), personId: r.id, riderName: r.name, text: tx("{0} deja {1} tras una temporada {2}", r.name, teamDisplayName(t), tx(evalLabelForRetire).toLowerCase()), category: CATEGORY_DATA[ck].label });
      } else {
        log[ck].push({ type: "salida", riderId: photoIdFor(r), personId: r.id, riderName: r.name, text: tx("{0} decide no continuar en {1} pese a la renovación ofrecida", r.name, teamDisplayName(t)), category: CATEGORY_DATA[ck].label });
      }
    });
    teamsByCategory[ck] = teamsByCategory[ck].map((team) => (team.id === teamId ? { ...team, riders: kept, ...(feesPaid ? { budget: (team.budget || 0) - feesPaid } : {}) } : team));
  });

  // --- Fase 2.5: cross-category promotion — real teams actively chase
  // the best of the category below instead of only ever drawing from
  // whoever happens to already be a free agent. Runs BEFORE Fase 2's
  // own renewal decisions on purpose (this used to run after — bug
  // fixed): a rider having a genuinely great season wants to test
  // whether a higher category will come calling before ever settling
  // for a renewal with their current team, exactly like a real
  // ambitious athlete would. Running this first means a Moto2 champion
  // gets evaluated for a MotoGP call-up before their own team ever gets
  // the chance to lock them into a renewal — the old order let that
  // renewal happen FIRST, so a standout season in a lower category
  // almost never actually led anywhere, no matter how good it was.
  // A rider poached this way leaves their own category's roster
  // regardless of whether they were about to renew — the same way a
  // real MotoGP call-up overrides a Moto2 rider's plan to stay.
  // Whatever seat they leave behind (here, or from Fase 1 retirements)
  // is a genuine vacancy Fase 2's own continuity-vs-market pass and
  // Fase 3 below both still see normally.
  // WorldWCR's own promotion path is deliberately two entries, not one:
  // placed BEFORE the Sportbike pair (forEach runs in array order), so
  // an exceptional WorldWCR rider gets first crack at a direct
  // Supersport call-up — a real precedent exists for exactly this
  // (Ana Carrasco, WorldWCR's inaugural champion, later raced in
  // Supersport) — before anyone left over falls through to the normal,
  // far more common step up to Sportbike right after. Whichever pass
  // signs a rider first marks them isNewTeamThisSeason, which the
  // other pass's own candidate filter already excludes, so nobody can
  // double-promote in the same transition.
  PROMOTION_PAIRS.forEach(({ higher, lower }) => {
    if (!teamsByCategory[higher] || !teamsByCategory[lower]) return;
    const lowerStandings = categoriesData[lower]?.riderStandings || {};
    const rankedLowerIds = Object.entries(lowerStandings).sort((a, b) => b[1].points - a[1].points).map(([id]) => id);

    // Only genuine Top-10 finishers of the category below are ever
    // actively chased this way — everyone else is already covered
    // naturally once they hit the shared pool in Fase 3. A rider who
    // JUST got a fresh signing this exact same transition (isNewTeamThisSeason
    // — could be the player's own market signing, or an AI one) is
    // excluded here on purpose: overriding a plain renewal with a
    // higher category's call-up is deliberate real-world behavior (see
    // the comment above), but instantly sweeping away someone who was
    // just actively recruited this very transition undermines the
    // decision that was just made, in a way a renewal doesn't.
    // WorldWCR needs its own, much stricter version of this filter.
    // Top-10 (out of a 22-24 rider MotoGP/Superbikes-style grid) is a
    // reasonable "genuinely in contention" slice — but WorldWCR only
    // has 34 riders total across a 6-round season, where a large chunk
    // of the field ties on zero points. Sorting "top 10 by points" in
    // that situation isn't picking the 10 best riders, it's picking 10
    // essentially at random among everyone tied at the bottom — which
    // is exactly how someone genuinely outside position 20 ended up
    // getting promoted. Two changes fix that: a much smaller slice (a
    // real elite handful, not a third of the whole grid), and an
    // explicit potential floor so a team only ever signs someone
    // because they're actually worth it, never just because a promotion
    // pair happened to need a name to fill a slot. The bar is
    // noticeably higher for the rarer direct-to-Supersport jump than
    // for the ordinary step up to Sportbike.
    const isWcrSource = lower === "worldwcr";
    const wcrPotentialFloor = crossoverPotentialFloor(higher, seasonNumber);
    const lowerSlice = isWcrSource ? rankedLowerIds.slice(0, crossoverCandidatePoolSize(seasonNumber)) : rankedLowerIds.slice(0, 10);
    const candidatePool = [];
    lowerSlice.forEach((riderId) => {
      for (const t of teamsByCategory[lower]) {
        const idx = t.riders.findIndex((r) => r.id === riderId);
        if (idx >= 0) {
          // Bug fixed: the player's own team was never excluded from
          // this pool — meaning an AI team in the higher category could
          // poach the player's own rider straight off their roster, with
          // no offer to accept or decline, the moment that rider had a
          // good enough season. Every other AI-vs-AI mechanism in this
          // file (Fase 2's market swaps, Fase 3's vacancy fills) already
          // respects excludeTeamId; this cross-category promotion pass
          // is the one place that check had never been added.
          if (t.id === categoriesData[lower]?.excludeTeamId) break;
          const r = t.riders[idx];
          if (isWcrSource && (r.pa ?? r.potential ?? 0) < wcrPotentialFloor) break;
          // De Moto4 EC a Moto3 de golpe: solo uno de los tres primeros
          // y con un potencial fuera de lo normal
          if (lower === "moto4ec" && higher === "moto3" && (rankedLowerIds.indexOf(riderId) > 2 || (r.pa ?? r.potential ?? 0) < 82)) break;
          // Solo los punteros que acaban contrato y siguen sin decidir
          if (r._awaitingPromotion && !lockedRiderIds.has(r.id) && !r.isNewTeamThisSeason && isFreeAgentEligibleForCategory(r, higher)) candidatePool.push({ rider: r, fromTeamId: t.id });
          break;
        }
      }
    });
    if (!candidatePool.length) return;

    const higherTeamsOrder = [...teamsByCategory[higher]]
      .filter((t) => t.id !== categoriesData[higher].excludeTeamId)
      .sort((a, b) => teamPullingPower(b, higher) - teamPullingPower(a, higher));

    higherTeamsOrder.forEach(({ id: teamId }) => {
      let liveTeam = findTeam(teamsByCategory, higher, teamId);
      while (liveTeam && liveTeam.riders.length < rosterSize(liveTeam) && candidatePool.length) {
        // Un equipo no sube a un chaval de abajo si en el mercado hay
        // alguien claramente mejor sin equipo (un piloto consagrado que se
        // ha quedado libre): esa plaza se decide en la Fase 3
        // (sin contar a quien este mismo equipo acaba de dejar marchar)
        const poolBest = Math.max(-Infinity, ...pool
          .filter((r) => originTeamById[r.id] !== teamId && isFreeAgentEligibleForCategory(r, higher) && passesCrossoverGate(perceivedRiderForAI(r, liveTeam), higher, seasonNumber))
          .map((r) => scoreCandidateForTeam(perceivedRiderForAI(r, liveTeam), liveTeam, { categoryKey: higher, teamBudget: liveTeam.budget }) + seasonAdj(r, higher)));
        const scored = candidatePool
          .map((c, idx) => ({ idx, score: scoreCandidateForTeam(perceivedRiderForAI(c.rider, liveTeam), liveTeam, { categoryKey: higher, teamBudget: liveTeam.budget }) + seasonAdj(c.rider, higher) }))
          .filter(({ score }) => score >= poolBest - 5)
          .sort((a, b) => b.score - a.score);
        let signedIdx = null, signedSalary = null;
        for (const { idx } of scored) {
          const c = candidatePool[idx];
          const offeredSalary = Math.round(computeSalary(c.rider, CATEGORY_DATA[higher].scale) * (1.15 + Math.random() * 0.25));
          // Con contrato (cláusula de ascenso): además, la compensación a su equipo
          if (offeredSalary + contractBuyoutFee(c.rider, lower) > liveTeam.budget || offeredSalary > payrollRoom(liveTeam)) continue;
          const accepted = wouldRiderJoin(c.rider, liveTeam, higher, offeredSalary, {
            fromCategoryKey: lower, bikeAvgOffered: bikeAvgOf(liveTeam), currentBikeAvg: bikeAvgOf(findTeam(teamsByCategory, lower, c.fromTeamId)),
          });
          if (accepted) { signedIdx = idx; signedSalary = offeredSalary; break; }
        }
        if (signedIdx === null) break; // nobody left in the pool wants THIS particular team
        const { rider, fromTeamId } = candidatePool[signedIdx];
        teamsByCategory[lower] = teamsByCategory[lower].map((t) => (t.id === fromTeamId ? { ...t, riders: t.riders.filter((r) => r.id !== rider.id) } : t));
        const clauseFee = contractBuyoutFee(rider, lower);
        payFee(teamsByCategory, lower, fromTeamId, clauseFee);
        payFee(teamsByCategory, higher, teamId, -clauseFee);
        const years = proposedContractYears(rider, higher);
        const { _awaitingPromotion, ...riderClean } = rider;
        const newRider = { ...riderClean, contractYears: years, salary: signedSalary, isNewTeamThisSeason: true, seasonsUnsigned: 0 };
        applyRiderToTeam(teamsByCategory, higher, teamId, newRider);
        log[higher].push({ type: "ascenso", riderId: photoIdFor(newRider), personId: newRider.id, riderName: newRider.name, text: clauseFee ? tx("{0} asciende de {1} a {2} ({3}); su equipo cobra €{4} por su contrato", newRider.name, CATEGORY_DATA[lower].label, CATEGORY_DATA[higher].label, teamDisplayName(findTeam(teamsByCategory, higher, teamId)), clauseFee.toLocaleString()) : tx("{0} asciende de {1} a {2} ({3})", newRider.name, CATEGORY_DATA[lower].label, CATEGORY_DATA[higher].label, teamDisplayName(findTeam(teamsByCategory, higher, teamId))), category: CATEGORY_DATA[higher].label });
        candidatePool.splice(signedIdx, 1);
        liveTeam = findTeam(teamsByCategory, higher, teamId);
      }
    });
  });

  // --- Fase 2.6: los punteros a los que nadie ha subido deciden ahora:
  // renuevan un año con su equipo o salen al mercado ---
  Object.entries(teamsByCategory).forEach(([ck, teams]) => {
    teamsByCategory[ck] = teams.map((t) => {
      if (!t.riders.some((r) => r._awaitingPromotion)) return t;
      const riders = [];
      const nonAwaiting = t.riders.filter((x) => !x._awaitingPromotion || x._awaitingPromotion === "clausula").length;
      let renewedHere = 0;
      t.riders.forEach((r) => {
        if (!r._awaitingPromotion) { riders.push(r); return; }
        const { _awaitingPromotion, ...clean } = r;
        // Cláusula de ascenso sin llamada: sigue con su contrato
        if (_awaitingPromotion === "clausula") { riders.push(clean); return; }
        // Solo si aún le queda sitio: durante el año el equipo, contando
        // con perderle, puede haber cerrado ya sus dos plazas
        const fair26 = computeSalary(clean, CATEGORY_DATA[ck].scale);
        // (sin contar a los punteros que aún esperan, él incluido)
        const room26 = payrollRoom(t, t.riders.filter((x) => x._awaitingPromotion === true && !riders.some((y) => y.id === x.id)).map((x) => x.id));
        // (en Moto2, a un veterano de 26 o más fuera de los cinco primeros se
        // le renueva menos: Moto2 es para formar pilotos)
        const stay26 = ck === "moto2" && clean.age >= 26 && (riderPosByIdByCategory.moto2?.[clean.id] ?? 99) > 5 ? 0.3 : 0.8;
        if (nonAwaiting + renewedHere < 2 && room26 >= fair26 * 0.8 && riderWantsToStay(clean, t, ck) && Math.random() < stay26) {
          renewedHere += 1;
          riders.push({ ...clean, contractYears: 1, salary: Math.min(Math.round(fair26 * (1 + Math.random() * 0.15)), Math.round(room26)) });
          log[ck].push({ type: "renovacion", riderId: photoIdFor(clean), personId: clean.id, riderName: clean.name, text: tx("{0} renueva con {1} ({2} temporada{3})", clean.name, teamDisplayName(t), 1, ""), category: CATEGORY_DATA[ck].label });
        } else {
          pool.push({ ...clean, seasonsUnsigned: 0, _fromCategoryKey: ck, _fromBikeAvg: bikeAvgOf(t) });
          log[ck].push({ type: "salida", riderId: photoIdFor(clean), personId: clean.id, riderName: clean.name, text: tx("{0} decide no continuar en {1} pese a la renovación ofrecida", clean.name, teamDisplayName(t)), category: CATEGORY_DATA[ck].label });
        }
      });
      return { ...t, riders };
    });
  });

  // --- Fase 3: vacancies, ordered by how attractive the buying team is ---
  const vacancies = [];
  Object.entries(teamsByCategory).forEach(([ck, teams]) => {
    teams.forEach((t) => {
      if (t.id === categoriesData[ck].excludeTeamId) return;
      for (let i = t.riders.length; i < rosterSize(t); i++) vacancies.push({ categoryKey: ck, teamId: t.id });
    });
  });
  // Primero se cierran las categorías de arriba: así quien se queda sin
  // sitio en MotoGP ya lo sabe cuando WorldSBK reparte sus plazas
  vacancies.sort((a, b) => ((CATEGORY_RANK[b.categoryKey] ?? 0) - (CATEGORY_RANK[a.categoryKey] ?? 0))
    || (teamPullingPower(findTeam(teamsByCategory, b.categoryKey, b.teamId), b.categoryKey) - teamPullingPower(findTeam(teamsByCategory, a.categoryKey, a.teamId), a.categoryKey)));

  const fillVacancy = ({ categoryKey, teamId }, finalPass) => {
    const team = findTeam(teamsByCategory, categoryKey, teamId);
    if (!team || team.riders.length >= rosterSize(team)) return; // already filled by an earlier vacancy in this same pass

    // Same tightening as the promotion-pairs pass above, and for the
    // same reason: this pool is shared across every category. Checking
    // gender directly (via passesCrossoverGate, not just
    // _fromCategoryKey === "worldwcr") is deliberate — a female rider
    // sitting in the pool as a hand-authored free agent
    // (data/freeAgentLegends.js) never carries that marker at all,
    // since she was never dynamically released from a WorldWCR team
    // this transition, so checking only the marker let every static
    // female free agent bypass this entirely. A genuinely capable
    // woman should still be able to find a seat elsewhere; one filling
    // gaps only because nobody else was available should not.
    const eligible = pool.filter((r) => isFreeAgentEligibleForCategory(r, categoryKey) && dropOk(r, categoryKey, finalPass) && passesCrossoverGate(perceivedRiderForAI(r, team), categoryKey, seasonNumber));
    const bikeAvgOffered = bikeAvgOf(team);
    const ranked = eligible
      .map((r) => ({ r, score: scoreCandidateForTeam(perceivedRiderForAI(r, team), team, { categoryKey, teamBudget: team.budget }) + seasonAdj(r, categoryKey) }))
      .sort((a, b) => b.score - a.score);

    let signed = null;
    for (const { r } of ranked) {
      const fairFree = unemployedFairSalary(r, CATEGORY_DATA[categoryKey].scale);
      const offeredSalary = fitOffer(Math.round(fairFree * (1 + Math.random() * 0.15)), Math.min(team.budget, payrollRoom(team)), fairFree);
      if (offeredSalary == null) continue;
      const accepted = wouldRiderJoin(r, team, categoryKey, offeredSalary, {
        fromCategoryKey: r._fromCategoryKey || categoryKey, bikeAvgOffered, currentBikeAvg: r._fromBikeAvg ?? bikeAvgOffered,
        isUnemployed: true, seasonsUnsigned: r.seasonsUnsigned || 0,
      });
      if (accepted) { signed = { rider: r, salary: offeredSalary }; break; }
    }

    // Último recurso en las canteras, antes de inventarse un debutante: el
    // equipo que no puede pagar a nadie (llega al mercado con la caja a
    // cero) se lleva a uno de los que esperan en la bolsa por lo mismo que
    // le iba a costar ese debutante, el sueldo mínimo. Lo acepta siempre
    // quien todavía no ha corrido nunca; los demás, si les compensa.
    // Bug corregido: estos equipos generaban un regen nuevo por cada plaza
    // (de 4 a 16 por temporada) con la bolsa llena de chavales sin equipo.
    if (!signed && finalPass && ROOKIE_ELIGIBLE_CATEGORIES.includes(categoryKey)) {
      for (const { r } of ranked) {
        const debutant = !(r.history || []).length && !Object.values(r.careerRaces || {}).some((n) => n > 0);
        const accepted = debutant || wouldRiderJoin(r, team, categoryKey, MIN_RIDER_SALARY, {
          fromCategoryKey: r._fromCategoryKey || categoryKey, bikeAvgOffered, currentBikeAvg: r._fromBikeAvg ?? bikeAvgOffered,
          isUnemployed: true, seasonsUnsigned: r.seasonsUnsigned || 0,
        });
        if (accepted) { signed = { rider: r, salary: MIN_RIDER_SALARY }; break; }
      }
    }

    if (signed) {
      pool = pool.filter((r) => r.id !== signed.rider.id);
      const years = proposedContractYears(signed.rider, categoryKey);
      const { _fromCategoryKey, _fromBikeAvg, ...cleanRider } = signed.rider;
      const newRider = { ...cleanRider, contractYears: years, salary: signed.salary, isNewTeamThisSeason: true, seasonsUnsigned: 0 };
      stripRiderFromAllRosters(teamsByCategory, newRider.id, categoryKey, teamId);
      applyRiderToTeam(teamsByCategory, categoryKey, teamId, newRider);
      // Bug fixed: this local copy of the category ranking was missing
      // worldwcr — the exact same class of bug already found twice
      // elsewhere in this file — meaning a WorldWCR-origin signing here
      // would silently log as a plain "fichaje" instead of correctly
      // showing as an "ascenso"/"descenso". Reusing the one shared
      // definition (categoryRankDelta) means there's only one place
      // left that can ever go stale.
      const { type: logType, text } = moveLog(signed.rider, categoryKey, team, tx("{0} ficha por {1}", newRider.name, teamDisplayName(team)));
      log[categoryKey].push({ type: logType, riderId: photoIdFor(newRider), personId: newRider.id, riderName: newRider.name, text, category: CATEGORY_DATA[categoryKey].label });
    } else if (!finalPass) {
      // Primera pasada sin fichaje: el hueco se resuelve en la segunda
    } else if (ROOKIE_ELIGIBLE_CATEGORIES.includes(categoryKey)) {
      // Nobody in the whole pool wanted this seat — a fresh prospect
      // gets their shot instead, exactly like the old rookie fallback.
      // Only ever happens in the four entry categories (see the branch
      // below for MotoGP/Moto2/WorldSBK, which never generate anyone
      // new at all).
      // Bug fixed: this always generated a male rookie regardless of
      // category, since makeRookie defaults to gender "M" — harmless
      // everywhere else, but WorldWCR requires every rider to be
      // female (isFreeAgentEligibleForCategory enforces this for the
      // free-agent POOL, but a freshly-created rookie never passes
      // through that filter at all, since it isn't drawn from the pool
      // in the first place).
      const rookie = makeRookie(CATEGORY_DATA[categoryKey].scale, categoryKey, categoryKey === "worldwcr" ? "F" : "M");
      applyRiderToTeam(teamsByCategory, categoryKey, teamId, rookie);
      log[categoryKey].push({ type: "debut", riderId: photoIdFor(rookie), personId: rookie.id, riderName: rookie.name, text: tx("{0} debuta con {1} ({2} años)", rookie.name, teamDisplayName(team), rookie.age), category: CATEGORY_DATA[categoryKey].label });
    } else {
      // Bug fixed: MotoGP, Moto2 and WorldSBK used to fall back to
      // generating a brand-new rookie here too, just like the entry
      // categories above — meaning a vacancy nobody in the market
      // wanted could still end up "filled" by a rider who came from
      // absolutely nowhere. Nobody debuts directly into these three in
      // real life; every rider already works their way up through an
      // entry category first. So instead of ever creating someone new,
      // this forces a real, EXISTING rider into the seat.
      // Bug fixed: this used to check the general free-agent pool
      // FIRST and only fall back to the feeder category if the pool
      // was completely empty — meaning a mediocre free agent from a
      // totally unrelated category (a released WorldSPB rider, say)
      // could get force-signed into MotoGP ahead of a genuinely good
      // Moto2 rider, just because the pool happened to have someone in
      // it at all. A real MotoGP team desperate for a body pulls up
      // from Moto2 first — that's who they actually know and scout —
      // and only reaches into the wider free-agent pool if the feeder
      // category itself has nobody eligible left to give up.
      let forced = null;
      let forcedFromTeamId = null;
      // Categorías de las que puede tirar: la suya de abajo y, si no
      // tiene (Moto2 ECh, Stock ECh), las que la alimentan según
      // PROMOTION_PAIRS, en ese orden de prioridad
      const feeders = [...new Set([CATEGORY_DATA[categoryKey]?.lower, ...PROMOTION_PAIRS.filter((pp) => pp.higher === categoryKey).map((pp) => pp.lower)])]
        .filter((fk) => fk && teamsByCategory[fk]);
      let forcedFromCat = null;
      const feederRiders = (fk, strict) => teamsByCategory[fk]
        .filter((t) => t.id !== categoriesData[fk]?.excludeTeamId)
        .flatMap((t) => t.riders
          .filter((r) => !lockedRiderIds.has(r.id) && (strict ? !r.isNewTeamThisSeason : originTeamById[r.id] === t.id) && isFreeAgentEligibleForCategory(r, categoryKey))
          .map((r) => ({ r, teamId: t.id })));
      const scoreFor = ({ r, teamId: ftId }) => ({ r, teamId: ftId, score: scoreCandidateForTeam(perceivedRiderForAI(r, team), team, { categoryKey, teamBudget: team.budget }) });
      for (const fk of feeders) {
        const bestFeeder = feederRiders(fk, true)
          .filter(({ r }) => passesCrossoverGate(perceivedRiderForAI({ ...r, _fromCategoryKey: fk }, team), categoryKey, seasonNumber))
          .map(scoreFor)
          .sort((a, b) => b.score - a.score)[0];
        if (bestFeeder) { forced = bestFeeder.r; forcedFromTeamId = bestFeeder.teamId; forcedFromCat = fk; break; }
      }
      // Nadie a la altura y nadie en la bolsa: el mejor disponible de abajo
      if (!forced && !ranked.length) {
        for (const fk of feeders) {
          const best = feederRiders(fk, false).map(scoreFor).sort((a, b) => b.score - a.score)[0];
          if (best) { forced = best.r; forcedFromTeamId = best.teamId; forcedFromCat = fk; break; }
        }
      }
      if (!forced) forced = ranked[0]?.r ?? null;
      // Último recurso: cualquier libre que pueda correr en la categoría
      if (!forced) {
        const anyFree = pool.filter((r) => isFreeAgentEligibleForCategory(r, categoryKey) && !(fromCatOf(r) && categoryRankDelta(categoryKey, fromCatOf(r)) <= -1.5))
          .sort((a, b) => overallRating(b) - overallRating(a))[0];
        if (anyFree) forced = anyFree;
      }
      if (forced) {
        pool = pool.filter((r) => r.id !== forced.id);
        const years = proposedContractYears(forced, categoryKey);
        const offeredSalary = Math.round(computeSalary(forced, CATEGORY_DATA[categoryKey].scale) * (1 + Math.random() * 0.15));
        const { _fromCategoryKey, _fromBikeAvg, ...cleanRider } = forced;
        const newRider = { ...cleanRider, contractYears: years, salary: offeredSalary, isNewTeamThisSeason: true, seasonsUnsigned: 0 };
        if (forcedFromTeamId) {
          teamsByCategory[forcedFromCat] = teamsByCategory[forcedFromCat].map((t) => (
            t.id === forcedFromTeamId ? { ...t, riders: t.riders.filter((r) => r.id !== forced.id) } : t
          ));
        } else {
          stripRiderFromAllRosters(teamsByCategory, newRider.id, categoryKey, teamId);
        }
        applyRiderToTeam(teamsByCategory, categoryKey, teamId, newRider);
        const fromCat = _fromCategoryKey || (forcedFromTeamId ? forcedFromCat : null);
        // Bug fixed: this told the player outright that the signing only
        // happened because "nadie más disponible en el mercado" — an
        // internal detail about HOW the AI resolved an otherwise-empty
        // seat, not something any real team would ever announce about
        // its own signing. Worded now exactly like any other promotion/
        // signing announcement elsewhere in this same summary.
        // (si al final es uno de la propia categoría, es un fichaje, no un ascenso)
        const mv = fromCat && fromCat !== categoryKey && !originCatById[forced.id]
          ? moveLog({ ...forced, _fromCategoryKey: fromCat }, categoryKey, team, "")
          : moveLog(forced, categoryKey, team, tx("{0} ficha por {1}", newRider.name, teamDisplayName(team)));
        log[categoryKey].push({ type: mv.type, riderId: photoIdFor(newRider), personId: newRider.id, riderName: newRider.name, text: mv.text, category: CATEGORY_DATA[categoryKey].label });
      }
      // If there's truly nobody anywhere — an extreme edge case this
      // should never realistically reach — the seat is simply left
      // open rather than conjuring someone from nothing.
    }
  };
  vacancies.forEach((v) => fillVacancy(v, false));

  // --- Fase 3.5: "estrella sin equipo" — a standout free agent left in
  // the pool after every genuine vacancy is filled would, in reality,
  // still draw real interest: a team trades up, releasing its weakest
  // incumbent to sign someone clearly better. A high enough margin is
  // required so this never causes everyday marginal reshuffling — it
  // only stops a rider like a former champion from sitting unsigned
  // purely because no seat happened to be empty.
  const UPGRADE_MARGIN = 15;
  Object.keys(teamsByCategory).forEach((ck) => {
    const teamsOrder = [...teamsByCategory[ck]]
      .filter((t) => t.id !== categoriesData[ck].excludeTeamId)
      .sort((a, b) => teamPullingPower(b, ck) - teamPullingPower(a, ck));

    teamsOrder.forEach(({ id: teamId }) => {
      let liveTeam = findTeam(teamsByCategory, ck, teamId);
      if (!liveTeam || liveTeam.riders.length < rosterSize(liveTeam)) return; // a genuine vacancy already got first pick in Fase 3
      let changed = true;
      // Bug fixed: this loop can run several times in a row for the
      // same team — each pass compares the CURRENT weakest rider
      // against the pool again, so a rider signed in one pass can
      // themselves get outbid and swapped back out in a LATER pass of
      // this exact same while loop, all within this one transition.
      // The roster itself was always fine (never more than 2 at any
      // point — every pass is a strict 1-for-1 swap), but the log
      // used to record BOTH the earlier "ficha por" and the later
      // "queda libre tras la mejora" for that same rider, back to
      // back, in the SAME market summary. Read from outside, that
      // looks exactly like a team signing two people and immediately
      // being forced to cut one — three riders fighting over two
      // seats — when what actually happened was a team quietly
      // comparing several candidates before settling, something a
      // real team's own internal process would never publish a blow-
      // by-blow account of either. chainSignings tracks any rider
      // signed within THIS team's own chain so far; if that same
      // rider later gets bumped again in this same chain, their
      // earlier "fichaje" entry is removed instead of logging a
      // same-transition signing-then-release pair.
      const chainSignings = {};
      while (changed) {
        changed = false;
        // Bajar de categoría aquí solo por la salida natural (un equipo de
        // WorldSBK cambia a su piloto más flojo por uno de MotoGP sin sitio)
        const eligible = pool.filter((r) => isFreeAgentEligibleForCategory(r, ck) && dropOk(r, ck) && passesCrossoverGate(perceivedRiderForAI(r, liveTeam), ck, seasonNumber));
        if (!eligible.length) break;
        const teamBudget = liveTeam.budget;
        // Lo cerrado es sagrado: solo se puede soltar a quien no tenga un
        // acuerdo cerrado esta temporada
        // (ni a quien acaba de fichar en este mismo mercado: nadie ficha a
        // alguien para soltarlo al momento)
        const riderScores = liveTeam.riders.map((r) => (lockedRiderIds.has(r.id) || r.isNewTeamThisSeason ? Infinity : scoreCandidateForTeam(r, liveTeam, { categoryKey: ck, teamBudget })));
        // (equipos de 1 a 3 plazas: el más flojo de todos)
        const weakestIdx = riderScores.reduce((best, v, i) => (v < riderScores[best] ? i : best), 0);
        if (riderScores[weakestIdx] === Infinity) break;
        const weakest = liveTeam.riders[weakestIdx];
        if (weakest.injury && weakest.injury.sidelined) break; // never mid-treatment — same rule the in-season version already follows
        const weakestScore = riderScores[weakestIdx];

        const ranked = eligible
          .map((r) => ({ r, score: scoreCandidateForTeam(perceivedRiderForAI(r, liveTeam), liveTeam, { categoryKey: ck, teamBudget }) + seasonAdj(r, ck) }))
          .filter(({ score }) => score > weakestScore + UPGRADE_MARGIN)
          .sort((a, b) => b.score - a.score);

        for (const { r } of ranked) {
          const bikeAvgOffered = bikeAvgOf(liveTeam);
          let offeredSalary = Math.round(unemployedFairSalary(r, CATEGORY_DATA[ck].scale) * (1.1 + Math.random() * 0.2));
          // Bug fixed: releasing your OWN rider mid-contract to make
          // room used to be completely free — no cost at all, even
          // though poaching an equivalent rider FROM another team
          // always required paying that team compensation
          // (needsTeamCompensation). Same idea applies here: cutting a
          // rider loose before their contract is up has a real cost
          // (fireRiderCost, the same formula the mid-season upgrade
          // mechanism already uses), and the team needs to genuinely be
          // able to afford BOTH that and the new rider's salary — not
          // just have the new salary nudge their score down a little.
          const releaseCost = fireRiderCost(weakest);
          const offered35 = fitOffer(offeredSalary, Math.min(liveTeam.budget - releaseCost, payrollRoom(liveTeam, [weakest.id])), unemployedFairSalary(r, CATEGORY_DATA[ck].scale));
          if (offered35 == null) continue;
          offeredSalary = offered35;
          const accepted = wouldRiderJoin(r, liveTeam, ck, offeredSalary, {
            fromCategoryKey: r._fromCategoryKey || ck, bikeAvgOffered, currentBikeAvg: r._fromBikeAvg ?? bikeAvgOffered,
            isUnemployed: true, seasonsUnsigned: r.seasonsUnsigned || 0,
          });
          if (!accepted) continue;
          pool = pool.filter((x) => x.id !== r.id);
          pool.push({ ...weakest, seasonsUnsigned: 0, _fromCategoryKey: ck, _fromBikeAvg: bikeAvgOffered });
          const years = proposedContractYears(r, ck);
          const { _fromCategoryKey, _fromBikeAvg, ...cleanRider } = r;
          const newRider = { ...cleanRider, contractYears: years, salary: offeredSalary, isNewTeamThisSeason: true, seasonsUnsigned: 0 };
          stripRiderFromAllRosters(teamsByCategory, newRider.id, ck, teamId);
          teamsByCategory[ck] = teamsByCategory[ck].map((t) => (
            t.id === teamId ? { ...t, budget: t.budget - releaseCost, riders: [...t.riders.filter((x) => x.id !== weakest.id), newRider] } : t
          ));
          const priorChainEntry = chainSignings[weakest.id];
          if (priorChainEntry) {
            // weakest was itself signed earlier in this same chain —
            // from outside this transition, they never really joined
            // at all, so their earlier "fichaje" line is removed
            // rather than logging a contradictory pair.
            log[ck] = log[ck].filter((e) => e !== priorChainEntry);
            delete chainSignings[weakest.id];
          } else {
            log[ck].push({ type: "salida", riderId: photoIdFor(weakest), personId: weakest.id, riderName: weakest.name, text: tx("{0} queda libre tras la mejora de plantilla de {1}", weakest.name, teamDisplayName(liveTeam)), category: CATEGORY_DATA[ck].label });
          }
          const mv = moveLog(r, ck, liveTeam, tx("{0} ficha por {1}, que prescinde de {2} para mejorar la plantilla", newRider.name, teamDisplayName(liveTeam), weakest.name));
          const fichajeEntry = { type: mv.type, riderId: photoIdFor(newRider), personId: newRider.id, riderName: newRider.name, text: mv.text, category: CATEGORY_DATA[ck].label };
          log[ck].push(fichajeEntry);
          chainSignings[newRider.id] = fichajeEntry;
          changed = true;
          liveTeam = findTeam(teamsByCategory, ck, teamId);
          break;
        }
      }
    });
  });

  // --- Fase 3.6: segunda pasada de vacantes, ya con los pilotos que la
  // fase de estrellas ha dejado libres; solo aquí se recurre a debutantes
  // o a llamar de urgencia a alguien de la categoría de abajo.
  vacancies.forEach((v) => fillVacancy(v, true));
  // Un ascenso de urgencia deja un hueco en el equipo de abajo, y ese
  // hueco no estaba en la lista: se repasan las plazas hasta que no quede
  // ningún equipo de la IA con menos de dos pilotos (o nadie a quien fichar)
  for (let round = 0; round < 4; round++) {
    const left = [];
    Object.entries(teamsByCategory).forEach(([ck, teams]) => teams.forEach((t) => {
      if (t.id === categoriesData[ck]?.excludeTeamId) return;
      for (let i = t.riders.length; i < rosterSize(t); i++) left.push({ categoryKey: ck, teamId: t.id });
    }));
    if (!left.length) break;
    left.sort((a, b) => (CATEGORY_RANK[b.categoryKey] ?? 0) - (CATEGORY_RANK[a.categoryKey] ?? 0));
    left.forEach((v) => fillVacancy(v, true));
  }

  // Bug fixed: every rider released to `pool` throughout this whole
  // function (age-outs, non-renewals, roster upgrades, substitute
  // releases — every pool.push above) kept their season's real result
  // sitting in that category's own riderStandings, but nothing here
  // ever turned it into an actual history entry before they landed in
  // the shared pool. App.jsx already does exactly this
  // (applyPoolHistory) for the player's own played category — but
  // this function is what handles every OTHER, background category,
  // and never called it at all. A rider who raced a full season in a
  // background category and then left it (age limit, released,
  // whatever) would show real career totals (races/podiums/wins tallied
  // elsewhere) but an empty season-by-season history, as if that
  // season had simply never happened.
  const standingsByCategory = {};
  Object.entries(categoriesData).forEach(([ck, catData]) => { standingsByCategory[ck] = catData.riderStandings || {}; });
  pool = applyPoolHistory(pool, standingsByCategory, seasonNumber);

  // Final safety net, deliberately unconditional: whatever the exact
  // sequence of renewals, market swaps, promotions and vacancy-fills
  // that ran above, no team should ever come out of this function
  // holding more than 2 riders. Every individual step earlier in this
  // file re-checks capacity immediately before adding anyone — real
  // review confirmed that — but a season-end pass this deep, spanning
  // several distinct phases that each mutate the shared teamsByCategory
  // structure, is exactly the kind of place a genuine edge case can
  // still slip through undetected. Rather than keep hunting for one
  // specific interleaving that might not even be the actual cause,
  // this guarantees the OUTCOME directly, the same way the live
  // mid-season market already does (applyConfirmedNegotiations): keep
  // the best 2 by current ability, release anyone past that back to
  // the free-agent pool. A rider bumped this way is never lost and
  // never dragged down into some unrelated lower category the way an
  // overcommitted rider used to be before this existed — they land
  // exactly where a real, competitive free agent belongs.
  Object.keys(teamsByCategory).forEach((ck) => {
    teamsByCategory[ck] = teamsByCategory[ck].map((t) => {
      if (t.id === categoriesData[ck]?.excludeTeamId) return t; // the player's own roster decisions are theirs alone
      if (t.riders.length <= rosterSize(t)) return t;
      const sorted = [...t.riders].sort((a, b) => (lockedRiderIds.has(b.id) - lockedRiderIds.has(a.id)) || (overallRating(b) - overallRating(a)));
      const bumped = sorted.slice(rosterSize(t));
      bumped.forEach((r) => {
        pool.push({ ...r, contractYears: 0, isNewTeamThisSeason: false, seasonsUnsigned: 0, _fromCategoryKey: ck, _fromBikeAvg: bikeAvgOf(t) });
        log[ck]?.push({ type: "salida", riderId: photoIdFor(r), personId: r.id, riderName: r.name, text: tx("{0} queda libre: {1} no podía mantener a los tres pilotos que había reunido para la próxima temporada.", r.name, teamDisplayName(t)), category: CATEGORY_DATA[ck].label });
      });
      return { ...t, riders: sorted.slice(0, rosterSize(t)) };
    });
  });

  // Para el resumen del mercado: de dónde viene y a dónde va cada piloto
  // (equipo y categoría), además del texto
  const finalTeamOf = {};
  Object.entries(teamsByCategory).forEach(([ck, teams]) => teams.forEach((t) => t.riders.forEach((r) => { finalTeamOf[r.id] = { teamId: t.id, cat: ck }; })));
  Object.keys(log || {}).forEach((ck) => {
    log[ck] = (log[ck] || []).map((e) => {
      if (!e || !e.personId) return e;
      const dest = finalTeamOf[e.personId];
      return {
        ...e,
        fromTeamId: originTeamById[e.personId] ?? null,
        fromCat: originCatById[e.personId] ?? null,
        toTeamId: e.type === "retiro" || e.type === "salida" ? null : (dest?.teamId ?? null),
        toCat: e.type === "retiro" || e.type === "salida" ? null : (dest?.cat ?? null),
        years: dest ? (teamsByCategory[dest.cat] || []).find((t) => t.id === dest.teamId)?.riders.find((x) => x.id === e.personId)?.contractYears ?? null : null,
        // dónde acaba de verdad (también para quien sale de su equipo)
        endTeamId: dest?.teamId ?? null,
        endCat: dest?.cat ?? null,
      };
    })
      // Quien sale y vuelve a firmar por su mismo equipo en este mercado no
      // se ha ido: no es una salida y su "fichaje" es en realidad una renovación
      .filter((e) => !(e && e.type === "salida" && e.endTeamId && e.endTeamId === e.fromTeamId))
      .map((e) => {
        if (!e || e.type !== "fichaje" || !e.toTeamId || e.toTeamId !== e.fromTeamId) return e;
        const t = (teamsByCategory[e.toCat] || []).find((x) => x.id === e.toTeamId);
        const y = e.years || 1;
        return { ...e, type: "renovacion", text: tx("{0} renueva con {1} ({2} temporada{3})", e.riderName, t ? teamDisplayName(t) : "", y, y === 1 ? "" : "s") };
      });
  });

  return { teamsByCategory, pool, retiredRiders };
}

/* Lo que un equipo puede ofrecer a un libre: lo que quería ofrecerle o, si
   no le cabe (caja o tope de nómina), lo que le cabe, siempre que llegue al
   60 % de su sueldo justo; si no, nada. Antes, si no le cabía lo que quería,
   ni lo intentaba, y un piloto de 90 de media sin sitio acababa en WorldSBK
   en vez de aceptar cobrar menos por seguir en MotoGP (ya decide él si le
   compensa: wouldRiderJoin mira el sueldo). */
function fitOffer(desired, affordable, fair) {
  const offer = Math.min(desired, Math.floor(affordable));
  return offer >= fair * 0.6 && offer > 0 ? Math.round(offer) : null;
}

function bikeAvgOf(team) {
  if (!team?.bike) return 60;
  const vals = Object.values(team.bike);
  return vals.reduce((s, v) => s + v, 0) / vals.length;
}

function findTeam(teamsByCategory, categoryKey, teamId) {
  return (teamsByCategory[categoryKey] || []).find((t) => t.id === teamId) || null;
}

function applyRiderToTeam(teamsByCategory, categoryKey, teamId, rider) {
  // Una chica que corre fuera de WorldWCR pasa a la escalera mixta
  if (rider.gender === "F" && categoryKey !== "worldwcr" && !rider.mixedLadder) rider = { ...rider, mixedLadder: true };
  const existingNumbers = teamsByCategory[categoryKey].flatMap((t) => t.riders.map((r) => r.number)).filter(Number.isFinite);
  const finalRider = (Number.isFinite(rider.number) && !existingNumbers.includes(rider.number))
    ? rider
    : { ...rider, number: assignUniqueNumber(existingNumbers) };
  teamsByCategory[categoryKey] = teamsByCategory[categoryKey].map((t) => (t.id === teamId ? { ...t, riders: [...t.riders, finalRider] } : t));
}

/**
 * A substitute's contract is temporary by definition — it exists only to
 * cover an injured rider's seat, and never survives past the season it
 * was created in unless the market separately hands them a real
 * contract. Called once per category at the very start of the
 * season-end market pass, so any substitute released here is
 * immediately back in the shared pool and eligible to be signed
 * permanently in that same market pass if a team happens to want them.
 *
 * Every team ends up with `substitutes: {}`; nothing about `team.riders`
 * (the actual titular/contracted riders) is touched here.
 */
export function releaseSubstitutesToPool(teams, freeAgentPool, log, categoryLabel) {
  let pool = [...freeAgentPool];
  const teamsReleased = teams.map((t) => {
    const subs = Object.values(t.substitutes || {});
    if (!subs.length) return t;
    subs.forEach((sub) => {
      // El probador del equipo que acababa el año sustituyendo a un titular
      // sigue siendo su probador: no va al mercado (iba una copia, y otra
      // fábrica podía ficharla: el mismo piloto de probador en dos equipos)
      if (!sub || sub.id === t.testRider?.id) return;
      pool.push({ ...sub, contractYears: 0, isNewTeamThisSeason: false, seasonsUnsigned: 0 });
      if (log) log.push({ type: "salida", riderId: photoIdFor(sub), personId: sub.id, riderName: sub.name, text: tx("{0} finaliza su cesión temporal en {1} y vuelve a agentes libres", sub.name, teamDisplayName(t)), category: categoryLabel });
    });
    return { ...t, substitutes: {} };
  });
  return { teams: teamsReleased, pool };
}

export function getLowerTeamsFor(catKey, otherCatsObj) {
  const lk = CATEGORY_DATA[catKey]?.lower;
  return lk && otherCatsObj[lk] ? otherCatsObj[lk].teams : null;
}

/* Find the best rider a team could realistically sign right now: the top
   candidate from the category below (if any) or from the frozen free
   agent pool. Returns null if nothing is available. */


export function findBestReplacement(lowerTeams, freeAgentsPool) {
  let best = null;
  let source = null;
  let fromTeamId = null;
  if (lowerTeams) {
    lowerTeams.forEach((t) => {
      t.riders.forEach((r) => {
        if (!best || overallRating(r) > overallRating(best)) { best = r; source = "lower"; fromTeamId = t.id; }
      });
    });
  }
  (freeAgentsPool || []).forEach((r) => {
    if (!best || overallRating(r) > overallRating(best)) { best = r; source = "freeagent"; fromTeamId = null; }
  });
  return best ? { rider: best, source, fromTeamId } : null;
}

/* ---------------------------------------------------------------------- */
/* Small UI atoms                                                          */
/* ---------------------------------------------------------------------- */


export function pickBestFreeAgentSub(pool, categoryKey, budget, scale, team, marketNegotiations = []) {
  if (!pool || !pool.length) return null;
  // Bug fixed: a rider with an already-confirmed (or still-pending)
  // negotiation to join a DIFFERENT team next season could still get
  // picked up as a substitute for someone else entirely in the
  // meantime — pickBestFreeAgentSub had no idea she was already
  // spoken for. Once picked as a sub she's removed from the pool and
  // tucked away in a team's substitutes slot, which
  // applyConfirmedNegotiations never looks inside — so when the
  // season transition came to actually move her onto the team she'd
  // agreed to join, it couldn't find her anywhere and the whole
  // signing quietly fell through, leaving her free again as if
  // nothing had ever been agreed.
  const spokenForIds = new Set((marketNegotiations || [])
    .filter((n) => !["failed", "withdrawn"].includes(n.status))
    .map((n) => n.riderId));
  const eligible = pool.filter((r) => isFreeAgentEligibleForCategory(r, categoryKey) && isRealisticSubstitute(r, categoryKey) && substituteHireCost(r, scale) <= (budget ?? 0) && !(r.injury && r.injury.sidelined && r.injury.gpRemaining > 0) && !spokenForIds.has(r.id));
  if (!eligible.length) return null;
  const scored = eligible.map((r) => ({
    r,
    score: overallRating(r) + (r.age >= 27 ? 3 : 0) - (r.salary || 0) / 3000000,
  })).sort((a, b) => b.score - a.score);
  // A short substitute stint is a much lower bar than a real contract —
  // no salary negotiation, no long-term commitment — so this leans on
  // wouldRiderJoin exactly like a real signing would, just with a
  // token salary and isUnemployed always true (their actual pay for
  // stepping in is handled separately via substituteHireCost). This is
  // what stops a free MotoGP-caliber legend from reflexively taking
  // any open seat regardless of category: the same prestige-gap logic
  // that already governs real signings decides whether they'd bother.
  for (const { r } of scored) {
    if (!team) return r; // some callers (e.g. background-only contexts) may not have a team handy — fall back to the old behavior
    if (wouldRiderJoin(r, team, categoryKey, r.salary || 0, { fromCategoryKey: r._fromCategoryKey || categoryKey, isUnemployed: false, seasonsUnsigned: r.seasonsUnsigned || 0 })) {
      return r;
    }
  }
  return null;
}

/* Runs a team through everything that happens to it after a race: income,
   R&D progress (AI-directed unless it's the player's own team), and — new
   here — injury bookkeeping. A rider who raced themself gets their crash
   possibly turned into an injury; a rider already sidelined just has
   their recovery clock tick down; when a substitute's stint ends they go
   back into the shared free-agent pool. `poolRef` is a mutable
   { pool: [...] } box so callers can thread the shared free-agent list
   through many teams/categories in one pass; `notifQueue` collects
   {type, text} entries for the Notification Center. */
/* Very rare: an AI team fires a rider mid-season, but only when several
   red flags line up at once (well into the season, low morale, low
   upside, poor current level) AND there's a clearly better free agent
   actually available and affordable. */


export function aiMaybeFireRider(team, categoryKey, ctx, poolRef, notifQueue) {
  if (!team.riders || team.riders.length < 2) return team;
  // Give a rider (and the team itself) a fair stretch of the season to
  // settle in before this is even considered.
  if ((ctx.roundIndex ?? 0) < (ctx.totalRounds ?? 22) * 0.35) return team;
  // A team expecting to fight at the front stays a little more alert to
  // the market than one with modest ambitions — but this is still a
  // rare check per race weekend either way, never every round.
  const ambitionFactor = team.expectation ? clamp(1.4 - team.expectation.min * 0.04, 0.65, 1.35) : 1;
  if (Math.random() > 0.035 * ambitionFactor) return team;

  const teamBudget = team.budget || 0;
  // The weakest of the two, judged the exact same way the rest of the
  // market values a candidate (prestige, current form, age, potential —
  // never just raw CA) — not only genuine disasters get reconsidered,
  // any real upgrade opportunity does.
  const scored = team.riders.map((r) => scoreCandidateForTeam(r, team, { categoryKey, teamBudget }));
  const weakestIdx = scored.reduce((best, v, i) => (v < scored[best] ? i : best), 0);
  const weakest = team.riders[weakestIdx];
  if (weakest.injury && weakest.injury.sidelined) return team; // never mid-treatment
  if (weakest.onLoan) return team; // cedido a otro equipo: vuelve cuando acabe la cesión
  // Quien ya tiene contrato (o renovación) para el año que viene no se
  // toca: lo cerrado es sagrado
  if ((weakest.contractYears ?? 0) > 1) return team;
  // Ni quien está negociando su renovación o ya la ha cerrado: la
  // renovación se aplica en este mismo GP y el despido no puede pisarla
  if ((ctx.marketNegotiations || []).some((n) => n.kind === "renewal" && n.riderId === weakest.id && n.toTeamId === team.id
    && !["failed", "withdrawn"].includes(n.status))) return team;

  const eligiblePool = poolRef.pool.filter((r) => isFreeAgentEligibleForCategory(r, categoryKey)
    && !(r._fromCategoryKey && categoryRankDelta(categoryKey, r._fromCategoryKey) < 0 && !isNaturalDrop(r._fromCategoryKey, categoryKey))
    && passesCrossoverGate(perceivedRiderForAI(r, team), categoryKey, ctx.seasonNumber));
  const ranked = eligiblePool
    .map((r) => ({ r, score: scoreCandidateForTeam(perceivedRiderForAI(r, team), team, { categoryKey, teamBudget }) }))
    .filter(({ score }) => score > scored[weakestIdx] + 15)
    .sort((a, b) => b.score - a.score);
  if (!ranked.length) return team;

  const fCost = fireRiderCost(weakest);
  const bikeAvgVal = bikeAvgOf(team);
  for (const { r: better } of ranked) {
    const sCost = Math.round(overallRating(better) * 5000);
    if (fCost + sCost > teamBudget) continue;
    // Bug fixed: this used ctx.scale ?? 1 even though categoryKey — the
    // correct source of truth for scale — is already a direct parameter
    // of this function. If ctx.scale ever came through missing (this
    // runs from the live, mid-season tick, not the season-end engine),
    // the offered salary silently defaulted to MotoGP's scale for
    // whatever category this actually was.
    const offeredSalary = Math.round(unemployedFairSalary(better, CATEGORY_DATA[categoryKey]?.scale ?? ctx.scale ?? 1) * (1.05 + Math.random() * 0.2));
    const accepted = wouldRiderJoin(better, team, categoryKey, offeredSalary, {
      fromCategoryKey: better._fromCategoryKey || categoryKey, bikeAvgOffered: bikeAvgVal, currentBikeAvg: better._fromBikeAvg ?? bikeAvgVal,
      isUnemployed: true, seasonsUnsigned: better.seasonsUnsigned || 0,
    });
    if (!accepted) continue;

    poolRef.pool = poolRef.pool.filter((r) => r.id !== better.id);
    poolRef.pool = [...poolRef.pool, { ...weakest, contractYears: 0, isNewTeamThisSeason: false, _fromCategoryKey: categoryKey, _fromBikeAvg: bikeAvgVal }];
    notifQueue.push({ type: "market", category: categoryKey, riderId: photoIdFor(weakest), personId: weakest.id, riderName: weakest.name, text: tx("{0} rescinde el contrato de {1} en plena temporada y ficha a {2} para reforzar la plantilla.", teamDisplayName(team), weakest.name, better.name) });

    // Fichaje de urgencia: hasta final de temporada. El año que viene se
    // decide en el mercado, como el de cualquier otro
    const years = 1;
    const { _fromCategoryKey, _fromBikeAvg, ...cleanBetter } = better;
    const remaining = team.riders.filter((r) => r.id !== weakest.id);
    return {
      ...team,
      budget: teamBudget - fCost - sCost,
      riders: [...remaining, { ...cleanBetter, contractYears: years, salary: offeredSalary, isNewTeamThisSeason: true }],
    };
  }
  return team;
}

