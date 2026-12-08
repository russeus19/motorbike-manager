/* ---------------------------------------------------------------------
   Carrera del mánager (solo Modo Carrera)

   - Reputación (0–100): por partida. Se empieza modesto; el palmarés
     del perfil da un pequeño empujón. Sube y baja con los resultados
     frente a lo esperado, los títulos y los despidos.
   - Contrato con el equipo: duración (temporadas) y los objetivos de la
     directiva de cada temporada. Al acabar, el equipo decide si renueva.
   - Objetivos: el principal es el puesto esperado en el campeonato de
     equipos (la expectativa que ya calcula el juego); además, 1 o 2
     secundarios según el equipo (victoria/podio, no perder dinero,
     mejorar la moto).
   - Confianza de la directiva (0–100): se mueve después de cada GP. Si
     se hunde a mitad de temporada llega un ultimátum (puntos en las
     próximas carreras); fallarlo es el despido inmediato. Al final de
     temporada también se puede acabar despedido o sin renovar.
   - Despedido o sin equipo: ofertas de equipos peores o un año en paro
     (la temporada se simula sola). Después del paro siempre llega
     alguna oferta.
   --------------------------------------------------------------------- */

import { bikeAvg } from "./bikeDevelopment.js";
import { clamp } from "./random.js";
import { tx, ordinal } from "../i18n/index.js";

export const START_CONFIDENCE = 60;
const ULTIMATUM_BELOW = 25;
const ULTIMATUM_RACES = 3;
const FIRE_AT_SEASON_END_BELOW = 30;
const RENEW_FROM = 50;

const CATEGORY_REP_WEIGHT = { motogp: 1.4, moto2: 1.15, superbikes: 1.15, moto3: 1, supersport: 1, sportbike: 0.9, worldwcr: 0.9, moto3junior: 0.8, moto2ech: 0.85, moto4ec: 0.7, r3cup: 0.7, stockech: 0.8 };

/** Empujón inicial por el palmarés del perfil (como mucho +15). */
function palmaresBonus(p) {
  if (!p) return 0;
  const titles = (p.riderTitles || 0) + (p.teamTitles || 0);
  return Math.min(15, titles * 4 + (p.seasons || 0) * 0.8 + (p.wins || 0) * 0.3);
}

export function newContract(team, categoryKey, seasonNumber, years = 2) {
  return { teamName: team?.name || "", categoryKey, startSeason: seasonNumber, years, endSeason: seasonNumber + years - 1 };
}

export function initCareer({ manager, team, categoryKey, seasonNumber }) {
  return {
    reputation: Math.round(15 + palmaresBonus(manager?.palmares)),
    confidence: START_CONFIDENCE,
    contract: newContract(team, categoryKey, seasonNumber, 2),
    plan: null,
    ultimatum: null,
    ultimatumSeason: null,
    status: "employed", // employed | fired | unemployed
    autoSim: false,
    history: [],
    lastEval: null,
    review: null,
  };
}

/* ---------------- Objetivos ---------------- */

export function objectiveLabel(o) {
  if (!o) return "";
  switch (o.key) {
    case "posicion": return tx("Terminar {0} o mejor en el campeonato de equipos", ordinal(o.target));
    case "victoria": return tx("Ganar al menos un GP");
    case "podio": return tx("Subir al menos una vez al podio");
    case "finanzas": return tx("Cerrar la temporada sin pérdidas");
    case "moto": return tx("Mejorar la moto {0} puntos de media", o.target);
    default: return o.key;
  }
}

const isMotoGpCustomer = (team, categoryKey) => categoryKey === "motogp" && team?.tier !== "Fábrica";

/** Objetivos de la temporada para el equipo del jugador. */
export function planSeason({ team, rivals, categoryKey, seasonNumber }) {
  const n = 1 + (rivals?.length || 0);
  const expected = clamp(team?.expectation?.max ?? Math.ceil(n / 2), 1, n);
  const objectives = [{ key: "posicion", target: expected, main: true }];
  const result = expected <= 3 ? { key: "victoria", target: 1 } : expected <= Math.ceil(n * 0.6) ? { key: "podio", target: 1 } : null;
  const finance = { key: "finanzas", target: 0 };
  const bike = isMotoGpCustomer(team, categoryKey) ? null : { key: "moto", target: 3 };
  const pool = [finance, bike].filter(Boolean);
  if (result) objectives.push(result, pool[Math.floor(Math.random() * pool.length)]);
  else objectives.push(...pool);
  return { season: seasonNumber, objectives, bikeStart: Math.round(bikeAvg(team.bike) * 10) / 10, teamName: team?.name };
}

