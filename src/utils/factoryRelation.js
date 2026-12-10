import { clamp } from "./random.js";
import { seasonRoundCount } from "./economy.js";
import { brandOfferToSatellite, ensureManufacturerContract, objectivePerformance, MANUFACTURER_CONTRACT_YEARS } from "./manufacturerNegotiation.js";
import { DEFAULT_MOTOGP_BIKE_TIERS, isRestrictedMotoGpSatellite } from "../data/motogpBikeTiers.js";
import { overallRating } from "./riders.js";
import { teamDisplayName } from "./teamNaming.js";
import { tx } from "../i18n/index.js";

/*
 * El otro lado de la relación con los satélites: cuando el jugador lleva
 * un equipo satélite de MotoGP, su fábrica tiene una confianza (0-100) en
 * él que se mueve cada GP según sus resultados, cómo responde a lo que le
 * pide la marca y cuánto la aprieta. La confianza decide cuándo le llegan
 * los paquetes de mejoras, cuenta al repartir las motos cliente-top y, si
 * se hunde, la marca le avisa y acaba sin renovarle.
 *
 * Estado: game.factoryRelation = {
 *   brand, mood, grievance, goodwill, cooldownUntil, pressureUntil,
 *   probedSeason, renewedSeason, notRenewing (temporada),
 *   request: { type, season, createdRound, deadlineRound, riderId?, riderName?, rivalName?, base? } | null,
 *   warning: { season, deadlineRound } | null }
 */

export const FACTORY_WARN_AT = 30;
const FACTORY_RECOVER_AT = 40;
export const FACTORY_TRUST_HIGH = 70;
const REQUEST_COOLDOWN_GPS = 4;
const WARNING_GPS = 4;
const RESULTS_GPS = 4;

/* Equipos de Moto2 y Moto3 vinculados a cada marca (su cantera real en 2026). */
const BRAND_JUNIOR_TEAMS = {
  Ducati: ["Italjet Gresini Moto2"],
  KTM: ["Red Bull KTM Ajo", "Red Bull KTM Tech3"],
  Honda: ["Idemitsu Honda Team Asia", "Honda Team Asia"],
  Yamaha: ["Blu Cru Pramac Yamaha Moto2"],
};

export const FACTORY_REQUESTS = {
  renewEarly: { label: tx("Renovar pronto") },
  junior: { label: tx("Fichar a su joven") },
  results: { label: tx("Mejorar los resultados") },
};

/** ¿El jugador lleva un satélite de MotoGP? */
export function playerIsMotoGpSatellite(g) {
  return Boolean(g?.playerTeam && g.category === "motogp" && isRestrictedMotoGpSatellite(g.playerTeam, "motogp", g.motogpSeatTiers || DEFAULT_MOTOGP_BIKE_TIERS));
}

function tiersMapOf(g) {
  return g.motogpSeatTiers || DEFAULT_MOTOGP_BIKE_TIERS;
}

function isSatelliteTeam(g, t) {
  const tiers = tiersMapOf(g)[t.name];
  return Boolean(tiers?.length) && !tiers.includes("factory");
}

/** El otro satélite de la misma marca (si lo hay). */
export function brandMateSatellite(g) {
  return (g.rivalTeams || []).find((t) => t.manufacturer === g.playerTeam.manufacturer && isSatelliteTeam(g, t)) || null;
}

function teamPoints(team, standings) {
  return (team?.riders || []).reduce((s, r) => s + (standings?.[r.id]?.points ?? 0), 0);
}

export function contractYearsOf(g) {
  return ensureManufacturerContract(g.playerTeam, "motogp")?.yearsLeft ?? MANUFACTURER_CONTRACT_YEARS;
}

