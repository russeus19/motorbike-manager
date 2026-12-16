import { CATEGORY_DATA, CATEGORY_ORDER } from "../data/categories.js";
import { managerRiderOfferBonus, repRiderOfferBonus } from "./managerProfile.js";
import { clamp, pick, randInt } from "./random.js";
import { DROP_PAIRS, DROP_ROUTE, isNaturalDrop, agesOutNextSeason, isEligibleNextSeason, rosterSize, teammatePointsOf, categoryRankDelta, computeMarketValue, isPoorSeason, computeSalary, isFreeAgentEligibleForCategory, isPlausibleCrossoverSuitor, overallRating, passesCrossoverGate, photoIdFor, canteraYearsOver, payrollRoom } from "./riders.js";
import { perceivedRiderForAI } from "./scouting.js";
import { bikeAvg } from "./bikeDevelopment.js";
import { moraleTierInfo } from "./riderMorale.js";
import { riderPrestigeInterest, teamPrestigeAppeal } from "./prestige.js";
import { computeContinuityScore, computeJoinScore, computeTeamAcceptScore, continuityToRenewalProbability, isPromisingYoung, proposedContractYears, scoreCandidateForTeam } from "./marketAI.js";
import { thermometerZone } from "./negotiationDialogue.js";
import { teamDisplayName } from "./teamNaming.js";
import { buildSeasonHistoryEntry, plansToRetire, teamExpectationTier } from "./seasonHistory.js";
import { evaluateSeasonVsExpectation } from "./teamExpectations.js";
import { ownRiderPlansToRetire } from "./riderRetirement.js";
import { raceMainRoundsFor } from "../data/categoryCalendar.js";
import { tx } from "../i18n/index.js";

/**
 * Live transfer market — foundation layer (rumors + player negotiation
 * lifecycle). This is intentionally the first slice of a much larger
 * system (see the "Reestructuración completa del mercado de fichajes"
 * request): everything here is built so the rest — the two-sided offer
 * screens, AI teams making unsolicited offers on the player's own
 * riders, the season-end summary rewrite, and eventually agents,
 * release clauses, loans, scouting — can be layered on top without
 * reworking this module. Nothing here replaces the existing end-of-
 * season market resolution (utils/transferMarket.js) yet; a confirmed
 * negotiation is recorded here and only takes effect on the roster at
 * the next season transition, exactly like the design calls for
 * ("el piloto continúa en su equipo... únicamente cambiará al pasar de
 * temporada").
 *
 * Data shapes:
 *   Rumor:        { id, text, categoryKey, round, season }
 *   Negotiation:  { id, kind: "signing"|"renewal", riderId, riderName,
 *                    categoryKey, fromTeamId, fromTeamName, toTeamId,
 *                    toTeamName, teamOfferAmount, riderTerms: { salary,
 *                    years, winBonus, titleBonus }, status,
 *                    createdRound, createdSeason, resolveAtRound,
 *                    log: [{ round, text }] }
 *
 * Both are plain, serializable objects — they persist in the save file
 * as-is inside `game.marketRumors` / `game.marketNegotiations`.
 */

let idCounter = 0;
function nextMarketId(prefix) {
  idCounter += 1;
  return `${prefix}${Date.now().toString(36)}${idCounter}`;
}

/** Whether a negotiation for this rider needs a team-compensation step
 * at all. Three cases never need one: the rider is already a free agent
 * (no `fromTeamId`), it's a renewal (the same team on both sides — there's
 * no one to compensate), or the rider only has one year left on their
 * contract, in which case they behave exactly like a free agent for
 * negotiation purposes — any interested team negotiates directly with
 * them, never with their current team. */
export function needsTeamCompensation(rider, fromTeamId, toTeamId) {
  if (!fromTeamId) return false;
  if (fromTeamId === toTeamId) return false;
  // Bug fixed: this required MORE than 1 year left (`> 1`), so a rider
  // with exactly 1 year still on their contract — an entirely normal,
  // common state, not some edge case — was treated as if they had no
  // contract at all. That skipped teamOfferAmount straight to null,
  // which skips the whole "does the selling team accept compensation"
  // step in resolvePendingNegotiations and jumps directly to the
  // rider's own decision — meaning a rider genuinely still under
  // contract could get poached with no offer ever reaching the
  // selling team, no message, and no compensation, as if they'd
  // already been a free agent. Any contract still in effect (> 0
  // years) needs a release fee; only a rider with zero years left is
  // actually free to go.
  // Revisado: en el mercado real (y en la propia pantalla de
  // negociación del jugador) un piloto en su último año firma para la
  // temporada siguiente sin traspaso — el contrato acaba antes de que el
  // fichaje se aplique. Solo hay que pagar si le quedan más años.
  // Designado para quedar libre: su equipo ya le ha dejado ir (y pagó la
  // rescisión). Antes las ofertas por él se quedaban esperando a que el
  // jugador aceptara una compensación, y el piloto perdía otros equipos.
  if (rider.releasedAtSeasonEnd) return false;
  return (rider.contractYears ?? 0) > 1;
}

/* How "hot" the market is at this point in the season — the single
   number every rumor/negotiation probability in this module scales off
   of, per the design's explicit progressive-intensity requirement
   (few movements early, building toward a flurry in the last GPs). */
export function marketHeat(round, totalRounds) {
  const progress = clamp(round / Math.max(1, totalRounds - 1), 0, 1);
  return clamp(0.08 + progress * progress * 0.85, 0.08, 0.95);
}

/* ----------------------------------------------------------------------
   RUMORS
   ------------------------------------------------------------------- */

/** Each entry describes one rumor "kind": the flavor text (kept for
 * accessibility/screen-reader use — the panel itself is now built
 * around the structured fields below, not this sentence), which team
 * counts as the rumor's origin/destination (a renewal has the SAME
 * team on both ends; a bare "podría abandonar" has no known
 * destination yet), and a plausible probability RANGE — a renewal
 * rumor is inherently more likely to actually happen than a vague
 * "several teams are interested" one, so these aren't all centered on
 * the same number. */
const RUMOR_KINDS = [
  { kind: "interest", text: (r, t) => tx("{0} está interesado en {1}.", teamDisplayName(t), r.name), from: "current", to: "team", prob: [35, 70] },
  { kind: "renewal", text: (r, t) => tx("{0} estudia renovar a {1}.", teamDisplayName(t), r.name), from: "current", to: "current", prob: [50, 88] },
  { kind: "departure", text: (r, t) => tx("{0} podría abandonar {1} a final de temporada.", r.name, teamDisplayName(t)), from: "current", to: null, prob: [25, 55] },
  { kind: "interest_multiple", text: (r) => tx("{0} recibe varias muestras de interés de otros equipos.", r.name), from: "current", to: null, prob: [20, 45] },
  { kind: "departure", text: (r) => tx("Se habla de un posible cambio de aires para {0}.", r.name), from: "current", to: null, prob: [25, 55] },
  { kind: "departure", text: (r) => tx("El entorno de {0} negocia su futuro.", r.name), from: "current", to: null, prob: [30, 60] },
];

const FREE_AGENT_RUMOR_KINDS = [
  { kind: "free_agent_interest", text: (r, t) => tx("{0} sondea a {1}, agente libre.", teamDisplayName(t), r.name), from: null, to: "team", prob: [30, 65] },
  { kind: "free_agent_search", text: (r) => tx("{0} sigue sin equipo y varios boxes lo vigilan.", r.name), from: null, to: null, prob: [15, 40] },
];

function pickRandomEntry(team) {
  const pool = [...team.riders, ...Object.values(team.substitutes || {})];
  return pool.length ? pick(pool) : null;
}

/** The rider's own current team, if any — looked up straight from the
 * same team list rumors are generated from, since a rider object on
 * its own doesn't carry a back-reference to its team. */
function currentTeamFor(rider, teams) {
  return (teams || []).find((t) => (t.riders || []).some((r) => r.id === rider.id) || Object.values(t.substitutes || {}).some((r) => r?.id === rider.id)) || null;
}

/** Generates a handful of plausible, structured rumors for one
 * category, with probability (both of generating anything at all, and
 * of how many) scaled by how deep into the season we are. Never
 * claims anything is confirmed — rumors are explicitly "some are
 * true, some are just gossip", matching the design's own framing.
 * Each rumor carries everything the panel needs to render a proper
 * card (rider photo/flag, origin/destination team logos, a
 * probability) rather than just a sentence — origin/destination are
 * null when the rumor genuinely doesn't name one (a free agent has no
 * origin team; "podría abandonar" doesn't yet know a destination), so
 * the panel can show a "?" placeholder instead of inventing a team the
 * rumor never actually named. */
/* Rumores con base real: lo que se filtra de las negociaciones en
   marcha (y de los acuerdos recién cerrados), con una probabilidad que
   refleja de verdad en qué punto están. */
const LEAK_PROB = {
  pending_team: [35, 55], team_countered: [30, 50], pending_rider: [50, 70],
  rider_countered: [45, 65], rider_deciding: [60, 80], confirmed: [85, 96], applied: [90, 98],
};

/* Lo que dice un piloto de su futuro, según su carácter y su moral. */
const STATEMENTS = {
  Ambicioso: [
    "Quiero una moto para ganar el título. Lo demás no me interesa.",
    "Tengo claro lo que quiero: estar donde se gana.",
  ],
  Profesional: [
    "Mi representante está hablando con varios equipos. Decidiremos con calma.",
    "Ahora toca centrarse en las carreras; el futuro se decidirá a su tiempo.",
  ],
  Tranquilo: [
    "Estoy a gusto aquí, pero escucharé lo que me ofrezcan.",
    "No tengo prisa. Cuando haya algo cerrado, lo diré.",
  ],
  Temperamental: [
    "No voy a esperar eternamente a que el equipo se decida.",
    "Si no me valoran aquí, me valorarán en otro sitio.",
  ],
  Trabajador: [
    "Quiero un equipo que confíe en mí y me dé la moto para crecer.",
    "Mi futuro se decidirá en las próximas carreras.",
  ],
};
const UNHAPPY_STATEMENTS = [
  "No es ningún secreto que no estoy contento. Escucharé ofertas.",
  "Necesito un cambio de aires.",
];
function riderStatement(rider) {
  const tier = rider.moraleState?.tier;
  const bank = tier === "baja" || tier === "muy_baja" ? UNHAPPY_STATEMENTS : (STATEMENTS[rider.personality] || STATEMENTS.Profesional);
  return tx("{0}: «{1}»", rider.name, tx(pick(bank)));
}

function rumorFromNegotiation(n, teams, freeAgents, categoryKey, round, seasonNumber) {
  const findT = (id) => (teams || []).find((t) => t.id === id) || null;
  const rider = (teams || []).flatMap((t) => [...t.riders, ...Object.values(t.substitutes || {})]).find((r) => r?.id === n.riderId)
    || (freeAgents || []).find((r) => r.id === n.riderId) || { id: n.riderId, name: n.riderName };
  const from = n.fromTeamId ? findT(n.fromTeamId) : null;
  const to = findT(n.toTeamId);
  if (!to) return null;
  const range = LEAK_PROB[n.status];
  if (!range) return null;
  let kind;
  let text;
  if (n.kind === "renewal") {
    kind = "renewal";
    text = n.status === "applied" ? tx("{0} renueva con {1}, según su entorno.", n.riderName, teamDisplayName(to)) : tx("{0} estudia renovar a {1}.", teamDisplayName(to), n.riderName);
  } else if (n.status === "confirmed") {
    kind = "agreement";
    text = tx("{0} y {1}, de acuerdo para la próxima temporada según el paddock.", n.riderName, teamDisplayName(to));
  } else if (!n.fromTeamId) {
    kind = "free_agent_interest";
    text = tx("{0} sondea a {1}, agente libre.", teamDisplayName(to), n.riderName);
  } else {
    kind = "interest";
    text = tx("{0} está interesado en {1}.", teamDisplayName(to), n.riderName);
  }
  const fromT = n.kind === "renewal" ? to : from;
  const probability = randInt(range[0], range[1]);
  return {
    id: nextMarketId("rumor"), text, kind, categoryKey, round, season: seasonNumber,
    riderId: n.riderId, riderName: n.riderName, riderPhotoId: n.riderPhotoId ?? photoIdFor(rider), riderNat: rider.nat,
    fromTeamId: fromT?.id ?? null, fromTeamName: fromT ? teamDisplayName(fromT) : (n.fromTeamName ?? null), fromTeamLogoId: fromT?.logoId ?? null,
    toTeamId: to.id, toTeamName: teamDisplayName(to), toTeamLogoId: to.logoId ?? null,
    probability,
    negotiationId: n.id,
  };
}

export function generateRumorsForCategory(teams, freeAgents, categoryKey, round, totalRounds, seasonNumber, negotiations = [], recentRumors = []) {
  const heat = marketHeat(round, totalRounds);
  const rumors = [];
  // Lo que ya se ha contado hace poco no se repite
  const told = new Set((recentRumors || []).filter((r) => r.season === seasonNumber && round - (r.round ?? 0) < 4).map((r) => `${r.riderId}|${r.toTeamId}|${r.kind}`));
  const leakable = (negotiations || []).filter((n) => n.categoryKey === categoryKey && LEAK_PROB[n.status]
    && (n.status !== "confirmed" && n.status !== "applied" ? true : round - Math.max(n.createdRound ?? 0, ...(n.history || []).map((h) => h.round ?? 0)) <= 1)
    && n.createdSeason === seasonNumber);
  leakable.forEach((n) => {
    if (Math.random() > 0.35 + heat * 0.4) return;
    const r = rumorFromNegotiation(n, teams, freeAgents, categoryKey, round, seasonNumber);
    if (!r) return;
    const key = `${r.riderId}|${r.toTeamId}|${r.kind}`;
    if (told.has(key)) return;
    told.add(key);
    // La historia sigue: cómo ha cambiado la probabilidad desde el último rumor
    const prev = (recentRumors || []).find((x) => x.season === seasonNumber && x.riderId === r.riderId && x.toTeamId === r.toTeamId && Number.isFinite(x.probability));
    if (prev) r.prevProbability = prev.probability;
    rumors.push(r);
  });
  // Declaraciones: un piloto en su último año con ofertas habla de su futuro
  const speakers = (teams || []).flatMap((t) => t.riders.map((r) => ({ r, t }))).filter(({ r }) => (r.contractYears ?? 0) === 1
    && (negotiations || []).some((n) => n.riderId === r.id && n.createdSeason === seasonNumber && !["failed", "withdrawn", "applied", "confirmed"].includes(n.status)));
  if (speakers.length && Math.random() < 0.25 + heat * 0.3) {
    const { r, t } = pick(speakers);
    const said = (recentRumors || []).some((x) => x.kind === "statement" && x.riderId === r.id && x.season === seasonNumber && round - (x.round ?? 0) < 5);
    if (!said) {
      rumors.push({
        id: nextMarketId("rumor"), kind: "statement", text: riderStatement(r, t), categoryKey, round, season: seasonNumber,
        riderId: r.id, riderName: r.name, riderPhotoId: photoIdFor(r), riderNat: r.nat,
        fromTeamId: t.id, fromTeamName: teamDisplayName(t), fromTeamLogoId: t.logoId ?? null,
        toTeamId: null, toTeamName: null, toTeamLogoId: null, probability: null,
      });
    }
  }
  // Y algo de humo: rumores sin base, con menos credibilidad
  const attempts = Math.max(0, Math.round(heat * 2) - Math.floor(rumors.length / 2));
  for (let i = 0; i < attempts; i++) {
    if (Math.random() > heat) continue;
    const useFreeAgent = freeAgents.length && Math.random() < 0.25;
    let rider, ownTeam, def;
    if (useFreeAgent) {
      rider = pick(freeAgents);
      ownTeam = null;
      def = pick(FREE_AGENT_RUMOR_KINDS);
    } else if (teams.length) {
      ownTeam = pick(teams);
      rider = pickRandomEntry(ownTeam);
      def = pick(RUMOR_KINDS);
    }
    if (!rider || !def) continue;
    // Bug fixed: an "interest" rumor's "team" used to be the SAME
    // team the rider was just picked FROM — reading fine as a vague
    // sentence ("Ducati está interesado en Márquez"), but nonsensical
    // once shown as an explicit origin→destination pair with logos on
    // both ends (a team "interested" in its own rider, arrow pointing
    // right back where it started). Any kind that names an INTERESTED
    // team (as opposed to the rider's own current one) now picks a
    // genuinely different team for that role — a free-agent
    // suitor already worked this way, since freeAgents have no
    // current team to accidentally collide with.
    const suitorPool = teams.filter((t) => t !== ownTeam);
    const suitorTeam = def.to === "team" ? (suitorPool.length ? pick(suitorPool) : (teams.length ? pick(teams) : null)) : null;
    const originTeam = def.from === "current" ? ownTeam : null;
    const destTeam = def.to === "team" ? suitorTeam : def.to === "current" ? ownTeam : null;
    const textTeam = def.to === "team" ? suitorTeam : ownTeam;
    rumors.push({
      id: nextMarketId("rumor"),
      text: textTeam ? def.text(rider, textTeam) : def.text(rider),
      kind: def.kind,
      categoryKey, round, season: seasonNumber,
      riderId: rider.id, riderName: rider.name, riderPhotoId: photoIdFor(rider), riderNat: rider.nat,
      fromTeamId: originTeam?.id ?? null, fromTeamName: originTeam ? teamDisplayName(originTeam) : null, fromTeamLogoId: originTeam?.logoId ?? null,
      toTeamId: destTeam?.id ?? null, toTeamName: destTeam ? teamDisplayName(destTeam) : null, toTeamLogoId: destTeam?.logoId ?? null,
      probability: randInt(Math.round(def.prob[0] * 0.5), Math.round(def.prob[1] * 0.6)),
    });
  }
  return rumors;
}

/** Caps the rolling rumor feed so it never grows unbounded across a long
 * career — keeps only the most recent N, newest first. */
export function appendRumors(existingRumors, newRumors, cap = 60) {
  return [...newRumors, ...(existingRumors || [])].slice(0, cap);
}

/* ----------------------------------------------------------------------
   NEGOTIATION SCORING — reuses the existing market-value / salary /
   expectation / morale engines rather than inventing parallel logic.
   ------------------------------------------------------------------- */

/**
 * Reads the negotiation's own history of player offers to gauge
 * momentum, so the AI's response feels like it's actually tracking the
 * conversation instead of re-evaluating from scratch every round.
 * Compares the two most recent player-side proposals on whichever side
 * is currently live: a meaningful raise reads as growing intent (a small
 * bonus toward accepting), while repeating near-identical small tweaks
 * reads as the player stalling — the AI's position hardens a little more
 * each time that happens. Returns a bonus in roughly -0.35..+0.35, meant
 * to be added directly into the ratio/total the scoring functions
 * already compute.
 */
function negotiationLeverage(negotiation, side) {
  const key = side === "team" ? "teamOfferAmount" : "riderSalary";
  const values = (negotiation.history || [])
    .filter((h) => h.actor === "player" && h[key] != null)
    .map((h) => h[key]);
  if (values.length < 2) return 0;
  const last = values[values.length - 1];
  const prev = values[values.length - 2];
  if (prev <= 0) return 0;
  const delta = (last - prev) / prev;
  if (delta >= 0.08) return clamp(delta * 1.5, 0.05, 0.35); // a real raise -> more willing to close
  if (delta > 0 && delta < 0.03) {
    // Tiny repeated tweaks harden the position further with each round.
    const stallRounds = values.length - 1;
    return clamp(-0.1 * stallRounds, -0.35, -0.1);
  }
  return 0;
}