/** Puesto actual del jugador en el campeonato de equipos. */
export function teamPositionOf(teamStandings, id = "player") {
  const order = Object.entries(teamStandings || {}).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const i = order.indexOf(id);
  return i >= 0 ? i + 1 : null;
}

function playerRiderIds(team) {
  return new Set([...(team?.riders || []), team?.testRider, ...Object.values(team?.substitutes || {})].filter(Boolean).map((r) => String(r.id)));
}
const sumFor = (ids, map) => Object.entries(map || {}).reduce((s, [id, v]) => s + (ids.has(String(id)) ? v || 0 : 0), 0);

/**
 * Cómo va cada objetivo. state: "ok" (cumplido o en camino), "risk"
 * (cerca), "fail" (lejos o fallado). `final` = con la temporada cerrada.
 */
export function objectiveStatus(g, plan = g?.career?.plan, final = false) {
  if (!plan) return [];
  const ids = playerRiderIds(g.playerTeam);
  const pos = teamPositionOf(g.teamStandings);
  return plan.objectives.map((o) => {
    let current = null;
    let state = "risk";
    if (o.key === "posicion") {
      current = pos;
      state = pos == null ? "risk" : pos <= o.target ? "ok" : pos <= o.target + 2 && !final ? "risk" : "fail";
    } else if (o.key === "victoria" || o.key === "podio") {
      current = sumFor(ids, o.key === "victoria" ? g.riderWins : g.riderPodiums);
      state = current >= o.target ? "ok" : final ? "fail" : "risk";
    } else if (o.key === "finanzas") {
      current = Math.round(g.seasonEconomyTotals?.net || 0);
      state = current >= 0 ? "ok" : final ? "fail" : "risk";
    } else if (o.key === "moto") {
      current = Math.round((bikeAvg(g.playerTeam.bike) - plan.bikeStart) * 10) / 10;
      state = current >= o.target ? "ok" : final ? "fail" : "risk";
    }
    return { ...o, current, state };
  });
}

/* ---------------- Confianza y ultimátum ---------------- */

/**
 * Tras cada GP: la confianza se acerca a lo que justifican el puesto y
 * los objetivos secundarios; puede abrirse o resolverse un ultimátum.
 * `roundAfterRaces(round, k)`: la ronda en la que se habrán disputado
 * k carreras más (las semanas sin GP no cuentan); `racesCompleted(round)`:
 * carreras disputadas antes de esa ronda.
 * Devuelve { career, notes, firedNow }.
 */
