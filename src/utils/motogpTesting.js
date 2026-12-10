import { tx } from "../i18n/index.js";
import { BIKE_AREA_KEYS, BIKE_LABELS } from "../data/bikeAreas.js";
import { CIRCUIT_PROFILES } from "../data/circuits.js";
import { availableTestRider, benchWidth, devProfileOf, ensureRD, estimateRange, makeEstimate, partFeelDelta, riderFeedbackQuality, testRiderQuality } from "./bikeDevelopment.js";
import { bikeConfidenceNow, confidenceCeiling, ridingStyle, withBikeConf } from "./bikeConfidence.js";
import { concessionRulesFor } from "./motogpConcessions.js";
import { realCareerOf } from "../data/realCareers.js";
import { rollInjury } from "./raceSimulation.js";
import { clamp, pick, randInt } from "./random.js";

/* ======================================================================
   TEST DE MOTOGP
   ======================================================================
   El calendario real de 2026 (motogp.com, enero de 2026):
     - Shakedown de Sepang (3 días): probadores, novatos y marcas en rango
       D. El probador filtra lo que ha traído la fábrica y se decide qué
       viaja a Sepang (como mucho 3 cosas).
     - Test de Sepang (3 días): los titulares comparan las piezas nuevas
       con las de ahora. Al acabar se homologan aerodinámica y motor y se
       deciden los prototipos.
     - Test de Buriram (2 días), en el circuito de la primera carrera:
       preparar el arranque. Al acabar se elige la base de puesta a punto
       de cada piloto (frenada, equilibrada o paso por curva).
     - En temporada: test oficiales de un día tras el GP de España (Jerez)
       y el de Cataluña (Barcelona); lunes no oficiales tras Brno y Austria
       (solo probadores, o titulares de una marca en rango D).
     - Valencia, tras la última carrera: primer contacto con la moto del
       año siguiente y hacia dónde llevarla.
   Fuera de esos días solo rueda el probador (test privados), con los
   neumáticos de test que dé el rango de concesiones (A 170, B 190, C 220,
   D 260) y nunca en el parón de verano.

   Cada día se decide un programa para el equipo; el probador, mientras,
   sigue con lo que menos se conoce. Lo que da una pieza se ve en tiempo
   por vuelta (SEC_PER_PACE) con una horquilla que se estrecha al rodarla.
   La lluvia resta (y en mojado no hay simulación) y cada día tiene riesgo
   de caída, con lesión posible.

   Lo que no se dedique a la puesta a punto o a la simulación lo paga el
   equipo en las primeras carreras frente a un programa de referencia, que
   es lo que hacen los rivales (la IA no tiene pantalla de test). */

export const MOTOGP_TESTS = {
  shakedown: { circuit: 18, days: 3, who: "shakedown", phase: "pre", next: "sepang", rain: 0.25 },
  sepang: { circuit: 18, days: 3, who: "all", phase: "pre", next: "buriram", rain: 0.25 },
  buriram: { circuit: 0, days: 2, who: "all", phase: "pre", next: null, rain: 0.12 },
  jerez: { circuit: 3, days: 1, who: "all", phase: "in", afterRound: 3, rain: 0.08 },
  barcelona: { circuit: 5, days: 1, who: "all", phase: "in", afterRound: 5, rain: 0.1 },
  brno: { circuit: 8, days: 1, who: "tester", phase: "in", afterRound: 8, rain: 0.2, unofficial: true },
  austria: { circuit: 14, days: 1, who: "tester", phase: "in", afterRound: 14, rain: 0.25, unofficial: true },
  valencia: { circuit: 21, days: 1, who: "all", phase: "post", afterRound: 21, rain: 0.15 },
  private: { circuit: 13, days: 1, who: "tester", phase: "in", rain: 0.15, unofficial: true },
};

export const SHORTLIST_MAX = 2;
// Ritmo del juego → segundos por vuelta (solo para enseñarlo): un punto de
// un área de la moto son unas 3-4 centésimas
export const SEC_PER_PACE = 0.5;
const PACE_PER_AREA_POINT = 0.07; // 0,35 de peso de la moto entre 5 áreas
const SETUP_BASE_GPS = 4;

export function testName(eventId) {
  return {
    shakedown: tx("Shakedown de Sepang"), sepang: tx("Test de Sepang"), buriram: tx("Test de Buriram"),
    jerez: tx("Test de Jerez"), barcelona: tx("Test de Barcelona"), brno: tx("Test de Brno"),
    austria: tx("Test del Red Bull Ring"), valencia: tx("Test de Valencia"), private: tx("test privado"),
  }[eventId] || eventId;
}

/** Para qué sirve cada test (lo que se enseña arriba). */
export function testObjective(eventId, nextYear) {
  return {
    shakedown: tx("El probador filtra lo que ha traído la fábrica. Al acabar elegís qué viaja a Sepang: como mucho {0} cosas.", SHORTLIST_MAX),
    sepang: tx("Los titulares comparan las piezas nuevas con las de ahora. Al acabar se homologan la aerodinámica y el motor, y se deciden los prototipos."),
    buriram: tx("Se prepara la primera carrera en su propio circuito. Al acabar elegís la base de puesta a punto de cada piloto para los primeros GP."),
    jerez: tx("Un día para probar las piezas nuevas o seguir afinando la moto."),
    barcelona: tx("Un día para probar las piezas nuevas o seguir afinando la moto."),
    brno: tx("Solo rueda el probador: un día para adelantar trabajo."),
    austria: tx("Solo rueda el probador: un día para adelantar trabajo."),
    valencia: tx("Primer contacto con la moto de {0}. Al acabar decidís hacia dónde llevarla.", nextYear),
  }[eventId] || "";
}

