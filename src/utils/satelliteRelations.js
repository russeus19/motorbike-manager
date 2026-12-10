import { clamp } from "./random.js";
import { bikeAvg } from "./bikeDevelopment.js";
import { seasonRoundCount } from "./economy.js";
import { brandOfferToSatellite, ensureManufacturerContract, objectivePerformance, satelliteOfferValue, MANUFACTURER_CONTRACT_YEARS } from "./manufacturerNegotiation.js";
import { DEFAULT_MOTOGP_BIKE_TIERS } from "../data/motogpBikeTiers.js";
import { teamDisplayName } from "./teamNaming.js";
import { tx } from "../i18n/index.js";

/*
 * Relación del equipo oficial (el del jugador, en MotoGP) con sus
 * satélites: cada uno tiene una satisfacción (0-100) que se mueve cada GP
 * según las motos que le das, cómo va la moto de la marca, sus
 * resultados y cómo le has tratado. Si baja, pide cosas; si baja mucho,
 * da un ultimátum y, si no lo atiendes, se va con otra marca. A cambio,
 * cada satélite paga el alquiler de sus motos y aporta datos de
 * desarrollo (capacidad técnica).
 *
 * Estado: game.satelliteRelations[teamName] = {
 *   mood, grievance, goodwill, priority, promise: { season } | null,
 *   request: { type, wants, season, createdRound, expiresRound } | null,
 *   ultimatum: { wants, season, deadlineRound } | null,
 *   cooldownUntil, negotiatedRound, renewedSeason, history: [..] }
 */

export const SAT_REQUEST_AT = 55;
export const SAT_ULTIMATUM_AT = 35;
const REQUEST_GPS = 3;
const ULTIMATUM_GPS = 4;
const COOLDOWN_GPS = 4;
// Alquiler por moto y GP (a escala de MotoGP)
export const SAT_LEASE = { customerTop: 15000, previous: 9000 };
// Datos de desarrollo: capacidad técnica por moto satélite en pista
export const SAT_DATA_PER_SEAT = 3;
// Lo que cuesta a tu oficina técnica adelantar los paquetes a un satélite
export const SAT_PRIORITY_COST = 5;

export const SAT_CONCESSIONS = {
  customerTop: { label: tx("Darle la cliente-top"), sub: tx("La próxima temporada correrá con tus dos motos cliente-top, aunque se las quites al otro satélite.") },
  priority: { label: tx("Prioridad en paquetes"), sub: tx("Tus mejoras le llegan un GP después de estrenarlas, en vez de dos. Ocupa capacidad técnica de tu fábrica.") },
  renew: { label: tx("Renovar con condiciones"), sub: tx("Alargar su contrato con la marca, con lo que incluyas en esta oferta.") },
};

const count = (arr, v) => (arr || []).filter((x) => x === v).length;

/** ¿El jugador lleva el equipo oficial de su marca en MotoGP? */
export function playerIsMotoGpFactory(g) {
  if (g?.category !== "motogp" || !g.playerTeam) return false;
  const tiers = (g.motogpSeatTiers || DEFAULT_MOTOGP_BIKE_TIERS)[g.playerTeam.name];
  return Boolean(tiers?.length && tiers.every((t) => t === "factory"));
}

/** Satélites de la marca del jugador (los que corren con sus motos esta temporada). */
export function playerSatellites(g) {
  if (!playerIsMotoGpFactory(g)) return [];
  const tiersMap = g.motogpSeatTiers || DEFAULT_MOTOGP_BIKE_TIERS;
  return (g.rivalTeams || []).filter((t) => {
    const tiers = tiersMap[t.name];
    return t.manufacturer === g.playerTeam.manufacturer && tiers?.length && !tiers.every((x) => x === "factory");
  });
}

function satTiers(g, team) {
  return (g.motogpSeatTiers || DEFAULT_MOTOGP_BIKE_TIERS)[team.name] || [];
}

