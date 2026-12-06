/**
 * Cláusulas de rescisión en pretemporada ("Completar plantilla").
 *
 * Con el mercado ya cerrado, a quien le falte un piloto puede, además de
 * fichar a un agente libre, pagar la cláusula de un piloto con contrato
 * en cualquier equipo (si es elegible para su categoría). A estas alturas
 * la cláusula cuesta el doble de su valor de mercado — en la economía de
 * la categoría en la que corre — y solo se paga si el piloto firma.
 *
 * El equipo que lo pierde cobra la cláusula y cubre la baja al momento:
 * ficha al mejor agente libre que quiera ir o, si tiene dinero y le
 * convence más, paga a su vez la cláusula de otro piloto (de su categoría
 * o de la inferior). Esa cadena se corta a los dos saltos: a partir de
 * ahí, solo agentes libres.
 *
 * Todo trabaja sobre el objeto de partida `g` y devuelve uno nuevo, para
 * poder usarse dentro de un único setGame.
 */
import { CATEGORY_DATA } from "../data/categories.js";
import { tx } from "../i18n/index.js";
import { mergeNotificationItems } from "./notifications.js";
import { proposedContractYears, wouldRiderJoin } from "./marketAI.js";
import { assignUniqueNumber, computeMarketValue, computeSalary, isFreeAgentEligibleForCategory, overallRating, rosterSize } from "./riders.js";
import { teamDisplayName } from "./teamNaming.js";

export const PRESEASON_CLAUSE_MULT = 2;
/** Máximo de saltos en la cadena de cláusulas entre equipos de la IA. */
const MAX_CHAIN = 2;
/** La IA solo paga una cláusula si no se gasta más que esta parte de su presupuesto. */
const AI_BUDGET_SHARE = 0.4;
/** ...y si el piloto es claramente mejor que el mejor libre. */
const AI_MIN_UPGRADE = 4;

const scaleOf = (ck) => CATEGORY_DATA[ck]?.scale ?? 1;

export function preseasonClauseFor(rider, riderCategoryKey) {
  return Math.round(computeMarketValue(rider, scaleOf(riderCategoryKey)) * PRESEASON_CLAUSE_MULT);
}

/** Equipos de la IA de una categoría (sin el del jugador). */
function aiTeamsOf(g, ck) {
  if (ck === g.category) return g.rivalTeams || [];
  return g.otherCategories?.[ck]?.teams || [];
}
function allCategoryKeys(g) {
  return [g.category, ...Object.keys(g.otherCategories || {})];
}
function findTeam(g, teamId, ck) {
  if (teamId === "player") return g.playerTeam;
  return aiTeamsOf(g, ck).find((t) => t.id === teamId) || null;
}
function mapTeam(g, teamId, ck, fn) {
  if (teamId === "player") return { ...g, playerTeam: fn(g.playerTeam) };
  if (ck === g.category) return { ...g, rivalTeams: (g.rivalTeams || []).map((t) => (t.id === teamId ? fn(t) : t)) };
  const cat = g.otherCategories?.[ck];
  if (!cat) return g;
  return { ...g, otherCategories: { ...g.otherCategories, [ck]: { ...cat, teams: cat.teams.map((t) => (t.id === teamId ? fn(t) : t)) } } };
}
function teamsWithPlayer(g, ck) {
  return ck === g.category ? [g.playerTeam, ...(g.rivalTeams || [])].filter(Boolean) : aiTeamsOf(g, ck);
}

/* Clasificación de la temporada que empieza: la fila del piloto pasa a
   su nueva categoría/equipo (solo si aún no ha corrido). */
function standingsOf(g, ck) {
  return ck === g.category ? (g.riderStandings || {}) : (g.otherCategories?.[ck]?.riderStandings || {});
}
function withStandings(g, ck, rs) {
  if (ck === g.category) return { ...g, riderStandings: rs };
  const cat = g.otherCategories?.[ck];
  return cat ? { ...g, otherCategories: { ...g.otherCategories, [ck]: { ...cat, riderStandings: rs } } } : g;
}
function moveStandingRow(g, riderId, riderName, fromCk, toCk, toTeamName) {
  let next = g;
  if (fromCk) {
    const rs = standingsOf(next, fromCk);
    const row = rs[riderId];
    if (row && !(row.points > 0) && !(row.starts > 0)) {
      const { [riderId]: _drop, ...rest } = rs;
      next = withStandings(next, fromCk, rest);
    }
  }
  const dest = standingsOf(next, toCk);
  if (!dest[riderId]) next = withStandings(next, toCk, { ...dest, [riderId]: { name: riderName, teamName: toTeamName, points: 0 } });
  else next = withStandings(next, toCk, { ...dest, [riderId]: { ...dest[riderId], teamName: toTeamName } });
  return next;
}