/**
 * The current team's response to a compensation offer for one of their
 * contracted riders (see scoreTeamOfferAcceptance below). Never random:
 * every accept/reject/counter is the direct result of the score.
 */
/** Piloto que quiere salir: moral baja o muy baja, o sin confianza en su equipo. */
export function isUnhappy(rider) {
  const tier = rider?.moraleState?.tier;
  return tier === "baja" || tier === "muy_baja" || (rider?.teamTrust ?? 0) <= -0.35;
}

export function scoreTeamOfferAcceptance(rider, fromTeam, offerAmount, scale, riderStandings, negotiation) {
  // Bug corregido: aquí la "presión de presupuesto" iba al revés (subía
  // con el dinero que tenía el equipo) y un equipo con caja aceptaba
  // cualquier oferta, hasta 1.000 € por un piloto con dos años de
  // contrato. Ahora decide con la misma fórmula que la pantalla de
  // compensación del jugador (computeTeamAcceptScore), más el impulso de
  // esta negociación: favorable acepta, dudoso pide lo que le haría
  // aceptar, frío rechaza.
  const leverage = negotiation ? negotiationLeverage(negotiation, "team") * 0.6 : 0;
  const scoreAt = (amount) => computeTeamAcceptScore(rider, fromTeam, amount, scale, leverage);
  const zone = thermometerZone(scoreAt(offerAmount));
  if (zone === "favorable") return { accept: true, counterAmount: null };
  if (zone === "frio") return { accept: false, counterAmount: null };
  let lo = offerAmount;
  let hi = Math.max(offerAmount, computeMarketValue(rider, scale)) * 3;
  if (thermometerZone(scoreAt(hi)) !== "favorable") return { accept: false, counterAmount: null };
  for (let k = 0; k < 14; k++) {
    const mid = (lo + hi) / 2;
    if (thermometerZone(scoreAt(mid)) === "favorable") hi = mid; else lo = mid;
  }
  return { accept: false, counterAmount: Math.round(hi / 1000) * 1000 };
}

/**
 * Respuesta del piloto a una oferta de contrato. Usa exactamente el mismo
 * criterio que el termómetro de la pantalla de negociación
 * (computeJoinScore: prestigio, sueldo frente al actual, moto, salto de
 * categoría, moral, años de contrato, personalidad...), para que lo que
 * ve el jugador y lo que decide la IA sean lo mismo. Encima, los
 * incentivos por victoria/título y el impulso de la negociación.
 *   favorable → acepta · dudoso → pide el sueldo que le haría aceptar ·
 *   frío → rechaza.
 * ctx: { fromCategoryKey, toCategoryKey, currentTeam, negotiation }
 */
export function scoreRiderOfferAcceptance(rider, toTeam, terms, ctx) {
  const { fromCategoryKey, toCategoryKey, currentTeam = null, negotiation } = ctx;
  const isRenewal = negotiation?.kind === "renewal" || (currentTeam && toTeam && currentTeam.id === toTeam.id);
  const offeredBike = toTeam?.bike ? bikeAvg(toTeam.bike) : 60;
  const joinCtx = {
    fromCategoryKey: fromCategoryKey ?? toCategoryKey,
    bikeAvgOffered: offeredBike,
    currentBikeAvg: currentTeam?.bike ? bikeAvg(currentTeam.bike) : offeredBike,
    isUnemployed: !currentTeam || !!ctx.seatGone,
    seasonsUnsigned: rider.seasonsUnsigned || 0,
    isRenewal: !!isRenewal,
    years: terms.years,
    offeredRole: terms.role,
    persuasionBonus: terms.persuasion?.bonus || 0,
    waitingCallUp: !!ctx.waitingCallUp,
    fromTier: currentTeam?.tier ?? null,
    // Con el año avanzando y sin asiento asegurado, cada vez se es menos
    // exigente (nadie quiere quedarse fuera de la parrilla)
    marketPressure: (ctx.seasonProgress != null && (!currentTeam || (rider.contractYears ?? 0) <= 1)) ? clamp((ctx.seasonProgress - 0.45) * 0.6, 0, 0.3) : 0,
  };
  const team = toTeam || { prestige: 60, riders: [] };
  const extra = (salary) => {
    const ref = Math.max(1, salary);
    const bonus = clamp(((terms.winBonus || 0) + (terms.titleBonus || 0)) / ref * 0.25, 0, 0.1);
    // Negociación del mánager, solo cuando la oferta es la del jugador
    return bonus + (negotiation ? negotiationLeverage(negotiation, "rider") * 0.5 : 0) + managerRiderOfferBonus(toTeam?.managerAttrs) + repRiderOfferBonus(toTeam?.managerRep);
  };
  const scoreAt = (salary) => clamp(computeJoinScore(rider, team, toCategoryKey, salary, joinCtx) + extra(salary), 0.03, 0.95);
  const score = scoreAt(terms.salary);
  // Para elegir entre ofertas que le convencen, el valor sin recortar
  const compare = computeJoinScore(rider, team, toCategoryKey, terms.salary, { ...joinCtx, raw: true }) + extra(terms.salary);
  const zone = thermometerZone(score);
  if (zone === "favorable") return { accept: true, counterTerms: null, score: compare };
  if (zone === "dudoso") {
    // Pide el sueldo mínimo con el que sí aceptaría (hasta el doble de lo ofrecido)
    let lo = terms.salary;
    let hi = terms.salary * 2;
    if (thermometerZone(scoreAt(hi)) !== "favorable") return { accept: false, counterTerms: null, score };
    for (let k = 0; k < 12; k++) {
      const mid = (lo + hi) / 2;
      if (thermometerZone(scoreAt(mid)) === "favorable") hi = mid; else lo = mid;
    }
    const ask = Math.round(hi * 1.02 / 1000) * 1000;
    return { accept: false, counterTerms: { ...terms, salary: Math.max(ask, terms.salary + 1000) }, score };
  }
  return { accept: false, counterTerms: null, score };
}

/**
 * AI-controlled teams negotiating with each other — the same live-market
 * mechanism the player uses (createNegotiation → pending → resolved
 * after the next Grand Prix via the exact same scoring functions), just
 * with neither side being the player. A rival can go after another
 * rival's rider, a rider in a different category's grid, or a free
 * agent. Deliberately excludes the player's own team on both sides:
 * "AI wants one of the player's riders" is its own separate, explicit
 * flow (maybeGenerateIncomingOffer) so it isn't silently duplicated
 * here. Each category gets at most one attempt per tick, scaled by the
 * same progressive market heat as everything else.
 */
/* How ambitious a team currently is, 0 (very modest) .. 1 (title-
   fighting) — reuses the team's own single-position expectation
   (teamExpectations.js) rather than inventing a second notion of
   "tier". */
function buyerAmbition(team) {
  if (!team.expectation) return 0.5;
  return clamp(1 - (team.expectation.min - 1) / 15, 0, 1);
}

/* A puntero aims for pace, youth-with-potential and proven winners; a
   modest team is realistically drawn to affordable, experienced, or
   still-developing riders instead — "no todos los equipos deberán
   perseguir exactamente los mismos pilotos". */
function candidateFitForBuyer(rider, ambition, categoryKey) {
  const ca = overallRating(rider);
  const isYoungPotential = rider.age <= 23 && (rider.pa - ca) >= 10;
  const isProvenWinner = ca >= 82;
  const isVeteran = rider.age >= 30;
  const isExpiringSoon = (rider.contractYears ?? 0) <= 1;
  let score = 1;
  if (ambition >= 0.55) {
    score += ca * ambition * 0.06;
    if (isYoungPotential) score += 2;
    if (isProvenWinner) score += 2.5;
  } else {
    score += (100 - ca) * (1 - ambition) * 0.04;
    if (isVeteran) score += 1.5;
    if (!isProvenWinner) score += 1;
  }
  if (isExpiringSoon) score += 1.5;
  // A well-known name draws real interest on its own reputation, on top
  // of whatever their raw rating already contributes above — an
  // ambitious team chasing a prestige signing weighs this more; a
  // modest team barely notices it.
  score += Math.max(0, riderPrestigeInterest(rider.prestige, categoryKey)) * (0.15 + ambition * 0.25);
  return Math.max(0.15, score);
}

function weightedPickFromArray(items, weightFn) {
  const weights = items.map(weightFn);
  const total = weights.reduce((s, w) => s + w, 0);
  if (total <= 0) return pick(items);
  let roll = Math.random() * total;
  for (let i = 0; i < items.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return items[i];
  }
  return items[items.length - 1];
}

// Margen con el que una fábrica va a por la estrella de un satélite que
// espera su llamada (el mismo que en el mercado de fin de temporada)
const FACTORY_CALL_MARGIN = 8;

export function maybeGenerateAIInitiatedNegotiations(teamsByCategory, freeAgents, round, totalRounds, seasonNumber, scale, marketNegotiations, standingsByCategory = {}, waitingIds = new Set()) {
  // Con la plantilla del año que viene completa, solo se ficha a alguien
  // claramente mejor que el más flojo de los que siguen (mismo listón
  // que el mercado de fin de temporada, Fase 3.5).
  const UPGRADE_MARGIN = 20;
  const heat = marketHeat(round, totalRounds);
  const created = [];
  // Lo cerrado es sagrado: quien ya ha firmado o renovado esta temporada
  // no recibe más ofertas
  const closedRiderIds = new Set(marketNegotiations.filter((n) => ["confirmed", "applied"].includes(n.status)).map((n) => n.riderId));
  const rookieClassStillObserving = (r) => r._rookieClassSeason === seasonNumber && round < Math.floor(totalRounds / 2);

  CATEGORY_ORDER.forEach((categoryKey) => {
    const teams = (teamsByCategory[categoryKey] || []).filter((t) => t.id !== "player");
    if (teams.length < 2) return;
    const catScale = CATEGORY_DATA[categoryKey]?.scale ?? scale;
    const standings = standingsByCategory[categoryKey] || {};
    const posById = positionsFrom(standings);
    const lowerKey = CATEGORY_DATA[categoryKey]?.lower || null;
    const lowerPos = lowerKey ? positionsFrom(standingsByCategory[lowerKey] || {}) : {};
    // Canteras que no son "la de abajo": Moto2 ECh para Moto2 y WorldSSP
    const extraFeeders = EXTRA_FEEDERS[categoryKey] || [];
    const extraPos = Object.fromEntries(extraFeeders.map((k) => [k, positionsFrom(standingsByCategory[k] || {})]));
    const allTeamsHere = teamsByCategory[categoryKey] || [];

    teams.forEach((buyer) => {
      // Cada equipo mira cuántas plazas tendrá libres el año que viene:
      // con una plaza libre busca con urgencia; si no, solo mejoras claras
      const plan = nextSeasonPlan(buyer, [...marketNegotiations, ...created], standings, posById, seasonNumber, round, totalRounds, waitingIds, categoryKey);
      const urgent = plan.freeSeats > 0;
      // Sin plaza: solo se mejora sustituyendo a uno que acaba contrato
      // (nunca a uno con contrato firmado, ni con las dos plazas ya
      // comprometidas con fichajes)
      if (!urgent && !plan.softKept.length) return;
      // Uno de los suyos que acaba contrato está haciendo una temporada
      // horrible y abajo hay punteros esperando el ascenso: el equipo se
      // mueve (es justo lo que pasa en el paddock real)
      const gridHere = allTeamsHere.reduce((n, t) => n + t.riders.length, 0);
      // (al joven con recorrido se le tiene paciencia: no se le busca relevo)
      const badKept = plan.softKept.filter((r) => isBadSeason(posById[r.id], gridHere) && !isPromisingYoung(r));
      const prospectsBelow = [lowerKey, CROSS_UP_FROM[categoryKey], ...extraFeeders].filter(Boolean)
        .some((k) => (teamsByCategory[k] || []).some((t) => t.riders.some((r) => waitingIds.has(r.id))));
      // Fábrica con una estrella de satélite esperando su llamada que es
      // claramente mejor que uno de los suyos que acaba contrato
      const satStarWaiting = buyer.tier === "Fábrica" && plan.softKept.length > 0 && allTeamsHere.some((t) => t.tier !== "Fábrica"
        && t.riders.some((r) => waitingIds.has(r.id) && plan.softKept.some((x) => overallRating(r) >= overallRating(x) + FACTORY_WAIT_GAP)));
      const hunting = !urgent && ((badKept.length > 0 && prospectsBelow) || satStarWaiting);
      // Sin plaza libre, cambiar a uno de los tuyos es la excepción
      if (Math.random() > heat * (urgent ? 0.9 : hunting ? 0.45 : 0.12)) return;
      const scoreFor = (r) => scoreCandidateForTeam(perceivedRiderForAI(r, buyer), buyer, { categoryKey, teamBudget: buyer.budget });
      const ownFormBonus = (r) => { const p = posById[r.id]; return !p ? 0 : p <= 3 ? 14 : p <= 6 ? 9 : p <= 10 ? 4 : 0; };
      const weakestOwnScore = urgent ? -Infinity : Math.min(...plan.softKept.map((r) => scoreCandidateForTeam(r, buyer, { categoryKey, teamBudget: buyer.budget }) + ownFormBonus(r)));
      const ambition = buyerAmbition(buyer);

      // Candidatos: agentes libres, pilotos de los demás equipos de la
      // categoría y, si hay plaza libre, los mejores de la categoría de abajo
      const pool = [];
      freeAgents.forEach((r) => {
        // (bajar de categoría, solo por su salida natural: MotoGP→WorldSBK...)
        const fromK = r._fromCategoryKey;
        if (fromK && categoryRankDelta(categoryKey, fromK) < 0 && !isNaturalDrop(fromK, categoryKey)) return;
        // (del Superbike a Moto2/Moto3 solo un chaval)
        if (["sportbike", "supersport", "superbikes"].includes(fromK) && (categoryKey === "moto2" || categoryKey === "moto3") && r.age > 23) return;
        if (!rookieClassStillObserving(r) && isEligibleNextSeason(r, categoryKey) && passesCrossoverGate(perceivedRiderForAI(r, buyer), categoryKey, seasonNumber)) pool.push({ r, team: null, cat: null });
      });
      // De otros equipos, solo los que acaban contrato (a los que tienen
      // contrato firmado para el año que viene no se les toca)
      allTeamsHere.forEach((t) => {
        if (t.id === buyer.id) return;
        // (y nunca a quien solo piensa en subir de categoría)
        // (salvo la estrella de un satélite que espera justo a una fábrica)
        const factoryCall = buyer.tier === "Fábrica" && t.tier !== "Fábrica";
        t.riders.forEach((r) => { if ((r.contractYears ?? 0) <= 1 && (!waitingIds.has(r.id) || factoryCall) && isEligibleNextSeason(r, categoryKey)) pool.push({ r, team: t, cat: categoryKey }); });
      });
      // Ascensos durante la temporada: los mejores de la categoría de
      // abajo que acaban contrato (con plaza libre, o como mejora clara)
      if (lowerKey) {
        const ownWorst = Math.min(...buyer.riders.map((r) => scoreCandidateForTeam(r, buyer, { categoryKey, teamBudget: buyer.budget })));
        (teamsByCategory[lowerKey] || []).forEach((t) => t.riders.forEach((r) => {
          if ((r.contractYears ?? 0) > 1) return;
          const tagged = { ...r, _fromCategoryKey: lowerKey };
          // Punteros de abajo (los que esperan el ascenso), o cualquiera
          // claramente mejor que el peor propio si hay plaza libre
          const isPuntero = waitingIds.has(r.id) || (lowerPos[r.id] ?? 99) <= CALL_UP_TOP;
          if (!urgent && !isPuntero) return;
          if (!isPuntero && scoreFor(tagged) < ownWorst) return;
          if (isEligibleNextSeason(r, categoryKey) && passesCrossoverGate(perceivedRiderForAI(tagged, buyer), categoryKey, seasonNumber)) pool.push({ r: tagged, team: t, cat: lowerKey });
        }));
      }
      // Lo mismo desde las otras canteras (los primeros del Europeo de Moto2)
      extraFeeders.forEach((fk) => {
        const ownWorst = Math.min(...buyer.riders.map((r) => scoreCandidateForTeam(r, buyer, { categoryKey, teamBudget: buyer.budget })));
        (teamsByCategory[fk] || []).forEach((t) => t.riders.forEach((r) => {
          if ((r.contractYears ?? 0) > 1) return;
          // Quien espera su sitio en otra categoría (el Europeo que espera
          // Moto2) no escucha a la de al lado mientras espera
          if (waitingIds.has(r.id) && CALL_UP_TO[fk] !== categoryKey) return;
          const tagged = { ...r, _fromCategoryKey: fk };
          const isPuntero = waitingIds.has(r.id) || (extraPos[fk][r.id] ?? 99) <= 4;
          if (!urgent && !isPuntero) return;
          if (!isPuntero && scoreFor(tagged) < ownWorst) return;
          if (isEligibleNextSeason(r, categoryKey) && passesCrossoverGate(perceivedRiderForAI(tagged, buyer), categoryKey, seasonNumber)) pool.push({ r: tagged, team: t, cat: fk });
        }));
      });
      // Del Superbike a MotoGP: los punteros de WorldSBK que acaban contrato
      // también son candidatos (como Toprak, o los Bulega y Lecuona de turno)
      const crossKey = CROSS_UP_FROM[categoryKey] || null;
      const crossPos = crossKey ? positionsFrom(standingsByCategory[crossKey] || {}) : {};
      if (crossKey && (urgent || hunting || (teamsByCategory[crossKey] || []).some((t) => t.riders.some((r) => waitingIds.has(r.id))))) {
        (teamsByCategory[crossKey] || []).forEach((t) => t.riders.forEach((r) => {
          if ((r.contractYears ?? 0) > 1 || r.age > 30 || ((crossPos[r.id] ?? 99) > 3 && !waitingIds.has(r.id))) return;
          const tagged = { ...r, _fromCategoryKey: crossKey };
          if (isEligibleNextSeason(r, categoryKey) && passesCrossoverGate(perceivedRiderForAI(tagged, buyer), categoryKey, seasonNumber)) pool.push({ r: tagged, team: t, cat: crossKey });
        }));
      }
      // Pilotos de arriba que acaban contrato y no rinden, o que ya se han
      // quedado sin sitio en su equipo: pasada la mitad del año les tienta
      // su salida natural hacia abajo (MotoGP→WorldSBK, Moto2→WorldSSP...)
      if (round / totalRounds >= 0.5) {
        DROP_PAIRS.forEach(([srcKey, dest]) => {
          if (dest !== categoryKey) return;
          const srcTeams = teamsByCategory[srcKey] || [];
          const srcPos = positionsFrom(standingsByCategory[srcKey] || {});
          const gridSize = srcTeams.reduce((n, t) => n + t.riders.length, 0);
          // Un piloto con nivel de MotoGP (de la mitad buena de la parrilla) y
          // edad para seguir no se va a WorldSBK a mitad de año: espera al
          // mercado de fin de temporada, donde MotoGP elige primero. Antes
          // WorldSBK se llevaba en verano a pilotos de 81-85 con 24-27 años
          const srcMedian = srcKey === "motogp" ? medianRating(srcTeams) : Infinity;
          srcTeams.forEach((t) => t.riders.forEach((r) => {
            if ((r.contractYears ?? 0) > 1 || waitingIds.has(r.id)) return;
            const seatGone = committedSeatsFor(t, [...marketNegotiations, ...created], srcKey) >= rosterSize(t);
            if (!seatGone && (!isPoorSeason(srcPos[r.id], gridSize) || isPromisingYoung(r))) return;
            if (r.age <= 31 && overallRating(r) >= srcMedian) return;
            const tagged = { ...r, _fromCategoryKey: srcKey };
            if (isEligibleNextSeason(r, categoryKey)) pool.push({ r: tagged, team: t, cat: srcKey });
          }));
        });
      }
      // El salto natural de un veterano de Moto2 sin futuro en MotoGP: al
      // Superbike (Bulega, Lowes, Vierge, Montella...). Antes casi ninguno
      // se iba y Moto2 envejecía; desde mitad de año, los de 25 o más que
      // acaban contrato y no están entre los cinco primeros son candidatos
      // de WorldSBK y WorldSSP
      if ((categoryKey === "superbikes" || categoryKey === "supersport") && round / totalRounds >= 0.4) {
        const m2Pos = positionsFrom(standingsByCategory.moto2 || {});
        (teamsByCategory.moto2 || []).forEach((t) => t.riders.forEach((r) => {
          if ((r.contractYears ?? 0) > 1 || waitingIds.has(r.id) || r.age < 25 || (m2Pos[r.id] ?? 99) <= 5) return;
          if (r.age <= 26 && (r.pa ?? 0) >= 76) return; // (aún puede llegar a MotoGP)
          if (pool.some((x) => x.r.id === r.id)) return;
          const tagged = { ...r, _fromCategoryKey: "moto2" };
          if (isEligibleNextSeason(r, categoryKey)) pool.push({ r: tagged, team: t, cat: "moto2" });
        }));
      }
      // Lo que está haciendo esta temporada también cuenta (la valoración
      // base solo mira el año pasado): un puntero de ahora se cotiza
      const formBonus = ({ r, cat }) => {
        const p = cat === lowerKey ? lowerPos[r.id] : cat === crossKey ? crossPos[r.id] : extraPos[cat] ? extraPos[cat][r.id] : cat === categoryKey ? posById[r.id] : null;
        // Quien sube se ficha también por lo que puede llegar a ser
        const future = (cat === lowerKey || cat === crossKey || extraFeeders.includes(cat)) && r.age <= 24 ? clamp((r.pa ?? overallRating(r)) - overallRating(r), 0, 20) * 0.4 : 0;
        if (!p) return future;
        return future + (p <= 3 ? 14 : p <= 6 ? 9 : p <= 10 ? 4 : 0);
      };
      // (quien le dijo que no hace menos de 4 GP no vuelve a ser su objetivo
      // todavía; más adelante, con el año avanzando, puede pensárselo)
      const refusedThisSeason = new Set([...marketNegotiations, ...created]
        .filter((n) => n.toTeamId === buyer.id && n.kind === "signing" && n.status === "failed" && n.createdSeason === seasonNumber
          && round - Math.max(n.createdRound ?? 0, ...(n.history || []).map((h) => h.round ?? 0)) < 4)
        .map((n) => n.riderId));
      // Quien está haciendo una temporada horrible en esta categoría (y no
      // es un joven con recorrido) se cotiza menos, más pasados los 33
      const badSeasonPenalty = ({ r, cat }) => ((cat === categoryKey || !cat) && posById[r.id] && isBadSeason(posById[r.id], gridHere) && !isPromisingYoung(r) ? 10 + (r.age >= 33 ? 6 : 0) : 0);
      // Para relevar a uno que está haciendo una temporada horrible basta
      // con que el de abajo sea mejor apuesta, no muchísimo mejor
      const weakestBadScore = badKept.length ? Math.min(...badKept.map((r) => scoreCandidateForTeam(r, buyer, { categoryKey, teamBudget: buyer.budget }))) : Infinity;
      const candidates = pool
        .filter(({ r, cat }) => !closedRiderIds.has(r.id) && Math.max(computeSalary(r, catScale), cat && cat !== categoryKey ? 0 : (r.salary || 0)) <= (buyer.budget || 0))
        // (a un veterano de 33 o más que hace una temporada horrible no se
        // le ficha durante el año: si acaso, al final, si no hay nada mejor)
        .filter((row) => !(row.r.age >= 33 && badSeasonPenalty(row) > 0))
        // (quien ya le ha dicho que no este año no vuelve a ser su objetivo)
        .filter((row) => !refusedThisSeason.has(row.r.id))
        // (ni el veterano que ya ha decidido retirarse a final de año)
        .filter((row) => !plansToRetire(row.r, seasonNumber))
        .map((row) => ({ ...row, s: scoreFor(row.r) + formBonus(row) - badSeasonPenalty(row) }))
        .filter(({ r, s, cat, team }) => urgent || s > weakestOwnScore + UPGRADE_MARGIN || ((cat === lowerKey || cat === crossKey || extraFeeders.includes(cat)) && s > weakestBadScore + 4)
          // (la fábrica, por la estrella de un satélite que espera su llamada, con menos margen)
          || (buyer.tier === "Fábrica" && team && team.tier !== "Fábrica" && waitingIds.has(r.id) && s > weakestOwnScore + FACTORY_CALL_MARGIN));
      if (!candidates.length) return;
      // Cada equipo va a por lo mejor que tiene a su alcance: el encaje
      // (ambición, perfil) decide entre candidatos parecidos, nunca por
      // encima de una diferencia clara de nivel. Más interés por los que
      // acaban contrato (sin traspaso) y por los que están a disgusto
      const bestS = Math.max(...candidates.map((c) => c.s));
      const pickRow = weightedPickFromArray(candidates, ({ r, team, s }) => {
        let w = candidateFitForBuyer(perceivedRiderForAI(r, buyer), ambition, categoryKey) * Math.exp((s - bestS) / 6);
        if (team && (r.contractYears ?? 0) <= 1) w *= 1.5;
        if (team && isUnhappy(r)) w *= 1.3;
        return w;
      });
      const { r: rider, team: fromTeam, cat: fromCat } = pickRow;

      const alreadyNegotiating = [...marketNegotiations, ...created].some((n) => n.riderId === rider.id && n.toTeamId === buyer.id && n.kind !== "renewal" && !["failed", "withdrawn"].includes(n.status));
      if (alreadyNegotiating) return;

      const marketValue = computeMarketValue(rider, catScale);
      const needsComp = needsTeamCompensation(rider, fromTeam?.id ?? null, buyer.id);
      const teamOfferAmount = needsComp ? Math.round(marketValue * (0.85 + Math.random() * 0.35)) : null;
      // Lo que gana ahora es el punto de partida (nadie cambia de equipo
      // para cobrar menos); para quien sube de categoría manda su valor arriba
      // (lo que cobra hoy cuenta hasta un 40 % por encima de su valor: un
      // sueldo inflado no se arrastra de equipo en equipo)
      const fairSalary = Math.max(computeSalary(rider, catScale), fromCat && fromCat !== categoryKey ? 0 : Math.min(rider.salary || 0, computeSalary(rider, catScale) * 1.4));
      const riderTerms = {
        salary: Math.round(fairSalary * (0.95 + Math.random() * 0.25)),
        years: proposedContractYears(rider, categoryKey),
        winBonus: 0,
        titleBonus: 0,
      };
      // Nunca una oferta que el equipo no pueda pagar (ni que le saque la
      // nómina del tope, contando con los que tienen contrato el año que viene)
      if (riderTerms.salary + (teamOfferAmount || 0) > (buyer.budget || 0)) return;
      if (riderTerms.salary > payrollRoom(buyer, leavingNextSeason(buyer)) - pendingSigningsPayroll(buyer.id, [...marketNegotiations, ...created])) return;

      created.push(createNegotiation({
        // (a un agente libre se le cuenta la categoría de la que viene)
        kind: "signing", rider, categoryKey, fromCategoryKey: fromCat && fromCat !== categoryKey ? fromCat : (!fromCat && rider._fromCategoryKey && rider._fromCategoryKey !== categoryKey ? rider._fromCategoryKey : null), fromTeam,
        toTeamId: buyer.id, toTeamName: teamDisplayName(buyer),
        teamOfferAmount, riderTerms, round, seasonNumber,
      }));
    });
  });

  return created;
}