export function evaluateAfterGp(g, { totalRounds, roundAfterRaces, racesCompleted }) {
  const c = g.career;
  const notes = [];
  if (!c || c.status !== "employed" || !c.plan) return { career: c, notes, firedNow: false };
  const round = g.round ?? 0;
  const progress = clamp(round / Math.max(1, totalRounds), 0, 1);
  const status = objectiveStatus(g, c.plan);
  const main = status.find((o) => o.main);
  const pos = main?.current ?? main?.target;
  const gap = clamp(((main?.target ?? pos) - pos) * 6, -40, 30);
  let sec = 0;
  status.filter((o) => !o.main).forEach((o) => { sec += o.state === "ok" ? 4 : -3 * progress; });
  const target = clamp(START_CONFIDENCE + gap * Math.min(1, 0.4 + progress) + sec, 0, 100);
  let confidence = Math.round(clamp(c.confidence + (target - c.confidence) * 0.25, 0, 100));
  let { ultimatum, ultimatumSeason, reputation } = c;
  let firedNow = false;
  const points = g.teamStandings?.player || 0;

  if (ultimatum && round >= ultimatum.endRound) {
    const gained = points - ultimatum.startPoints;
    if (gained >= ultimatum.targetPoints) {
      confidence = Math.max(confidence, 40);
      notes.push(tx("La directiva respira: ultimátum superado ({0} de {1} puntos). Sigues al frente del equipo.", gained, ultimatum.targetPoints));
      ultimatum = null;
    } else {
      firedNow = true;
      reputation = clamp(reputation - 8, 0, 100);
      notes.push(tx("Ultimátum fallado ({0} de {1} puntos). La directiva te destituye con efecto inmediato.", gained, ultimatum.targetPoints));
      ultimatum = null;
    }
  } else if (!ultimatum && ultimatumSeason !== g.seasonNumber && confidence < ULTIMATUM_BELOW && round >= 5) {
    const endRound = roundAfterRaces(round, ULTIMATUM_RACES);
    if (endRound != null && endRound < totalRounds) {
      // Puntos por carrera del equipo que va en el puesto exigido
      const order = Object.entries(g.teamStandings || {}).sort((a, b) => b[1] - a[1]);
      const ref = order[Math.min(order.length, main?.target || 1) - 1]?.[1] || 0;
      const racesSoFar = Math.max(1, racesCompleted(round));
      const targetPoints = Math.max(3, Math.round((ref / racesSoFar) * ULTIMATUM_RACES * 0.7));
      ultimatum = { season: g.seasonNumber, startRound: round, endRound, startPoints: points, targetPoints };
      ultimatumSeason = g.seasonNumber;
      notes.push(tx("Ultimátum de la directiva: suma {0} puntos en las próximas {1} carreras o quedarás destituido.", targetPoints, ULTIMATUM_RACES));
    }
  }

  const career = {
    ...c, confidence, ultimatum, ultimatumSeason, reputation,
    lastEval: `${g.seasonNumber}-${round}`,
    ...(firedNow ? { status: "fired", autoSim: true, firedAt: { season: g.seasonNumber, round }, confidence: 0 } : {}),
  };
  return { career, notes, firedNow };
}

/* ---------------- Cierre de temporada ---------------- */

const MAIN_GRADE = (target, pos) => {
  if (pos == null) return "fracaso";
  const d = target - pos;
  return d >= 3 ? "superado" : d >= 0 ? "cumplido" : d >= -2 ? "por_debajo" : "fracaso";
};
export function mainGradeLabel(grade) {
  return { superado: tx("Superado con creces"), cumplido: tx("Cumplido"), por_debajo: tx("Por debajo"), fracaso: tx("Fracaso") }[grade] || grade;
}

/**
 * Valoración de la directiva al cerrar la temporada. `titles`:
 * { rider, team } del jugador. Devuelve { career, review } con
 * review.decision: continue | renewed | notRenewed | fired | unemployed.
 */
export function closeCareerSeason(g, { titles = {} } = {}) {
  const c = g.career;
  if (!c) return { career: c, review: null };
  const season = g.seasonNumber;
  const repBefore = c.reputation;
  const weight = CATEGORY_REP_WEIGHT[g.category] ?? 1;

  if (c.status === "unemployed") {
    const reputation = clamp(repBefore + 3, 0, 100);
    const review = { season, decision: "unemployed", objectives: [], repBefore, repAfter: reputation, confidence: null };
    return { career: { ...c, reputation, autoSim: false, review, history: [...c.history, { season, kind: "paro" }] }, review };
  }
  if (c.status === "fired") {
    // Lo que hizo el interino después no cuenta: sin balance de objetivos
    const review = { season, decision: "fired", midSeason: true, firedRound: c.firedAt?.round, objectives: [], repBefore: c.reputationAtSeasonStart ?? repBefore, repAfter: repBefore, confidence: 0 };
    return {
      career: { ...c, autoSim: false, review, history: [...c.history, { season, kind: "despido", teamName: c.contract?.teamName, categoryKey: c.contract?.categoryKey, round: c.firedAt?.round }] },
      review,
    };
  }

  const objectives = objectiveStatus(g, c.plan, true);
  const main = objectives.find((o) => o.main);
  const grade = main ? MAIN_GRADE(main.target, main.current) : "cumplido";
  let confidence = c.confidence + { superado: 12, cumplido: 6, por_debajo: -10, fracaso: -25 }[grade];
  let repDelta = { superado: 7, cumplido: 4, por_debajo: -2, fracaso: -6 }[grade];
  objectives.filter((o) => !o.main).forEach((o) => {
    confidence += o.state === "ok" ? 5 : -5;
    repDelta += o.state === "ok" ? 1.5 : -1;
  });
  if (titles.rider) { repDelta += 8; confidence += 10; }
  if (titles.team) { repDelta += 5; confidence += 6; }
  repDelta *= weight;
  // Cuanto más alta, más cuesta seguir subiendo
  if (repDelta > 0) repDelta *= 1 - repBefore / 150;
  confidence = Math.round(clamp(confidence, 0, 100));

  let decision = "continue";
  let contract = c.contract;
  if (confidence < FIRE_AT_SEASON_END_BELOW) {
    decision = "fired";
    repDelta -= 6;
  } else if (season >= (contract?.endSeason ?? season)) {
    if (confidence >= RENEW_FROM) {
      decision = "renewed";
      const years = confidence >= 75 ? 3 : confidence >= 60 ? 2 : 1;
      contract = { ...contract, years, startSeason: season + 1, endSeason: season + years };
    } else {
      decision = "notRenewed";
      repDelta -= 2;
    }
  }
  const reputation = Math.round(clamp(repBefore + repDelta, 0, 100));
  const review = { season, decision, grade, objectives, repBefore, repAfter: reputation, confidence, contract, titles: !!(titles.rider || titles.team) };
  const history = [...c.history, { season, kind: "temporada", teamName: c.contract?.teamName, categoryKey: g.category, grade, position: main?.current ?? null, decision }];
  return {
    career: {
      ...c, reputation, confidence, contract, review, history, autoSim: false, ultimatum: null,
      status: decision === "fired" || decision === "notRenewed" ? "fired" : "employed",
    },
    review,
  };
}