/** El dorsal se conserva salvo que ya lo lleve alguien en la categoría de destino. */
function numberFor(g, rider, toCk) {
  const taken = teamsWithPlayer(g, toCk).flatMap((t) => t.riders.map((r) => r.number)).filter((n) => n != null);
  return rider.number != null && !taken.includes(rider.number) ? rider.number : assignUniqueNumber(taken);
}

const isSidelined = (r) => !!(r.injury && r.injury.sidelined && r.injury.gpRemaining > 0);

/** Pilotos titulares con contrato cuya cláusula se puede pagar para
 * correr en `targetCk`. Excluye al equipo `excludeTeamId` y al jugador. */
export function contractedCandidates(g, targetCk, excludeTeamId = null, categoryKeys = null) {
  const out = [];
  (categoryKeys || allCategoryKeys(g)).forEach((ck) => {
    aiTeamsOf(g, ck).forEach((t) => {
      if (t.id === excludeTeamId) return;
      t.riders.forEach((r) => {
        if (isSidelined(r) || !isFreeAgentEligibleForCategory(r, targetCk)) return;
        out.push({ rider: r, team: t, teamName: teamDisplayName(t), categoryKey: ck, clause: preseasonClauseFor(r, ck) });
      });
    });
  });
  return out.sort((a, b) => overallRating(b.rider) - overallRating(a.rider));
}

function news(text, ck) {
  return { type: "market", category: ck, text };
}

/** Saca al piloto de su equipo (cobrando la cláusula) y lo coloca en el
 * equipo comprador. No cubre la baja: eso lo hace coverVacancies. */
function transferWithClause(g, { rider, fromTeamId, fromCk, toTeamId, toCk, clause, contractYears, salary }) {
  let next = mapTeam(g, fromTeamId, fromCk, (t) => ({
    ...t,
    budget: (t.budget || 0) + clause,
    riders: t.riders.filter((r) => r.id !== rider.id),
  }));
  const toTeam = findTeam(next, toTeamId, toCk);
  const signed = { ...rider, number: numberFor(next, rider, toCk), contractYears, salary, isNewTeamThisSeason: true, seasonsUnsigned: 0 };
  delete signed._fromCategoryKey;
  delete signed._fromBikeAvg;
  next = mapTeam(next, toTeamId, toCk, (t) => ({
    ...t,
    budget: toTeamId === "player" ? t.budget : (t.budget || 0) - clause,
    riders: [...t.riders, signed],
  }));
  return moveStandingRow(next, rider.id, rider.name, fromCk, toCk, teamDisplayName(toTeam));
}