/** Lo que este satélite puede pedir o recibir ahora mismo. */
export function availableConcessions(g, team, rel) {
  const tiers = satTiers(g, team);
  const out = [];
  // Solo hay dos motos cliente-top: si ya se las prometiste a otro, no hay más
  const promisedElsewhere = Object.entries(g.satelliteRelations || {}).some(([n, r]) => n !== team.name && r?.promise);
  if (count(tiers, "previous") > 0 && !rel?.promise && !promisedElsewhere) out.push("customerTop");
  if (!rel?.priority && (count(tiers, "customerTop") > 0 || rel?.promise)) out.push("priority");
  out.push("renew");
  return out;
}

function contractYears(team) {
  return ensureManufacturerContract(team, "motogp")?.yearsLeft ?? MANUFACTURER_CONTRACT_YEARS;
}

/** Hacia dónde tiende la satisfacción de un satélite, con su desglose. */
export function satelliteMoodTarget(g, team, rel, satellites) {
  const tiers = satTiers(g, team);
  const cT = count(tiers, "customerTop");
  const prev = count(tiers, "previous");
  const parts = [];
  const add = (key, label, value) => { if (Math.round(value)) parts.push({ key, label, value: Math.round(value) }); };

  // La moto de la marca frente a la mejor moto oficial de la parrilla
  const tiersMap = g.motogpSeatTiers || DEFAULT_MOTOGP_BIKE_TIERS;
  const works = [g.playerTeam, ...(g.rivalTeams || [])].filter((t) => tiersMap[t.name]?.every((x) => x === "factory"));
  const best = Math.max(...works.map((t) => bikeAvg(t.bike)));
  const own = bikeAvg(g.playerTeam.bike);

  // Una moto del año pasado molesta menos si la marca es la mejor de la
  // parrilla (Gresini y VR46 llevan años con la Ducati del año anterior,
  // y contentos): de -5 con la mejor moto a -10 si la marca va 3 o más
  // puntos por detrás. Antes siempre -10, y un satélite de la mejor marca
  // acababa dando un ultimátum aunque no le faltara nada.
  const prevPenalty = 5 + clamp(best - own, 0, 3) * (5 / 3);
  add("bikes", prev ? tx("Motos del año pasado") : tx("Motos cliente-top"), cT * 6 - prev * prevPenalty);
  if (satellites.some((o) => o.name !== team.name && count(satTiers(g, o), "customerTop") > cT)) add("rival", tx("El otro satélite tiene mejores motos"), -6);
  add("bike", tx("Nivel de la moto"), -clamp((best - own) * 2, 0, 14) + (best - own < 0.5 ? 4 : 0));

  // Resultados frente a los demás satélites de la parrilla
  const peers = (g.rivalTeams || []).filter((t) => tiersMap[t.name] && !tiersMap[t.name].every((x) => x === "factory"));
  const standings = g.riderStandings || {};
  const avg = peers.length ? peers.reduce((s, t) => s + objectivePerformance(t, standings), 0) / peers.length : 0;
  add("results", tx("Sus resultados"), clamp((objectivePerformance(team, standings) - avg) * 90, -12, 12));

  if (rel?.priority) add("priority", tx("Prioridad en paquetes"), 7);
  if (rel?.promise) add("promise", tx("Cliente-top prometida"), 8);
  if (rel?.request) add("waiting", tx("Espera tu respuesta"), -3);
  const last = (g.round ?? 0) >= Math.floor(seasonRoundCount("motogp") / 2);
  if (contractYears(team) <= 1 && last && rel?.renewedSeason !== g.seasonNumber) add("contract", tx("Contrato sin renovar"), -4);
  if (rel?.goodwill) add("goodwill", tx("Buena relación"), rel.goodwill);
  if (rel?.grievance) add("grievance", tx("Agravios"), -rel.grievance);

  const target = clamp(60 + parts.reduce((s, p) => s + p.value, 0), 5, 95);
  return { target, parts };
}

