import { CATEGORY_DATA } from "../data/categories.js";
import { overallRating, isFreeAgentEligibleForCategory, isRealisticSubstitute, substituteHireCost } from "./riders.js";
import { teamDisplayName } from "./teamNaming.js";
import { seasonResults } from "./raceLog.js";
import { tx } from "../i18n/index.js";

/*
 * Cesiones para cubrir lesiones: un equipo con un piloto de baja puede
 * traerse cedido a uno de otro campeonato (como Lecuona de WorldSBK a
 * MotoGP, o un chaval del Moto2 ECh a Moto2). Paga al piloto (lo mismo que
 * a un sustituto libre) y una compensación a su equipo. El cedido corre
 * solo los GP que dure la baja y vuelve a su equipo; mientras tanto su
 * equipo corre sin él si coincide algún fin de semana.
 *
 * El cedido corre con una copia suya en team.substitutes[idDelLesionado]
 * (con `loan`); en su equipo de origen queda marcado con `onLoan`. Al
 * volver, se le suman a su ficha las carreras hechas y se apunta la cesión
 * en `loanStints` (Trayectoria).
 */

/** De qué campeonatos se traen cedidos para cada categoría. */
export const LOAN_SOURCES = {
  motogp: ["superbikes"],
  moto2: ["moto2ech"],
  moto3: ["moto3junior"],
};

/** Lo que cobra el equipo que cede. */
export function loanFee(rider) {
  return Math.round(Math.max(rider.salary || 0, 20000) * 0.25);
}

/** Lo que cuesta en total una cesión al equipo que la pide. */
export function loanCost(rider, scale) {
  return substituteHireCost(rider, scale) + loanFee(rider);
}

const CAREER_KEYS = ["careerRaces", "careerPodiums", "careerWins", "careerSprintPodiums", "careerSprintWins", "injury"];
// A mitad de temporada también lo de este año (al cerrarla ya se ha reiniciado)
const SEASON_KEYS = ["seasonRaceStarts", "crashesThisSeason"];

function teamsOfCategory(g, cat) {
  if (cat === g.category) return [g.playerTeam, ...(g.rivalTeams || [])].filter(Boolean);
  return g.otherCategories?.[cat]?.teams || [];
}

function standingsOf(g, cat) {
  return cat === g.category ? g.riderStandings || {} : g.otherCategories?.[cat]?.riderStandings || {};
}

/** Puntuación de un candidato a cedido: nivel, juventud (es una
 * oportunidad para demostrar) y cómo le va en su campeonato. */
export function loanScore(rider, ownStandings) {
  const age = rider.age ?? 30;
  let s = overallRating(rider) + (age <= 21 ? 4 : age <= 24 ? 2 : 0);
  const rows = Object.entries(ownStandings || {}).sort((a, b) => (b[1]?.points || 0) - (a[1]?.points || 0));
  const pos = rows.findIndex(([id]) => id === rider.id) + 1;
  if (pos && pos <= 3) s += 3;
  return s;
}

/**
 * Contexto de cesiones de un GP: los candidatos salen de la partida tal
 * como estaba antes de procesarlo; `taken` evita que dos equipos se lleven
 * al mismo piloto esa semana.
 */
export function makeLoanContext(g, marketNegotiations = []) {
  const taken = new Set();
  const spokenFor = new Set((marketNegotiations || []).filter((n) => !["failed", "withdrawn"].includes(n.status)).map((n) => n.riderId));
  function candidates(borrowerCat, borrowerTeam) {
    const out = [];
    (LOAN_SOURCES[borrowerCat] || []).forEach((src) => {
      const st = standingsOf(g, src);
      teamsOfCategory(g, src).forEach((t) => {
        // Un equipo no cede a nadie si ya tiene a uno cedido o de baja
        const out1 = (t.riders || []).some((r) => r.onLoan || taken.has(r.id) || (r.injury && r.injury.sidelined && r.injury.gpRemaining > 0));
        if (out1) return;
        (t.riders || []).forEach((r) => {
          if (r.onLoan || taken.has(r.id) || spokenFor.has(r.id)) return;
          if (r.injury && r.injury.sidelined && r.injury.gpRemaining > 0) return;
          // Las mismas reglas que un sustituto libre: edad y camino de la categoría, y un nivel creíble
          if (!isFreeAgentEligibleForCategory(r, borrowerCat) || !isRealisticSubstitute(r, borrowerCat)) return;
          if (borrowerTeam && t.id === borrowerTeam.id && src === borrowerCat) return;
          out.push({ rider: r, fromCat: src, fromTeamId: t.id, fromTeamName: teamDisplayName(t), playerOwned: t.id === "player" && src === g.category, score: loanScore(r, st) });
        });
      });
    });
    return out.sort((a, b) => b.score - a.score);
  }
  return {
    taken,
    candidates,
    /** El mejor que se puede permitir (o null). */
    best(borrowerCat, borrowerTeam, budget, scale) {
      return candidates(borrowerCat, borrowerTeam).find((c) => loanCost(c.rider, scale) <= (budget ?? 0)) || null;
    },
  };
}