/** El test que toca justo después de la carrera `raceIndex` (o null). */
export function testAfterRace(raceIndex) {
  return Object.keys(MOTOGP_TESTS).find((id) => MOTOGP_TESTS[id].afterRound === raceIndex) || null;
}

/** Los test que quedan desde la ronda `round` (índice de la próxima carrera). */
export function upcomingTests(round) {
  return Object.keys(MOTOGP_TESTS).filter((id) => MOTOGP_TESTS[id].afterRound != null && MOTOGP_TESTS[id].afterRound >= round);
}

const isOut = (r) => !!(r?.injury && r.injury.sidelined && r.injury.gpRemaining > 0);
// Novato: sin carreras de MotoGP en la partida ni en su trayectoria real
// (antes de 2026, el primer año de la partida)
export const isRookie = (r) => (r?.careerRaces?.motogp || 0) === 0 && !realCareerOf(r).some((row) => row[1] === "motogp" && row[0] < 2026);

/** Quién rueda: [{ rider, role: "titular" | "probador" | "fichaje" }].
 * Valencia: solo los que siguen (stayingIds) y los fichajes cerrados. */
export function testParticipants(team, eventId, { stayingIds = null, incoming = [] } = {}) {
  const ev = MOTOGP_TESTS[eventId];
  if (!ev || !team) return [];
  const rules = concessionRulesFor(team, "motogp");
  let titulares = (team.riders || []).filter((r) => !r.onLoan && !isOut(r));
  if (stayingIds) titulares = titulares.filter((r) => stayingIds.has(String(r.id)));
  const tester = availableTestRider(team);
  const out = [];
  if (ev.who === "all") out.push(...titulares.map((rider) => ({ rider, role: "titular" })));
  else if (ev.who === "shakedown") out.push(...titulares.filter((r) => isRookie(r) || rules?.raceRiderTests).map((rider) => ({ rider, role: "titular" })));
  else if (ev.who === "tester" && rules?.raceRiderTests) out.push(...titulares.map((rider) => ({ rider, role: "titular" })));
  if (eventId === "valencia") out.push(...incoming.filter((r) => r && !isOut(r)).map((rider) => ({ rider, role: "fichaje" })));
  if (tester && !(stayingIds && !stayingIds.has(String(tester.id)))) out.push({ rider: tester, role: "probador" });
  return out;
}

/* ---------- Homologación: motor y aerodinámica ---------- */

const SPEC_DOWNSIDES = { motor: ["electronica", "chasis"], aero: ["freno", "motor"] };
const SPEC_FIELD = { motor: "engineSpec", aero: "aeroSpec" };

/** La versión nueva que lleva la marca a la pretemporada: más rendimiento
 * en esa área, con una contrapartida posible. */
export function makeSpec(team, season, area) {
  const { factory } = ensureRD(team);
  const gain = randInt(1, 3) + (factory.level >= 75 ? 1 : 0);
  const hasDown = Math.random() < 0.6;
  const downsideArea = hasDown ? pick(SPEC_DOWNSIDES[area]) : null;
  const downsideAmount = hasDown ? randInt(1, 2) + (gain >= 4 ? 1 : 0) : 0;
  return { season, homologated: null, b: { area, gain, downsideArea, downsideAmount, est: makeEstimate(gain, benchWidth(team)) } };
}
export const makeEngineSpec = (team, season) => makeSpec(team, season, "motor");

/** La versión nueva en la moto (de la fábrica o de un cliente top). */
export function applyEngineDelta(team, b) {
  if (!team?.bike || !b) return team;
  const area = b.area || "motor";
  const bike = { ...team.bike, [area]: clamp((team.bike[area] ?? 60) + b.gain, 1, 99) };
  if (b.downsideArea) bike[b.downsideArea] = clamp((bike[b.downsideArea] ?? 60) - b.downsideAmount, 1, 99);
  return { ...team, bike };
}

/** Homologa ("A", la del año pasado, o "B", la nueva) el motor o la aero. */
export function homologateSpec(team, area, choice) {
  const field = SPEC_FIELD[area];
  const spec = team[field];
  if (!spec || spec.homologated) return team;
  if (choice !== "B") return { ...team, [field]: { ...spec, homologated: "A" } };
  return { ...applyEngineDelta(team, spec.b), [field]: { ...spec, homologated: "B" } };
}
export const homologateEngine = (team, choice) => homologateSpec(team, "motor", choice);

/** La IA homologa también las suyas: lectura imperfecta y su perfil. */
function aiHomologate(team, season, area) {
  const spec = makeSpec(team, season, area);
  const b = spec.b;
  const keep = availableTestRider(team) ? 0.4 : 0.6;
  const view = b.gain + (b.est.c - b.gain) * keep - (Math.random() < 0.6 ? b.downsideAmount : 0);
  const bar = { agresivo: 0.5, equilibrado: 1, conservador: 1.6 }[devProfileOf(team)] ?? 1;
  return homologateSpec({ ...team, [SPEC_FIELD[area]]: spec }, area, view >= bar ? "B" : "A");
}

/** Al empezar la temporada: cada fábrica de la IA homologa motor y aero;
 * sus clientes top (el jugador incluido) heredan lo nuevo. */