/**
 * Proactive renewals for AI-controlled teams (sections 2, 3, 5 and 9,
 * plus the "ventana de decisión" idea) — a team judging a rider on the
 * first couple of races isn't realistic, so this only starts acting
 * once the season is at least half-run, then keeps checking every race
 * after that. Any AI rider down to their last contracted year, not
 * already the subject of some other active negotiation, gets evaluated
 * using aiRenewalDecision's existing scoring (expectations, form,
 * age/potential, budget) — the exact same function the old end-of-
 * season pass used, just called earlier and producing a real
 * negotiation instead of an instant decision.
 *
 * A declined renewal doesn't create anything — the rider's contract
 * just keeps ticking down, which is precisely the signal the rest of
 * the market (maybeGenerateAIInitiatedNegotiations) reads as "this
 * rider is about to be available", starting the hunt for a replacement
 * immediately rather than waiting for the season to end.
 */
/* Pilotos de un equipo que acaban contrato: para el tope de nómina del
   año que viene solo cuentan los que siguen con contrato. */
function leavingNextSeason(team) {
  return (team.riders || []).filter((r) => (r.contractYears ?? 0) <= 1).map((r) => r.id);
}

/* Sueldos de los fichajes que un equipo ya tiene cerrados o en marcha para
   el año que viene: también ocupan nómina */
function pendingSigningsPayroll(teamId, negotiations) {
  return (negotiations || []).filter((n) => n.toTeamId === teamId && n.kind === "signing" && n.riderTerms?.role !== "probador"
    && !["failed", "withdrawn", "applied"].includes(n.status)).reduce((s, n) => s + (n.riderTerms?.salary || 0), 0);
}

/* Media de la parrilla (mediana de las medias de sus pilotos) */
function medianRating(teams) {
  const v = (teams || []).flatMap((t) => t.riders.map(overallRating)).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : Infinity;
}

/* Posición de cada piloto en la clasificación. */
/** Saltos entre escaleras hacia arriba que se dan en el paddock real */
const CROSS_UP_FROM = { motogp: "superbikes" };
/** Canteras además de la categoría de abajo (CATEGORY_DATA.lower). */
const EXTRA_FEEDERS = { moto2: ["moto2ech"], supersport: ["moto2ech", "stockech"], moto2ech: ["stockech"] };

/** Temporada muy floja: en el 40% de abajo de la clasificación */
function isBadSeason(pos, gridSize) {
  return gridSize > 0 && (pos ?? gridSize) > gridSize * 0.6;
}

/** Lo que vale un candidato al ascenso: su nivel de hoy y, si es joven,
 * también lo que puede llegar a ser (los equipos de arriba fichan futuro) */
function promotionValue(r) {
  const ca = overallRating(r);
  return ca + (r.age <= 24 ? clamp((r.pa ?? ca) - ca, 0, 20) * 0.3 : 0);
}

function positionsFrom(riderStandings) {
  const pos = {};
  Object.entries(riderStandings || {}).sort((a, b) => b[1].points - a[1].points).forEach(([id], i) => { pos[id] = i + 1; });
  return pos;
}

/* ¿Quiere el equipo (IA) renovar a este piloto en su último año? La misma
   evaluación de continuidad de siempre, con una tirada fija por
   temporada: solo cambia si cambia su rendimiento. */
function aiRenewalIntent(t, r, riderStandings, posById, seasonNumber) {
  // A uno de los 5 primeros del Mundial no se le deja escapar (salvo que
  // ya esté al final de su carrera)
  const isTestRider = t.testRider && r.id === t.testRider.id;
  if (!isTestRider && (posById[r.id] ?? 99) <= 5 && r.age < 35 && !canteraYearsOver({ age: r.age + 1 }, t.categoryKey)) return true;
  const tier = teamExpectationTier(t);
  const isTest = t.testRider && r.id === t.testRider.id;
  const teammatePts = isTest ? 0 : (teammatePointsOf(t.riders, r.id, riderStandings) ?? 0);
  const points = riderStandings?.[r.id]?.points || 0;
  const riderExpectationVerdict = t.expectation
    ? evaluateSeasonVsExpectation(posById[r.id], { min: Math.max(1, t.expectation.min * 2 - 1), max: t.expectation.max * 2 })
    : null;
  const continuity = computeContinuityScore(r, t, {
    points, teammatePoints: teammatePts, tier, riderExpectationVerdict, teamExpectationVerdict: null,
    crashes: r.crashesThisSeason || 0, injuriesThisSeason: r.injuriesThisSeason || 0,
    categoryKey: t.categoryKey, ageAhead: 1, position: posById[r.id],
  });
  return stableRoll(r.id, t.id, seasonNumber) <= continuityToRenewalProbability(continuity, false);
}

/**
 * Plazas de un equipo (IA) para la temporada que viene: quién sigue
 * (contrato largo, renovado, o en su último año y el equipo quiere
 * renovarle) y cuántas quedan libres contando los fichajes ya en marcha.
 * Antes de mitad de temporada nadie da por perdido a nadie.
 */
/* ------------------------------------------------------------------
   Esperando el ascenso

   Los punteros de una categoría con otra por encima (Moto3→Moto2,
   Moto2→MotoGP, WorldSPB→WorldSSP, WorldSSP→WorldSBK) que acaban
   contrato solo quieren subir: mientras tengan opciones reales arriba no
   renuevan ni se cambian de equipo en su categoría. Opciones reales =
   una oferta de arriba en marcha, o plazas que se pueden abrir arriba
   (plazas libres del año que viene y pilotos en el aire claramente
   peores) para las que no haya otros punteros mejores por delante en la
   cola. Cuando ven que arriba no hay hueco, vuelven a escuchar ofertas
   de su categoría (y a renovar).
   ------------------------------------------------------------------ */
export const CALL_UP_TO = { moto3: "moto2", moto2: "motogp", sportbike: "supersport", supersport: "superbikes", moto3junior: "moto3", moto2ech: "moto2", moto4ec: "moto3junior", r3cup: "sportbike", stockech: "moto2ech" };
const CALL_UP_TOP = 6;
// De arriba abajo: la cola de una categoría depende de quién se va de la
// de arriba. Los 3 primeros de WorldSBK (hasta 30 años) también miran a
// MotoGP, compitiendo por las mismas plazas que los de Moto2.
const CALL_UP_LADDERS = [
  { from: "moto2", to: "motogp", top: CALL_UP_TOP },
  { from: "superbikes", to: "motogp", top: 3, maxAge: 30, crossover: true },
  { from: "moto3", to: "moto2", top: CALL_UP_TOP },
  // Moto2 ECh: los primeros del Europeo también esperan su sitio en Moto2
  { from: "moto2ech", to: "moto2", top: 4, maxAge: 24 },
  { from: "supersport", to: "superbikes", top: CALL_UP_TOP },
  { from: "sportbike", to: "supersport", top: CALL_UP_TOP },
  { from: "moto3junior", to: "moto3", top: CALL_UP_TOP },
  // Moto4 EC: los primeros esperan su sitio en Moto3 Junior
  { from: "moto4ec", to: "moto3junior", top: CALL_UP_TOP },
  // Stock ECh: los primeros esperan su sitio en Moto2 ECh
  { from: "stockech", to: "moto2ech", top: 4, maxAge: 24 },
  // R3 World Cup: los primeros esperan su sitio en WorldSPB
  { from: "r3cup", to: "sportbike", top: CALL_UP_TOP },
];

export function computeCallUpWaiting({ teamsByCategory, standingsByCategory, negotiations, seasonNumber, round, totalRounds }) {
  const waiting = new Set();
  const negs = negotiations || [];
  const closed = new Set(negs.filter((n) => ["confirmed", "applied"].includes(n.status)).map((n) => n.riderId));
  const claimed = {}; // plazas de arriba que ya esperan punteros de otra escalera
  CALL_UP_LADDERS.forEach(({ from: ck, to: higher, top, maxAge, crossover }) => {
    const teams = teamsByCategory[ck] || [];
    const higherTeams = (teamsByCategory[higher] || []).filter((t) => t.id !== "player");
    if (!teams.length || !higherTeams.length) return;
    const pos = positionsFrom(standingsByCategory[ck] || {});
    const cands = [];
    teams.forEach((t) => t.riders.forEach((r) => {
      if ((r.contractYears ?? 0) > 1 || closed.has(r.id)) return;
      if ((pos[r.id] ?? 99) > top) return;
      if (maxAge && r.age > maxAge) return;
      if (!isEligibleNextSeason(r, higher)) return;
      if (crossover && !passesCrossoverGate({ ...r, _fromCategoryKey: ck }, higher, seasonNumber)) return;
      cands.push(r);
    }));
    if (!cands.length) return;
    const offerFromAbove = (r) => negs.some((n) => n.riderId === r.id && n.kind === "signing" && n.categoryKey === higher && !["failed", "withdrawn", "applied"].includes(n.status));
    const hStand = standingsByCategory[higher] || {};
    const hPos = positionsFrom(hStand);
    let open = 0;
    const softRatings = [];
    const hGrid = (teamsByCategory[higher] || []).reduce((n, t) => n + t.riders.length, 0);
    higherTeams.forEach((t) => {
      const p = nextSeasonPlan(t, negs, hStand, hPos, seasonNumber, round, totalRounds, waiting, higher);
      open += Math.max(0, p.freeSeats);
      p.softKept.forEach((x) => softRatings.push({ rating: overallRating(x), bad: isBadSeason(hPos[x.id], hGrid) && !isPromisingYoung(x) }));
    });
    // Pasado el 70% del año (el 85% si va entre los tres primeros: a esos
    // se les espera hasta el final), quien no tiene ya una oferta de
    // arriba entiende que este año no sube y vuelve a escuchar abajo
    const lateFor = (r) => totalRounds > 0 && round / totalRounds >= ((pos[r.id] ?? 99) <= 3 ? 0.85 : 0.7);
    [...cands].sort((a, b) => promotionValue(b) - promotionValue(a)).forEach((r, i) => {
      if (offerFromAbove(r)) { waiting.add(r.id); return; }
      if (lateFor(r)) return;
      // Plazas que puede ganarse: las de quien acaba contrato y es
      // claramente peor, o las de quien está haciendo una temporada
      // horrible y no está por encima de lo que él promete
      const val = promotionValue(r);
      const upgradable = softRatings.filter((v) => (v.bad ? v.rating - 3 <= val : v.rating + 5 < val)).length;
      if (open + upgradable - (claimed[higher] || 0) - i > 0) waiting.add(r.id);
    });
    claimed[higher] = (claimed[higher] || 0) + cands.filter((r) => waiting.has(r.id)).length;
  });
  // Lo mismo dentro de MotoGP: un piloto de un satélite que va entre los
  // mejores del campeonato y acaba contrato espera a ver si le llama una
  // fábrica antes de renovar o de irse a otro satélite. Es decisión suya:
  // espera mientras haya plazas de fábrica a su alcance (libres, o de
  // pilotos que acaban contrato y son claramente peores o van fatal), y
  // con las mismas fechas que los ascensos (70 % del año; 85 % si va entre
  // los tres primeros). Con una oferta de una fábrica sobre la mesa, sigue
  // esperando.
  FACTORY_WAIT_CATEGORIES.forEach((ck) => {
    const teams = teamsByCategory[ck] || [];
    const factories = teams.filter((t) => t.tier === "Fábrica" && t.id !== "player" && !t.leavingMotoGP);
    if (!factories.length) return;
    const stand = standingsByCategory[ck] || {};
    const pos = positionsFrom(stand);
    const grid = teams.reduce((n, t) => n + t.riders.length, 0);
    const cands = [];
    teams.forEach((t) => {
      if (t.tier === "Fábrica") return;
      t.riders.forEach((r) => {
        if ((r.contractYears ?? 0) > 1 || closed.has(r.id) || waiting.has(r.id)) return;
        if ((pos[r.id] ?? 99) > FACTORY_WAIT_TOP) return;
        if (!isEligibleNextSeason(r, ck)) return;
        cands.push(r);
      });
    });
    if (!cands.length) return;
    const factoryIds = new Set(factories.map((f) => f.id));
    const offerFromFactory = (r) => negs.some((n) => n.riderId === r.id && n.kind === "signing" && n.categoryKey === ck && factoryIds.has(n.toTeamId) && !["failed", "withdrawn", "applied"].includes(n.status));
    let open = 0;
    const soft = [];
    factories.forEach((t) => {
      const p = nextSeasonPlan(t, negs, stand, pos, seasonNumber, round, totalRounds, waiting, ck);
      open += Math.max(0, p.freeSeats);
      p.softKept.forEach((x) => soft.push({ rating: overallRating(x), bad: isBadSeason(pos[x.id], grid) && !isPromisingYoung(x) }));
    });
    const lateFor = (r) => totalRounds > 0 && round / totalRounds >= ((pos[r.id] ?? 99) <= 3 ? 0.85 : 0.7);
    [...cands].sort((a, b) => overallRating(b) - overallRating(a)).forEach((r, i) => {
      if (offerFromFactory(r)) { waiting.add(r.id); return; }
      if (lateFor(r)) return;
      const val = overallRating(r);
      const upgradable = soft.filter((v) => (v.bad ? v.rating - 3 <= val : v.rating + FACTORY_WAIT_GAP < val)).length;
      if (open + upgradable - i > 0) waiting.add(r.id);
    });
  });
  return waiting;
}
// Categorías en las que un piloto de satélite espera a una fábrica, y hasta
// qué puesto del campeonato se considera que puede aspirar a ella
const FACTORY_WAIT_CATEGORIES = ["motogp"];
const FACTORY_WAIT_TOP = 6;