/** Hacia dónde tiende la confianza de la fábrica, con su desglose. */
export function factoryTrustTarget(g, rel) {
  const parts = [];
  const add = (key, label, value) => { if (Math.round(value)) parts.push({ key, label, value: Math.round(value) }); };
  const standings = g.riderStandings || {};

  // Resultados frente al resto de satélites de la parrilla
  const peers = (g.rivalTeams || []).filter((t) => isSatelliteTeam(g, t));
  const avg = peers.length ? peers.reduce((s, t) => s + objectivePerformance(t, standings), 0) / peers.length : 0;
  add("results", tx("Vuestros resultados"), clamp((objectivePerformance(g.playerTeam, standings) - avg) * 90, -12, 12));

  // Frente al otro satélite de la marca: es con quien os compara
  const mate = brandMateSatellite(g);
  if (mate && Object.keys(standings).length) {
    const diff = teamPoints(g.playerTeam, standings) - teamPoints(mate, standings);
    add("mate", tx("Frente al otro satélite"), clamp(diff / 12, -5, 5));
  }

  const entry = g.motogpBrands?.pendingEntry;
  const toNewBrand = entry?.targetTeamId === "player" && entry.playerOffer === "accepted";
  if (g.playerTeam.pendingManufacturerSwitch || toNewBrand) add("leaving", tx("Os vais a otra marca"), -25);
  if (rel?.probedSeason === g.seasonNumber) add("probed", tx("Habláis con otras marcas"), -6);
  if (rel?.request) add("waiting", tx("Espera vuestra respuesta"), -3);
  if (rel?.goodwill) add("goodwill", tx("Buena relación"), rel.goodwill);
  if (rel?.grievance) add("grievance", tx("Agravios"), -rel.grievance);

  return { target: clamp(60 + parts.reduce((s, p) => s + p.value, 0), 5, 95), parts };
}

/** Cuántos GP antes o después que el resto de satélites te llegan los paquetes (−1, 0 o +1). */
export function factoryPackageOffset(rel, round) {
  if (!rel) return 0;
  if ((rel.pressureUntil ?? -1) >= round || rel.mood >= FACTORY_TRUST_HIGH) return -1;
  if (rel.mood < FACTORY_RECOVER_AT) return 1;
  return 0;
}

/** El mejor joven del programa de la marca que podría subir a tu equipo. */
function juniorCandidate(g) {
  const names = BRAND_JUNIOR_TEAMS[g.playerTeam.manufacturer];
  if (!names) return null;
  const pool = [];
  ["moto2", "moto3"].forEach((ck) => {
    (g.otherCategories?.[ck]?.teams || []).forEach((t) => {
      if (!names.includes(t.name)) return;
      (t.riders || []).forEach((r) => { if (!r.retired && (r.age ?? 30) <= 24) pool.push({ rider: r, ck }); });
    });
  });
  if (!pool.length) return null;
  // Moto2 primero: de Moto3 a MotoGP solo saltan los fenómenos
  pool.sort((a, b) => (a.ck === "moto2" ? 0 : 6) - (b.ck === "moto2" ? 0 : 6) + overallRating(b.rider) - overallRating(a.rider));
  return pool[0];
}

/** ¿Ese piloto correrá contigo el año que viene (ya está o ha firmado)? */
function juniorSigned(g, riderId) {
  if ((g.playerTeam.riders || []).some((r) => r.id === riderId)) return true;
  return (g.marketNegotiations || []).some((n) => n.riderId === riderId && n.toTeamId === g.playerTeam.id && n.status === "confirmed");
}

function pickFactoryRequest(g, rel, round, last) {
  const mid = Math.floor((last + 1) / 2);
  const options = [];
  if (contractYearsOf(g) <= 1 && rel.renewedSeason !== g.seasonNumber && round < mid - 1) options.push("renewEarly");
  // Solo si tienes un hueco que se queda libre: un piloto sin contrato para el año que viene
  if (round >= 4 && round <= last - 5 && (g.playerTeam.riders || []).some((r) => (r.contractYears ?? 0) <= 1)) {
    const cand = juniorCandidate(g);
    if (cand && !juniorSigned(g, cand.rider.id)) options.push("junior");
  }
  if (brandMateSatellite(g) && rel.mood < 55 && round >= 3 && round <= last - RESULTS_GPS) options.push("results");
  if (!options.length) return null;
  const type = options[Math.floor(Math.random() * options.length)];
  const base = { type, season: g.seasonNumber, createdRound: round };
  if (type === "renewEarly") return { ...base, deadlineRound: mid };
  if (type === "junior") {
    const { rider: r, ck } = juniorCandidate(g);
    return { ...base, deadlineRound: last, riderId: r.id, riderName: r.name, riderCat: ck };
  }
  const mate = brandMateSatellite(g);
  const st = g.riderStandings || {};
  return { ...base, deadlineRound: Math.min(round + RESULTS_GPS, last), rivalName: mate.name, base: teamPoints(g.playerTeam, st) - teamPoints(mate, st) };
}