export function aiEnginesForGrid(teams, season, tiers) {
  let out = [...(teams || [])];
  (teams || []).forEach((f) => {
    if (f.id === "player" || !f.manufacturer) return;
    const own = tiers?.[f.name];
    if (!own || !own.every((x) => x === "factory")) return;
    let decided = out.find((t) => t.id === f.id);
    ["motor", "aero"].forEach((area) => { decided = aiHomologate(decided, season, area); });
    out = out.map((t) => (t.id === f.id ? decided : t));
    ["motor", "aero"].forEach((area) => {
      const spec = decided[SPEC_FIELD[area]];
      if (spec?.homologated !== "B") return;
      out = out.map((t) => (t.id !== f.id && t.manufacturer === f.manufacturer && (tiers?.[t.name] || []).includes("customerTop") ? applyEngineDelta(t, spec.b) : t));
    });
  });
  return out;
}

/** Sigue abierta a pruebas: hasta homologarla (el motor, todo el año en
 * rango D). */
export function specOpen(team, season, area) {
  const spec = team?.[SPEC_FIELD[area]];
  return !!spec && spec.season === season && !spec.homologated;
}
export const engineOpen = (team, season) => specOpen(team, season, "motor");

/* ---------- Lo que se puede probar ---------- */

/** Todas las piezas con horquilla: [{ key, kind, area, label, obj, trueGain }]. */
export function testableItems(team, session) {
  const valencia = session?.eventId === "valencia";
  const out = [];
  if (!valencia) {
    (team.pendingPackages || []).filter((p) => p.est).forEach((p) => out.push({ key: `pkg:${p.id}`, kind: "pkg", area: p.area, label: tx("Paquete de {0}", BIKE_LABELS[p.area]), phrase: tx("el paquete de {0}", BIKE_LABELS[p.area].toLowerCase()), obj: p, trueGain: p.gain }));
    if (specOpen(team, session?.season, "aero")) out.push({ key: "aero", kind: "aero", area: "aero", label: tx("Carenado nuevo"), phrase: tx("el carenado nuevo"), obj: team.aeroSpec.b, trueGain: team.aeroSpec.b.gain });
    if (specOpen(team, session?.season, "motor")) out.push({ key: "engine", kind: "engine", area: "motor", label: tx("Motor nuevo"), phrase: tx("el motor nuevo"), obj: team.engineSpec.b, trueGain: team.engineSpec.b.gain });
  }
  (team.pendingPrototypes || []).filter((p) => p.est).forEach((p) => out.push({ key: `proto:${p.id}`, kind: "proto", area: p.area, label: tx("Prototipo de {0}", BIKE_LABELS[p.area]), phrase: tx("el prototipo de {0}", BIKE_LABELS[p.area].toLowerCase()), obj: p, trueGain: p.trueGain }));
  return out;
}

export function itemByKey(team, key, session = null) {
  return testableItems(team, session || { season: team?.engineSpec?.season ?? team?.aeroSpec?.season }).find((i) => i.key === key) || null;
}

/** Los programas que se pueden elegir hoy. */
export function dayOptions(team, session) {
  const ev = session.eventId;
  let items = testableItems(team, session);
  if (ev === "sepang" && session.shortlist) items = items.filter((i) => session.shortlist.includes(i.key));
  if (ev === "buriram") items = items.filter((i) => i.kind === "pkg");
  const hasKm = (team.activeProjects || []).some((p) => p.kind === "dev" && p.remaining > 1);
  const hasTitular = session.participants.some((p) => p.role === "titular");
  const opts = [];
  const tryLabel = MOTOGP_TESTS[ev]?.who === "all" ? (i) => tx("Comparar: {0}", i.label) : (i) => tx("Probar: {0}", i.label);
  if (ev === "valencia") {
    if (session.nextBike) opts.push({ key: "nextbike", kind: "nextbike", label: tx("Evaluar la moto nueva"), sub: tx("Qué le falta a la moto del año que viene") });
    opts.push({ key: "setup", kind: "setup", label: tx("Puesta a punto de la moto nueva"), sub: tx("Ventaja de confianza para la pretemporada (también los fichajes)") });
    items.forEach((i) => opts.push({ key: i.key, kind: i.kind, label: tryLabel(i), sub: timeRangeLabel(i.obj.est) }));
    return opts;
  }
  if (ev === "buriram" && hasTitular) opts.push({ key: "bases", kind: "bases", label: tx("Probar las bases de puesta a punto"), sub: tx("Cada titular prueba la moto preparada para frenar y para pasar rápido por curva") });
  items.forEach((i) => opts.push({ key: i.key, kind: i.kind, label: tryLabel(i), sub: timeRangeLabel(i.obj.est) }));
  if (hasTitular && ev !== "shakedown") {
    opts.push({ key: "setup", kind: "setup", label: tx("Puesta a punto"), sub: tx("Los titulares ganan confianza con la moto") });
    opts.push({ key: "racesim", kind: "racesim", label: tx("Simulación de carrera"), sub: tx("Datos de neumáticos y consumo para las carreras siguientes") });
  }
  if (hasKm && MOTOGP_TESTS[ev]?.who !== "all") opts.push({ key: "km", kind: "km", label: tx("Kilómetros para los proyectos"), sub: tx("El probador adelanta el desarrollo en marcha") });
  return opts;
}

/* ---------- Sesión ---------- */