/** Al firmar por otro equipo (o volver tras el paro): contrato nuevo. */
export function startNewJob(c, { team, categoryKey, seasonNumber, years = 2, repCost = 0 }) {
  return {
    ...c, status: "employed", autoSim: false, confidence: START_CONFIDENCE, ultimatum: null, plan: null, firedAt: null,
    precontract: null, midOffers: null, challenges: [], pendingEvent: null,
    reputation: clamp((c.reputation ?? 0) - repCost, 0, 100),
    contract: newContract(team, categoryKey, seasonNumber, years),
    history: [...(c.history || []), { season: seasonNumber, kind: "fichaje", teamName: team?.name, categoryKey }],
  };
}

/** Pasar un año sin equipo: la temporada siguiente se simula sola. */
export function startUnemployment(c, seasonNumber) {
  return { ...c, status: "unemployed", autoSim: true, plan: null, ultimatum: null, unemployedSeason: seasonNumber };
}

/* ---------------- Ofertas al mánager ---------------- */

/** Prestigio de equipo (escala 0–200) al que llega tu reputación. */
export function reputationReach(reputation) {
  return 45 + (reputation ?? 0) * 1.55;
}

const LADDERS = [["moto4ec", "moto3junior", "moto3", "moto2", "motogp"], ["moto2ech", "moto2", "motogp"], ["worldwcr", "sportbike", "supersport", "superbikes"], ["r3cup", "sportbike", "supersport", "superbikes"], ["stockech", "moto2ech", "moto2", "motogp"], ["stockech", "supersport", "superbikes"]];
function moveKind(from, to) {
  if (from === to) return "lateral";
  const l = LADDERS.find((x) => x.includes(from) && x.includes(to));
  if (!l) return "salto";
  return l.indexOf(to) > l.indexOf(from) ? "promotion" : "descenso";
}

/** Reputación que cuesta romper el contrato en vigor para irte. */
export function contractBreakCost(career, seasonNumber) {
  const end = career?.contract?.endSeason;
  if (!end || end <= seasonNumber || career?.review?.decision === "renewed") return 0;
  return 2 + 2 * (end - seasonNumber);
}

/**
 * Ofertas de banquillo para el mánager. `entries`: todos los equipos de
 * todas las categorías [{ team, categoryKey, finalPos, isOwn }].
 * mode: "end" (fin de temporada), "mid" (a mitad, para el año que
 * viene), "fired" (tras un despido) o "afterParo" (tras el año sin
 * equipo: siempre llega al menos una). `form`: puntos de prestigio que
 * suma o resta cómo va (o fue) la temporada.
 */