/** Plazas comprometidas para el año que viene de un equipo de la IA:
 * pilotos con contrato que sigue (o renovados) que no se van, más los
 * fichajes cerrados que llegan. */
function committedSeatsFor(team, negs, categoryKey = null) {
  if (!team) return 0;
  const leaving = new Set(negs.filter((n) => n.fromTeamId === team.id && n.kind !== "renewal" && n.status === "confirmed").map((n) => n.riderId));
  const renewed = new Set(negs.filter((n) => n.kind === "renewal" && n.toTeamId === team.id && n.status === "applied").map((n) => n.riderId));
  // Quien supera la edad de la categoría el año que viene no ocupa plaza
  const stay = team.riders.filter((r) => !leaving.has(r.id) && !(categoryKey && agesOutNextSeason(r, categoryKey)) && ((r.contractYears ?? 0) > 1 || renewed.has(r.id))).length;
  const incoming = negs.filter((n) => n.toTeamId === team.id && n.kind === "signing" && n.status === "confirmed" && n.riderTerms?.role !== "probador").length;
  return stay + incoming;
}

function nextSeasonPlan(team, negs, riderStandings, posById, seasonNumber, round, totalRounds, waitingIds = null, categoryKey = null) {
  const windowOpen = round / Math.max(1, totalRounds - 1) >= 0.5;
  // Quien supera la edad de la categoría el año que viene también se va
  const leaving = (r) => (categoryKey && agesOutNextSeason(r, categoryKey))
    || negs.some((n) => n.riderId === r.id && n.toTeamId !== team.id && n.kind !== "renewal" && n.status === "confirmed");
  // Fijos: contrato largo, ya renovados o con la renovación en marcha
  // (esa plaza se le guarda mientras se negocia). No se les sustituye.
  const firm = team.riders.filter((r) => !leaving(r) && ((r.contractYears ?? 0) > 1
    || negs.some((n) => n.kind === "renewal" && n.riderId === r.id && n.toTeamId === team.id && n.createdSeason === seasonNumber && !["failed", "withdrawn"].includes(n.status))));
  // En el aire: último año y el equipo, de momento, quiere que sigan
  const soft = team.riders.filter((r) => {
    if (leaving(r) || firm.includes(r)) return false;
    // El que espera el ascenso: el equipo cuenta con perderle
    if (waitingIds?.has(r.id)) return false;
    if (!windowOpen) return true;
    const fails = negs.filter((n) => n.kind === "renewal" && n.riderId === r.id && n.toTeamId === team.id && n.createdSeason === seasonNumber && n.status === "failed").length;
    if (fails >= RENEWAL_MAX_TRIES) return false;
    return aiRenewalIntent(team, r, riderStandings, posById, seasonNumber);
  });
  const incoming = negs.filter((n) => n.toTeamId === team.id && n.kind === "signing" && !["failed", "withdrawn", "applied"].includes(n.status) && n.riderTerms?.role !== "probador").length;
  // Cada fichaje en marcha desplaza a uno de los que están en el aire
  // (al más flojo): solo quedan los que caben
  const seats = rosterSize(team);
  const room = Math.max(0, seats - firm.length - incoming);
  const softKept = [...soft].sort((a, b) => overallRating(b) - overallRating(a)).slice(0, room);
  const kept = [...firm, ...softKept];
  return { kept, firm, softKept, incoming, freeSeats: seats - firm.length - incoming - softKept.length };
}

const RENEWAL_MAX_TRIES = 3;
const RENEWAL_COOLDOWN = 2; // GP de espera tras un no

/* Número 0-1 fijo para una combinación (piloto, equipo, temporada). */
function stableRoll(...parts) {
  let h = 2166136261;
  const str = parts.join("|");
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return (h % 100000) / 100000;
}

/* La fábrica no cierra todavía la renovación de uno de los suyos si una
   estrella de un satélite que es claramente mejor (FACTORY_WAIT_GAP) está
   esperando su llamada: le guarda la plaza, como el equipo de arriba con
   los punteros de abajo. */
const FACTORY_WAIT_GAP = 5;
function factoryHoldsSeatFor(team, rider, teams, waitingIds) {
  if (team.tier !== "Fábrica") return false;
  const ovr = overallRating(rider);
  return teams.some((x) => x.tier !== "Fábrica" && x.riders.some((y) => waitingIds.has(y.id) && overallRating(y) >= ovr + FACTORY_WAIT_GAP));
}

export function maybeGenerateAIRenewalNegotiations(teams, categoryKey, riderStandings, round, totalRounds, seasonNumber, scale, marketNegotiations, waitingIds = new Set(), prospectTargets = new Set()) {
  if (round / Math.max(1, totalRounds - 1) < 0.5) return [];

  const riderRows = Object.entries(riderStandings || {}).sort((a, b) => b[1].points - a[1].points);
  const riderPosById = {};
  riderRows.forEach(([id], i) => { riderPosById[id] = i + 1; });

  const created = [];
  teams.forEach((t) => {
    if (t.id === "player") return; // the player renews their own riders manually
    // Bug fixed (feature): this used to only ever consider t.riders — an
    // AI-controlled MotoGP factory team's own test rider (see
    // utils/testRiders.js) lives in the separate `testRider` slot, so
    // their contract (which now genuinely counts down every season —
    // see evolvedOwnTestRider's own comment in App.jsx) could run out
    // with the AI never once attempting to renew them, unlike every
    // titular. Same continuity-based logic, just against the one rider
    // in this slot instead of the two in the array — a probador's own
    // teammatePoints comparison doesn't really apply (they only race
    // when subbing in), so that term is simply left at 0 rather than
    // comparing them against a titular's very different points total.
    const rosterWithTestRider = t.testRider ? [...t.riders, t.testRider] : t.riders;
    rosterWithTestRider.forEach((r) => {
      const isThisTestRider = t.testRider && r.id === t.testRider.id;
      if ((r.contractYears ?? 0) !== 1) return;
      // Same reasoning as the signing path above — a rival poaching
      // attempt on this rider no longer stops their OWN team from
      // trying to renew them too; that renewal IS the team's counter-bid
      // in the bidding war, resolved the same way as any other. Only a
      // redundant second renewal attempt from this same team is refused.
      const alreadyNegotiating = [...marketNegotiations, ...created].some((n) => n.riderId === r.id && n.toTeamId === t.id && !["failed", "withdrawn"].includes(n.status));
      if (alreadyNegotiating) return;
      if (marketNegotiations.some((n) => n.riderId === r.id && n.kind !== "renewal" && n.status === "confirmed")) return; // ya ha firmado por otro
      // Intentos de renovación de este equipo con este piloto esta
      // temporada: si dijo que no, se espera unos GP y se mejora la
      // oferta; a los 3 intentos fallidos se da por perdido.
      const tries = marketNegotiations.filter((n) => n.kind === "renewal" && n.riderId === r.id && n.toTeamId === t.id && n.createdSeason === seasonNumber);
      if (tries.length >= RENEWAL_MAX_TRIES) return;
      const lastTry = tries[tries.length - 1];
      if (lastTry) {
        const lastRound = Math.max(lastTry.createdRound ?? 0, ...(lastTry.history || []).map((h) => h.round ?? 0));
        if (round - lastRound < RENEWAL_COOLDOWN) return;
      }

      // El año que viene supera la edad de la categoría: no se le renueva
      if (!isThisTestRider && agesOutNextSeason(r, categoryKey)) return;
      // Ya ha decidido retirarse a final de año: no hay nada que renovar
      if (plansToRetire(r, seasonNumber)) return;
      if (!aiRenewalIntent(t, r, riderStandings, riderPosById, seasonNumber)) return;
      // Temporada horrible y punteros de abajo esperando subir: el equipo
      // no le renueva todavía, se guarda la plaza para el ascenso
      if (!isThisTestRider && prospectTargets.has(categoryKey) && round / totalRounds < 0.85
        && isBadSeason(riderPosById[r.id], teams.reduce((n, x) => n + x.riders.length, 0)) && !isPromisingYoung(r)) return;
      // El que espera el ascenso no quiere oír hablar de renovar (y el
      // equipo lo sabe): ya renovará si arriba no hay hueco
      if (!isThisTestRider && waitingIds.has(r.id)) return;
      // La fábrica le guarda la plaza a la estrella de un satélite que
      // espera su llamada (hasta que la estrella deja de esperar)
      if (!isThisTestRider && factoryHoldsSeatFor(t, r, teams, waitingIds)) return;
      // Si ya tiene cerradas todas sus plazas para el año que viene, no hay sitio
      if (!isThisTestRider) {
        // Compañeros que siguen: contrato largo o renovación en marcha/hecha
        const others = t.riders.filter((x) => x.id !== r.id && !agesOutNextSeason(x, categoryKey) && ((x.contractYears ?? 0) > 1
          || [...marketNegotiations, ...created].some((n) => n.kind === "renewal" && n.riderId === x.id && n.toTeamId === t.id && n.createdSeason === seasonNumber && !["failed", "withdrawn"].includes(n.status)))).length;
        // Fichajes cerrados y en marcha: cada uno ocupa una plaza
        const signed = [...marketNegotiations, ...created].filter((n) => n.toTeamId === t.id && n.kind === "signing" && !["failed", "withdrawn", "applied"].includes(n.status) && n.riderTerms?.role !== "probador").length;
        if (others + signed >= rosterSize(t)) return;
      }

      // Al renovar no siempre se cobra más: quien ha bajado acepta un
      // recorte (hasta un 20 %); antes el sueldo solo podía subir
      const fairSalary = Math.max(computeSalary(r, scale), (r.salary || 0) * 0.8);
      const lastSalary = lastTry?.riderTerms?.salary ?? 0;
      // Tope de nómina: lo que le cabe contando con los que siguen el año que
      // viene; si no llega al 80 % de su sueldo justo, no hay renovación
      const room = isThisTestRider ? Infinity : payrollRoom(t, [r.id, ...leavingNextSeason(t)]) - pendingSigningsPayroll(t.id, [...marketNegotiations, ...created]);
      if (room < computeSalary(r, scale) * 0.8) return;
      const riderTerms = {
        // (cada intento mejora un 10 %, pero con techo: antes se encadenaban
        // subidas sobre contraofertas ya infladas y un piloto podía acabar
        // cobrando el doble de su valor)
        salary: Math.min(Math.max(Math.round(fairSalary * (1 + Math.random() * 0.15)), Math.round(lastSalary * 1.1)), Math.round(Math.max(computeSalary(r, scale) * 1.3, r.salary || 0)), Math.round(room)),
        years: proposedContractYears(r, categoryKey),
        winBonus: 0,
        titleBonus: 0,
        ...(isThisTestRider ? { role: "probador" } : {}),
      };
      created.push(createNegotiation({
        kind: "renewal", rider: r, categoryKey, fromTeam: t,
        toTeamId: t.id, toTeamName: teamDisplayName(t),
        teamOfferAmount: null, riderTerms, round, seasonNumber,
      }));
    });
  });
  return created;
}

/**
 * A rival team occasionally makes an unsolicited offer for one of the
 * player's own contracted riders (section 14 of the design). Reuses the
 * exact same negotiation object/lifecycle as a player-initiated offer —
 * the only difference is who's on which side — so it shows up in the
 * same "Ofertas" panel and gets resolved by the same scoring functions.
 * Rarer than a plain rumor: this is a real, actionable offer, not just
 * gossip.
 */
export function maybeGenerateIncomingOffer(playerTeam, rivalTeams, category, round, totalRounds, seasonNumber, scale, marketNegotiations, otherCategories = {}, standingsByCategory = {}) {
  const heat = marketHeat(round, totalRounds);
  if (Math.random() > heat * 0.85) return null;

  // Bug fixed: the suitor here was always drawn from rivalTeams — this
  // category's OWN rivals, nothing else. Any other category can, in
  // principle, take an interest in a rider — a struggling MotoGP rider
  // getting a look from Superbikes, a standout Sportbike rider getting
  // chased by Moto2, a female rider anywhere drawing WorldWCR interest
  // if she isn't thriving where she is. isPlausibleCrossoverSuitor
  // decides which direction actually makes sense for THIS rider's own
  // level, rather than a fixed list of "this category can only ever
  // hear from that one specific neighbor".
  if (Math.random() < 0.25) {
    const candidateCats = CATEGORY_ORDER.filter((ck) => ck !== category && (otherCategories[ck]?.teams || []).length);
    const eligibleByCategory = {};
    candidateCats.forEach((ck) => {
      const candidates = playerTeam.riders.filter((r) => (r.contractYears ?? 0) > 0 && !(r.injury && r.injury.sidelined) && !ownRiderPlansToRetire(r, seasonNumber)
        && !(marketNegotiations || []).some((n) => n.riderId === r.id && n.kind !== "renewal" && n.status === "confirmed")
        && isPlausibleCrossoverSuitor(r, category, ck, seasonNumber)
        && !(marketNegotiations || []).some((n) => n.riderId === r.id && n.categoryKey === ck && !["failed", "withdrawn"].includes(n.status)));
      if (candidates.length) eligibleByCategory[ck] = candidates;
    });
    const viableCats = Object.keys(eligibleByCategory);
    if (viableCats.length) {
      const targetCat = pick(viableCats);
      const targetTeams = otherCategories[targetCat]?.teams || [];
      const eligibleCandidates = eligibleByCategory[targetCat];
      const suitor = pick(targetTeams);
      const rider = weightedPickFromArray(eligibleCandidates, (r) => (isUnhappy(r) ? 2 : 1));
      const targetScale = CATEGORY_DATA[targetCat]?.scale ?? scale;
      const marketValue = computeMarketValue(rider, targetScale);
      const needsComp = needsTeamCompensation(rider, playerTeam.id, suitor.id);
      const teamOfferAmount = needsComp ? Math.round(marketValue * (0.9 + Math.random() * 0.4)) : null;
      const fairSalary = computeSalary(rider, targetScale);
      const riderTerms = {
        salary: Math.round(fairSalary * (1 + Math.random() * 0.3)),
        years: proposedContractYears(rider, targetCat),
        winBonus: 0,
        titleBonus: 0,
      };
      if (riderTerms.salary + (teamOfferAmount || 0) > (suitor.budget || 0) || riderTerms.salary > payrollRoom(suitor, leavingNextSeason(suitor))) return null;
      return createNegotiation({
        kind: "signing", rider, categoryKey: targetCat, fromCategoryKey: category, fromTeam: playerTeam,
        toTeamId: suitor.id, toTeamName: teamDisplayName(suitor),
        teamOfferAmount, riderTerms, round, seasonNumber,
      });
    }
  }

  if (!rivalTeams.length) return null;
  // Quién puja y por quién, con la misma lógica que entre equipos de la
  // IA: más los que tendrán plaza libre, por pilotos que les encajen y
  // que puedan pagar; los pilotos a disgusto atraen más ofertas
  const posById = positionsFrom(standingsByCategory[category] || {});
  const suitors = rivalTeams.map((t) => ({ t, plan: nextSeasonPlan(t, marketNegotiations || [], standingsByCategory[category] || {}, posById, seasonNumber, round, totalRounds, null, category) }))
    .filter(({ plan: p }) => p.freeSeats > 0 || p.softKept.length > 0);
  if (!suitors.length) return null;
  const { t: suitor, plan } = weightedPickFromArray(suitors, ({ plan: p }) => (p.freeSeats > 0 ? 3 : 1));
  const weakest = plan.freeSeats > 0 ? -Infinity : Math.min(...plan.softKept.map((r) => scoreCandidateForTeam(r, suitor, { categoryKey: category, teamBudget: suitor.budget })));
  const signedAway = new Set((marketNegotiations || []).filter((n) => n.kind !== "renewal" && n.status === "confirmed").map((n) => n.riderId));
  const gridHere = [playerTeam, ...rivalTeams].reduce((n, t) => n + t.riders.length, 0);
  const candidates = playerTeam.riders.filter((r) => (r.contractYears ?? 0) > 0 && !(r.injury && r.injury.sidelined) && !signedAway.has(r.id) && !ownRiderPlansToRetire(r, seasonNumber)
    // (un veterano de 33 o más en plena temporada horrible no recibe ofertas)
    && !(r.age >= 33 && isBadSeason(posById[r.id], gridHere) && !isPromisingYoung(r))
    && !(marketNegotiations || []).some((n) => n.riderId === r.id && n.toTeamId === suitor.id && n.kind !== "renewal" && !["failed", "withdrawn"].includes(n.status))
    && scoreCandidateForTeam(perceivedRiderForAI(r, suitor), suitor, { categoryKey: category, teamBudget: suitor.budget }) > weakest + 15);
  if (!candidates.length) return null;
  const ambition = buyerAmbition(suitor);
  const rider = weightedPickFromArray(candidates, (r) => candidateFitForBuyer(perceivedRiderForAI(r, suitor), ambition, category) * (isUnhappy(r) ? 2 : 1));
  const marketValue = computeMarketValue(rider, scale);
  const needsComp = needsTeamCompensation(rider, playerTeam.id, suitor.id);
  const teamOfferAmount = needsComp ? Math.round(marketValue * (0.9 + Math.random() * 0.4)) : null;
  const fairSalary = computeSalary(rider, scale);
  const riderTerms = {
    salary: Math.round(fairSalary * (1 + Math.random() * 0.3)),
    years: proposedContractYears(rider, category),
    winBonus: 0,
    titleBonus: 0,
  };
  if (riderTerms.salary + (teamOfferAmount || 0) > (suitor.budget || 0) || riderTerms.salary > payrollRoom(suitor, leavingNextSeason(suitor))) return null;
  return createNegotiation({
    kind: "signing", rider, categoryKey: category, fromTeam: playerTeam,
    toTeamId: suitor.id, toTeamName: teamDisplayName(suitor),
    teamOfferAmount, riderTerms, round, seasonNumber,
  });
}