function freshRel(mood) {
  return { mood, grievance: 0, goodwill: 0, priority: false, promise: null, request: null, ultimatum: null, cooldownUntil: 0, negotiatedRound: null, renewedSeason: null };
}

/** Al cambiar de temporada, lo que va por rondas empieza de cero. */
function rollSeason(rel, g) {
  if (rel.season === g.seasonNumber) return;
  rel.season = g.seasonNumber;
  rel.cooldownUntil = 0;
  rel.negotiatedRound = null;
  rel.leaving = null;
  if (rel.request && rel.request.season !== g.seasonNumber) rel.request = null;
  if (rel.ultimatum && rel.ultimatum.season !== g.seasonNumber) rel.ultimatum = null;
}

function pickRequest(g, team, rel) {
  const avail = availableConcessions(g, team, rel);
  const round = g.round ?? 0;
  if (contractYears(team) <= 1 && round >= 5 && rel.renewedSeason !== g.seasonNumber) {
    const extra = avail.find((c) => c !== "renew");
    return { type: "renew", wants: rel.mood < 48 && extra ? ["renew", extra] : ["renew"] };
  }
  if (avail.includes("customerTop")) return { type: "customerTop", wants: ["customerTop"] };
  if (avail.includes("priority")) return { type: "priority", wants: ["priority"] };
  return null;
}

/** Lo que reclama un satélite en su ultimátum: todo lo que puedas darle
 * (si ya lo tiene todo, que mejore la moto: entonces solo vale que su
 * satisfacción se recupere antes del plazo). */
function ultimatumWants(g, team, rel) {
  return availableConcessions(g, team, rel).filter((c) => c !== "renew" || contractYears(team) <= 1);
}

/** Motos y beneficios que te dan ahora mismo tus satélites. */
export function satelliteBenefits(g, satellites = playerSatellites(g), relations = g.satelliteRelations || {}) {
  const scale = 1;
  let lease = 0; let seats = 0; let priorityTeams = 0;
  satellites.forEach((t) => {
    satTiers(g, t).forEach((tier) => {
      if (tier === "factory") return;
      seats += 1;
      lease += Math.round((SAT_LEASE[tier] || 0) * scale);
    });
    if (relations[t.name]?.priority) priorityTeams += 1;
  });
  return { lease, seats, dataBonus: seats * SAT_DATA_PER_SEAT, priorityCost: priorityTeams * SAT_PRIORITY_COST };
}

/** Capacidad técnica que suman (o restan) los satélites, guardada en el
 * equipo del jugador para computeTechCapacity. */
export function withSatelliteData(g, relations = g.satelliteRelations || {}) {
  if (!g?.playerTeam) return g;
  if (!playerIsMotoGpFactory(g)) {
    return g.playerTeam.satelliteData ? { ...g, playerTeam: { ...g.playerTeam, satelliteData: null } } : g;
  }
  const b = satelliteBenefits(g, playerSatellites(g), relations);
  return { ...g, playerTeam: { ...g.playerTeam, satelliteData: { seats: b.seats, bonus: b.dataBonus, cost: b.priorityCost } } };
}

/** Equipos con prioridad en paquetes (para la cola de entregas). */
export function priorityTeamNames(g) {
  if (!playerIsMotoGpFactory(g)) return null;
  const names = Object.entries(g.satelliteRelations || {}).filter(([, r]) => r?.priority).map(([n]) => n);
  return names.length ? new Set(names) : null;
}

/**
 * Después de cada GP: mueve la satisfacción, abre o cierra peticiones y
 * ultimátums, ejecuta las amenazas y cobra el alquiler de las motos.
 * Devuelve la partida actualizada (pura salvo el azar).
 */