export function startTestSession(team, eventId, { season, round, satellite = false, participants, nextBike = null, tally = null, days = null }) {
  const ev = MOTOGP_TESTS[eventId];
  const n = days || ev.days;
  // El tiempo de cada día: seco, mixto (llueve por la tarde) o mojado
  const weather = Array.from({ length: n }, () => { const x = Math.random(); return x < ev.rain * 0.4 ? 1 : x < ev.rain ? 0.5 : 0; });
  const session = {
    eventId, season, round, days: n, dayIndex: 0, weather, satellite, nextBike,
    participants: participants.map((p) => ({ id: p.rider.id, role: p.role, rider: p.role === "fichaje" ? p.rider : null })),
    choice: null, shortlist: eventId === "sepang" ? tally?.shortlist ?? null : null,
    setupDays: {}, raceSimDays: {}, laps: {}, best: {}, crashes: [], lastDay: null, history: [],
    tally: tally || { setup: {}, racesim: {} },
    bases: eventId === "buriram" ? makeSetupBases(team, participants) : null,
  };
  session.choice = dayOptions(team, session)[0]?.key ?? null;
  return session;
}

/** Los pilotos de la sesión con su objeto actual (el del equipo). */
export function sessionRiders(session, team) {
  const pool = [...(team.riders || []), ...(team.testRider ? [team.testRider] : [])];
  return session.participants.map((p) => ({ ...p, rider: p.rider || pool.find((r) => String(r.id) === String(p.id)) || null })).filter((p) => p.rider);
}

export function sessionDone(session) {
  return session.dayIndex >= session.days;
}

/* ---------- Un día de test ---------- */

const round1 = (v) => Math.round(v * 10) / 10;

function readingQuality(participant, team) {
  return participant.role === "probador" ? clamp(testRiderQuality(participant.rider) * 1.1, 0, 1) : riderFeedbackQuality(participant.rider, team);
}

/** Una lectura en pista: acerca la horquilla a la verdad y la estrecha. */
export function readEstimate(est, trueVal, q, wet) {
  const eff = wet ? 0.5 : 1;
  const sigma = 0.6 + (1 - q) * 2.2;
  const m = trueVal + (Math.random() * 2 - 1) * sigma;
  const k = 0.45 * eff * (0.6 + q * 0.6);
  return { ...est, c: round1(est.c + (m - est.c) * k), w: round1(Math.max(0.6, est.w * (1 - 0.28 * eff * (0.6 + q * 0.6)))), n: (est.n || 0) + 1 };
}

function opinionTone(rider, trueGain, downside, area, q) {
  const feel = partFeelDelta(rider, area, trueGain);
  const net = trueGain - (downside || 0) + feel * 0.4 + (Math.random() * 2 - 1) * (1.2 - q) * 3;
  return net >= 2 ? "favorable" : net <= -0.5 ? "desfavorable" : "neutral";
}

const OPINION_TEXT = {
  favorable: [(x) => tx("Vuelve contento al box: con {0} la moto va mejor.", x), (x) => tx("Le convence {0}: nota la mejora desde la primera vuelta.", x)],
  neutral: [(x) => tx("Con {0} no nota gran diferencia: habrá que darle más vueltas.", x)],
  desfavorable: [(x) => tx("No se fía de {0}: dice que la moto va peor así.", x), (x) => tx("Vuelve con dudas: {0} no le termina de convencer.", x)],
};

function updateItem(team, key, fn) {
  if (key === "engine" || key === "aero") {
    const field = key === "engine" ? "engineSpec" : "aeroSpec";
    return { ...team, [field]: { ...team[field], b: fn(team[field].b) } };
  }
  if (key.startsWith("pkg:")) return { ...team, pendingPackages: (team.pendingPackages || []).map((p) => (p.id === key.slice(4) ? fn(p) : p)) };
  if (key.startsWith("proto:")) return { ...team, pendingPrototypes: (team.pendingPrototypes || []).map((p) => (p.id === key.slice(6) ? fn(p) : p)) };
  return team;
}

/* Base de puesta a punto (Buriram): cuánto ritmo da a cada piloto en los
   primeros GP prepararla para frenar o para el paso por curva. Depende de
   su estilo y de cómo son esos circuitos (Tailandia, Brasil, Austin y
   Jerez). Se guarda en la sesión; probándola se ve con una horquilla. */
function openingBraking() {
  const list = [0, 1, 2, 3].map((i) => CIRCUIT_PROFILES[i]?.tech).filter(Boolean);
  const b = list.reduce((s, t) => s + ((t.freno + t.motor) - (t.chasis + t.aero)) / 2 / 30, 0) / Math.max(1, list.length);
  return clamp(b, -1, 1);
}

function makeSetupBases(team, participants) {
  const b = openingBraking();
  const out = {};
  participants.filter((p) => p.role === "titular").forEach(({ rider }) => {
    const s = ridingStyle(rider);
    const frenada = round1((0.1 * s + 0.35 * b + (Math.random() * 2 - 1) * 0.12) * 10) / 10;
    const curva = round1((-0.1 * s - 0.35 * b + (Math.random() * 2 - 1) * 0.12) * 10) / 10;
    out[rider.id] = { frenada: { v: frenada, est: { c: round1(frenada + (Math.random() * 2 - 1) * 0.3), w: 0.5, n: 0 } }, curva: { v: curva, est: { c: round1(curva + (Math.random() * 2 - 1) * 0.3), w: 0.5, n: 0 } } };
  });
  return out;
}

function readBase(est, v, q, wet) {
  const eff = wet ? 0.5 : 1;
  const m = v + (Math.random() * 2 - 1) * (0.08 + (1 - q) * 0.2);
  return { c: Math.round((est.c + (m - est.c) * 0.55 * eff) * 100) / 100, w: Math.max(0.06, Math.round(est.w * (1 - 0.35 * eff) * 100) / 100), n: (est.n || 0) + 1 };
}