/**
 * Actually moves riders between teams — called exactly once, at the
 * season transition, never mid-season (see section 9: a rider stays put
 * all season no matter what's been agreed). Every `confirmed`
 * negotiation is applied: the rider is pulled out of wherever they
 * currently are and placed on the team that signed them, with the
 * agreed contract terms. An outgoing sale to a specific rival in the
 * played category is placed on that exact team when there's room;
 * otherwise (a background category, or no room left) the rider simply
 * becomes a free agent for the normal end-of-season market to pick up —
 * a reasonable outcome, not a broken one.
 */
/**
 * A stranded rider (their negotiation reached "confirmed" but couldn't
 * actually be placed — the destination was already full) goes straight
 * to the free-agent pool without ever appearing on any team's roster,
 * which means utils/seasonHistory.js's normal per-category sweep would
 * never see them either. Their just-finished season has to be finalized
 * right here instead, using whatever context is already on hand:
 * _pendingHistoryEntry if this was a cross-category attempt, or a fresh
 * entry built from _racedForTeamName otherwise.
 */
function finalizeStrandedHistory(rider, standingsByCategory, categoryKey, seasonNum) {
  const { _pendingHistoryEntry, _racedForTeamName, ...clean } = rider;
  const entry = _pendingHistoryEntry || buildSeasonHistoryEntry(clean.id, _racedForTeamName || "—", standingsByCategory[categoryKey] || {}, categoryKey, seasonNum);
  if (!entry) return clean;
  return { ...clean, history: [...(clean.history || []), entry] };
}

export function applyConfirmedNegotiations({ playerTeam, rivalTeams, otherCategories, category, marketNegotiations, standingsByCategory = {}, freeAgents = [] }) {
  // Pilotos con un acuerdo cerrado esta temporada (fichaje o renovación):
  // nunca se les quita la plaza para hacer sitio a otro
  const closedIds = new Set((marketNegotiations || []).filter((n) => ["confirmed", "applied"].includes(n.status)).map((n) => n.riderId));
  const confirmed = (marketNegotiations || []).filter((n) => n.status === "confirmed");
  if (!confirmed.length) return { playerTeam, rivalTeams, otherCategories, freeAgents, appliedIds: [], strandedRiders: [], strandedNegotiationIds: [] };

  const nextPlayerRiders = [...playerTeam.riders];
  let nextPlayerTestRider = playerTeam.testRider || null;
  const nextRivals = rivalTeams.map((t) => ({ ...t, riders: [...t.riders] }));
  const nextOther = {};
  Object.entries(otherCategories || {}).forEach(([k, v]) => {
    nextOther[k] = { ...v, teams: v.teams.map((t) => ({ ...t, riders: [...t.riders] })) };
  });
  // Bug fixed: a confirmed negotiation for a genuine free agent (never
  // on ANY team's roster — that's the whole point of being a free
  // agent) always came back stranded here, because removeFromEverywhere
  // only ever searched actual team rosters. A player who signed a free
  // agent for next season would see their own negotiation screen say
  // "confirmado" all season, only for that exact rider to still be
  // sitting untouched in the pool once the transition ran — free for
  // literally any AI team to pick up in the very same pass, with
  // nothing ever explaining why the player's own signing evaporated.
  let nextFreeAgents = [...freeAgents];
  const appliedIds = [];
  // Nobody should ever have two confirmed negotiations to begin with —
  // maybeGenerateIncomingOffer and every AI-initiated path now check for
  // an already-active negotiation before creating a new one. This set is
  // a second, independent guard directly at the point riders actually
  // change hands: even if a duplicate somehow slipped through upstream,
  // only the first confirmed negotiation for a given rider is ever
  // applied here.
  const processedRiderIds = new Set();
  // Anyone who gets removed from their old team but can't be placed on
  // their new one (e.g. it unexpectedly already has 2 riders from
  // another deal processed earlier in this same pass) must never just
  // disappear — they go back into the free-agent pool instead. Their
  // negotiation's id is tracked separately (strandedNegotiationIds) so
  // the season summary can tell it apart from a deal that actually went
  // through.
  const strandedRiders = [];
  const strandedNegotiationIds = [];

  // También desde la plaza de probador: si no, el probador fichado por
  // otro equipo seguiría a la vez en el suyo
  function takeTestRider(t, riderId) {
    if (t.testRider?.id !== riderId) return null;
    const rider = t.testRider;
    t.testRider = null;
    return { rider, fromTeamName: teamDisplayName(t), fromTeamObj: t };
  }

  function removeFromEverywhere(riderId, categoryKey) {
    if (categoryKey === category) {
      const ownIdx = nextPlayerRiders.findIndex((r) => r.id === riderId);
      if (ownIdx >= 0) return { rider: nextPlayerRiders.splice(ownIdx, 1)[0], fromTeamName: teamDisplayName(playerTeam), fromTeamObj: playerTeam };
      if (nextPlayerTestRider?.id === riderId) {
        const rider = nextPlayerTestRider;
        nextPlayerTestRider = null;
        return { rider, fromTeamName: teamDisplayName(playerTeam), fromTeamObj: playerTeam };
      }
      for (const t of nextRivals) {
        const idx = t.riders.findIndex((r) => r.id === riderId);
        if (idx >= 0) return { rider: t.riders.splice(idx, 1)[0], fromTeamName: teamDisplayName(t), fromTeamObj: t };
        const tr = takeTestRider(t, riderId);
        if (tr) return tr;
      }
      // Tu sustituto llegado de la bolsa de libres (sin cesión): no está en
      // ninguna plantilla ni en la bolsa mientras te sustituye
      const sub = Object.values(playerTeam.substitutes || {}).find((s) => s?.id === riderId && !s.loan);
      if (sub && !nextFreeAgents.some((r) => r.id === riderId)) return { rider: sub, fromTeamName: null, fromTeamObj: null };
      return removeFromPool(riderId);
    }
    const catState = nextOther[categoryKey];
    if (catState) {
      for (const t of catState.teams) {
        const idx = t.riders.findIndex((r) => r.id === riderId);
        if (idx >= 0) return { rider: t.riders.splice(idx, 1)[0], fromTeamName: teamDisplayName(t), fromTeamObj: t };
        const tr = takeTestRider(t, riderId);
        if (tr) return tr;
      }
    }
    return removeFromPool(riderId);
  }

  function removeFromPool(riderId) {
    const idx = nextFreeAgents.findIndex((r) => r.id === riderId);
    if (idx < 0) return { rider: null, fromTeamName: null, fromTeamObj: null };
    const [rider] = nextFreeAgents.splice(idx, 1);
    return { rider, fromTeamName: null, fromTeamObj: null };
  }

  function findTeamInCategory(teamId, categoryKey) {
    if (categoryKey === category) return nextRivals.find((t) => t.id === teamId) || null;
    return (nextOther[categoryKey]?.teams || []).find((t) => t.id === teamId) || null;
  }

  // 1) Todos los que cambian de equipo salen primero de donde estén…
  const moves = [];
  confirmed.forEach((neg) => {
    if (processedRiderIds.has(neg.riderId)) {
      strandedNegotiationIds.push(neg.id);
      return;
    }
    const originCat = neg.fromCategoryKey ?? (neg.fromTeamId === "player" ? category : neg.categoryKey);
    let found = removeFromEverywhere(neg.riderId, originCat);
    let riderOriginCat = originCat;
    if (!found.rider) {
      for (const ck of [category, ...Object.keys(nextOther)]) {
        if (ck === originCat) continue;
        found = removeFromEverywhere(neg.riderId, ck);
        if (found.rider) { riderOriginCat = ck; break; }
      }
    }
    if (!found.rider) {
      strandedNegotiationIds.push(neg.id);
      return;
    }
    processedRiderIds.add(neg.riderId);
    moves.push({ neg, found, riderOriginCat });
  });

  // 2) …y después llegan a su nuevo equipo (así nadie se encuentra una
  // plantilla todavía llena con alguien que también se marcha)
  moves.forEach(({ neg, found, riderOriginCat }) => {
    const { rider, fromTeamName, fromTeamObj } = found;
    const destCat = neg.toTeamId === "player" ? category : neg.categoryKey;
    const signedRider = {
      ...rider,
      // Quien estaba cedido deja de estarlo al cambiar de equipo (si no, no
      // correría con el nuevo: la parrilla se salta a los cedidos)
      onLoan: null,
      loan: undefined,
      role: neg.riderTerms?.role === "probador" ? "probador" : "titular",
      contractYears: neg.riderTerms?.years ?? 2,
      // Un equipo de la IA nunca firma más del 60 % por encima del valor
      // del piloto (contraofertas encadenadas inflaban los sueldos)
      salary: neg.toTeamId === "player" ? (neg.riderTerms?.salary ?? rider.salary)
        : Math.min(neg.riderTerms?.salary ?? rider.salary, Math.round(computeSalary(rider, CATEGORY_DATA[destCat]?.scale ?? 1) * 1.6)),
      isNewTeamThisSeason: true,
      // The season-history entry recorded right after this (see
      // utils/seasonHistory.js's recordSeasonHistory) must credit the
      // team this rider actually raced for all season, not the new one
      // they're only joining now — without this, a rider signed mid-
      // season away from another team would get their just-finished
      // season attributed to (or entirely missed by) whichever team
      // ends up holding their roster slot by the time history gets
      // recorded, several steps later in this same transition.
      _racedForTeamName: fromTeamName,
      // Distinct from isNewTeamThisSeason on purpose: this rider is
      // being placed on their new team in this exact transition, before
      // evolveRoster runs later in the same pass — they haven't raced a
      // single race for this team yet, so evolveRoster must skip them
      // entirely this time (see utils/riderEvolution.js) instead of
      // aging them up and burning a year off the contract they just
      // signed before their first season even starts.
      justSignedThisTransition: true,
      // A player signing that crosses categories (promoting/relegating
      // a rider straight into their own team) needs its history entry
      // computed right here, against the rider's ACTUAL category's
      // standings — utils/seasonHistory.js's per-category sweep only
      // ever checks the DESTINATION team's own category standings, which
      // would never contain a rider who raced somewhere else entirely,
      // and would otherwise silently skip their whole season.
      ...(riderOriginCat && riderOriginCat !== destCat && fromTeamName
        ? { _pendingHistoryEntry: buildSeasonHistoryEntry(neg.riderId, fromTeamName, standingsByCategory[riderOriginCat] || {}, riderOriginCat, neg.createdSeason) }
        : {}),
    };
    let placed = false;
    if (neg.toTeamId === "player") {
      // Bug fixed (feature): a confirmed signing offered as "piloto
      // probador" (see NegotiationScreen.jsx's own role toggle) needs
      // to land in the team's OWN test-rider slot, never the normal
      // 2-rider roster — that's the whole point of the role. Only ever
      // relevant for the player's own signings for now; nothing on the
      // AI side offers this role yet, so nextRivals/nextOther below
      // never need this same branch.
      if (neg.riderTerms?.role === "probador") {
        if (!nextPlayerTestRider) { nextPlayerTestRider = signedRider; placed = true; }
        else strandedRiders.push(finalizeStrandedHistory(signedRider, standingsByCategory, neg.categoryKey, neg.createdSeason));
      } else if (nextPlayerRiders.length < rosterSize(playerTeam)) { nextPlayerRiders.push(signedRider); placed = true; }
      else strandedRiders.push(finalizeStrandedHistory(signedRider, standingsByCategory, neg.categoryKey, neg.createdSeason));
    } else {
      // AI-vs-AI deals always happen within a single category (see
      // maybeGenerateAIInitiatedNegotiations), so the destination lives
      // in that same category — rivals for the played one, or the
      // matching background category's own teams otherwise.
      const destTeam = findTeamInCategory(neg.toTeamId, neg.categoryKey);
      if (destTeam && destTeam.riders.length < rosterSize(destTeam)) {
        destTeam.riders.push(signedRider);
        placed = true;
      } else if (destTeam && destTeam.riders.length >= rosterSize(destTeam)) {
        // Bug fixed: a genuinely CONFIRMED deal (both sides already
        // agreed — the rider's profile has been showing "ha firmado
        // por X" for a while) used to get silently stranded here
        // whenever the destination team's own roster continuity hadn't
        // been decided yet by this point in the season transition
        // (resolveSeasonMarketAcrossCategories runs AFTER this). That
        // team's own two riders, still just sitting there un-renewed
        // and un-released, looked exactly like "no room" — so the
        // confirmed signing silently vanished, while later fases
        // re-homed the displaced rider onto some completely different
        // team (or even a different category), with nothing on screen
        // ever explaining why. A confirmed deal should never lose to a
        // renewal decision that hasn't even happened yet: the WORST of
        // the two current riders gets bumped to make room instead — the
        // confirmed signing always goes through, exactly like the
        // negotiation screen already promised.
        // Sale antes quien acaba contrato; si no, el de menos nivel
        // Nunca uno con acuerdo cerrado; entre los demás, el que acaba
        // contrato y, si no, el de menos nivel
        const ranked = destTeam.riders.map((r, i) => ({ i, r }))
          .sort((a, b) => (closedIds.has(a.r.id) - closedIds.has(b.r.id))
            || (((b.r.contractYears ?? 0) <= 1) - ((a.r.contractYears ?? 0) <= 1))
            || overallRating(a.r) - overallRating(b.r));
        const bumpIdx = ranked[0]?.i ?? 0;
        const bumped = destTeam.riders.splice(bumpIdx, 1)[0];
        destTeam.riders.push(signedRider);
        placed = true;
        // Bug fixed: unlike the other two finalizeStrandedHistory call
        // sites in this same function, the bumped rider's object here
        // never carried _racedForTeamName — they'd been sitting on
        // destTeam's own roster all season, but nothing said so. That
        // sent them straight into the "—" fallback inside
        // finalizeStrandedHistory instead of crediting the real team
        // they raced for, showing up as a blank dash in the rider's own
        // season-history screen instead of destTeam's actual name.
        strandedRiders.push(finalizeStrandedHistory({ ...bumped, contractYears: 0, isNewTeamThisSeason: false, seasonsUnsigned: 0, _fromCategoryKey: neg.categoryKey, _fromBikeAvg: bikeAvg(destTeam.bike), _racedForTeamName: teamDisplayName(destTeam) }, standingsByCategory, neg.categoryKey, neg.createdSeason));
      }
      if (placed) {
        // Only ever mutates AI-vs-AI budgets directly here — the
        // player's own compensation spend (as buyer) is deducted
        // separately at the season transition (App.jsx's
        // playerSigningSpend), and their income as a seller (a rival
        // poaching one of their own riders) is credited the same way
        // (playerSellingIncome) — both go through the same explicit,
        // logged money-movement path the rest of the player's economy
        // uses, rather than a silent mutation here. fromTeamObj is
        // null for a free-agent signing (nobody to pay — needsTeamCompensation
        // already guarantees teamOfferAmount is only ever set when
        // there's an actual selling team), so the credit side is
        // naturally skipped in that case too.
        if (neg.teamOfferAmount != null) {
          destTeam.budget = (destTeam.budget || 0) - neg.teamOfferAmount;
          if (fromTeamObj && fromTeamObj !== playerTeam) fromTeamObj.budget = (fromTeamObj.budget || 0) + neg.teamOfferAmount;
        }
      }
      else strandedRiders.push(finalizeStrandedHistory(signedRider, standingsByCategory, neg.categoryKey, neg.createdSeason));
    }
    // Only a negotiation that actually placed its rider on the
    // destination team counts as "applied" — this is what the season
    // summary (buildMarketSummaryByCategory) uses to decide whether a
    // "ficha por X" entry is real. A negotiation that reached
    // "confirmed" but got stranded here never really moved anyone; the
    // rider's actual fate is the free-agent pool, already documented
    // through the normal path once someone signs them.
    if (placed) appliedIds.push(neg.id);
    else strandedNegotiationIds.push(neg.id);
  });

  // Final safety net: whatever the exact sequence of confirmed
  // negotiations that got here, no team should ever come out of this
  // function holding more than 2 riders — the "bump the weakest"
  // logic above assumes it's always looking at the team's true,
  // up-to-date roster right before adding someone, but with several
  // negotiations for the same team confirming independently in the
  // same pass (a real possibility now that a full-roster team can be
  // targeted for an upgrade, not just one with an actual empty seat —
  // see maybeGenerateAIInitiatedNegotiations), a genuine overcommit
  // (3 riders competing for 2 seats) is possible without any single
  // step doing anything wrong on its own. Rather than chase every
  // possible interleaving that could cause it, this guarantees the
  // outcome directly: keep the best 2 by current ability, release
  // anyone past that back to the free-agent pool — never lost, never
  // stuck squeezed onto a team with no room, and never displaced all
  // the way down into some other category the way an overcommitted
  // MotoGP-caliber rider was before this existed.
  function capRosterAt2(riders, seats = 2) {
    if (riders.length <= seats) return { kept: riders, bumped: [] };
    // Primero quien tiene un acuerdo cerrado, luego quien tiene contrato
    // para el año que viene; sale antes el que acaba contrato y, a
    // igualdad, el de menos nivel
    const rank = (r) => (closedIds.has(r.id) ? 2 : 0) + ((r.contractYears ?? 0) > 1 ? 1 : 0);
    const sorted = [...riders].sort((a, b) => rank(b) - rank(a) || overallRating(b) - overallRating(a));
    return { kept: sorted.slice(0, seats), bumped: sorted.slice(seats) };
  }
  nextRivals.forEach((t) => {
    const { kept, bumped } = capRosterAt2(t.riders, rosterSize(t));
    if (!bumped.length) return;
    t.riders = kept;
    bumped.forEach((r) => nextFreeAgents.push({ ...r, contractYears: 0, isNewTeamThisSeason: false, seasonsUnsigned: 0 }));
  });
  Object.values(nextOther).forEach((catState) => {
    catState.teams.forEach((t) => {
      const { kept, bumped } = capRosterAt2(t.riders, rosterSize(t));
      if (!bumped.length) return;
      t.riders = kept;
      bumped.forEach((r) => nextFreeAgents.push({ ...r, contractYears: 0, isNewTeamThisSeason: false, seasonsUnsigned: 0 }));
    });
  });

  return {
    playerTeam: { ...playerTeam, riders: nextPlayerRiders, testRider: nextPlayerTestRider },
    rivalTeams: nextRivals,
    otherCategories: nextOther,
    freeAgents: nextFreeAgents,
    appliedIds,
    strandedRiders,
    strandedNegotiationIds,
  };
}