export function satellitesAfterGp(g, rand = Math.random) {
  if (!g) return g;
  if (!playerIsMotoGpFactory(g)) {
    const cleared = g.satelliteRelations && Object.keys(g.satelliteRelations).length ? { ...g, satelliteRelations: {} } : g;
    return withSatelliteData(cleared, {});
  }
  const round = g.round ?? 0;
  const last = seasonRoundCount("motogp") - 1;
  const satellites = playerSatellites(g);
  const names = new Set(satellites.map((t) => t.name));
  const prev = g.satelliteRelations || {};
  const relations = {};
  const notes = [];
  let rivalTeams = g.rivalTeams;
  // Se va actualizando: si un satélite se va a otra marca, el siguiente ya lo ve (tope de satélites por marca)
  let allTeams = [g.playerTeam, ...(g.rivalTeams || [])];

  satellites.forEach((team) => {
    const name = teamDisplayName(team);
    let rel = prev[team.name] ? { ...prev[team.name] } : null;
    if (!rel) rel = freshRel(satelliteMoodTarget(g, team, null, satellites).target);

    // Promesa de la cliente-top: se comprueba en cuanto empieza la temporada siguiente
    if (rel.promise && rel.promise.season < g.seasonNumber) {
      const kept = !satTiers(g, team).includes("previous");
      if (kept) { rel.goodwill = Math.min(20, (rel.goodwill || 0) + 6); }
      else { rel.grievance = Math.min(40, (rel.grievance || 0) + 22); notes.push(tx("{0} acusa a la marca de romper su promesa: no le has dado las motos cliente-top que le prometiste.", name)); }
      rel.promise = null;
    }
    if (rel.request && rel.request.season !== g.seasonNumber) rel.request = null;
    if (rel.ultimatum && rel.ultimatum.season !== g.seasonNumber) rel.ultimatum = null;
    // Temporada nueva: los plazos van por rondas, así que empiezan de cero
    // (si no, la espera entre peticiones del año pasado las bloqueaba todo el año)
    rollSeason(rel, g);

    rel.grievance = Math.max(0, (rel.grievance || 0) - 1);
    rel.goodwill = Math.max(0, (rel.goodwill || 0) - 1);
    const { target } = satelliteMoodTarget(g, team, rel, satellites);
    rel.mood = clamp(Math.round((rel.mood + (target - rel.mood) * 0.3 + (rand() - 0.5) * 3) * 10) / 10, 0, 100);

    if (team.pendingManufacturerSwitch) {
      rel.request = null; rel.ultimatum = null; rel.leaving = team.pendingManufacturerSwitch;
      relations[team.name] = rel;
      return;
    }

    // Petición sin respuesta
    if (rel.request && round >= rel.request.expiresRound) {
      rel.request = null;
      rel.grievance = Math.min(40, rel.grievance + 8);
      rel.cooldownUntil = round + COOLDOWN_GPS;
      notes.push(tx("{0} se queja de que la marca ni siquiera ha contestado a su petición.", name));
    }

    // Plazo del ultimátum
    if (rel.ultimatum && round >= rel.ultimatum.deadlineRound) {
      rel.ultimatum = null;
      rel.cooldownUntil = round + COOLDOWN_GPS;
      if (rel.mood >= 45) {
        notes.push(tx("{0} retira su ultimátum: de momento sigue con la marca.", name));
      } else {
        const others = [...new Set(allTeams.filter((t) => t.tier === "Fábrica" && t.manufacturer !== team.manufacturer).map((t) => t.manufacturer))];
        let best = null;
        others.forEach((brand) => {
          const offer = brandOfferToSatellite(brand, team, allTeams, g.riderStandings || {}, g.motogpSeatTiers || DEFAULT_MOTOGP_BIKE_TIERS, 0.05);
          if (offer && (!best || offer.value > best.value)) best = offer;
        });
        // Solo se va si de verdad gana algo: antes se iba a cualquier marca
        // que le hiciera una oferta, aunque fuera con una moto peor (un
        // satélite de Ducati acabó en Yamaha)
        const stayValue = satelliteOfferValue(team.manufacturer, satTiers(g, team), allTeams);
        if (best && best.value > stayValue + 0.5) {
          rivalTeams = rivalTeams.map((t) => (t.name === team.name ? { ...t, pendingManufacturerSwitch: best.brand, pendingManufacturerOffer: best.tiers } : t));
          allTeams = [g.playerTeam, ...rivalTeams];
          rel.leaving = best.brand;
          notes.push(tx("{0} cumple su amenaza: rompe con la marca y correrá con motos {1} la próxima temporada.", name, best.brand));
          relations[team.name] = rel;
          return;
        }
        rel.grievance = Math.min(40, rel.grievance + 5);
        notes.push(tx("{0} no ha encontrado hueco en otra marca y se queda, pero la relación está rota.", name));
      }
    }

    // Nuevos asuntos
    if (!rel.ultimatum && rel.mood < SAT_ULTIMATUM_AT && round >= (rel.cooldownUntil || 0) && round <= last - 2) {
      rel.request = null;
      rel.ultimatum = { wants: ultimatumWants(g, team, rel), season: g.seasonNumber, deadlineRound: Math.min(round + ULTIMATUM_GPS, last) };
      notes.push(tx("Ultimátum de {0}: o la marca atiende sus quejas en {1} GP, o buscará otro fabricante.", name, ULTIMATUM_GPS));
    } else if (!rel.ultimatum && !rel.request && rel.mood < SAT_REQUEST_AT && round >= (rel.cooldownUntil || 0) && round <= last - 1) {
      const req = pickRequest(g, team, rel);
      if (req) {
        rel.request = { ...req, season: g.seasonNumber, createdRound: round, expiresRound: Math.min(round + REQUEST_GPS, last) };
        notes.push({
          customerTop: tx("{0} pide a la marca las motos cliente-top para la próxima temporada.", name),
          priority: tx("{0} pide recibir antes los paquetes de mejoras.", name),
          renew: tx("{0} quiere hablar de su renovación con la marca.", name),
        }[req.type]);
      }
    }
    relations[team.name] = rel;
  });

  // Satélites que ya no lo son (se fueron, o cambió de marca el jugador): fuera
  Object.keys(prev).forEach((k) => { if (!names.has(k)) delete relations[k]; });

  const next = { ...g, rivalTeams, satelliteRelations: relations };
  const benefits = satelliteBenefits(next, playerSatellites(next), relations);
  let out = withSatelliteData(next, relations);
  if (benefits.lease > 0) {
    const sum = out.lastEconomySummary;
    const totals = out.seasonEconomyTotals || {};
    out = {
      ...out,
      budget: (out.budget ?? 0) + benefits.lease,
      lastEconomySummary: sum ? { ...sum, income: { ...sum.income, leases: benefits.lease }, net: (sum.net ?? 0) + benefits.lease } : sum,
      seasonEconomyTotals: { ...totals, leases: (totals.leases || 0) + benefits.lease, net: (totals.net || 0) + benefits.lease },
      economyLog: [...(out.economyLog || []).slice(-99), { round, seasonNumber: out.seasonNumber, label: tx("Alquiler de motos a los satélites"), amount: benefits.lease }],
    };
  }
  return { ...out, satelliteNotes: notes };
}