/** El probador, cuando el equipo hace otra cosa: lo que menos se conoce. */
function testerAutoJob(team, session) {
  let items = testableItems(team, session);
  if (session.eventId === "sepang" && session.shortlist) items = items.filter((i) => session.shortlist.includes(i.key));
  if (items.length) return items.slice().sort((a, b) => (a.obj.est?.n || 0) - (b.obj.est?.n || 0))[0].key;
  return (team.activeProjects || []).some((p) => p.kind === "dev" && p.remaining > 1) ? "km" : null;
}

/**
 * Rueda el día de hoy con el programa elegido (session.choice). Devuelve
 * { session, team, notes } con el equipo actualizado (horquillas,
 * lesiones, proyectos) y el parte del día (session.lastDay).
 */
export function runTestDay(session, team, { roundsLeft = 22 } = {}) {
  const wetDay = session.weather[session.dayIndex] || 0;
  const circuit = CIRCUIT_PROFILES[MOTOGP_TESTS[session.eventId]?.circuit ?? 13];
  const choice = dayOptions(team, session).some((o) => o.key === session.choice) ? session.choice : dayOptions(team, session)[0]?.key;
  let t = team;
  const s = { ...session, choice, setupDays: { ...session.setupDays }, raceSimDays: { ...session.raceSimDays }, laps: { ...session.laps }, crashes: [...session.crashes], bases: session.bases ? JSON.parse(JSON.stringify(session.bases)) : null };
  const lines = [];
  const notes = [];
  const touched = new Set();
  const halves = [wetDay === 1, wetDay === 1 || wetDay === 0.5];
  sessionRiders(s, t).forEach((p) => {
    const r = p.rider;
    // Qué hace cada uno: los titulares, el programa del día (en el
    // shakedown, los novatos se hacen a la moto); el probador, lo mismo si
    // es una pieza, y si no, lo que menos se conoce
    let job;
    if (p.role === "probador") job = ["setup", "racesim", "bases"].includes(choice) || !choice ? testerAutoJob(t, s) : choice;
    else if (p.role === "fichaje") job = choice === "nextbike" ? "nextbike" : "setup";
    else job = s.eventId === "shakedown" && !["km"].includes(choice) ? (choice && !["setup", "racesim", "bases", "nextbike"].includes(choice) ? choice : "setup") : choice;
    if (s.eventId === "shakedown" && p.role === "titular" && job !== "setup" && Math.random() < 0.5) job = "setup";
    if (!job) return;
    const q = readingQuality(p, t);
    const isItem = ["pkg", "proto", "engine", "aero"].some((k) => job === k || job.startsWith(`${k}:`));
    const confNow = p.role === "titular" ? bikeConfidenceNow(r, t, { categoryKey: "motogp", seasonNumber: s.season, round: s.round }) : 80;
    const crashChance = 0.05 + wetDay * 0.06 + ((confNow ?? 80) < 60 ? 0.03 : 0) + (isItem ? 0.01 : 0) - ((r.mental ?? 60) - 60) * 0.0006;
    const crashed = Math.random() < crashChance;
    const halvesRun = crashed ? [halves[0]] : halves;
    s.laps[r.id] = (s.laps[r.id] || 0) + halvesRun.reduce((sum, w) => sum + (w ? 14 : 28), 0);
    const line = { riderId: r.id, name: r.name, role: p.role, job, crashed, text: "", tone: "neutral", extra: null };
    let crashText = "";
    if (crashed) {
      s.crashes.push({ riderId: r.id, day: s.dayIndex });
      const inj = p.role === "fichaje" ? null : rollInjury(r, circuit, wetDay > 0, roundsLeft);
      if (inj) {
        const injury = { ...inj, deferSubstituteDecision: true };
        t = p.role === "probador" ? { ...t, testRider: { ...t.testRider, injury } } : { ...t, riders: t.riders.map((x) => (x.id === r.id ? { ...x, injury } : x)) };
        crashText = tx("Se cae y se diagnostica {0} (lesión {1}).", inj.name.toLowerCase(), inj.severityLabel);
        notes.push({ type: "injury", riderId: r.id, text: tx("{0} se cae en el {1} y se diagnostica {2} (lesión {3}).", r.name, testName(s.eventId), inj.name.toLowerCase(), inj.severityLabel) });
      } else crashText = tx("Se va al suelo por la tarde: sale ileso, pero pierde media jornada.");
    }
    if (job === "setup") {
      const v = halvesRun.reduce((sum, w) => sum + (w ? 0.25 : 0.5), 0);
      s.setupDays[r.id] = (s.setupDays[r.id] || 0) + v;
      line.text = v >= 0.9 ? tx("Día de puesta a punto: gana confianza con la moto.") : tx("Con la pista mojada apenas avanza en la puesta a punto.");
      line.tone = v >= 0.9 ? "favorable" : "neutral";
    } else if (job === "racesim") {
      const v = halvesRun.reduce((sum, w) => sum + (w ? 0 : 0.5), 0);
      s.raceSimDays[r.id] = (s.raceSimDays[r.id] || 0) + v;
      line.text = v >= 0.9 ? tx("Simulación de carrera completa: datos de neumáticos y de consumo.") : v > 0 ? tx("Media simulación: la lluvia no deja acabarla.") : tx("Con la pista mojada no se puede hacer la simulación de carrera.");
      line.tone = v >= 0.9 ? "favorable" : "neutral";
    } else if (job === "km") {
      const dev = (t.activeProjects || []).map((pr, i) => ({ pr, i })).filter(({ pr }) => pr.kind === "dev" && pr.remaining > 1);
      if (dev.length && Math.random() < 0.7 * (wetDay === 1 ? 0.5 : 1) * (0.6 + q * 0.4)) {
        const { pr, i } = pick(dev);
        t = { ...t, activeProjects: t.activeProjects.map((x, j) => (j === i ? { ...x, remaining: x.remaining - 1 } : x)) };
        line.text = tx("Acumula kilómetros: el proyecto de {0} se adelanta un GP.", BIKE_LABELS[pr.area]);
        line.tone = "favorable";
      } else line.text = tx("Acumula kilómetros sin novedades para los proyectos.");
    } else if (job === "bases" && s.bases?.[r.id]) {
      halvesRun.forEach((w) => {
        s.bases[r.id].frenada.est = readBase(s.bases[r.id].frenada.est, s.bases[r.id].frenada.v, q, w);
        s.bases[r.id].curva.est = readBase(s.bases[r.id].curva.est, s.bases[r.id].curva.v, q, w);
      });
      s.setupDays[r.id] = (s.setupDays[r.id] || 0) + 0.25;
      const fb = s.bases[r.id].frenada.est.c, cb = s.bases[r.id].curva.est.c;
      const best = Math.max(fb, cb, 0);
      line.text = best === 0 ? tx("Prueba las dos bases y se queda con la equilibrada.") : fb >= cb ? tx("Prueba las dos bases: va más rápido con la moto preparada para frenar.") : tx("Prueba las dos bases: va más rápido con la moto de paso por curva.");
      line.tone = "favorable";
    } else if (job === "nextbike" && s.nextBike) {
      const nb = s.nextBike;
      let est = nb.est;
      halvesRun.forEach((w) => { est = readEstimate(est, nb.trueAvg, q, w); });
      const deltas = Object.entries(nb.deltas).map(([a, d]) => ({ a, d: d + (Math.random() * 2 - 1) * (1.4 - q) * 2.5 })).sort((x, y) => x.d - y.d);
      const worst = deltas[0], top = deltas[deltas.length - 1];
      const down = worst.d < -0.5;
      s.nextBike = { ...nb, est, hints: [...(nb.hints || []).slice(-5), { riderId: r.id, name: r.name, area: down ? worst.a : top.a, up: !down }] };
      line.text = tx("Prueba la moto nueva: «{0}».", down ? tx("le falta {0}", BIKE_LABELS[worst.a].toLowerCase()) : tx("va mejor de {0}", BIKE_LABELS[top.a].toLowerCase()));
      line.tone = down ? "neutral" : "favorable";
      if (p.role !== "probador") s.setupDays[r.id] = (s.setupDays[r.id] || 0) + 0.25;
    } else if (isItem) {
      const item = itemByKey(t, job, s);
      if (item?.obj?.est) {
        const spotChance = (0.35 + q * 0.4) * (wetDay === 1 ? 0.5 : 1);
        const tone = opinionTone(r, item.trueGain, item.obj.downsideAmount, item.area, q);
        t = updateItem(t, job, (obj) => {
          let est = obj.est;
          halvesRun.forEach((w) => { est = readEstimate(est, item.trueGain, q, w); });
          const seen = obj.est.downsideSeen || (!!obj.downsideArea && Math.random() < spotChance);
          const opinions = [...(obj.est.opinions || []).filter((o) => String(o.riderId) !== String(r.id)), { riderId: r.id, name: r.name, tone }];
          return { ...obj, est: { ...est, downsideSeen: seen, opinions } };
        });
        touched.add(job);
        line.text = pick(OPINION_TEXT[tone])(item.phrase);
        line.tone = tone;
        if (p.role !== "probador") s.setupDays[r.id] = (s.setupDays[r.id] || 0) + 0.25;
      }
    }
    if (crashText) { line.text = `${line.text} ${crashText}`.trim(); line.tone = "desfavorable"; }
    lines.push(line);
  });
  // Lo que se sabe ahora de cada pieza rodada hoy
  const itemNotes = [...touched].map((key) => {
    const it = itemByKey(t, key, s);
    if (!it) return null;
    return { key, label: it.label, range: timeRangeLabel(it.obj.est), downside: it.obj.est.downsideSeen && it.obj.downsideArea ? downsideLabel(it.obj) : null };
  }).filter(Boolean);
  s.lastDay = { index: s.dayIndex, wet: wetDay, choice, lines, itemNotes };
  s.history = [...(s.history || []), { index: s.dayIndex, choice, label: dayOptions(team, session).find((o) => o.key === choice)?.label || "" }];
  s.dayIndex += 1;
  // Para mañana se propone lo primero que aún no se ha hecho
  if (s.dayIndex < s.days) {
    const opts = dayOptions(t, s);
    const done = new Set(s.history.map((h) => h.choice));
    s.choice = (opts.find((o) => !done.has(o.key)) || opts.find((o) => o.key === choice) || opts[0])?.key ?? null;
  }
  return { session: s, team: t, notes };
}