/** Splits off any rider marked "despedir al finalizar la temporada"
 * (section 12) — they raced the whole season normally, and only now, at
 * the transition, actually leave the roster and become a free agent.
 * The team's own test rider (see utils/testRiders.js) goes through the
 * exact same mechanism, in the exact same pass, since markReleaseAtSeasonEnd
 * in App.jsx marks their own releasedAtSeasonEnd flag identically — just
 * split out separately here since they live in their own `testRider`
 * slot, not the 2-rider `riders` array. */
export function applyReleasedAtSeasonEnd(playerTeam) {
  const staying = playerTeam.riders.filter((r) => !r.releasedAtSeasonEnd);
  const released = playerTeam.riders.filter((r) => r.releasedAtSeasonEnd);
  const testRiderReleased = playerTeam.testRider?.releasedAtSeasonEnd ? playerTeam.testRider : null;
  const nextTestRider = testRiderReleased ? null : playerTeam.testRider;
  return {
    playerTeam: { ...playerTeam, riders: staying, testRider: nextTestRider },
    released: testRiderReleased ? [...released, testRiderReleased] : released,
  };
}

/**
 * Applies renewals the instant both sides agree (section 1: "una
 * renovación no es un fichaje... no debe esperar al final de
 * temporada"). Unlike a signing, there's no roster reshuffling to do —
 * the rider already races for this team, so this just adds the newly
 * negotiated years onto whatever they had left and updates their
 * salary, right on the team object that's about to be committed to
 * state. Also clears `releasedAtSeasonEnd`: a rider who just signed a
 * fresh renewal obviously isn't leaving anymore, even if they'd
 * earlier been marked to.
 */
export function applyRenewalsToTeam(team, renewals) {
  if (!renewals.length) return team;
  const riders = team.riders.map((r) => {
    // Match by id first (the normal, expected case) — but fall back to
    // matching by name if that somehow fails. A renewal negotiation's
    // riderId is captured once, weeks earlier, when the offer was first
    // made; if anything between then and now ever rebuilt this rider as
    // a fresh object instead of reusing the same one (losing the
    // original id in the process), the renewal would otherwise silently
    // do nothing — the negotiation record itself would still show as
    // confirmed (nothing there depends on this match), but the actual
    // roster would never see the extra contract years, exactly the
    // "Contrato tab says renewed, but years never went up" symptom this
    // is meant to close off.
    const renewal0 = renewals.find((rn) => rn.teamId === team.id && (rn.riderId === r.id || rn.riderName === r.name));
    if (!renewal0) return r;
    // (mismo techo para las renovaciones de la IA; las tuyas, lo que firmes)
    const renewal = team.id === "player" ? renewal0
      : { ...renewal0, salary: Math.min(renewal0.salary, Math.max(Math.round(computeSalary(r, CATEGORY_DATA[team.categoryKey]?.scale ?? 1) * 1.6), r.salary || 0)) };
    return { ...r, contractYears: (r.contractYears ?? 0) + renewal.years, salary: renewal.salary, releasedAtSeasonEnd: false };
  });
  // Bug fixed (feature): this used to only ever check team.riders — a
  // renewal for the team's own test rider (see utils/testRiders.js)
  // would show "favorable" in the negotiation screen (nothing about
  // reaching that outcome depends on this function at all) but then
  // silently do nothing here, since they live in the separate
  // `testRider` slot, not `.riders`. Their contract would just sit at
  // whatever it already was, contradicting what the player was just
  // told happened.
  let testRider = team.testRider;
  if (testRider) {
    const renewal = renewals.find((rn) => rn.teamId === team.id && (rn.riderId === testRider.id || rn.riderName === testRider.name));
    if (renewal) testRider = { ...testRider, contractYears: (testRider.contractYears ?? 0) + renewal.years, salary: renewal.salary, releasedAtSeasonEnd: false };
  }
  return { ...team, riders, testRider };
}

/**
 * Builds the season-end summary shown in the "Resumen del mercado"
 * screen (pages/TransferSummary.jsx) — grouped by what actually
 * happened, not by which Grand Prix it happened in: Ascensos,
 * Descensos, Fichajes, Renovaciones, Retiradas and Salidas, each kept
 * clearly separate so it reads like an official transfer-window report.
 * Combines the classic end-of-season batch (retirements, releases,
 * promotions — see utils/transferMarket.js; rookie debuts fold into
 * Fichajes, since a debut is just a rider joining a team's lineup) with
 * every confirmed live-market negotiation from throughout the season —
 * signings land in Fichajes, renewals (which apply immediately and
 * reach `status: "applied"`, never "confirmed" — see
 * resolvePendingNegotiations) land in Renovaciones.
 */
export function buildMarketSummaryByCategory(marketLog, marketNegotiations, strandedNegotiationIds) {
  const summary = {};
  const seenConfirmedRiderIds = new Set();
  const stranded = new Set(strandedNegotiationIds || []);
  CATEGORY_ORDER.forEach((ck) => {
    const groups = { ascenso: [], descenso: [], fichaje: [], renovacion: [], retiro: [], salida: [] };

    // Lo que se resuelve en el mercado de fin de temporada (lo que no se
    // cerró durante el año) es de última hora
    (marketLog[ck] || []).forEach((e) => {
      const bucket = e.type === "debut" ? "fichaje" : e.type;
      const lastMinute = ["fichaje", "ascenso", "descenso"].includes(bucket);
      if (groups[bucket]) groups[bucket].push({
        text: lastMinute ? tx("Última hora: {0}", e.text) : e.text, riderId: e.riderId, personId: e.personId, riderName: e.riderName,
        lastMinute, fromTeamId: e.fromTeamId ?? null, fromCat: e.fromCat ?? null, toTeamId: e.toTeamId ?? null, toCat: e.toCat ?? null, years: e.years ?? null,
        endTeamId: e.endTeamId ?? null, endCat: e.endCat ?? null,
      });
    });

    (marketNegotiations || []).filter((n) => n.categoryKey === ck).forEach((n) => {
      if (n.status === "confirmed") {
        // A negotiation that reached "confirmed" but got stranded by
        // applyConfirmedNegotiations (its destination team was already
        // full from another deal processed first) never actually moved
        // anyone — the rider really became a free agent instead, which
        // gets reported through the normal path once someone signs
        // them. Showing this one too would be reporting a move that
        // never happened.
        if (stranded.has(n.id)) return;
        // Same rule as applyConfirmedNegotiations: only the first
        // confirmed negotiation for a given rider is real. A rider can
        // never have actually signed for two teams — if two
        // negotiations both reached "confirmed", only the one that
        // actually moved them belongs in the report.
        if (seenConfirmedRiderIds.has(n.riderId)) return;
        seenConfirmedRiderIds.add(n.riderId);
        // Si viene de otra categoría, es un ascenso o una bajada (o un
        // cambio de escalera, que se cuenta como fichaje diciendo de dónde llega)
        const from = n.fromCategoryKey && n.fromCategoryKey !== ck && CATEGORY_DATA[n.fromCategoryKey] ? n.fromCategoryKey : null;
        const d = from ? categoryRankDelta(ck, from) : 0;
        const bucket = d > 0 ? "ascenso" : d < 0 ? "descenso" : "fichaje";
        const fromLabel = from ? CATEGORY_DATA[from].label : null;
        const text = from
          ? (d > 0 ? tx("{0} asciende de {1} a {2} ({3}).", n.riderName, fromLabel, CATEGORY_DATA[ck].label, n.toTeamName)
            : d < 0 ? tx("{0} baja de {1} a {2} ({3}).", n.riderName, fromLabel, CATEGORY_DATA[ck].label, n.toTeamName)
            : tx("{0} pasa de {1} a {2} ({3}).", n.riderName, fromLabel, CATEGORY_DATA[ck].label, n.toTeamName))
          : n.fromTeamName
            ? tx("{0} ficha por {1} tras una negociación con {2}.", n.riderName, n.toTeamName, n.fromTeamName)
            : tx("{0} firma por {1}.", n.riderName, n.toTeamName);
        groups[bucket].push({
          riderId: n.riderPhotoId, personId: n.riderId, riderName: n.riderName, text,
          fromTeamId: n.fromTeamId ?? null, fromTeamName: n.fromTeamName ?? null, fromCat: from || (n.fromTeamId ? ck : null),
          toTeamId: n.toTeamId, toTeamName: n.toTeamName, toCat: ck, years: n.riderTerms?.years ?? null,
        });
      } else if (n.status === "applied" && n.kind === "renewal") {
        const years = n.riderTerms?.years;
        groups.renovacion.push({
          riderId: n.riderPhotoId,
          personId: n.riderId,
          riderName: n.riderName,
          toTeamId: n.toTeamId, toTeamName: n.toTeamName, toCat: ck, years: years ?? null,
          text: tx("{0} renueva con {1}{2}.", n.riderName, n.toTeamName, years ? tx(" ({0} temporada{1} más)", years, years === 1 ? "" : "s") : ""),
        });
      }
    });

    summary[ck] = groups;
  });
  // Quien sale de su equipo y ficha por otro ya aparece en su fichaje
  // (con origen y destino): no se repite como salida
  const moved = new Set(Object.values(summary).flatMap((g) => [...g.fichaje, ...g.ascenso, ...g.descenso]).map((e) => e.personId).filter(Boolean));
  Object.values(summary).forEach((g) => { g.salida = g.salida.filter((e) => !e.personId || !moved.has(e.personId)); });
  return summary;
}

/* ----------------------------------------------------------------------
   NEGOTIATION LIFECYCLE
   ------------------------------------------------------------------- */

/** Starts a new negotiation initiated by the player. `teamOfferAmount`
 * is null for a rider with one year left or a free agent (per the
 * design, "Intentar contratar" never negotiates with a team). Always
 * resolves after the next Grand Prix — never instantly. */
export function createNegotiation({ kind, rider, categoryKey, fromCategoryKey = null, fromTeam, toTeamId, toTeamName, teamOfferAmount, riderTerms, round, seasonNumber }) {
  return {
    id: nextMarketId("neg"),
    kind,
    riderId: rider.id,
    riderPhotoId: photoIdFor(rider),
    riderName: rider.name,
    categoryKey,
    ...(fromCategoryKey ? { fromCategoryKey } : {}),
    fromTeamId: fromTeam?.id ?? null,
    fromTeamName: fromTeam ? teamDisplayName(fromTeam) : null,
    toTeamId,
    toTeamName,
    teamOfferAmount: teamOfferAmount ?? null,
    riderTerms,
    status: teamOfferAmount != null ? "pending_team" : "pending_rider",
    createdRound: round,
    createdSeason: seasonNumber,
    resolveAtRound: round + 1,
    log: [],
    // Structured trail (distinct from the free-text `log` above) used to
    // render "Oferta inicial → Contraoferta del equipo → ..." in the
    // negotiation screen, and to read momentum (negotiationLeverage)
    // across rounds — every actor's proposal at every step.
    history: [{ round, actor: "player", type: "offer", teamOfferAmount: teamOfferAmount ?? null, riderSalary: riderTerms?.salary ?? null, riderTerms }],
  };
}

/**
 * Advances every pending negotiation whose resolution point has been
 * reached (i.e. the next Grand Prix has now been run). Returns the
 * updated negotiation list plus any notification texts generated along
 * the way, meant to surface "encima del panel del circuito" per the
 * design. A negotiation only ever becomes `confirmed` once BOTH sides
 * have said yes — either side rejecting ends it as `failed`.
 */
/* Hard cap on how many rounds a single negotiation can go back and forth
   before whichever AI side is involved has to make a final call (accept
   or withdraw) instead of countering again — "un límite razonable...
   entre 3 y 6 intercambios". Counted directly off the structured
   history, so it's the same number whether the player or the AI reads
   it. */
const MAX_NEGOTIATION_ROUNDS = 6;

function negotiationLog(...args) {
  // No formal internal dev-logger exists yet for this module, and this
  // exact state machine has already caused one stuck-negotiation bug —
  // a few tagged, low-noise lines are worth keeping permanently so the
  // full flow of any negotiation can be traced from the browser console
  // if something like this happens again.
  console.log("[market]", ...args);
}

/** The AI's own response when it's the one BUYING and the selling team
 * has just countered the compensation offer — the exact counterpart to
 * the player's own acceptCounterOffer/modifyOffer/withdrawOffer, just
 * automated. Never leaves the negotiation hanging: past the round
 * limit, it's a final accept-or-withdraw, no more countering. */
function aiEvaluateTeamCounter(rider, buyerTeam, counterAmount, scale, roundsUsed) {
  const marketValue = computeMarketValue(rider, scale);
  const ratio = marketValue > 0 ? counterAmount / marketValue : 1;
  const budgetOk = !buyerTeam.budget || counterAmount <= buyerTeam.budget * 0.5;
  const forced = roundsUsed >= MAX_NEGOTIATION_ROUNDS;
  if (budgetOk && (ratio <= 1.3 || (forced && ratio <= 1.6))) return { decision: "accept" };
  if (!forced && budgetOk && ratio <= 1.7) {
    return { decision: "counter", newAmount: Math.round(marketValue * clamp(1 + (ratio - 1) * 0.5, 1, 1.6)) };
  }
  return { decision: "withdraw" };
}

/** Same idea for when the rider has countered the AI-buyer's contract
 * terms — the AI's counterpart to the player deciding whether to
 * accept, sweeten, or walk away from a rider's salary demand. */
function aiEvaluateRiderCounter(rider, buyerTeam, counterTerms, scale, roundsUsed) {
  const fairSalary = computeSalary(rider, scale);
  const ratio = fairSalary > 0 ? counterTerms.salary / fairSalary : 1;
  // (y que quepa en el tope de nómina, contando con los que siguen)
  const room = payrollRoom(buyerTeam, [rider.id, ...leavingNextSeason(buyerTeam)]);
  const budgetOk = (!buyerTeam.budget || counterTerms.salary <= buyerTeam.budget * 0.35) && counterTerms.salary <= room;
  const forced = roundsUsed >= MAX_NEGOTIATION_ROUNDS;
  if (budgetOk && (ratio <= 1.3 || (forced && ratio <= 1.45))) return { decision: "accept" };
  const counterSalary = Math.min(Math.round(fairSalary * clamp(1 + (ratio - 1) * 0.5, 1, 1.4)), Math.round(room));
  if (!forced && ratio <= 1.7 && counterSalary > (counterTerms.salary || 0) * 0.7 && counterSalary >= fairSalary * 0.8) {
    return { decision: "counter", newTerms: { ...counterTerms, salary: counterSalary } };
  }
  return { decision: "withdraw" };
}