/* --------------------------- Negociación --------------------------- */

/** Probabilidad (0-1) de que el satélite firme la renovación de la
 * oferta (las mejoras sin renovación siempre las acepta): depende de su
 * satisfacción y de lo que pongas encima de la mesa. */
export function satelliteOfferChance(g, team, rel, offer) {
  const wants = rel?.ultimatum?.wants || rel?.request?.wants || [];
  const covers = coversWants(wants, offer);
  if (!offer.renewYears) return 1;
  if (covers && wants.includes("renew")) return 1;
  const tiers = satTiers(g, team);
  let s = ((rel?.mood ?? 60) - 30) / 60;
  if (offer.customerTop) s += 0.22;
  else if (count(tiers, "previous") > 0) s -= 0.05;
  if (offer.priority) s += 0.14;
  s += { 1: 0.08, 2: 0, 3: -0.08 }[offer.renewYears] ?? 0;
  if (rel?.ultimatum) s -= 0.1;
  return clamp(s, 0.03, 0.97);
}

export function coversWants(wants, offer) {
  return wants.every((w) => (w === "renew" ? offer.renewYears > 0 : Boolean(offer[w])));
}

/** Aplica una oferta a la partida. Las mejoras (cliente-top, prioridad)
 * las acepta siempre; `renewAccepted` dice si firma también la renovación. */