/** Guarda en la sesión la mejor vuelta de cada piloto (tabla combinada). */
export function mergeBestTimes(best, results, crashedIds) {
  const out = { ...best };
  (results || []).forEach((r) => {
    if (!Number.isFinite(r.qualyTimeSeconds)) return;
    const crashedNow = crashedIds.has(String(r.id));
    const prev = out[r.id];
    if (crashedNow && prev) return;
    // Un poco de dispersión entre días: no todos buscan la vuelta rápida
    const time = Math.round((r.qualyTimeSeconds + Math.random() * 0.35) * 1000) / 1000;
    if (!prev || time < prev.time) out[r.id] = { id: r.id, time, name: r.name, teamName: r.teamName, teamColor: r.teamColor, teamId: r.testTeamId ?? r.teamId, number: r.number, photoId: r.photoId ?? r.id, crashed: crashedNow, tester: !!r.isTester };
  });
  return out;
}

/* ---------- Al acabar ---------- */

/** Se suman los días de la pretemporada (y la puesta a punto de
 * Valencia del año anterior). */
export function addToTally(tally, session) {
  const out = { ...(tally || {}), setup: { ...(tally?.setup || {}) }, racesim: { ...(tally?.racesim || {}) } };
  Object.entries(session.setupDays || {}).forEach(([id, v]) => { out.setup[id] = (out.setup[id] || 0) + v; });
  Object.entries(session.raceSimDays || {}).forEach(([id, v]) => { out.racesim[id] = (out.racesim[id] || 0) + v; });
  return out;
}