export function generateManagerOffers({ entries, career, ownTeam, ownCategory, mode, form = 0, seasonNumber }) {
  const rep = career?.reputation ?? 20;
  const out = mode === "fired" || mode === "afterParo";
  const reach = reputationReach(rep) + form - (out ? 10 : 0);
  // Con equipo, solo interesan los de tu nivel o mejores
  const floor = out ? 0 : (ownTeam?.prestige ?? 0) - 5;
  const breakCost = out ? 0 : contractBreakCost(career, seasonNumber);
  // Nadie da un salto de varios escalones de golpe: además de tu reputación,
  // cuenta de dónde vienes. Desde un equipo modesto de Moto4 EC (prestigio
  // 5-17) llegaban ofertas del mejor equipo de Moto3 o de WorldSBK tras un
  // solo año normal; ahora el techo es el prestigio de tu equipo más un
  // paso que crece con lo bien que te haya ido
  const step = out ? 12 : 30 + form;
  const ceiling = Math.min(reach, (ownTeam?.prestige ?? reach) + Math.max(10, step));
  const cands = entries.filter((e) => !e.isOwn && (e.team.prestige ?? 60) <= ceiling && (e.team.prestige ?? 60) >= floor)
    .map((e) => {
      const p = e.team.prestige ?? 60;
      // Cuanto más cerca de tu techo, más apetecible; y el que va mal busca cambio
      let w = clamp(1 - (ceiling - p) / 80, 0.15, 1);
      if (e.finalPos && e.team.expectation?.max && e.finalPos > e.team.expectation.max) w *= 1.8;
      return { ...e, w };
    });
  const scale = mode === "mid" ? 0.22 : out ? 0.5 : 0.4;
  let picked = cands.filter((e) => Math.random() < Math.min(0.9, scale * e.w))
    .sort((a, b) => b.w - a.w).slice(0, mode === "mid" ? 2 : 3);
  if (!picked.length && mode === "afterParo") {
    const pool = cands.length ? cands : entries.filter((e) => !e.isOwn);
    const weakest = [...pool].sort((a, b) => (a.team.prestige ?? 60) - (b.team.prestige ?? 60))[0];
    if (weakest) picked = [weakest];
  }
  return picked.map((e) => {
    const p = e.team.prestige ?? 60;
    // Los equipos buenos se arriesgan menos con alguien que aún no conocen
    const maxYears = p > ceiling - 15 ? 1 : p > ceiling - 35 ? 2 : 3;
    const kind = moveKind(ownCategory, e.categoryKey);
    return { kind, team: e.team, teamId: e.team.id, categoryKey: e.categoryKey, maxYears, years: maxYears, breakCost };
  });
}

export function reputationLabel(rep) {
  if (rep >= 80) return tx("Leyenda del paddock");
  if (rep >= 65) return tx("Mánager de prestigio");
  if (rep >= 50) return tx("Reconocido");
  if (rep >= 35) return tx("En ascenso");
  if (rep >= 20) return tx("Poco conocido");
  return tx("Desconocido");
}

/** Victorias y podios de los pilotos del jugador esta temporada. */
export function playerResultCounts(g) {
  const ids = playerRiderIds(g?.playerTeam);
  return { wins: sumFor(ids, g?.riderWins), podiums: sumFor(ids, g?.riderPodiums) };
}

/** Todos los equipos de todas las categorías, con su puesto actual. */
export function offerEntriesFromGame(g) {
  const entries = [{ team: g.playerTeam, categoryKey: g.category, finalPos: teamPositionOf(g.teamStandings, "player"), isOwn: true }];
  (g.rivalTeams || []).forEach((t) => entries.push({ team: t, categoryKey: g.category, finalPos: teamPositionOf(g.teamStandings, t.id) }));
  Object.entries(g.otherCategories || {}).forEach(([k, v]) => (v.teams || []).forEach((t) => entries.push({ team: t, categoryKey: k, finalPos: teamPositionOf(v.teamStandings, t.id) })));
  return entries;
}

/** Cómo va (o fue) la temporada, en puntos de prestigio para las ofertas. */
export function seasonForm({ grade = null, mainState = null, titles = false }) {
  let f = 0;
  if (grade) f += { superado: 15, cumplido: 6, por_debajo: -6, fracaso: -15 }[grade] || 0;
  else if (mainState) f += { ok: 6, risk: 0, fail: -8 }[mainState] || 0;
  if (titles) f += 15;
  return f;
}