/** Copia del cedido que corre en el equipo que le pide. */
export function loanCopy(c, ownerRider) {
  return {
    ...c.rider,
    isNewTeamThisSeason: true,
    loan: { fromCat: c.fromCat, fromTeamId: c.fromTeamId, fromTeamName: c.fromTeamName, fee: loanFee(c.rider), ownerName: ownerRider?.name || null },
  };
}

function mapTeam(g, cat, teamId, fn) {
  if (cat === g.category) {
    if (g.playerTeam?.id === teamId) return { ...g, playerTeam: fn(g.playerTeam, true) };
    return { ...g, rivalTeams: (g.rivalTeams || []).map((t) => (t.id === teamId ? fn(t, false) : t)) };
  }
  const oc = g.otherCategories?.[cat];
  if (!oc) return g;
  return { ...g, otherCategories: { ...g.otherCategories, [cat]: { ...oc, teams: oc.teams.map((t) => (t.id === teamId ? fn(t, false) : t)) } } };
}

/** La cesión que termina, para su Trayectoria: solo lo de esta cesión (si
 * ya había estado cedido en ese campeonato este año, se descuenta). */
function buildStint(rider, st, cat, teamName, season) {
  const row = st[rider.id];
  const rows = Object.entries(st).sort((a, b) => (b[1]?.points || 0) - (a[1]?.points || 0));
  const position = rows.findIndex(([id]) => id === rider.id) + 1 || null;
  const prev = (rider.loanStints || []).filter((x) => x.season === season && x.category === cat);
  let log = row?.log || null;
  if (log && prev.length) {
    log = Object.fromEntries(Object.entries(log).map(([k, str]) => [k, [...str].map((c, i) => (prev.some((p) => p.log?.[k]?.[i] && p.log[k][i] !== "-") ? "-" : c)).join("")]));
  }
  const points = Math.max(0, (row?.points ?? 0) - prev.reduce((a, p) => a + (p.points || 0), 0));
  return { season, category: cat, teamName, points, position, races: seasonResults(log).length, ...(log ? { log } : {}) };
}

function findLender(g, ev) {
  const teams = teamsOfCategory(g, ev.rider.loan.fromCat);
  return teams.find((t) => t.id === ev.rider.loan.fromTeamId)?.riders.find((r) => r.id === ev.rider.id) || ev.rider;
}

function stintFrom(g, ev) {
  return buildStint(findLender(g, ev), standingsOf(g, ev.toCat), ev.toCat, ev.toTeamName, g.seasonNumber);
}

function returnRider(r, copy, stint, midSeason = true) {
  const merged = { ...r, onLoan: null };
  [...CAREER_KEYS, ...(midSeason ? SEASON_KEYS : [])].forEach((k) => { if (copy[k] !== undefined) merged[k] = copy[k]; });
  return { ...merged, loanStints: [...(r.loanStints || []), stint].slice(-30) };
}

/**
 * Aplica a la partida lo que ha pasado con las cesiones en un GP:
 * empiezan (el equipo de origen cobra y el piloto queda cedido), terminan
 * (vuelve con sus carreras) y las peticiones de tus pilotos.
 */
export function applyLoanEvents(g, events = [], requests = []) {
  if (!g) return g;
  let next = g;
  const notes = [];
  events.forEach((ev) => {
    if (ev.type === "start") {
      // Si entre tanto el piloto se ha lesionado con su equipo (corrían el
      // mismo fin de semana) o ya no está disponible, la cesión no se hace:
      // el asiento queda libre y el equipo busca otro sustituto tras el próximo GP
      const now = teamsOfCategory(next, ev.rider.loan.fromCat).find((t) => t.id === ev.rider.loan.fromTeamId)?.riders.find((r) => r.id === ev.rider.id);
      if (!now || now.onLoan || (now.injury && now.injury.sidelined && now.injury.gpRemaining > 0)) {
        next = mapTeam(next, ev.toCat, ev.toTeamId, (t) => {
          const subs = { ...(t.substitutes || {}) };
          const ownerId = Object.keys(subs).find((k) => subs[k]?.id === ev.rider.id && subs[k]?.loan);
          if (!ownerId) return t;
          delete subs[ownerId];
          return { ...t, substitutes: subs, riders: t.riders.map((r) => (r.id === ownerId && r.injury ? { ...r, injury: { ...r.injury, deferSubstituteDecision: true } } : r)) };
        });
        return;
      }
      const fee = ev.rider.loan?.fee ?? loanFee(ev.rider);
      next = mapTeam(next, ev.rider.loan.fromCat, ev.rider.loan.fromTeamId, (t, isPlayer) => ({
        ...t,
        riders: t.riders.map((r) => (r.id === ev.rider.id ? { ...r, onLoan: { toCat: ev.toCat, toTeamId: ev.toTeamId, toTeamName: ev.toTeamName, ownerName: ev.ownerName, season: next.seasonNumber } } : r)),
        ...(isPlayer ? {} : { budget: (t.budget || 0) + fee }),
      }));
      if (ev.rider.loan.fromTeamId === "player" && ev.rider.loan.fromCat === next.category) {
        next = { ...next, budget: (next.budget || 0) + fee, economyLog: [...(next.economyLog || []).slice(-99), { round: next.round, seasonNumber: next.seasonNumber, label: tx("Cesión de {0}", ev.rider.name), amount: fee }] };
      }
    } else if (ev.type === "end") {
      const stint = stintFrom(next, ev);
      next = mapTeam(next, ev.rider.loan.fromCat, ev.rider.loan.fromTeamId, (t) => ({
        ...t,
        riders: t.riders.map((r) => (r.id === ev.rider.id ? returnRider(r, ev.rider, stint) : r)),
      }));
      if (ev.rider.loan.fromTeamId === "player" && ev.rider.loan.fromCat === next.category) {
        notes.push(tx("{0} vuelve de su cesión en {1}.", ev.rider.name, ev.toTeamName));
      }
    }
  });
  next = repairLoans({ ...next, loanRequests: requests });
  if (!notes.length) return next;
  return { ...next, loanNotes: notes };
}