function freshRel(g) {
  const rel = { brand: g.playerTeam.manufacturer, mood: 60, grievance: 0, goodwill: 0, cooldownUntil: 0, request: null, warning: null };
  rel.mood = factoryTrustTarget(g, rel).target;
  return rel;
}

/**
 * Después de cada GP: mueve la confianza de la fábrica, abre y cierra lo
 * que pide y avisa (y deja de contar contigo) si la relación se hunde.
 */
export function factoryRelationAfterGp(g, rand = Math.random) {
  if (!g) return g;
  if (!playerIsMotoGpSatellite(g)) return g.factoryRelation ? { ...g, factoryRelation: null } : g;
  const round = g.round ?? 0;
  const last = seasonRoundCount("motogp") - 1;
  const brand = g.playerTeam.manufacturer;
  let rel = g.factoryRelation && g.factoryRelation.brand === brand ? { ...g.factoryRelation } : freshRel(g);
  const notes = [];
  let next = g;

  // Temporada nueva: los plazos van por rondas
  if (rel.request && rel.request.season !== g.seasonNumber) rel.request = null;
  if (rel.warning && rel.warning.season !== g.seasonNumber) rel.warning = null;
  if (rel.season !== g.seasonNumber) { rel.season = g.seasonNumber; rel.cooldownUntil = 0; rel.pressureUntil = -1; }

  rel.grievance = Math.max(0, (rel.grievance || 0) - 1);
  rel.goodwill = Math.max(0, (rel.goodwill || 0) - 1);
  const { target } = factoryTrustTarget(g, rel);
  rel.mood = clamp(Math.round((rel.mood + (target - rel.mood) * 0.3 + (rand() - 0.5) * 3) * 10) / 10, 0, 100);

  // Una marca que vuelve a MotoGP os quiere como equipo oficial: tu
  // fábrica tiene muchas opciones de enterarse
  const entry = g.motogpBrands?.pendingEntry;
  if (entry?.targetTeamId === "player" && entry.playerOffer === "pending" && rel.brandOfferSeen !== g.seasonNumber) {
    rel.brandOfferSeen = g.seasonNumber;
    if (rand() < 0.5) {
      rel.probedSeason = g.seasonNumber;
      rel.grievance = Math.min(40, (rel.grievance || 0) + 6);
      notes.push(tx("{0} se ha enterado de que {1} os quiere como su equipo oficial.").replace("{0}", brand).replace("{1}", entry.brand));
    }
  }

  if (g.playerTeam.pendingManufacturerSwitch || (entry?.targetTeamId === "player" && entry.playerOffer === "accepted")) {
    rel.request = null; rel.warning = null;
    return { ...next, factoryRelation: rel, factoryNotes: notes };
  }

  // Lo que pidió la marca: ¿cumplido o vencido?
  const req = rel.request;
  if (req) {
    const st = g.riderStandings || {};
    let done = null;
    if (req.type === "renewEarly" && rel.renewedSeason === g.seasonNumber) done = true;
    if (req.type === "junior" && juniorSigned(g, req.riderId)) done = true;
    if (round >= req.deadlineRound && done == null) {
      if (req.type === "results") {
        const mate = (g.rivalTeams || []).find((t) => t.name === req.rivalName);
        done = mate ? teamPoints(g.playerTeam, st) - teamPoints(mate, st) > req.base : true;
      } else done = false;
    }
    if (done === true) {
      rel.goodwill = Math.min(20, (rel.goodwill || 0) + (req.type === "junior" ? 10 : 7));
      notes.push({
        renewEarly: tx("{0} agradece la renovación: la relación sale reforzada."),
        junior: tx("{0} celebra que subáis a {1}: un gesto que no olvidará."),
        results: tx("{0} está satisfecha: habéis terminado por delante de {1}."),
      }[req.type].replace("{0}", brand).replace("{1}", req.type === "junior" ? req.riderName : teamDisplayName((g.rivalTeams || []).find((t) => t.name === req.rivalName) || { name: req.rivalName })));
      rel.request = null;
      rel.cooldownUntil = Math.max(rel.cooldownUntil || 0, round + 2);
    } else if (done === false) {
      rel.grievance = Math.min(40, (rel.grievance || 0) + 8);
      notes.push({
        renewEarly: tx("{0} toma nota: no habéis querido renovar cuando os lo pidió."),
        junior: tx("{0} se queja: no habéis contado con {1}, su piloto."),
        results: tx("{0} esperaba más: no habéis terminado por delante de {1}."),
      }[req.type].replace("{0}", brand).replace("{1}", req.type === "junior" ? req.riderName : teamDisplayName((g.rivalTeams || []).find((t) => t.name === req.rivalName) || { name: req.rivalName })));
      rel.request = null;
      rel.cooldownUntil = Math.max(rel.cooldownUntil || 0, round + 2);
    }
  }

  // Aviso de la marca: si la relación no mejora, no renueva
  if (rel.warning && round >= rel.warning.deadlineRound) {
    rel.warning = null;
    if (rel.mood >= FACTORY_RECOVER_AT) {
      notes.push(tx("{0} da por superada la crisis: de momento sigue contando con vosotros.").replace("{0}", brand));
    } else {
      rel.notRenewing = g.seasonNumber;
      notes.push(tx("{0} os comunica que no renovará: al acabar la temporada tendréis que correr con otra marca.").replace("{0}", brand));
      // El contrato acaba este año, y se reabren las ofertas de las demás marcas
      next = { ...next, playerTeam: { ...next.playerTeam, manufacturerContract: { manufacturer: brand, yearsLeft: 1 } }, satelliteOffers: null };
    }
  }

  if (rel.notRenewing !== g.seasonNumber && !rel.warning && rel.mood < FACTORY_WARN_AT && round <= last - 2) {
    rel.warning = { season: g.seasonNumber, deadlineRound: Math.min(round + WARNING_GPS, last) };
    notes.push(tx("Aviso de {0}: si la relación no mejora en {1} GP, no os renovará.").replace("{0}", brand).replace("{1}", WARNING_GPS));
  } else if (!rel.request && rel.notRenewing !== g.seasonNumber && round >= (rel.cooldownUntil || 0) && rand() < 0.22) {
    const r = pickFactoryRequest(g, rel, round, last);
    if (r) {
      rel.request = r;
      notes.push({
        renewEarly: tx("{0} quiere que renovéis antes de mitad de temporada."),
        junior: tx("{0} os pide que subáis a {1} el año que viene."),
        results: tx("{0} os pide terminar por delante de {1} en los próximos {2} GP."),
      }[r.type].replace("{0}", brand).replace("{1}", r.type === "junior" ? r.riderName : teamDisplayName((g.rivalTeams || []).find((t) => t.name === r.rivalName) || { name: r.rivalName })).replace("{2}", RESULTS_GPS));
    }
  }

  return { ...next, factoryRelation: rel, factoryNotes: notes };
}