export function resolvePendingNegotiations(negotiations, round, resolveCtx) {
  const notifications = [];
  const justConfirmedRenewals = [];
  const list = negotiations || [];
  // Every rider who's ALREADY confirmed/applied elsewhere this same
  // pass (or in an earlier one) — any other still-open negotiation for
  // that same rider is dead on arrival, no matter how far along it was.
  const alreadyTakenRiderIds = new Set(
    list.filter((n) => ["confirmed", "applied"].includes(n.status)).map((n) => n.riderId)
  );

  const firstPass = list.map((neg) => {
    if (neg.resolveAtRound > round) return neg;
    if (["confirmed", "failed", "withdrawn", "applied"].includes(neg.status)) return neg;

    const { findTeam, findRider } = resolveCtx;
    // Cada negociación con la escala de sueldos de la categoría a la que
    // va el piloto y la clasificación de la categoría de la que sale
    const destCat = resolveCtx.destCategoryFor ? resolveCtx.destCategoryFor(neg) : neg.categoryKey;
    const originCat = resolveCtx.originCategoryFor ? resolveCtx.originCategoryFor(neg) : neg.categoryKey;
    const scale = CATEGORY_DATA[destCat]?.scale ?? resolveCtx.scale;
    const riderStandings = resolveCtx.standingsByCategory?.[originCat] ?? resolveCtx.riderStandings;
    const rider = findRider(neg.riderId, neg.categoryKey);
    if (!rider) return { ...neg, status: "failed", log: [...neg.log, { round, text: tx("El piloto ya no está disponible.") }] };
    // Una oferta para romper un precontrato sigue viva aunque el piloto ya
    // tenga ese acuerdo cerrado (es justo lo que intenta romper)
    const breaking = neg.breakPrecontractId && list.some((n) => n.id === neg.breakPrecontractId && n.status === "confirmed")
      && !list.some((n) => n.riderId === neg.riderId && n.id !== neg.breakPrecontractId && ["confirmed", "applied"].includes(n.status));
    if (alreadyTakenRiderIds.has(neg.riderId) && !breaking) {
      return { ...neg, status: "failed", log: [...neg.log, { round, text: tx("{0} ya ha firmado con otro equipo.", neg.riderName) }] };
    }

    let status = neg.status;
    let teamOfferAmount = neg.teamOfferAmount;
    let riderTerms = neg.riderTerms;
    let resolveAtRound = neg.resolveAtRound;
    let riderDecisionScore = neg.riderDecisionScore ?? null;
    const logAdd = [];
    const historyAdd = [];
    const roundsUsed = (neg.history || []).length;

    const involvesPlayer = neg.toTeamId === "player" || neg.fromTeamId === "player";

    negotiationLog(`(${neg.id}) tick — status=${status}, rider=${neg.riderName}, buyer=${neg.toTeamName}, rounds=${roundsUsed}`);

    // Partidas guardadas: una oferta por un piloto vuestro designado para
    // quedar libre que seguía esperando vuestra respuesta pasa directa a él
    if (status === "pending_team" && neg.fromTeamId === "player" && rider.releasedAtSeasonEnd) {
      status = "pending_rider";
      teamOfferAmount = null;
    }
    if (status === "pending_team" && teamOfferAmount != null && neg.fromTeamId !== "player") {
      const fromTeam = findTeam(neg.fromTeamId, originCat);
      const result = fromTeam ? scoreTeamOfferAcceptance(rider, fromTeam, teamOfferAmount, scale, riderStandings, neg) : { accept: true, counterAmount: null };
      if (result.accept) {
        status = "pending_rider";
        logAdd.push({ round, text: tx("{0} acepta la compensación por {1}.", neg.fromTeamName, neg.riderName) });
        historyAdd.push({ round, actor: "team", type: "accept", teamOfferAmount });
        negotiationLog(tx("({0}) equipo acepta la compensación", neg.id));
        if (involvesPlayer) notifications.push({ text: tx("{0} ha aceptado vuestra oferta por {1}.", neg.fromTeamName, neg.riderName), categoryKey: neg.categoryKey });
      } else if (result.counterAmount) {
        teamOfferAmount = result.counterAmount;
        status = "team_countered";
        logAdd.push({ round, text: tx("{0} presenta una contraoferta.", neg.fromTeamName) });
        historyAdd.push({ round, actor: "team", type: "counter", teamOfferAmount: result.counterAmount });
        negotiationLog(tx("({0}) equipo contraoferta compensación: €{1}", neg.id, result.counterAmount));
        if (involvesPlayer) notifications.push({ text: tx("{0} presenta una contraoferta por {1}.", neg.fromTeamName, neg.riderName), categoryKey: neg.categoryKey });
      } else {
        status = "failed";
        logAdd.push({ round, text: tx("{0} rechaza la oferta.", neg.fromTeamName) });
        historyAdd.push({ round, actor: "team", type: "reject" });
        negotiationLog(tx("({0}) equipo rechaza la oferta", neg.id));
        if (involvesPlayer) notifications.push({ text: tx("{0} rechaza vuestra oferta por {1}.", neg.fromTeamName, neg.riderName), categoryKey: neg.categoryKey });
      }
    } else if (status === "team_countered" && neg.toTeamId !== "player") {
      // The missing transition: the AI is the one buying, and the
      // selling team just countered — it must respond exactly like the
      // player would (accept / counter again / withdraw), never just
      // sit on it.
      const buyerTeam = findTeam(neg.toTeamId, destCat);
      const result = buyerTeam ? aiEvaluateTeamCounter(rider, buyerTeam, teamOfferAmount, scale, roundsUsed) : { decision: "accept" };
      negotiationLog(tx("({0}) IA compradora evalúa contraoferta del equipo (€{1}) -> {2}", neg.id, teamOfferAmount, result.decision));
      if (result.decision === "accept") {
        status = "pending_rider";
        logAdd.push({ round, text: tx("{0} acepta la compensación pedida por {1}.", neg.toTeamName, neg.fromTeamName) });
        historyAdd.push({ round, actor: "buyer", type: "accept", teamOfferAmount });
        if (involvesPlayer) notifications.push({ text: tx("{0} acepta vuestra contraoferta por {1}.", neg.toTeamName, neg.riderName), categoryKey: neg.categoryKey });
      } else if (result.decision === "counter") {
        teamOfferAmount = result.newAmount;
        status = "pending_team";
        resolveAtRound = round + 1;
        logAdd.push({ round, text: tx("{0} presenta una nueva oferta de compensación.", neg.toTeamName) });
        historyAdd.push({ round, actor: "buyer", type: "offer", teamOfferAmount: result.newAmount });
        if (involvesPlayer) notifications.push({ text: tx("{0} mejora su oferta por {1}: €{2}.", neg.toTeamName, neg.riderName, result.newAmount.toLocaleString()), categoryKey: neg.categoryKey });
      } else {
        status = "failed";
        logAdd.push({ round, text: tx("{0} se retira de la negociación.", neg.toTeamName) });
        historyAdd.push({ round, actor: "buyer", type: "withdraw" });
        if (involvesPlayer) notifications.push({ text: tx("{0} se retira de la negociación por {1}.", neg.toTeamName, neg.riderName), categoryKey: neg.categoryKey });
      }
    }

    if (status === "pending_rider") {
      const toTeam = findTeam(neg.toTeamId, destCat);
      const currentTeam = neg.fromTeamId ? findTeam(neg.fromTeamId, originCat) : null;
      // Si en su equipo ya no hay sitio para él el año que viene, negocia
      // como quien se ha quedado sin equipo
      // Bug corregido: con el jugador no se miraba nunca. Si ya había fichado
      // a dos pilotos para el año que viene, el suyo que acababa contrato
      // seguía negociando como si tuviera la plaza asegurada y rechazaba
      // las ofertas que le llegaban hasta quedarse sin equipo.
      const seatGone = !!currentTeam && neg.kind !== "renewal" && (currentTeam.id === "player"
        ? playerSeatGone(currentTeam, rider, list, originCat)
        : committedSeatsFor(currentTeam, list, originCat) >= rosterSize(currentTeam));
      let result = scoreRiderOfferAcceptance(rider, toTeam, riderTerms, { fromCategoryKey: originCat, toCategoryKey: destCat, currentTeam, negotiation: neg, waitingCallUp: resolveCtx.callUpWaiting?.has(neg.riderId), seasonProgress: resolveCtx.seasonProgress, seatGone });
      // Romper un precontrato: solo por una oferta claramente mejor que la
      // que ya firmó
      if (breaking && result.accept) {
        const pre = list.find((n) => n.id === neg.breakPrecontractId);
        const preTeam = findTeam(pre.toTeamId, pre.categoryKey);
        const preScore = scoreRiderOfferAcceptance(rider, preTeam, pre.riderTerms, { fromCategoryKey: originCat, toCategoryKey: pre.categoryKey, currentTeam, negotiation: pre, waitingCallUp: resolveCtx.callUpWaiting?.has(neg.riderId), seasonProgress: resolveCtx.seasonProgress }).score;
        if (result.score < preScore + 0.12) {
          result = { accept: false, counterTerms: null, score: result.score, keepsWord: pre.toTeamName };
        }
      }
      if (result.keepsWord) {
        status = "failed";
        logAdd.push({ round, text: tx("{0} mantiene su palabra con {1}.", neg.riderName, result.keepsWord) });
        historyAdd.push({ round, actor: "rider", type: "reject" });
        if (involvesPlayer) notifications.push({ text: tx("{0} prefiere mantener su palabra con {1}: vuestra oferta no era lo bastante mejor.", neg.riderName, result.keepsWord), categoryKey: neg.categoryKey });
      } else if (result.accept) {
        // Don't confirm yet — a rival negotiation for this SAME rider
        // might reach this exact point in this exact same round too.
        // "rider_deciding" is a holding status: the second pass below
        // gathers every negotiation that got here this round, per
        // rider, and only then picks whichever one the rider actually
        // prefers — a real bidding war instead of first-come-first-served.
        status = "rider_deciding";
        riderDecisionScore = result.score;
        negotiationLog(tx("({0}) piloto dispuesto a aceptar (puntuación {1}) — a la espera de comparar con otras ofertas activas", neg.id, result.score.toFixed(2)));
      } else if (result.counterTerms) {
        riderTerms = result.counterTerms;
        status = "rider_countered";
        logAdd.push({ round, text: tx("{0} pide mejores condiciones.", neg.riderName) });
        historyAdd.push({ round, actor: "rider", type: "counter", riderSalary: result.counterTerms.salary, riderTerms: result.counterTerms });
        negotiationLog(tx("({0}) piloto pide mejores condiciones: €{1}/año", neg.id, result.counterTerms.salary));
        if (involvesPlayer) notifications.push({ text: tx("{0} presenta una contraoferta salarial.", neg.riderName), categoryKey: neg.categoryKey });
      } else {
        status = "failed";
        logAdd.push({ round, text: tx("{0} rechaza la propuesta.", neg.riderName) });
        historyAdd.push({ round, actor: "rider", type: "reject" });
        negotiationLog(tx("({0}) piloto rechaza la propuesta", neg.id));
        // (una oferta de otro equipo por un piloto vuestro no es "vuestra propuesta")
        if (involvesPlayer) notifications.push({ text: neg.toTeamId === "player" ? tx("{0} rechaza vuestra propuesta.", neg.riderName) : tx("{0} rechaza la oferta de {1}.", neg.riderName, neg.toTeamName), categoryKey: neg.categoryKey });
      }
    } else if (status === "rider_countered" && neg.toTeamId !== "player") {
      // The other missing transition: the AI is buying and the RIDER
      // countered — same idea, automated equivalent of the player's own
      // accept/modify/withdraw.
      const buyerTeam = findTeam(neg.toTeamId, destCat);
      const result = buyerTeam ? aiEvaluateRiderCounter(rider, buyerTeam, riderTerms, scale, roundsUsed) : { decision: "accept" };
      negotiationLog(tx("({0}) IA compradora evalúa contraoferta del piloto (€{1}) -> {2}", neg.id, riderTerms?.salary, result.decision));
      if (result.decision === "accept") {
        // Same "don't confirm yet" reasoning as above — the buyer
        // agreeing to the rider's terms doesn't mean the rider can't
        // still prefer a DIFFERENT team's offer that's also ready this
        // same round.
        status = "rider_deciding";
        const scored = scoreRiderOfferAcceptance(rider, buyerTeam, riderTerms, { fromCategoryKey: originCat, toCategoryKey: destCat, currentTeam: neg.fromTeamId ? findTeam(neg.fromTeamId, originCat) : null, negotiation: neg, waitingCallUp: resolveCtx.callUpWaiting?.has(neg.riderId), seasonProgress: resolveCtx.seasonProgress });
        riderDecisionScore = scored.score;
        logAdd.push({ round, text: tx("{0} acepta las condiciones de {1}.", neg.toTeamName, neg.riderName) });
        historyAdd.push({ round, actor: "buyer", type: "accept", riderTerms });
      } else if (result.decision === "counter") {
        riderTerms = result.newTerms;
        status = "pending_rider";
        resolveAtRound = round + 1;
        logAdd.push({ round, text: tx("{0} mejora su propuesta a {1}.", neg.toTeamName, neg.riderName) });
        historyAdd.push({ round, actor: "buyer", type: "offer", riderSalary: result.newTerms.salary, riderTerms: result.newTerms });
        if (involvesPlayer) notifications.push({ text: tx("{0} mejora su oferta a {1}: €{2}/año.", neg.toTeamName, neg.riderName, result.newTerms.salary.toLocaleString()), categoryKey: neg.categoryKey });
      } else {
        status = "failed";
        logAdd.push({ round, text: tx("{0} se retira de la negociación.", neg.toTeamName) });
        historyAdd.push({ round, actor: "buyer", type: "withdraw" });
        if (involvesPlayer) notifications.push({ text: tx("{0} se retira de la negociación por {1}.", neg.toTeamName, neg.riderName), categoryKey: neg.categoryKey });
      }
    }

    return { ...neg, status, teamOfferAmount, riderTerms, resolveAtRound, riderDecisionScore, log: [...neg.log, ...logAdd], history: [...(neg.history || []), ...historyAdd] };
  });

  // Second pass: every negotiation still sitting at "rider_deciding"
  // just became a real candidate the rider is choosing between — group
  // by rider, keep only the best-scoring one (the rider's own genuine
  // preference, same scoring function used everywhere else), and fail
  // the rest with a clear "signed elsewhere" reason instead of letting
  // whichever one happened to be processed first win by default.
  const byRider = {};
  firstPass.forEach((neg) => {
    if (neg.status === "rider_deciding") (byRider[neg.riderId] ||= []).push(neg);
  });

  // Pujas: si el piloto se iba a decidir por otro equipo y tú estás en
  // la puja (por un piloto que quieres o por uno tuyo que acaba
  // contrato), tienes un GP para mejorar tu oferta o renovarle. Una sola
  // vez por puja, y nunca en la última carrera.
  const holdFor = {};
  if (!resolveCtx.noHold) {
    Object.entries(byRider).forEach(([riderId, competitors]) => {
      const winner = competitors.reduce((best, n) => (n.riderDecisionScore > best.riderDecisionScore ? n : best), competitors[0]);
      if (winner.toTeamId === "player" || winner.matchHeld) return;
      const playerBid = competitors.find((n) => n.toTeamId === "player");
      // (si ya no podéis renovarle porque las plazas están cubiertas, no se le hace esperar)
      const ownRider = competitors.some((n) => {
        if (n.fromTeamId !== "player") return false;
        const oc = resolveCtx.originCategoryFor ? resolveCtx.originCategoryFor(n) : n.categoryKey;
        const pt = resolveCtx.findTeam("player", oc);
        const r = pt?.riders?.find((x) => x.id === n.riderId);
        return !(pt && r && playerSeatGone(pt, r, list, oc));
      });
      if (playerBid || ownRider) holdFor[riderId] = { winner, playerBid };
    });
  }
  const payments = [];
  const brokenPrecontracts = new Set();

  const finalized = firstPass.map((neg) => {
    // No mejoraste a tiempo la oferta superada
    if (neg.status === "outbid" && neg.resolveAtRound <= round) {
      return { ...neg, status: "failed", log: [...neg.log, { round, text: tx("No mejorasteis la oferta a tiempo.") }] };
    }
    if (neg.status !== "rider_deciding") return neg;
    const hold = holdFor[neg.riderId];
    if (hold) {
      const best = hold.winner;
      if (neg.id === best.id) {
        if (hold.playerBid) {
          notifications.push({ text: tx("{0} ha superado vuestra oferta por {1} (€{2}/año, {3} años). Tenéis hasta el próximo GP para mejorarla.", best.toTeamName, neg.riderName, Math.round(best.riderTerms?.salary || 0).toLocaleString(), best.riderTerms?.years ?? 1), categoryKey: neg.categoryKey });
        } else {
          notifications.push({ text: tx("{0} ofrece €{1}/año a {2}, que acaba contrato con vosotros. Tenéis hasta el próximo GP para renovarle.", best.toTeamName, Math.round(best.riderTerms?.salary || 0).toLocaleString(), neg.riderName), categoryKey: neg.categoryKey });
        }
        return { ...neg, matchHeld: true, resolveAtRound: round + 1, log: [...neg.log, { round, text: tx("{0} está dispuesto a firmar; espera una última respuesta.", neg.riderName) }] };
      }
      if (neg.toTeamId === "player") {
        return {
          ...neg, status: "outbid", resolveAtRound: round + 1,
          rivalBest: { teamName: best.toTeamName, salary: best.riderTerms?.salary ?? null, years: best.riderTerms?.years ?? null },
          log: [...neg.log, { round, text: tx("{0} ha mejorado vuestra oferta.", best.toTeamName) }],
        };
      }
    }
    const competitors = byRider[neg.riderId];
    const winner = competitors.reduce((best, n) => (n.riderDecisionScore > best.riderDecisionScore ? n : best), competitors[0]);
    const isWinner = neg.id === winner.id;
    const involvesPlayer = neg.toTeamId === "player" || neg.fromTeamId === "player";

    if (!isWinner) {
      negotiationLog(tx("({0}) piloto prefiere otra oferta ({1}, puntuación {2} vs {3}) — negociación perdida", neg.id, winner.toTeamName, winner.riderDecisionScore.toFixed(2), neg.riderDecisionScore.toFixed(2)));
      // (solo si pujabais vosotros: que un piloto vuestro elija entre dos ofertas de fuera no os toca)
      if (neg.toTeamId === "player") notifications.push({ text: tx("{0} ficha por {1} en vez de por vuestro equipo — había más de un equipo interesado.", neg.riderName, winner.toTeamName), categoryKey: neg.categoryKey });
      return { ...neg, status: "failed", log: [...neg.log, { round, text: tx("{0} elige otra oferta.", neg.riderName) }] };
    }

    const finalStatus = neg.kind === "renewal" ? "applied" : "confirmed";
    if (neg.kind === "renewal") {
      justConfirmedRenewals.push({ riderId: neg.riderId, riderName: neg.riderName, categoryKey: neg.categoryKey, teamId: neg.toTeamId, years: neg.riderTerms.years, salary: neg.riderTerms.salary });
    }
    if (neg.breakPrecontractId) {
      const pre = list.find((n) => n.id === neg.breakPrecontractId);
      if (pre) {
        brokenPrecontracts.add(pre.id);
        payments.push({ fromTeamId: neg.toTeamId, toTeamId: pre.toTeamId, amount: neg.breakFee || 0, riderName: neg.riderName, toTeamName: pre.toTeamName });
        notifications.push({ text: tx("¡Golpe de mercado! {0} rompe su precontrato con {1} y ficha por {2}. {1} recibe €{3}.", neg.riderName, pre.toTeamName, neg.toTeamName, Math.round(neg.breakFee || 0).toLocaleString()), categoryKey: neg.categoryKey });
      }
    }
    const hadRivals = competitors.length > 1;
    if (involvesPlayer || neg.kind === "renewal") {
      notifications.push({
        text: involvesPlayer
          ? (neg.kind === "renewal" ? tx("{0} renueva su contrato con {1}.", neg.riderName, neg.toTeamName) : tx("Acuerdo completo alcanzado: {0} firma por {1} para la próxima temporada{2}.", neg.riderName, neg.toTeamName, hadRivals ? tx(", superando el interés de otro equipo") : ""))
          : tx("{0} renueva con {1}.", neg.riderName, neg.toTeamName),
        categoryKey: neg.categoryKey,
      });
    }
    // Los fichajes entre equipos de la IA se anuncian de forma oficial
    // unos GP después del acuerdo (antes solo se filtra como rumor)
    const announceAtRound = involvesPlayer || neg.kind === "renewal" ? null : round + 1 + Math.floor(Math.random() * 3);
    return { ...neg, status: finalStatus, ...(announceAtRound != null ? { announceAtRound } : {}), log: [...neg.log, { round, text: tx("{0} acepta el contrato.", neg.riderName) }] };
  }).map((neg) => (brokenPrecontracts.has(neg.id)
    ? { ...neg, status: "failed", log: [...neg.log, { round, text: tx("{0} rompe su precontrato.", neg.riderName) }] }
    : neg));

  // Control final, en orden: un acuerdo nuevo no puede dejar a un equipo
  // de la IA con más de dos pilotos para el año que viene, ni cerrar a un
  // piloto que ya tiene otro acuerdo. Si pasa, ese acuerdo no se cierra.
  const before = new Map(list.map((n) => [n.id, n.status]));
  const checked = [];
  const closedRiders = new Set(finalized.filter((n) => ["confirmed", "applied"].includes(before.get(n.id)) && ["confirmed", "applied"].includes(n.status)).map((n) => n.riderId));
  finalized.forEach((neg) => {
    const isNew = ["confirmed", "applied"].includes(neg.status) && !["confirmed", "applied"].includes(before.get(neg.id));
    if (!isNew) { checked.push(neg); return; }
    if (closedRiders.has(neg.riderId) && !neg.breakPrecontractId) {
      checked.push({ ...neg, status: "failed", log: [...neg.log, { round, text: tx("{0} ya ha firmado con otro equipo.", neg.riderName) }] });
      return;
    }
    if (neg.toTeamId !== "player" && neg.riderTerms?.role !== "probador") {
      const team = resolveCtx.findTeam?.(neg.toTeamId, resolveCtx.destCategoryFor ? resolveCtx.destCategoryFor(neg) : neg.categoryKey);
      const soFar = [...checked, ...finalized.slice(checked.length + 1).filter((n) => ["confirmed", "applied"].includes(before.get(n.id)))];
      const seats = committedSeatsFor(team, soFar, resolveCtx.destCategoryFor ? resolveCtx.destCategoryFor(neg) : neg.categoryKey);
      if (team && neg.kind === "renewal" && !team.riders.some((r) => r.id === neg.riderId) && team.testRider?.id !== neg.riderId) {
        const idx = justConfirmedRenewals.findIndex((x) => x.riderId === neg.riderId && x.teamId === neg.toTeamId);
        if (idx >= 0) justConfirmedRenewals.splice(idx, 1);
        checked.push({ ...neg, status: "failed", log: [...neg.log, { round, text: tx("{0} ya no forma parte de {1}.", neg.riderName, neg.toTeamName) }] });
        return;
      }
      const alreadyCounted = neg.kind === "renewal" && team?.riders.some((r) => r.id === neg.riderId && (r.contractYears ?? 0) > 1);
      if (team && !alreadyCounted && seats >= rosterSize(team)) {
        const idx = justConfirmedRenewals.findIndex((x) => x.riderId === neg.riderId && x.teamId === neg.toTeamId);
        if (idx >= 0) justConfirmedRenewals.splice(idx, 1);
        checked.push({ ...neg, status: "failed", log: [...neg.log, { round, text: tx("{0} ya tiene la plantilla cerrada para el año que viene.", neg.toTeamName) }] });
        return;
      }
    }
    closedRiders.add(neg.riderId);
    checked.push(neg);
  });

  return { negotiations: checked, notifications, justConfirmedRenewals, payments };
}