// Programa de referencia de la pretemporada (lo que hacen los rivales):
// unos 2 días de puesta a punto y 1 de simulación por piloto, de los 5
// de Sepang y Buriram (los días de comparar piezas también suman algo de
// puesta a punto)
const REF_SETUP_DAYS = 2;
const REF_RACESIM_DAYS = 1;
const PRESEASON_RACEDATA_GPS = 3;

/** Cierre de la pretemporada: confianza, datos de carrera y base de
 * puesta a punto de los titulares. bases = { riderId: "frenada" | "curva" | "equilibrada" }. */
export function applyPreseasonTally(team, tally, season, session = null, bases = {}) {
  const riders = (team.riders || []).map((r) => {
    const base = bikeConfidenceNow(r, team, { categoryKey: "motogp", seasonNumber: season, round: 0 });
    if (base == null) return r;
    const days = tally.setup[r.id] || 0;
    const newcomer = !!r.isNewTeamThisSeason;
    const delta = clamp((days - REF_SETUP_DAYS) * (newcomer ? 8 : 5), newcomer ? -12 : -8, newcomer ? 10 : 7);
    const ceiling = confidenceCeiling(r, team, "motogp");
    let next = withBikeConf(r, team, "motogp", season, Math.min(ceiling, base + delta));
    const sims = tally.racesim[r.id] || 0;
    const value = round1(clamp((sims - REF_RACESIM_DAYS) * 0.4, -0.4, 0.6));
    next = { ...next, testRaceData: value ? { value, untilRound: PRESEASON_RACEDATA_GPS, season } : null };
    const pickBase = bases[r.id] || "equilibrada";
    const v = pickBase === "equilibrada" ? 0 : session?.bases?.[r.id]?.[pickBase]?.v ?? 0;
    next = { ...next, setupBase: v ? { pick: pickBase, value: v, untilRound: SETUP_BASE_GPS, season } : null };
    return next;
  });
  return { ...team, riders };
}

/** Test en temporada: la puesta a punto se nota ya; la simulación, en
 * los dos GP siguientes. `round` = índice de la próxima carrera. */
export function applyInSeasonTest(team, session) {
  const riders = (team.riders || []).map((r) => {
    let next = r;
    const days = session.setupDays?.[r.id] || 0;
    if (days > 0) {
      const now = bikeConfidenceNow(r, team, { categoryKey: "motogp", seasonNumber: session.season, round: session.round });
      if (now != null) {
        const ceiling = confidenceCeiling(r, team, "motogp");
        next = withBikeConf(next, team, "motogp", session.season, now + Math.max(0, ceiling - now) * (1 - Math.pow(0.88, days * 2)));
      }
    }
    const sims = session.raceSimDays?.[r.id] || 0;
    if (sims > 0) next = { ...next, testRaceData: { value: round1(Math.min(0.45, sims * 0.4)), untilRound: session.round + 2, season: session.season } };
    return next;
  });
  return { ...team, riders };
}

/** Los rivales también ruedan en los test oficiales en temporada. */
export function aiOfficialTestEffects(teams, season, round) {
  return (teams || []).map((t) => {
    if (t.id === "player") return t;
    const riders = (t.riders || []).map((r) => {
      const now = bikeConfidenceNow(r, t, { categoryKey: "motogp", seasonNumber: season, round });
      if (now == null) return r;
      const ceiling = confidenceCeiling(r, t, "motogp");
      const next = withBikeConf(r, t, "motogp", season, now + Math.max(0, ceiling - now) * 0.12);
      return { ...next, testRaceData: { value: 0.2, untilRound: round + 2, season } };
    });
    return { ...t, riders };
  });
}

/* ---------- Valencia: la moto del año siguiente ---------- */

export function makeNextBikePreview(team, projected, preConcept) {
  const deltas = {};
  BIKE_AREA_KEYS.forEach((k) => { deltas[k] = round1((projected[k] ?? team.bike[k]) - team.bike[k]); });
  const trueAvg = round1(Object.values(deltas).reduce((a, b) => a + b, 0) / BIKE_AREA_KEYS.length);
  return { preConcept, deltas, trueAvg, est: makeEstimate(trueAvg, 3.5), hints: [] };
}

export const CONCEPT_FIX_COST = 450000;

/** Lo decidido en Valencia, para el invierno (rolloverBike lo aplica). */
export function setNextYearPlan(team, session, { concept = "equilibrio", focus = null, fixConcept = false } = {}) {
  const preConcept = session.nextBike?.preConcept ?? null;
  return { ...team, nextYearPlan: { season: session.season, concept, focus, fixConcept: !!fixConcept, preConcept } };
}

/* ---------- Test privados del probador ---------- */

export const TEST_TYRES_PER_DAY = 25;
const SUMMER_BREAK_ROUND = 11; // entre Sachsenring y Silverstone
const PRIVATE_TRACKS = ["Misano", "Mugello", "Jerez", "Valencia", "Portimão", "Aragón"];