/** Coherencia: un piloto marcado como cedido cuya copia ya no corre en
 * ningún equipo (p. ej. una partida reparada al cargar) vuelve a estar
 * disponible; y una copia cuyo piloto ya no está cedido se retira. */
export function repairLoans(g) {
  if (!g?.playerTeam) return g;
  const cats = [g.category, ...Object.keys(g.otherCategories || {})];
  const copies = new Set();
  const lent = new Set();
  cats.forEach((cat) => teamsOfCategory(g, cat).forEach((t) => {
    Object.values(t.substitutes || {}).forEach((s) => { if (s?.loan) copies.add(s.id); });
    (t.riders || []).forEach((r) => { if (r.onLoan) lent.add(r.id); });
  }));
  const orphanFlags = [...lent].filter((id) => !copies.has(id));
  const orphanCopies = [...copies].filter((id) => !lent.has(id));
  // Un agente libre nunca está cedido
  if ((g.freeAgents || []).some((r) => r.onLoan || r.loan)) g = { ...g, freeAgents: g.freeAgents.map((r) => (r.onLoan || r.loan ? { ...r, onLoan: null, loan: undefined } : r)) };
  if (!orphanFlags.length && !orphanCopies.length) return g;
  const fix = (t) => {
    const touchR = (t.riders || []).some((r) => r.onLoan && orphanFlags.includes(r.id));
    const subs = t.substitutes || {};
    const dropKeys = Object.keys(subs).filter((k) => subs[k]?.loan && orphanCopies.includes(subs[k].id));
    if (!touchR && !dropKeys.length) return t;
    const rest = { ...subs };
    dropKeys.forEach((k) => delete rest[k]);
    return { ...t, riders: t.riders.map((r) => (r.onLoan && orphanFlags.includes(r.id) ? { ...r, onLoan: null } : r)), substitutes: rest };
  };
  return {
    ...g,
    playerTeam: fix(g.playerTeam),
    rivalTeams: (g.rivalTeams || []).map(fix),
    otherCategories: Object.fromEntries(Object.entries(g.otherCategories || {}).map(([k, c]) => [k, { ...c, teams: (c.teams || []).map(fix) }])),
  };
}

/** Termina todas las cesiones (fin de temporada): las copias de
 * team.substitutes con `loan` vuelven a su equipo. teamsByCat es el mapa
 * categoría → equipos del cierre de temporada; standingsByCat, sus
 * clasificaciones. Devuelve los equipos con los cedidos de vuelta y sin
 * las copias. */
export function endAllLoans(teamsByCat, standingsByCat, seasonNumber) {
  const copies = new Map();
  const cleaned = {};
  Object.entries(teamsByCat).forEach(([cat, teams]) => {
    cleaned[cat] = (teams || []).map((t) => {
      const subs = t.substitutes || {};
      const loanIds = Object.keys(subs).filter((k) => subs[k]?.loan);
      if (!loanIds.length) return t;
      const rest = { ...subs };
      loanIds.forEach((k) => { copies.set(subs[k].id, { copy: subs[k], toCat: cat, toTeamName: teamDisplayName(t) }); delete rest[k]; });
      return { ...t, substitutes: rest };
    });
  });
  const out = {};
  Object.entries(cleaned).forEach(([cat, teams]) => {
    out[cat] = teams.map((t) => {
      if (!(t.riders || []).some((r) => r.onLoan || copies.has(r.id))) return t;
      return {
        ...t,
        riders: t.riders.map((r) => {
          const c = copies.get(r.id);
          if (!c) return r.onLoan ? { ...r, onLoan: null } : r;
          const stint = buildStint(r, standingsByCat[c.toCat] || {}, c.toCat, c.toTeamName, seasonNumber);
          return returnRider(r, c.copy, stint, false);
        }),
      };
    });
  });
  return out;
}

/** Texto de la categoría para los avisos. */
export function catLabel(cat) {
  return CATEGORY_DATA[cat]?.label || cat;
}