/** Buckets negotiations into the display groups the "Ofertas" panel
 * needs — pure presentation grouping, no state change. Contraofertas
 * (team_countered/rider_countered) get their own bucket since they need
 * an explicit player decision, distinct from merely pending ones. */
export function groupNegotiationsByStatus(negotiations) {
  const groups = { contraofertas: [], pendientes: [], aceptadas: [], rechazadas: [], retiradas: [], finalizadas: [] };
  (negotiations || []).forEach((neg) => {
    if (neg.status === "confirmed" || neg.status === "applied") groups.finalizadas.push(neg);
    else if (neg.status === "failed") groups.rechazadas.push(neg);
    else if (neg.status === "withdrawn") groups.retiradas.push(neg);
    else if (["team_countered", "rider_countered", "outbid"].includes(neg.status)) groups.contraofertas.push(neg);
    else if (["pending_team", "pending_rider"].includes(neg.status)) groups.pendientes.push(neg);
    else groups.aceptadas.push(neg);
  });
  return groups;
}

/**
 * Player actions on a negotiation currently awaiting their decision
 * (section 1 of the design — "gestión completa de las contraofertas").
 * All three keep the exact same negotiation object and its history
 * intact, just move it forward:
 *
 *  - accept: takes the AI's own counter figure as the new agreed value
 *    and advances exactly one step (team's counter accepted -> now
 *    asking the rider; rider's counter accepted -> deal confirmed
 *    outright, since a rider's counter already means "I'll sign at this
 *    price").
 *  - modify: the player proposes new numbers instead; goes back to
 *    "pending" on whichever side is live and waits for the next Grand
 *    Prix again, same as any fresh offer. No round limit — the AI's own
 *    hardening position (see negotiationLeverage) is what naturally
 *    ends a negotiation that goes nowhere, not an artificial cap.
 *  - withdraw: ends it for good; never resolves again.
 */
export function acceptCounterOffer(negotiations, negotiationId, round) {
  return (negotiations || []).map((neg) => {
    if (neg.id !== negotiationId) return neg;
    const historyAdd = [{ round, actor: "player", type: "accept" }];
    if (neg.status === "team_countered") {
      return { ...neg, status: "pending_rider", resolveAtRound: round + 1, history: [...(neg.history || []), ...historyAdd] };
    }
    if (neg.status === "rider_countered") {
      // Si mientras tanto el piloto ya cerró con otro, no hay acuerdo
      if ((negotiations || []).some((n) => n.id !== neg.id && n.riderId === neg.riderId && ["confirmed", "applied"].includes(n.status))) {
        return { ...neg, status: "failed", log: [...(neg.log || []), { round, text: tx("{0} ya ha firmado con otro equipo.", neg.riderName) }], history: [...(neg.history || []), ...historyAdd] };
      }
      return { ...neg, status: "confirmed", history: [...(neg.history || []), ...historyAdd] };
    }
    return neg;
  });
}

export function modifyOffer(negotiations, negotiationId, { teamOfferAmount, riderTerms }, round) {
  return (negotiations || []).map((neg) => {
    if (neg.id !== negotiationId) return neg;
    const onTeamSide = neg.status === "team_countered";
    const nextTeamOfferAmount = onTeamSide ? teamOfferAmount : neg.teamOfferAmount;
    const nextRiderTerms = onTeamSide ? neg.riderTerms : riderTerms;
    const historyAdd = [{
      round, actor: "player", type: "offer",
      teamOfferAmount: onTeamSide ? teamOfferAmount : null,
      riderSalary: onTeamSide ? null : riderTerms?.salary ?? null,
      riderTerms: onTeamSide ? null : riderTerms,
    }];
    return {
      ...neg,
      status: onTeamSide ? "pending_team" : "pending_rider",
      teamOfferAmount: nextTeamOfferAmount,
      riderTerms: nextRiderTerms,
      resolveAtRound: round + 1,
      history: [...(neg.history || []), ...historyAdd],
    };
  });
}

export function withdrawOffer(negotiations, negotiationId, round) {
  return (negotiations || []).map((neg) => {
    if (neg.id !== negotiationId) return neg;
    return { ...neg, status: "withdrawn", history: [...(neg.history || []), { round, actor: "player", type: "withdraw" }] };
  });
}

/** How many riders are already lined up to join the player's team next
 * season via a confirmed negotiation — used to enforce the "máximo dos
 * pilotos con contrato para la siguiente temporada" rule when the player
 * tries to start a new offer. */
export function countConfirmedIncomingForTeam(marketNegotiations, teamId) {
  return (marketNegotiations || []).filter((n) => n.toTeamId === teamId && n.status === "confirmed").length;
}

/**
 * How many distinct riders are already committed to a team for next
 * season — riders currently on the roster who aren't marked to leave,
 * plus anyone with a confirmed incoming signing, counted by rider ID so
 * the same person is never counted twice. That double-count was a real
 * bug: if a renewal or a stale negotiation ever left both a roster
 * entry AND a separate "confirmed" negotiation pointing at the exact
 * same rider, the naive staying+incoming sum could read "2 committed"
 * from a single actual rider, wrongly locking the roster-planning
 * screen (undo release / new offers) even though only one seat was
 * really taken.
 */
export function nextSeasonCommittedRiderCount(team, marketNegotiations, teamId = "player", categoryKey = null) {
  if (!team) return 0;
  const negs = marketNegotiations || [];
  const active = (n) => !["failed", "withdrawn", "applied"].includes(n.status);
  // Quien ha firmado por otro equipo se va
  const leavingIds = new Set(negs.filter((n) => n.fromTeamId === teamId && n.status === "confirmed").map((n) => n.riderId));
  // Un piloto en su último año solo ocupa plaza si le estáis renovando
  // (si no, su contrato acaba y la plaza queda libre: se puede negociar
  // con otros pilotos sin tener que designarle para quedar libre)
  const renewingIds = new Set(negs.filter((n) => n.kind === "renewal" && n.toTeamId === teamId && active(n)).map((n) => n.riderId));
  const committedIds = new Set(
    (team.riders || []).filter((r) => !r.releasedAtSeasonEnd && !r.retiring && !leavingIds.has(r.id) && !(categoryKey && agesOutNextSeason(r, categoryKey)) && ((r.contractYears ?? 0) > 1 || renewingIds.has(r.id))).map((r) => r.id)
  );
  // Fichajes cerrados y los que están en negociación (no se puede
  // prometer la misma plaza a dos pilotos)
  negs.filter((n) => n.toTeamId === teamId && n.kind !== "renewal" && n.riderTerms?.role !== "probador" && (n.status === "confirmed" || active(n)))
    .forEach((n) => committedIds.add(n.riderId));
  return committedIds.size;
}

/**
 * ¿Se ha quedado sin plaza en el equipo del jugador para el año que viene?
 * Sí si está designado para quedar libre, o si acaba contrato, no se le
 * está renovando y las plazas ya están cubiertas por otros con contrato o
 * fichajes cerrados (las negociaciones aún abiertas no cuentan: pueden
 * no salir).
 */
function playerSeatGone(team, rider, negs, categoryKey) {
  if (rider.releasedAtSeasonEnd) return true;
  if ((rider.contractYears ?? 0) > 1) return false;
  if (negs.some((n) => n.kind === "renewal" && n.riderId === rider.id && n.toTeamId === team.id && !["failed", "withdrawn"].includes(n.status))) return false;
  const firm = negs.filter((n) => n.riderId !== rider.id && ["confirmed", "applied"].includes(n.status));
  const others = { ...team, riders: (team.riders || []).filter((r) => r.id !== rider.id) };
  return nextSeasonCommittedRiderCount(others, firm, team.id, categoryKey) >= rosterSize(team);
}

/**
 * Años que puede firmar quien llega AHORA a ocupar una plaza vacía del
 * jugador (en "Completar plantilla" o fichado en el acto): si las plazas
 * de la temporada que viene ya están comprometidas con otros (pilotos con
 * contrato más allá de este año, renovaciones, fichajes ya cerrados), solo
 * puede firmar hasta final de esta: 1. Si no, null (sin límite).
 */
export function immediateSigningYearsCap(g, riderId) {
  const team = g?.playerTeam;
  if (!team) return null;
  const firm = (g.marketNegotiations || []).filter((n) => n.riderId !== riderId && (n.status === "confirmed" || n.kind === "renewal"));
  const others = { ...team, riders: (team.riders || []).filter((r) => r.id !== riderId) };
  return nextSeasonCommittedRiderCount(others, firm, "player", g.category) >= rosterSize(team) ? 1 : null;
}

/**
 * Un agente libre que ya ha firmado por el equipo del jugador se incorpora
 * en el acto si hay una plaza vacía AHORA, en vez de esperar al cambio de
 * temporada como los fichajes de pilotos con contrato (que no pueden dejar
 * a su equipo a mitad de año). Sin esto, quien despedía a un piloto y
 * negociaba con un libre para sustituirle se quedaba con la plaza vacía
 * toda la temporada... y con la del año siguiente ya comprometida.
 *
 * Firmó para las temporadas siguientes: si llega pasada la mitad de la
 * actual, lo que queda de ella se le suma al contrato.
 * Devuelve la misma partida si no hay nadie que incorporar; si lo hay, la
 * partida actualizada con `joinedNow` (los pilotos, para avisar).
 */
export function joinSignedFreeAgentsNow(g) {
  const team = g?.playerTeam;
  if (!team || !Array.isArray(team.riders)) return g;
  const seats = rosterSize(team);
  if (team.riders.length >= seats) return g;
  let riders = team.riders;
  let freeAgents = g.freeAgents || [];
  let seatTiers = g.motogpSeatTiers;
  const joinedNow = [];
  const raceRounds = raceMainRoundsFor(g.category);
  const pastHalf = (g.round ?? 0) > (raceRounds[Math.floor(raceRounds.length / 2)] ?? 0);
  const marketNegotiations = (g.marketNegotiations || []).map((n) => {
    if (n.toTeamId !== "player" || n.kind !== "signing" || n.status !== "confirmed" || n.riderTerms?.role === "probador") return n;
    if (riders.length >= seats) return n;
    const rider = freeAgents.find((r) => r.id === n.riderId);
    if (!rider || !isFreeAgentEligibleForCategory(rider, g.category)) return n;
    const cap = immediateSigningYearsCap({ ...g, playerTeam: { ...team, riders } }, rider.id);
    const years = cap ?? (Math.max(1, n.riderTerms?.years ?? 1) + (pastHalf ? 1 : 0));
    const signed = { ...rider, contractYears: years, salary: n.riderTerms?.salary ?? rider.salary, isNewTeamThisSeason: true, seasonsUnsigned: 0 };
    if (n.riderTerms?.bikeTier && g.category === "motogp") {
      const row = [...((seatTiers || {})[team.name] || [])];
      row[riders.length] = n.riderTerms.bikeTier;
      seatTiers = { ...(seatTiers || {}), [team.name]: row };
    }
    riders = [...riders, signed];
    freeAgents = freeAgents.filter((r) => r.id !== rider.id);
    joinedNow.push(signed);
    return { ...n, status: "applied" };
  });
  if (!joinedNow.length) return g;
  return { ...g, playerTeam: { ...team, riders }, freeAgents, marketNegotiations, ...(seatTiers !== g.motogpSeatTiers ? { motogpSeatTiers: seatTiers } : {}), joinedNow };
}

/**
 * One full market "tick" — called once per Grand Prix. Generates this
 * race's rumors for every category, resolves any negotiation whose time
 * has come, and occasionally has a rival team make an unsolicited offer
 * for one of the player's own riders. Doesn't yet drive AI-vs-AI dealing
 * on its own (that still happens at the season-end market,
 * utils/transferMarket.js) — this tick's job for now is rumors + every
 * negotiation touching the player, incoming or outgoing.
 */
export function tickMarket({ marketRumors, marketNegotiations }, { playerTeam, rivalTeams, otherCategories, freeAgents, category, round, totalRounds, seasonNumber, scale, riderStandings, findTeam, findRider }) {
  const allTeamsThisCategory = [playerTeam, ...rivalTeams];
  const newRumors = [
    ...generateRumorsForCategory(allTeamsThisCategory, freeAgents, category, round, totalRounds, seasonNumber, marketNegotiations, marketRumors),
    ...CATEGORY_ORDER.filter((k) => k !== category).flatMap((k) =>
      generateRumorsForCategory(otherCategories[k]?.teams || [], freeAgents, k, round, totalRounds, seasonNumber, marketNegotiations, marketRumors)
    ),
  ];

  // Categoría de origen y de destino de cada negociación (las de tu
  // equipo se guardan con la categoría del piloto; tu equipo está en `category`)
  const riderStandingsByCategory = {
    [category]: riderStandings,
    ...Object.fromEntries(CATEGORY_ORDER.filter((k) => k !== category).map((k) => [k, otherCategories[k]?.riderStandings || {}])),
  };
  const isLastRound = round >= totalRounds - 1;
  const teamsByCategory = {
    [category]: allTeamsThisCategory,
    ...Object.fromEntries(CATEGORY_ORDER.filter((k) => k !== category).map((k) => [k, otherCategories[k]?.teams || []])),
  };
  // Quién espera el ascenso (antes de resolver: decide cómo responden)
  let callUpWaiting = computeCallUpWaiting({ teamsByCategory, standingsByCategory: riderStandingsByCategory, negotiations: marketNegotiations, seasonNumber, round, totalRounds });
  const resolveCtx = {
    callUpWaiting,
    findTeam, findRider, riderStandings, scale, standingsByCategory: riderStandingsByCategory, noHold: isLastRound,
    seasonProgress: round / Math.max(1, totalRounds),
    destCategoryFor: (n) => (n.toTeamId === "player" ? category : n.categoryKey),
    originCategoryFor: (n) => n.fromCategoryKey ?? (n.fromTeamId === "player" ? category : n.categoryKey),
  };
  const firstPass = resolvePendingNegotiations(marketNegotiations, round, resolveCtx);
  const notifications = firstPass.notifications;
  let justConfirmedRenewals = firstPass.justConfirmedRenewals;
  const payments = [...(firstPass.payments || [])];

  const incomingOffer = maybeGenerateIncomingOffer(playerTeam, rivalTeams, category, round, totalRounds, seasonNumber, scale, firstPass.negotiations, otherCategories, riderStandingsByCategory);
  let withIncoming = incomingOffer ? [...firstPass.negotiations, incomingOffer] : firstPass.negotiations;
  if (incomingOffer) notifications.push({ text: tx("{0} presenta una oferta por {1}.", incomingOffer.toTeamName, incomingOffer.riderName), categoryKey: incomingOffer.categoryKey });

  // AI-vs-AI dealing: every category, including the two the player isn't
  // currently playing in, using the exact same negotiation lifecycle.
  // La cola del ascenso, otra vez con lo que se acaba de cerrar
  callUpWaiting = computeCallUpWaiting({ teamsByCategory, standingsByCategory: riderStandingsByCategory, negotiations: withIncoming, seasonNumber, round, totalRounds });
  resolveCtx.callUpWaiting = callUpWaiting;
  const aiNegotiations = maybeGenerateAIInitiatedNegotiations(teamsByCategory, freeAgents, round, totalRounds, seasonNumber, scale, withIncoming, riderStandingsByCategory, callUpWaiting);
  withIncoming = [...withIncoming, ...aiNegotiations];

  // Proactive AI renewals — every category, using that category's own
  // (mid-season, provisional) standings and salary scale.
  // Categorías con punteros de abajo esperando plaza
  const prospectTargets = new Set();
  CALL_UP_LADDERS.forEach(({ from: lk, to }) => {
    if ((teamsByCategory[lk] || []).some((t) => t.riders.some((r) => callUpWaiting.has(r.id)))) prospectTargets.add(to);
  });
  CATEGORY_ORDER.forEach((ck) => {
    const renewals = maybeGenerateAIRenewalNegotiations(teamsByCategory[ck] || [], ck, riderStandingsByCategory[ck], round, totalRounds, seasonNumber, CATEGORY_DATA[ck]?.scale ?? scale, withIncoming, callUpWaiting, prospectTargets);
    withIncoming = [...withIncoming, ...renewals];
  });

  // Section 4: a negotiation started (or still open) during the season's
  // very last Grand Prix would otherwise wait for a "next race" that
  // never comes, and get silently discarded at the season transition.
  // Only for that last round, everything still open is forced through
  // as many resolution passes as it takes to reach a definitive state —
  // the exact same scoring and state machine, just without waiting
  // between rounds. A hard cap of iterations guards against anything
  // that could otherwise loop forever.
  if (isLastRound) {
    const TERMINAL = ["confirmed", "failed", "withdrawn", "applied"];
    let iterations = 0;
    while (withIncoming.some((n) => !TERMINAL.includes(n.status)) && iterations < 12) {
      const forced = withIncoming.map((n) => (TERMINAL.includes(n.status) ? n : { ...n, resolveAtRound: round }));
      const pass = resolvePendingNegotiations(forced, round, resolveCtx);
      withIncoming = pass.negotiations;
      notifications.push(...pass.notifications);
      justConfirmedRenewals = [...justConfirmedRenewals, ...pass.justConfirmedRenewals];
      payments.push(...(pass.payments || []));
      iterations += 1;
    }
    // Absolute safety net: anything that still couldn't reach a
    // definitive state (a malformed negotiation, or a side with no
    // valid team to evaluate it) is withdrawn rather than carried into
    // a new season in limbo.
    withIncoming = withIncoming.map((n) => (TERMINAL.includes(n.status) ? n : { ...n, status: "withdrawn" }));
  }

  // Anuncios oficiales de los fichajes cerrados entre equipos de la IA
  const allTeams = [...allTeamsThisCategory, ...CATEGORY_ORDER.filter((k) => k !== category).flatMap((k) => otherCategories[k]?.teams || [])];
  const officialRumors = [];
  withIncoming = withIncoming.map((n) => {
    if (n.status !== "confirmed" || n.announced || n.announceAtRound == null || n.announceAtRound > round) return n;
    notifications.push({ text: tx("OFICIAL: {0} correrá con {1} la próxima temporada.", n.riderName, n.toTeamName), categoryKey: n.categoryKey, official: true });
    const to = allTeams.find((t) => t.id === n.toTeamId);
    const from = n.fromTeamId ? allTeams.find((t) => t.id === n.fromTeamId) : null;
    officialRumors.push({
      id: nextMarketId("rumor"), kind: "official", text: tx("OFICIAL: {0} correrá con {1} la próxima temporada.", n.riderName, n.toTeamName),
      categoryKey: n.categoryKey, round, season: seasonNumber,
      riderId: n.riderId, riderName: n.riderName, riderPhotoId: n.riderPhotoId,
      fromTeamId: from?.id ?? null, fromTeamName: n.fromTeamName ?? null, fromTeamLogoId: from?.logoId ?? null,
      toTeamId: n.toTeamId, toTeamName: n.toTeamName, toTeamLogoId: to?.logoId ?? null,
      probability: 100,
    });
    return { ...n, announced: true };
  });

  return {
    marketRumors: appendRumors(marketRumors, [...officialRumors, ...newRumors]),
    marketNegotiations: withIncoming,
    notifications,
    justConfirmedRenewals,
    payments,
    // Para la pantalla de negociación: quién solo piensa en subir
    callUpWaiting: [...callUpWaiting],
  };
}