/* --------------------- Lo que haces tú con la marca --------------------- */

/** Lo que suma o resta la confianza a cualquier petición a tu marca (escala del termómetro). */
export function factoryTrustBonus(rel) {
  return rel ? clamp((rel.mood - 60) / 200, -0.25, 0.18) : 0;
}

/** GP que faltan para poder volver a pedir algo a la marca (0 si ya se puede). */
export function factoryCooldownLeft(rel, round) {
  return Math.max(0, (rel?.cooldownUntil ?? 0) - (round ?? 0));
}

/**
 * Tras una petición del jugador a su marca. requestType es el de
 * MANUFACTURER_REQUEST_TYPES; zone el del termómetro.
 */
export function afterFactoryRequest(rel, requestType, zone, round, seasonNumber, rand = Math.random) {
  if (!rel) return { rel, note: null };
  const out = { ...rel };
  let note = null;
  if (requestType === "switchManufacturer") {
    // Hablar con otras marcas se acaba sabiendo
    if (rand() < 0.5) {
      out.probedSeason = seasonNumber;
      out.grievance = Math.min(40, (out.grievance || 0) + 6);
      note = tx("{0} se ha enterado de que estáis hablando con otras marcas.").replace("{0}", rel.brand);
    }
    return { rel: out, note };
  }
  out.cooldownUntil = round + REQUEST_COOLDOWN_GPS;
  if (zone === "favorable") {
    if (requestType === "renew") { out.renewedSeason = seasonNumber; out.goodwill = Math.min(20, (out.goodwill || 0) + 4); out.notRenewing = null; }
    // Apretar tiene su coste aunque salga bien
    if (requestType === "pressure") { out.pressureUntil = round + 4; out.grievance = Math.min(40, (out.grievance || 0) + 2); }
    if (requestType === "customerTop") out.grievance = Math.min(40, (out.grievance || 0) + 2);
  } else {
    out.grievance = Math.min(40, (out.grievance || 0) + (zone === "frio" ? 8 : 4));
  }
  return { rel: out, note };
}