/** El equipo de la IA cubre las plazas que le falten, en el acto. */
export function coverVacancies(g, teamId, ck, depth = 0, notes = []) {
  let next = g;
  let team = findTeam(next, teamId, ck);
  let guard = 0;
  while (team && team.riders.length < rosterSize(team) && guard++ < 4) {
    const bikeAvgOffered = team.bike ? (team.bike.aero + team.bike.chasis + team.bike.motor + team.bike.freno + team.bike.electronica) / 5 : 50;
    const scale = scaleOf(ck);
    const freeAgents = (next.freeAgents || []).filter((r) => isFreeAgentEligibleForCategory(r, ck) && !isSidelined(r))
      .sort((a, b) => overallRating(b) - overallRating(a));
    const willingFa = freeAgents.find((r) => wouldRiderJoin(r, team, ck, computeSalary(r, scale), {
      fromCategoryKey: r._fromCategoryKey || ck, bikeAvgOffered, currentBikeAvg: r._fromBikeAvg ?? bikeAvgOffered,
      isUnemployed: true, seasonsUnsigned: r.seasonsUnsigned || 0,
    })) || freeAgents[0] || null;

    // ¿Le convence más pagar la cláusula de alguien de su categoría o de la inferior?
    let bought = null;
    if (depth < MAX_CHAIN) {
      const floor = willingFa ? overallRating(willingFa) + AI_MIN_UPGRADE : 0;
      const cats = [ck, CATEGORY_DATA[ck]?.lower].filter((k) => k && (k === next.category || next.otherCategories?.[k]));
      const targets = contractedCandidates(next, ck, team.id, cats)
        .filter((c) => overallRating(c.rider) >= floor && c.clause <= (team.budget || 0) * AI_BUDGET_SHARE);
      for (const c of targets.slice(0, 6)) {
        const salary = Math.round(computeSalary(c.rider, scale) * (1 + Math.random() * 0.15));
        const fromTeam = findTeam(next, c.team.id, c.categoryKey);
        const fromBike = fromTeam?.bike ? (fromTeam.bike.aero + fromTeam.bike.chasis + fromTeam.bike.motor + fromTeam.bike.freno + fromTeam.bike.electronica) / 5 : bikeAvgOffered;
        if (wouldRiderJoin(c.rider, team, ck, salary, { fromCategoryKey: c.categoryKey, bikeAvgOffered, currentBikeAvg: fromBike, isUnemployed: false })) {
          bought = { ...c, salary };
          break;
        }
      }
    }

    if (bought) {
      next = transferWithClause(next, {
        rider: bought.rider, fromTeamId: bought.team.id, fromCk: bought.categoryKey, toTeamId: team.id, toCk: ck,
        clause: bought.clause, contractYears: proposedContractYears(bought.rider), salary: bought.salary,
      });
      notes.push(news(tx("{0} paga la cláusula de {1} (€{2}) y se lo lleva de {3}.", teamDisplayName(team), bought.rider.name, bought.clause.toLocaleString(), bought.teamName), ck));
      next = coverVacancies(next, bought.team.id, bought.categoryKey, depth + 1, notes);
    } else if (willingFa) {
      const { _fromCategoryKey, _fromBikeAvg, ...clean } = willingFa;
      const signed = { ...clean, number: numberFor(next, clean, ck), contractYears: 1, salary: Math.round(computeSalary(clean, scale) * (1 + Math.random() * 0.15)), isNewTeamThisSeason: true, seasonsUnsigned: 0 };
      next = { ...next, freeAgents: (next.freeAgents || []).filter((r) => r.id !== willingFa.id) };
      next = mapTeam(next, team.id, ck, (t) => ({ ...t, riders: [...t.riders, signed] }));
      next = moveStandingRow(next, signed.id, signed.name, null, ck, teamDisplayName(team));
      notes.push(news(tx("{0} cubre la baja con {1}, que estaba sin equipo.", teamDisplayName(team), signed.name), ck));
    } else {
      break;
    }
    team = findTeam(next, teamId, ck);
  }
  return next;
}

/** El jugador ficha a un piloto con contrato pagando su cláusula
 * (solo cuando el piloto ya ha dicho que sí). Devuelve el juego nuevo,
 * o null si ya no se puede (sin dinero, plantilla llena o el piloto ya
 * no está en ese equipo). */
export function applyPlayerClauseSigning(g, { riderId, fromCk, riderTerms }) {
  if (!g?.playerTeam || g.playerTeam.riders.length >= rosterSize(g.playerTeam)) return null;
  const fromTeam = aiTeamsOf(g, fromCk).find((t) => t.riders.some((r) => r.id === riderId));
  const rider = fromTeam?.riders.find((r) => r.id === riderId);
  if (!rider) return null;
  const clause = preseasonClauseFor(rider, fromCk);
  if (clause > (g.budget || 0)) return null;
  const notes = [news(tx("Pagáis la cláusula de {0} (€{1}) a {2}: ficha por vosotros.", rider.name, clause.toLocaleString(), teamDisplayName(fromTeam)), g.category)];
  let next = transferWithClause(g, {
    rider, fromTeamId: fromTeam.id, fromCk, toTeamId: "player", toCk: g.category,
    clause, contractYears: riderTerms.years, salary: riderTerms.salary,
  });
  next = {
    ...next,
    budget: (next.budget || 0) - clause,
    economyLog: [...(next.economyLog || []).slice(-99), { round: next.round, seasonNumber: next.seasonNumber, label: tx("Cláusula de rescisión: {0}", rider.name), amount: -clause }],
  };
  next = coverVacancies(next, fromTeam.id, fromCk, 0, notes);
  return { ...next, notifications: mergeNotificationItems(next.notifications, notes, next.category) };
}