export function testTyres(team, season) {
  const rules = concessionRulesFor(team, "motogp");
  const limit = rules?.tyres ?? 0;
  const used = team?.testTyres?.season === season ? team.testTyres.used : 0;
  return { limit, used, left: Math.max(0, limit - used) };
}

export function privateTestCost(scale = 1, days = 1) {
  return Math.round(90000 * scale * days);
}

/** Por qué no se puede hacer un test privado ahora (o null). */
export function privateTestBlock(team, { round, season, satellite }) {
  if (satellite) return tx("Los test privados los hace la fábrica con su probador.");
  if (!availableTestRider(team)) return team?.testRider ? tx("El probador no está disponible (lesionado o sustituyendo a un titular).") : tx("Necesitáis un piloto probador.");
  if (round <= 0) return tx("En pretemporada se rueda en los test oficiales.");
  if (round === SUMMER_BREAK_ROUND) return tx("Parón de verano: el reglamento no deja rodar.");
  if (team.privateTest?.season === season && team.privateTest.round === round) return tx("Ya habéis rodado esta semana.");
  if (testTyres(team, season).left < TEST_TYRES_PER_DAY) return tx("No quedan neumáticos de test esta temporada.");
  return null;
}

export function privateTestItems(team, season) {
  const fake = { eventId: "private", season, participants: [{ role: "probador" }] };
  return dayOptions(team, fake);
}

/**
 * Un test privado del probador (1 o 2 días). Marca en rango D: los
 * titulares también ruedan (con la pieza, o se hacen a la moto).
 */
export function runPrivateTest(team, itemKey, days, { round, season, scale = 1, roundsLeft = 22 }) {
  const rules = concessionRulesFor(team, "motogp");
  const participants = [{ rider: availableTestRider(team), role: "probador" }];
  if (rules?.raceRiderTests) (team.riders || []).filter((r) => !r.onLoan && !isOut(r)).forEach((rider) => participants.push({ rider, role: "titular" }));
  const track = pick(PRIVATE_TRACKS);
  let session = startTestSession(team, "private", { season, round, participants, days });
  session = { ...session, choice: itemKey };
  let t = team;
  const allLines = [];
  const notes = [];
  while (!sessionDone(session)) {
    const res = runTestDay({ ...session, choice: itemKey }, t, { roundsLeft });
    session = res.session; t = res.team; notes.push(...res.notes);
    allLines.push(...res.session.lastDay.lines.map((l) => ({ ...l, text: `${l.name}: ${l.text}` })), ...res.session.lastDay.itemNotes.map((n) => ({ text: `${n.label}: ${n.range}${n.downside ? ` · ${n.downside}` : ""}`, tone: "neutral" })));
    if (!availableTestRider(t)) break;
  }
  const daysDone = session.dayIndex;
  const prevTyres = testTyres(t, season).used;
  t = applyInSeasonTest(t, { ...session, raceSimDays: {} });
  t = { ...t, testTyres: { season, used: prevTyres + daysDone * TEST_TYRES_PER_DAY }, privateTest: { season, round, track, itemKey, lines: allLines.slice(-6) } };
  return { team: t, cost: privateTestCost(scale, daysDone), report: { track, lines: allLines, tyresUsed: daysDone * TEST_TYRES_PER_DAY }, notes };
}

/* ---------- Para enseñar: en tiempo por vuelta ---------- */

const secs = (points) => points * PACE_PER_AREA_POINT * SEC_PER_PACE;
const fmtS = (v) => (Math.abs(v) < 0.005 ? "0,00" : `${v > 0 ? "−" : "+"}${Math.abs(v).toFixed(2).replace(".", ",")}`);

/** «entre −0,05 y −0,18 s» (negativo = más rápido, como en un crono). */
export function timeRangeLabel(est) {
  const r = estimateRange(est);
  if (!r) return "";
  const lo = secs(r.lo), hi = secs(r.hi);
  if (r.lo === r.hi) return tx("{0} s por vuelta", fmtS(lo));
  return tx("entre {0} y {1} s por vuelta", fmtS(hi), fmtS(lo));
}

export function downsideLabel(obj) {
  return tx("pero pierde {0} s en {1}", fmtS(-secs(obj.downsideAmount)).replace("+", ""), BIKE_LABELS[obj.downsideArea].toLowerCase());
}

/** Base de puesta a punto en segundos («−0,10 s» = más rápido). */
export function baseTimeLabel(est) {
  if (!est) return "";
  const lo = (est.c - est.w) * SEC_PER_PACE, hi = (est.c + est.w) * SEC_PER_PACE;
  const f = (v) => (Math.abs(v) < 0.005 ? "0,00" : `${v > 0 ? "−" : "+"}${Math.abs(v).toFixed(2).replace(".", ",")}`);
  return tx("entre {0} y {1} s", f(hi), f(lo));
}

/** Para la tabla del test: los que ruedan de cada equipo, probadores incluidos. */
export function testEntryTeams(teams, eventId) {
  const out = [];
  (teams || []).forEach((t) => {
    const parts = testParticipants(t, eventId);
    const titulares = parts.filter((p) => p.role === "titular").map((p) => p.rider);
    if (titulares.length) out.push({ ...t, riders: titulares, substitutes: {} });
    const tester = parts.find((p) => p.role === "probador")?.rider;
    if (tester) out.push({ ...t, id: `${t.id}--tester`, riders: [{ ...tester, isTester: true, testTeamId: t.id }], substitutes: {} });
  });
  return out;
}