/** Renovar porque te lo pide la marca (siempre acepta: es ella quien lo pide). */
export function acceptFactoryRenewal(g) {
  if (!g?.factoryRelation) return g;
  return {
    ...g,
    playerTeam: { ...g.playerTeam, manufacturerContract: { manufacturer: g.playerTeam.manufacturer, yearsLeft: MANUFACTURER_CONTRACT_YEARS } },
    factoryRelation: { ...g.factoryRelation, renewedSeason: g.seasonNumber, notRenewing: null },
  };
}

/** Decir que no a lo que pide la marca. */
export function rejectFactoryRequest(g) {
  const rel = g?.factoryRelation;
  if (!rel?.request) return g;
  return { ...g, factoryRelation: { ...rel, request: null, grievance: Math.min(40, (rel.grievance || 0) + 8), cooldownUntil: (g.round ?? 0) + 2 } };
}

/**
 * Fin de temporada: si la marca decidió no renovar y no has cerrado nada
 * con otra, te vas con la que más te ofrezca entre las que tengan hueco.
 * Si ninguna tiene sitio, te quedas, a regañadientes.
 */
export function resolvePlayerFactoryExit(teams, playerTeam, rel, riderStandings, tiersMap) {
  if (!rel?.notRenewing || !playerTeam || playerTeam.pendingManufacturerSwitch) return { teams, note: null };
  const list = teams || [];
  const brands = [...new Set(list.filter((t) => t.tier === "Fábrica" && !t.leavingMotoGP && t.manufacturer !== playerTeam.manufacturer).map((t) => t.manufacturer))];
  let best = null;
  brands.forEach((brand) => {
    const offer = brandOfferToSatellite(brand, playerTeam, list, riderStandings, tiersMap, 0);
    if (offer && (!best || offer.value > best.value)) best = offer;
  });
  if (!best) return { teams, note: tx("Ninguna marca tiene hueco: {0} os mantiene un año más, pero la relación está rota.").replace("{0}", playerTeam.manufacturer) };
  return {
    teams: list.map((t) => (t.id === playerTeam.id ? { ...t, pendingManufacturerSwitch: best.brand, pendingManufacturerOffer: best.tiers } : t)),
    note: tx("{0} no os renueva: correréis con motos {1} la próxima temporada.").replace("{0}", playerTeam.manufacturer).replace("{1}", best.brand),
  };
}

/** Lo que enseña la pantalla de Escudería de la relación con tu fábrica (null si no llevas un satélite). */
export function buildFactoryView(g) {
  if (!playerIsMotoGpSatellite(g)) return null;
  const brand = g.playerTeam.manufacturer;
  const rel = g.factoryRelation && g.factoryRelation.brand === brand ? g.factoryRelation : freshRel(g);
  const { target, parts } = factoryTrustTarget(g, rel);
  const round = g.round ?? 0;
  const tiers = tiersMapOf(g)[g.playerTeam.name] || [];
  const st = g.riderStandings || {};
  const req = rel.request;
  let progress = null;
  if (req?.type === "results") {
    const mate = (g.rivalTeams || []).find((t) => t.name === req.rivalName);
    if (mate) progress = teamPoints(g.playerTeam, st) - teamPoints(mate, st) - req.base;
  }
  const rivalTeam = req?.rivalName ? (g.rivalTeams || []).find((t) => t.name === req.rivalName) : null;
  return {
    brand, rel, target, parts, round,
    contractYears: contractYearsOf(g),
    hasPackages: tiers.includes("customerTop"),
    packageOffset: factoryPackageOffset(rel, round),
    pressureLeft: Math.max(0, (rel.pressureUntil ?? -1) - round + 1),
    cooldown: factoryCooldownLeft(rel, round),
    notRenewing: rel.notRenewing === g.seasonNumber,
    leaving: g.playerTeam.pendingManufacturerSwitch || null,
    progress,
    rivalLabel: rivalTeam ? teamDisplayName(rivalTeam) : req?.rivalName || null,
  };
}