export function applySatelliteOffer(g, teamName, offerIn, renewAccepted) {
  const rel = { ...(g.satelliteRelations?.[teamName] || freshRel(60)) };
  const round = g.round ?? 0;
  rollSeason(rel, g);
  rel.negotiatedRound = round;
  const offer = renewAccepted ? offerIn : { ...offerIn, renewYears: 0 };
  if (offerIn.renewYears && !renewAccepted) rel.grievance = Math.min(40, (rel.grievance || 0) + 3);
  if (!offer.customerTop && !offer.priority && !offer.renewYears) {
    return withSatelliteData({ ...g, satelliteRelations: { ...g.satelliteRelations, [teamName]: rel } });
  }
  const wants = rel.ultimatum?.wants || rel.request?.wants || [];
  const covers = coversWants(wants, offer);
  let goodwill = rel.goodwill || 0;
  let rivalTeams = g.rivalTeams;
  const patch = {};
  if (offer.customerTop) {
    rel.promise = { season: g.seasonNumber };
    patch.factoryPromiseCustomerTop = true;
    goodwill += 12;
  }
  if (offer.priority) { rel.priority = true; goodwill += 8; }
  if (offer.renewYears) {
    const team = (g.rivalTeams || []).find((t) => t.name === teamName);
    // Se alarga lo que le quede (yearsLeft cuenta la temporada en curso)
    patch.manufacturerContract = { manufacturer: team?.manufacturer, yearsLeft: Math.min(5, contractYears(team) + offer.renewYears) };
    rel.renewedSeason = g.seasonNumber;
    goodwill += 6;
  }
  rel.goodwill = Math.min(24, goodwill);
  if (covers || (offer.renewYears && (rel.request?.type === "renew" || rel.ultimatum))) {
    rel.request = null;
    rel.ultimatum = null;
    rel.cooldownUntil = round + COOLDOWN_GPS;
  }
  if (Object.keys(patch).length) rivalTeams = rivalTeams.map((t) => (t.name === teamName ? { ...t, ...patch } : t));
  return withSatelliteData({ ...g, rivalTeams, satelliteRelations: { ...g.satelliteRelations, [teamName]: rel } });
}

/** Rechazar su petición sin más. */
export function rejectSatelliteRequest(g, teamName) {
  const rel = g.satelliteRelations?.[teamName];
  if (!rel?.request) return g;
  return { ...g, satelliteRelations: { ...g.satelliteRelations, [teamName]: { ...rel, request: null, grievance: Math.min(40, (rel.grievance || 0) + 12), cooldownUntil: (g.round ?? 0) + COOLDOWN_GPS } } };
}

/** Quitarle la prioridad en paquetes. */
export function revokeSatellitePriority(g, teamName) {
  const rel = g.satelliteRelations?.[teamName];
  if (!rel?.priority) return g;
  return withSatelliteData({ ...g, satelliteRelations: { ...g.satelliteRelations, [teamName]: { ...rel, priority: false, grievance: Math.min(40, (rel.grievance || 0) + 12) } } });
}

/* ------------------------- Fin de temporada ------------------------ */

/**
 * Satélites de la marca del jugador a los que se les acaba el contrato
 * sin haberlo renovado: si están contentos siguen (otros tres años); si
 * no, cuanto peor estén más fácil es que se vayan a la marca que mejor
 * les ofrezca. Corre antes del mercado de satélites de la IA.
 */
export function resolvePlayerSatelliteContracts(teams, playerTeam, relations, riderStandings, tiersMap, rand = Math.random) {
  const notes = [];
  if (!playerTeam || !tiersMap?.[playerTeam.name]?.every((t) => t === "factory")) return { teams, notes };
  let list = [...teams];
  list.forEach((team, i) => {
    if (team.id === playerTeam.id || team.manufacturer !== playerTeam.manufacturer || team.tier === "Fábrica" || team.pendingManufacturerSwitch) return;
    if ((team.manufacturerContract?.yearsLeft ?? MANUFACTURER_CONTRACT_YEARS) > 1) return;
    const mood = relations?.[team.name]?.mood ?? 60;
    const leaveChance = clamp((60 - mood) / 40, 0, 1);
    let best = null;
    if (rand() < leaveChance) {
      const brands = [...new Set(list.filter((t) => t.tier === "Fábrica" && !t.leavingMotoGP && t.manufacturer !== team.manufacturer).map((t) => t.manufacturer))];
      brands.forEach((brand) => {
        const offer = brandOfferToSatellite(brand, team, list, riderStandings, tiersMap, 0.05);
        if (offer && (!best || offer.value > best.value)) best = offer;
      });
    }
    if (best) {
      list = list.map((t, j) => (j === i ? { ...t, pendingManufacturerSwitch: best.brand, pendingManufacturerOffer: best.tiers } : t));
      notes.push(tx("{0} no renueva con la marca: correrá con motos {1} la próxima temporada.", teamDisplayName(team), best.brand));
    } else {
      // Sigue: renovación automática por otros tres años
      list = list.map((t, j) => (j === i ? { ...t, manufacturerContract: { manufacturer: t.manufacturer, yearsLeft: MANUFACTURER_CONTRACT_YEARS + 1 } } : t));
    }
  });
  return { teams: list, notes };
}

/** Plazo de un asunto en GP que quedan, visto desde el GP que viene. */
export function gpsLeft(deadlineRound, upcomingRound) {
  return Math.max(1, deadlineRound - upcomingRound + 1);
}

/** Lo que enseña la interfaz de cada satélite (Escudería, Despacho, negociación). */
export function buildSatelliteView(g) {
  const satellites = playerSatellites(g);
  if (!satellites.length) return [];
  return satellites.map((team) => {
    let rel = g.satelliteRelations?.[team.name] || freshRel(satelliteMoodTarget(g, team, null, satellites).target);
    // Nada de asuntos de otra temporada (sus plazos ya no valen)
    if ((rel.request && rel.request.season !== g.seasonNumber) || (rel.ultimatum && rel.ultimatum.season !== g.seasonNumber)) {
      rel = { ...rel, request: rel.request?.season === g.seasonNumber ? rel.request : null, ultimatum: rel.ultimatum?.season === g.seasonNumber ? rel.ultimatum : null };
    }
    const tiers = satTiers(g, team);
    const { target, parts } = satelliteMoodTarget(g, team, rel, satellites);
    const lease = tiers.reduce((s, t) => s + (SAT_LEASE[t] || 0), 0);
    return {
      name: team.name, team, rel, tiers, target, parts, lease, round: g.round ?? 0,
      data: tiers.filter((t) => t !== "factory").length * SAT_DATA_PER_SEAT,
      contractYears: contractYears(team),
      leaving: team.pendingManufacturerSwitch || null,
      available: availableConcessions(g, team, rel),
      canNegotiate: !team.pendingManufacturerSwitch && !(rel.season === g.seasonNumber && rel.negotiatedRound === (g.round ?? 0)),
    };
  });
}
