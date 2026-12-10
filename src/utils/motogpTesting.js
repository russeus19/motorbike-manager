import { tx } from "../i18n/index.js";
import { BIKE_AREA_KEYS, BIKE_LABELS } from "../data/bikeAreas.js";
import { CIRCUIT_PROFILES } from "../data/circuits.js";
import { applyPrototype, availableTestRider, benchWidth, devProfileOf, ensureRD, estimateRange, makeEstimate, partFeelDelta, riderFeedbackQuality, testRiderQuality } from "./bikeDevelopment.js";
import { bikeConfidenceNow, confidenceCeiling, ridingStyle, withBikeConf } from "./bikeConfidence.js";
import { concessionRulesFor } from "./motogpConcessions.js";
import { realCareerOf } from "../data/realCareers.js";
import { rollInjury } from "./raceSimulation.js";
import { clamp, pick, randInt } from "./random.js";

/* ======================================================================
   TEST DE MOTOGP: EL BOX
   ======================================================================
   Calendario real de 2026 (motogp.com, enero de 2026):
     - Shakedown de Sepang (3 días): probadores, novatos y marcas en rango
       D. Se filtra lo que ha traído la fábrica y se decide qué viaja a
       Sepang (como mucho 2 piezas nuevas).
     - Test de Sepang (3 días): se comparan las piezas nuevas y al acabar
       se homologan aerodinámica y motor y se deciden los prototipos.
     - Test de Buriram (2 días), en el circuito de la primera carrera: se
       busca la puesta a punto con la que empezar la temporada.
     - En temporada: un día tras el GP de España (Jerez) y el de Cataluña
       (Barcelona); lunes no oficiales tras Brno y Austria (solo
       probadores, o titulares de una marca en rango D).
     - Valencia, tras la última carrera: la moto del año siguiente.
   Fuera de esos días solo rueda el probador (test privados), con los
   neumáticos de test que dé el rango de concesiones (A 170, B 190, C 220,
   D 260) y nunca en el parón de verano.

   Cada día tiene dos tandas (mañana y tarde). En cada una se monta la moto
   de cada piloto pieza a pieza (versión actual o nueva de motor, carenado,
   chasis, frenos y electrónica), con su mapa de electrónica, su base de
   suspensión y el neumático, y se elige tanda corta (buscar tiempo) o
   larga (ritmo de carrera). Cada vuelta sale de:
     - lo que da de verdad cada pieza montada (oculto);
     - el equilibrio de la moto: cada pieza nueva la desplaza hacia la
       frenada o hacia el paso por curva (oculto), la suspensión lo
       corrige, y lo que pide cada piloto en ese circuito depende de su
       estilo. Una pieza buena con la suspensión de antes puede ir peor;
     - el mapa de electrónica frente al estilo del piloto;
     - el neumático (blando, medio, duro: agarre y caída), la gasolina en
       las tandas largas, la pista que mejora con las tandas, la confianza
       del piloto y un poco de azar (y algún error).
   Al volver, el piloto dice qué nota. Lo que se elige al final es lo que
   corre: piezas homologadas y, para los primeros GP, la base de
   suspensión y el mapa de cada piloto (frente a una puesta a punto normal,
   que es lo que llevan los rivales: la IA no tiene box). */

export const MOTOGP_TESTS = {
  shakedown: { circuit: 18, days: 3, who: "shakedown", phase: "pre", next: "sepang", rain: 0.22 },
  sepang: { circuit: 18, days: 3, who: "all", phase: "pre", next: "buriram", rain: 0.22 },
  buriram: { circuit: 0, days: 2, who: "all", phase: "pre", next: null, rain: 0.1 },
  jerez: { circuit: 3, days: 1, who: "all", phase: "in", afterRound: 3, rain: 0.08 },
  barcelona: { circuit: 5, days: 1, who: "all", phase: "in", afterRound: 5, rain: 0.1 },
  brno: { circuit: 8, days: 1, who: "tester", phase: "in", afterRound: 8, rain: 0.18, unofficial: true },
  austria: { circuit: 14, days: 1, who: "tester", phase: "in", afterRound: 14, rain: 0.22, unofficial: true },
  valencia: { circuit: 21, days: 1, who: "all", phase: "post", afterRound: 21, rain: 0.12 },
  private: { circuit: 13, days: 1, who: "tester", phase: "in", rain: 0.12, unofficial: true },
};

export const RUNS_PER_DAY = 2;
export const SHORTLIST_MAX = 2;
// Ritmo del juego ↔ segundos por vuelta: un punto de un área de la moto
// son unas 3-4 centésimas
export const SEC_PER_PACE = 0.5;
const SEC_PER_AREA_POINT = 0.035;
export const SHORT_LAPS = 4;
export const LONG_LAPS = 10;

export const SLOTS = ["motor", "aero", "chasis", "freno", "electronica"];
const SLOT_BAL_WEIGHT = { motor: 0.5, aero: 1, chasis: 1, freno: 0.6, electronica: 0.3, moto: 1 };
export const MAPS = ["suave", "normal", "agresivo"];
export const SUSPS = ["frenada", "equilibrada", "curva"];
export const TYRES = ["blando", "medio", "duro"];
const SUSP_SHIFT = { frenada: 0.5, equilibrada: 0, curva: -0.5 };
const TYRE = {
  blando: { grip: -0.3, from: 2, deg: 0.1 },
  medio: { grip: -0.12, from: 4, deg: 0.05 },
  duro: { grip: 0, from: 7, deg: 0.025 },
};
const MAP_DEG = { suave: 0.8, normal: 1, agresivo: 1.3 };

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
    shakedown: tx("Rueda el probador (y los novatos): primera criba de lo que ha traído la fábrica. Si son más de {0} piezas nuevas, al acabar elegís cuáles viajan a Sepang.", SHORTLIST_MAX),
    sepang: tx("Montad la moto pieza a pieza y comparad. Al acabar se homologan el motor y el carenado, y se deciden los prototipos."),
    buriram: tx("Circuito de la primera carrera: buscad la suspensión y el mapa de cada piloto. Con lo que elijáis empieza la temporada."),
    jerez: tx("Un día para probar lo que ha llegado y afinar la moto para los dos GP siguientes."),
    barcelona: tx("Un día para probar lo que ha llegado y afinar la moto para los dos GP siguientes."),
    brno: tx("Solo rueda el probador: un día para probar lo que ha llegado."),
    austria: tx("Solo rueda el probador: un día para probar lo que ha llegado."),
    valencia: tx("Primer contacto con la moto de {0}: comparadla con la actual. Al acabar decidís hacia dónde llevarla.", nextYear),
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

/** La versión nueva que lleva la marca a la pretemporada. */
export function makeSpec(team, season, area) {
  const { factory } = ensureRD(team);
  const gain = randInt(1, 3) + (factory.level >= 75 ? 1 : 0);
  const hasDown = Math.random() < 0.6;
  const downsideArea = hasDown ? pick(SPEC_DOWNSIDES[area]) : null;
  const downsideAmount = hasDown ? randInt(1, 2) + (gain >= 4 ? 1 : 0) : 0;
  return { season, homologated: null, b: { area, gain, downsideArea, downsideAmount, est: makeEstimate(gain, benchWidth(team)), bal: randomBalance(area) } };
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

export function specOpen(team, season, area) {
  const spec = team?.[SPEC_FIELD[area]];
  return !!spec && spec.season === season && !spec.homologated;
}
export const engineOpen = (team, season) => specOpen(team, season, "motor");

/* ---------- Las piezas ---------- */

/** Hacia dónde desplaza el equilibrio una pieza nueva (+ frenada, − curva). */
function randomBalance(area) {
  const scale = area === "aero" || area === "chasis" ? 0.55 : 0.35;
  return Math.round((Math.random() * 2 - 1) * scale * 100) / 100;
}

/** Las piezas nuevas que aún no tienen su equilibrio oculto lo reciben. */
export function withHiddenBalance(team) {
  const fix = (p) => (Number.isFinite(p.bal) ? p : { ...p, bal: randomBalance(p.area) });
  const specFix = (spec) => (spec?.b && !Number.isFinite(spec.b.bal) ? { ...spec, b: { ...spec.b, bal: randomBalance(spec.b.area || "motor") } } : spec);
  return {
    ...team,
    pendingPackages: (team.pendingPackages || []).map(fix),
    pendingPrototypes: (team.pendingPrototypes || []).map(fix),
    ...(team.engineSpec ? { engineSpec: specFix(team.engineSpec) } : {}),
    ...(team.aeroSpec ? { aeroSpec: specFix(team.aeroSpec) } : {}),
  };
}

/** Todas las piezas con horquilla: [{ key, kind, area, label, short, phrase, obj, trueGain }]. */
export function testableItems(team, session) {
  const valencia = session?.eventId === "valencia";
  const out = [];
  if (!valencia) {
    (team.pendingPackages || []).filter((p) => p.est).forEach((p) => out.push({ key: `pkg:${p.id}`, kind: "pkg", area: p.area, label: tx("Paquete de {0}", BIKE_LABELS[p.area]), short: tx("Paquete"), phrase: tx("el paquete de {0}", BIKE_LABELS[p.area].toLowerCase()), obj: p, trueGain: p.gain }));
    if (specOpen(team, session?.season, "aero")) out.push({ key: "aero", kind: "aero", area: "aero", label: tx("Carenado nuevo"), short: tx("Nuevo"), phrase: tx("el carenado nuevo"), obj: team.aeroSpec.b, trueGain: team.aeroSpec.b.gain });
    if (specOpen(team, session?.season, "motor")) out.push({ key: "engine", kind: "engine", area: "motor", label: tx("Motor nuevo"), short: tx("Nuevo"), phrase: tx("el motor nuevo"), obj: team.engineSpec.b, trueGain: team.engineSpec.b.gain });
  }
  (team.pendingPrototypes || []).filter((p) => p.est).forEach((p) => out.push({ key: `proto:${p.id}`, kind: "proto", area: p.area, label: tx("Prototipo de {0}", BIKE_LABELS[p.area]), short: tx("Prototipo"), phrase: tx("el prototipo de {0}", BIKE_LABELS[p.area].toLowerCase()), obj: p, trueGain: p.trueGain }));
  return out;
}

export function itemByKey(team, key, session = null) {
  return testableItems(team, session || { season: team?.engineSpec?.season ?? team?.aeroSpec?.season }).find((i) => i.key === key) || null;
}

export const SLOT_LABEL = { motor: () => tx("Motor"), aero: () => tx("Carenado"), chasis: () => tx("Chasis"), freno: () => tx("Frenos"), electronica: () => tx("Electrónica"), moto: () => tx("Moto") };

/** Las piezas que se pueden montar en este test, por hueco:
 * [{ slot, versions: [{ key: "base" | itemKey, label }] }]. */
export function boxSlots(team, session) {
  let items = testableItems(team, session);
  if (session.eventId === "sepang" && session.shortlist) items = items.filter((i) => session.shortlist.includes(i.key) || i.kind === "proto");
  const out = [];
  if (session.eventId === "valencia" && session.nextBike) out.push({ slot: "moto", versions: [{ key: "base", label: tx("Actual") }, { key: "nextbike", label: tx("La nueva") }] });
  SLOTS.forEach((slot) => {
    const here = items.filter((i) => i.area === slot);
    if (!here.length) return;
    const count = {};
    out.push({ slot, versions: [{ key: "base", label: tx("Actual") }, ...here.map((i) => {
      count[i.short] = (count[i.short] || 0) + 1;
      const n = here.filter((x) => x.short === i.short).length > 1 ? ` ${count[i.short]}` : "";
      return { key: i.key, label: `${i.short}${n}` };
    })] });
  });
  return out;
}

export const defaultConfig = () => ({ motor: "base", aero: "base", chasis: "base", freno: "base", electronica: "base", moto: "base", map: "normal", susp: "equilibrada", tyre: "medio", run: "corta" });

/** La configuración que define el tiempo (sin neumático ni tipo de tanda). */
export function configKey(cfg) {
  return ["moto", ...SLOTS].map((s) => cfg[s] || "base").join("|") + `|${cfg.map}|${cfg.susp}`;
}

/* ---------- Sesión ---------- */

const round1 = (v) => Math.round(v * 10) / 10;
const round2 = (v) => Math.round(v * 100) / 100;
const round3 = (v) => Math.round(v * 1000) / 1000;

function circuitBraking(circuitIndex) {
  const t = CIRCUIT_PROFILES[circuitIndex]?.tech;
  if (!t) return 0;
  return clamp(((t.freno + t.motor) - (t.chasis + t.aero)) / 2 / 30, -1, 1);
}

/** Lo que pide cada piloto en un circuito: equilibrio ideal y mapa. */
function riderNeeds(rider, circuitIndexes) {
  const s = ridingStyle(rider);
  const b = circuitIndexes.reduce((sum, i) => sum + circuitBraking(i), 0) / Math.max(1, circuitIndexes.length);
  const lowGrip = circuitIndexes.some((i) => CIRCUIT_PROFILES[i]?.tags?.includes("Poco agarre"));
  return {
    ideal: round2(clamp(0.3 * (s / 2.5) + 0.6 * b + (Math.random() * 2 - 1) * 0.08, -0.9, 0.9)),
    map: s > 0.7 && !lowGrip ? "agresivo" : s < -0.7 || lowGrip ? "suave" : "normal",
  };
}

export function startTestSession(team, eventId, { season, round, satellite = false, participants, nextBike = null, tally = null, days = null, refTimes = {} }) {
  const ev = MOTOGP_TESTS[eventId];
  const n = days || ev.days;
  const runs = n * RUNS_PER_DAY;
  // El tiempo de cada tanda (las tardes, más lluvia)
  const weather = Array.from({ length: runs }, (_, i) => (Math.random() < ev.rain * (i % 2 ? 1.3 : 0.7) ? 1 : 0));
  const needs = {};
  participants.forEach(({ rider }) => { needs[rider.id] = riderNeeds(rider, [ev.circuit]); });
  const session = {
    eventId, season, round, days: n, runs, runIndex: 0, weather, satellite, nextBike,
    participants: participants.map((p) => ({ id: p.rider.id, role: p.role, rider: p.role === "fichaje" ? p.rider : null })),
    shortlist: eventId === "sepang" ? tally?.shortlist ?? null : null,
    configs: {}, results: {}, confGain: {}, laps: {}, best: {}, crashes: [], lastRun: null,
    needs, refTimes, tally: tally || { setup: {}, racesim: {} },
  };
  // Juegos de neumáticos por piloto para todo el test
  const alloc = { blando: n, medio: n + 1, duro: n };
  session.tyres = {};
  participants.forEach(({ rider }) => { session.configs[rider.id] = defaultConfig(); session.results[rider.id] = []; session.tyres[rider.id] = { ...alloc }; });
  return session;
}

/** Los pilotos de la sesión con su objeto actual (el del equipo). */
export function sessionRiders(session, team) {
  const pool = [...(team.riders || []), ...(team.testRider ? [team.testRider] : [])];
  return session.participants.map((p) => ({ ...p, rider: p.rider || pool.find((r) => String(r.id) === String(p.id)) || null })).filter((p) => p.rider);
}

export function sessionDone(session) {
  return session.runIndex >= session.runs;
}

export function runLabel(i) {
  return { day: Math.floor(i / RUNS_PER_DAY) + 1, half: i % RUNS_PER_DAY === 0 ? tx("mañana") : tx("tarde") };
}

/* ---------- Una tanda ---------- */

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

const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) / 1.22; };

/** Lo que pasa con una configuración (en segundos por vuelta, + = más lento). */
function configEffects(team, session, cfg, needs) {
  let parts = 0;
  let bal = SUSP_SHIFT[cfg.susp] || 0;
  const mounted = [];
  if (session.eventId === "valencia" && cfg.moto === "nextbike" && session.nextBike) {
    parts -= session.nextBike.trueAvg * 5 * SEC_PER_AREA_POINT;
    bal += (session.nextBike.bal || 0) * SLOT_BAL_WEIGHT.moto;
  }
  SLOTS.forEach((slot) => {
    const key = cfg[slot];
    if (!key || key === "base") return;
    const it = itemByKey(team, key, session);
    if (!it) return;
    mounted.push(it);
    parts -= (it.trueGain - (it.obj.downsideAmount || 0)) * SEC_PER_AREA_POINT;
    bal += (it.obj.bal || 0) * SLOT_BAL_WEIGHT[slot];
  });
  const balDiff = bal - needs.ideal;
  const balPen = Math.min(0.8, 0.8 * balDiff * balDiff);
  const steps = Math.abs(MAPS.indexOf(cfg.map) - MAPS.indexOf(needs.map));
  const mapEff = steps === 0 ? -0.06 : steps === 1 ? 0.06 : 0.18;
  return { parts, balDiff, balPen, mapEff, mounted };
}

function riderComment(p, fx, cfg, laps, q) {
  // Lo que más pesa, y a veces el piloto se equivoca de diagnóstico
  const issues = [];
  if (Math.abs(fx.balDiff) > 0.3) issues.push({ w: fx.balPen, text: fx.balDiff > 0 ? tx("La moto no gira: en el paso por curva se me va de delante.") : tx("No consigo parar la moto: en las frenadas se mueve demasiado."), tone: "desfavorable", diag: { bal: fx.balDiff > 0 ? 1 : -1 } });
  if (fx.mapEff >= 0.03) {
    const wantsMore = MAPS.indexOf(cfg.map) < MAPS.indexOf(p.needsMap);
    issues.push({ w: fx.mapEff, text: wantsMore ? tx("Me falta empuje a la salida de las curvas.") : tx("Patina demasiado al abrir gas."), tone: "neutral", diag: { map: wantsMore ? 1 : -1 } });
  }
  if (cfg.run === "larga" && laps.length >= 8) {
    const drop = laps[laps.length - 1].t - Math.min(...laps.slice(1, 4).map((l) => l.t));
    if (drop > 0.55) issues.push({ w: drop * 0.4, text: tx("El neumático cae mucho al final de la tanda."), tone: "neutral" });
  }
  issues.sort((a, b) => b.w - a.w);
  let top = issues[0];
  if (top && Math.random() < (1 - q) * 0.35) {
    // Diagnóstico equivocado: dice lo contrario del equilibrio
    if (Math.abs(fx.balDiff) > 0.3) top = { ...top, text: fx.balDiff > 0 ? tx("No consigo parar la moto: en las frenadas se mueve demasiado.") : tx("La moto no gira: en el paso por curva se me va de delante."), diag: { bal: fx.balDiff > 0 ? -1 : 1 } };
  }
  if (!top) return { text: fx.mounted.length ? tx("La moto va bien así: poco que tocar.") : tx("Buenas sensaciones: la moto va bien."), tone: "favorable", diag: { ok: true } };
  return top;
}

const OPINION_TEXT = {
  favorable: (x) => tx("Con {0} va mejor, lo nota.", x),
  neutral: (x) => tx("Con {0} no nota gran diferencia.", x),
  desfavorable: (x) => tx("No se fía de {0}.", x),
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

/** Qué hace una pieza con el equilibrio, según lo visto en pista. */
export function balanceHint(obj) {
  if (!obj?.balEst || !obj.balEst.n) return null;
  if (obj.balEst.c > 0.15) return tx("La hace más de frenada");
  if (obj.balEst.c < -0.15) return tx("La hace más de paso por curva");
  return tx("Apenas cambia el equilibrio");
}

/**
 * Rueda la tanda actual: cada piloto con su configuración. Devuelve
 * { session, team, notes }; session.lastRun.byRider tiene las vueltas.
 * refTimes: la vuelta de referencia de cada piloto con la moto actual en
 * este circuito (de la simulación de clasificación).
 */
export function runBoxRun(session, team, { roundsLeft = 22, refTimes = null } = {}) {
  const wet = !!session.weather[session.runIndex];
  const ev = MOTOGP_TESTS[session.eventId];
  const circuit = CIRCUIT_PROFILES[ev?.circuit ?? 13];
  let t = team;
  const s = { ...session, results: { ...session.results }, confGain: { ...session.confGain }, laps: { ...session.laps }, crashes: [...session.crashes] };
  const refs = { ...(session.refTimes || {}), ...(refTimes || {}) };
  const notes = [];
  const byRider = {};
  const evo = -0.05 * s.runIndex - (s.runIndex === 0 ? 0 : 0.08); // la pista se va limpiando
  sessionRiders(s, t).forEach((p) => {
    const r = p.rider;
    const cfg = { ...defaultConfig(), ...(s.configs[r.id] || {}) };
    const needs = s.needs?.[r.id] || riderNeeds(r, [ev?.circuit ?? 13]);
    const fx = configEffects(t, s, cfg, needs);
    const q = readingQuality(p, t);
    const confBase = p.role === "titular" ? bikeConfidenceNow(r, t, { categoryKey: "motogp", seasonNumber: s.season, round: s.round }) ?? 85 : 85;
    const conf = Math.min(100, confBase + (s.confGain[r.id] || 0));
    const nLaps = cfg.run === "larga" ? LONG_LAPS : SHORT_LAPS;
    const ref = Number.isFinite(refs[r.id]) ? refs[r.id] : 120;
    const crashChance = 0.018 + (wet ? 0.035 : 0) + (cfg.map === "agresivo" ? 0.012 : 0) + (cfg.tyre === "blando" ? 0.008 : 0) + (Math.abs(fx.balDiff) > 0.6 ? 0.03 : 0) + (conf < 60 ? 0.02 : 0);
    const crashLap = Math.random() < crashChance ? randInt(1, nLaps) : null;
    // Juegos de neumáticos: la corta gasta uno; la larga, dos (en mojado,
    // los de lluvia, que no cuentan)
    const need = cfg.run === "larga" ? 2 : 1;
    if (!wet && s.tyres?.[r.id]) {
      const left = s.tyres[r.id];
      if ((left[cfg.tyre] ?? 0) < need) cfg.tyre = TYRES.slice().sort((a, b) => (left[b] ?? 0) - (left[a] ?? 0))[0];
      if ((left[cfg.tyre] ?? 0) < need) cfg.run = "corta";
      s.tyres = { ...s.tyres, [r.id]: { ...left, [cfg.tyre]: Math.max(0, (left[cfg.tyre] ?? 0) - (cfg.run === "larga" ? 2 : 1)) } };
    }
    const tyre = TYRE[cfg.tyre] || TYRE.medio;
    const laps = [];
    for (let l = 1; l <= nLaps; l++) {
      if (crashLap && l === crashLap) break;
      const deg = Math.max(0, l - tyre.from) * tyre.deg * (MAP_DEG[cfg.map] || 1);
      const fuel = cfg.run === "larga" ? 0.25 - 0.025 * l : 0;
      const err = Math.random() < 0.06;
      const time = ref + fx.parts + fx.balPen + fx.mapEff + (85 - conf) * 0.012 + evo + tyre.grip + deg + fuel + gauss() * (wet ? 0.18 : 0.06) + (err ? 0.4 + Math.random() * 0.6 : 0) + (wet ? 5.5 : 0);
      // Lo que los ingenieros saben quitar: pista, neumático y gasolina
      const known = evo + (tyre.grip - TYRE.medio.grip) + deg + fuel + (wet ? 5.5 : 0);
      laps.push({ t: Math.round(time * 1000) / 1000, err, corr: Math.round((time - known) * 1000) / 1000 });
    }
    const run = { runIndex: s.runIndex, cfg, key: configKey(cfg), laps, wet, crashed: !!crashLap, comment: "", tone: "neutral", parts: [], diag: {} };
    s.laps[r.id] = (s.laps[r.id] || 0) + laps.length;
    s.confGain[r.id] = (s.confGain[r.id] || 0) + laps.length * 0.25 * Math.max(0, (confidenceCeiling(r, t, "motogp") - conf) / 30);
    if (crashLap) {
      s.crashes.push({ riderId: r.id, run: s.runIndex });
      const inj = p.role === "fichaje" ? null : rollInjury(r, circuit, wet, roundsLeft);
      if (inj) {
        const injury = { ...inj, deferSubstituteDecision: true };
        t = p.role === "probador" ? { ...t, testRider: { ...t.testRider, injury } } : { ...t, riders: t.riders.map((x) => (x.id === r.id ? { ...x, injury } : x)) };
        run.comment = tx("Caída en la vuelta {0}: se diagnostica {1} (lesión {2}).", crashLap, inj.name.toLowerCase(), inj.severityLabel);
        notes.push({ type: "injury", riderId: r.id, text: tx("{0} se cae en el {1} y se diagnostica {2} (lesión {3}).", r.name, testName(s.eventId), inj.name.toLowerCase(), inj.severityLabel) });
      } else run.comment = tx("Caída en la vuelta {0}: sale ileso, pero la tanda se acaba.", crashLap);
      run.tone = "desfavorable";
    } else {
      const c = riderComment({ ...p, needsMap: needs.map }, fx, cfg, laps, q);
      run.comment = c.text;
      run.tone = c.tone;
      run.diag = c.diag || {};
    }
    // Lo que aprenden los ingenieros de cada pieza nueva montada
    if (laps.length >= 2) {
      fx.mounted.forEach((it) => {
        const tone = (() => {
          const feel = partFeelDelta(r, it.area, it.trueGain);
          const net = it.trueGain - (it.obj.downsideAmount || 0) + feel * 0.4 + (Math.random() * 2 - 1) * (1.2 - q) * 3;
          return net >= 2 ? "favorable" : net <= -0.5 ? "desfavorable" : "neutral";
        })();
        t = updateItem(t, it.key, (obj) => {
          let est = readEstimate(obj.est, it.trueGain, q, wet);
          if (cfg.run === "larga" && laps.length >= 8) est = readEstimate(est, it.trueGain, q, wet);
          const seen = obj.est.downsideSeen || (!!obj.downsideArea && Math.random() < (0.3 + q * 0.4) * (wet ? 0.5 : 1));
          const opinions = [...(obj.est.opinions || []).filter((o) => String(o.riderId) !== String(r.id)), { riderId: r.id, name: r.name, tone }];
          const obs = (obj.bal || 0) + (Math.random() * 2 - 1) * 0.3 * (1.2 - q);
          const prev = obj.balEst || { c: 0, n: 0 };
          const balEst = { c: round2((prev.c * prev.n + obs) / (prev.n + 1)), n: prev.n + 1 };
          return { ...obj, est: { ...est, downsideSeen: seen, opinions }, balEst };
        });
        run.parts.push({ key: it.key, label: it.label, text: OPINION_TEXT[tone](it.phrase), tone });
      });
      if (cfg.moto === "nextbike" && s.nextBike) {
        let est = readEstimate(s.nextBike.est, s.nextBike.trueAvg, q, wet);
        const deltas = Object.entries(s.nextBike.deltas).map(([a, d]) => ({ a, d: d + (Math.random() * 2 - 1) * (1.4 - q) * 2.5 })).sort((x, y) => x.d - y.d);
        const worst = deltas[0], top = deltas[deltas.length - 1];
        const down = worst.d < -0.5;
        s.nextBike = { ...s.nextBike, est, hints: [...(s.nextBike.hints || []).slice(-5), { riderId: r.id, name: r.name, area: down ? worst.a : top.a, up: !down }] };
        run.parts.push({ key: "nextbike", label: tx("Moto nueva"), text: down ? tx("A la moto nueva le falta {0}.", BIKE_LABELS[worst.a].toLowerCase()) : tx("La moto nueva va mejor de {0}.", BIKE_LABELS[top.a].toLowerCase()), tone: down ? "neutral" : "favorable" });
      }
    }
    const clean = laps.filter((l) => !l.err);
    run.best = laps.length ? Math.min(...laps.map((l) => l.t)) : null;
    // Tiempo corregido: la media de sus vueltas limpias, sin pista, neumático ni gasolina
    run.corr = clean.length ? round3(clean.reduce((a, l) => a + l.corr, 0) / clean.length) : null;
    run.avg = cfg.run === "larga" && clean.length >= 6 ? round2(clean.slice(1).reduce((a, l) => a + l.t, 0) / (clean.length - 1)) : null;
    s.results[r.id] = [...(s.results[r.id] || []), run];
    byRider[r.id] = run;
  });
  s.lastRun = { index: s.runIndex, wet, byRider, id: `${s.eventId}-${s.season}-${s.runIndex}` };
  s.runIndex += 1;
  return { session: s, team: t, notes };
}

/**
 * Lo que proponen los ingenieros para la próxima tanda de un piloto:
 * parten de la mejor configuración hasta ahora (tiempo corregido),
 * corrigen lo que dijo el piloto en la última salida y, si queda alguna
 * pieza por conocer, la montan. Devuelve { cfg, reason }.
 */
export function proposeConfig(session, team, riderId) {
  const p = session.participants.find((x) => String(x.id) === String(riderId));
  if (!p) return null;
  const slots = boxSlots(team, session);
  const runs = (session.results?.[riderId] || []);
  const last = runs[runs.length - 1];
  const best = configTable(session, riderId).find((g) => g.corr != null);
  const cfg = { ...defaultConfig(), ...(best?.cfg || session.configs?.[riderId] || {}) };
  const reasons = [];
  // Lo que este piloto aún no ha probado él mismo (el probador, lo que
  // menos datos tiene en general)
  const ownRuns = (slot, key) => runs.filter((r) => !r.wet && r.cfg?.[slot] === key).length;
  const items = slots.flatMap((sl) => sl.versions.filter((v) => v.key !== "base").map((v) => ({ slot: sl.slot, key: v.key, label: v.label, n: p.role === "probador" ? (sl.slot === "moto" ? session.nextBike?.est?.n || 0 : itemByKey(team, v.key, session)?.obj?.est?.n || 0) : ownRuns(sl.slot, v.key) })));
  const fresh = items.filter((i) => i.n < (p.role === "probador" ? 4 : 1)).sort((a, b) => a.n - b.n)[0];
  if (fresh) {
    cfg[fresh.slot] = fresh.key;
    reasons.push(tx("probar {0} ({1})", `${SLOT_LABEL[fresh.slot]().toLowerCase()} ${fresh.label.toLowerCase()}`, fresh.n ? tx("solo {0} tandas", fresh.n) : tx("sin rodar")));
  } else if (best) reasons.push(tx("la mejor configuración hasta ahora"));
  const d = last?.diag || {};
  if (last && !last.wet && last.cfg && d.bal) {
    const i = SUSPS.indexOf(last.cfg.susp) + (d.bal > 0 ? 1 : -1);
    if (i >= 0 && i < SUSPS.length) { cfg.susp = SUSPS[i]; reasons.push(d.bal > 0 ? tx("más paso por curva: decía que no gira") : tx("más apoyo en frenada: decía que no para")); }
  }
  if (last && !last.wet && last.cfg && d.map) {
    const i = MAPS.indexOf(last.cfg.map) + d.map;
    if (i >= 0 && i < MAPS.length) { cfg.map = MAPS[i]; reasons.push(d.map > 0 ? tx("mapa más agresivo") : tx("mapa más suave")); }
  }
  // Tandas largas: las que hacen los rivales en la pretemporada
  const longs = (session.tally?.racesim?.[riderId] || 0) * 2 + runs.filter((r) => r.cfg.run === "larga" && !r.wet && r.laps.length >= 8).length;
  const left = session.tyres?.[riderId] || {};
  const afternoon = session.runIndex % 2 === 1;
  const wantLong = p.role === "titular" && MOTOGP_TESTS[session.eventId]?.phase === "pre" && session.eventId !== "shakedown" && longs < 2 && afternoon;
  cfg.run = wantLong ? "larga" : "corta";
  if (wantLong) reasons.push(tx("tanda larga para el ritmo de carrera"));
  const need = cfg.run === "larga" ? 2 : 1;
  cfg.tyre = (left.medio ?? 9) >= need ? "medio" : (left.duro ?? 9) >= need ? "duro" : "blando";
  return { cfg, reason: reasons.join(" · ") };
}

/** Rueda el test entero siguiendo las propuestas de los ingenieros
 * (el shakedown cuando no hay nada que decidir). */
export function runWholeTest(session, team, opts = {}) {
  let s = session, t = team;
  const notes = [];
  while (!sessionDone(s)) {
    const configs = {};
    s.participants.forEach((p) => { const pr = proposeConfig(s, t, p.id); if (pr) configs[p.id] = pr.cfg; });
    const res = runBoxRun({ ...s, configs }, t, opts);
    s = res.session; t = res.team; notes.push(...res.notes);
  }
  return { session: s, team: t, notes };
}

/** Lo probado por un piloto, agrupado por configuración (sin contar el
 * neumático ni el tipo de tanda): mejor vuelta y ritmo de tanda larga. */
export function configTable(session, riderId) {
  const groups = new Map();
  (session.results?.[riderId] || []).forEach((run) => {
    const g = groups.get(run.key) || { key: run.key, cfg: run.cfg, runs: 0, best: null, avg: null, wetOnly: true, corrSum: 0, corrN: 0 };
    g.runs += 1;
    if (!run.wet) g.wetOnly = false;
    if (Number.isFinite(run.corr) && !run.wet) { g.corrSum += run.corr; g.corrN += 1; g.corr = round3(g.corrSum / g.corrN); }
    if (Number.isFinite(run.best) && !run.wet && (g.best == null || run.best < g.best)) { g.best = run.best; g.bestTyre = run.cfg.tyre; }
    if (Number.isFinite(run.avg) && !run.wet && (g.avg == null || run.avg < g.avg)) g.avg = run.avg;
    groups.set(run.key, g);
  });
  return [...groups.values()].sort((a, b) => (a.corr ?? 999) - (b.corr ?? 999));
}

/** Guarda en la sesión la mejor vuelta de cada piloto (tabla combinada). */
export function mergeBestTimes(best, results, crashedIds, override = {}, extra = 0) {
  const out = { ...best };
  (results || []).forEach((r) => {
    const mine = (r.testTeamId ?? r.teamId) === "player";
    const own = mine ? override[r.id] : null;
    // (los vuestros, con la vuelta de verdad del box; si no la hay, nada)
    const base = mine ? own : Number.isFinite(r.qualyTimeSeconds) ? r.qualyTimeSeconds + extra + Math.random() * 0.3 : null;
    if (!Number.isFinite(base)) return;
    const crashedNow = crashedIds.has(String(r.id));
    const prev = out[r.id];
    const time = Math.round(base * 1000) / 1000;
    if (!prev || time < prev.time) out[r.id] = { id: r.id, time, name: r.name, teamName: r.teamName, teamColor: r.teamColor, teamId: r.testTeamId ?? r.teamId, number: r.number, photoId: r.photoId ?? r.id, crashed: crashedNow, tester: !!r.isTester };
    else if (crashedNow) out[r.id] = { ...prev, crashed: true };
  });
  return out;
}

/* ---------- Al acabar ---------- */

/** Se suman las tandas de la pretemporada (y Valencia del año anterior). */
export function addToTally(tally, session) {
  const out = { ...(tally || {}), setup: { ...(tally?.setup || {}) }, racesim: { ...(tally?.racesim || {}) } };
  Object.entries(session.results || {}).forEach(([id, runs]) => {
    runs.forEach((run) => {
      // Cada tanda es media jornada (las vueltas que se enseñan son las
      // cronometradas de esa salida): cuatro tandas, dos días de trabajo
      out.setup[id] = (out.setup[id] || 0) + (run.laps.length >= 3 ? 0.25 : 0.1);
      if (run.cfg.run === "larga" && !run.wet && run.laps.length >= 8) out.racesim[id] = (out.racesim[id] || 0) + 0.5;
    });
  });
  return out;
}

// Programa de referencia de la pretemporada (lo que hacen los rivales)
const REF_SETUP_DAYS = 2;
const REF_RACESIM_DAYS = 1;
const PRESEASON_RACEDATA_GPS = 3;
const SETUP_BASE_GPS = 4;
// Lo que pierde una puesta a punto normal frente a la ideal (los rivales)
const REF_SETUP_LOSS = 0.045;
const SETUP_SEC_TO_PACE = 12.5;

/** Apunta una pieza montada esta temporada (su equilibrio cuenta para
 * la puesta a punto). */
export function recordMounted(team, item, season) {
  if (!item) return team;
  return { ...team, installedThisSeason: [...(team.installedThisSeason || []).filter((x) => x.season === season), { area: item.area, bal: item.obj?.bal ?? item.bal ?? 0, season }] };
}

/** Piezas que lleva de verdad la moto ahora (homologadas o montadas). */
function finalMountedBalance(team, season, extraKeys = []) {
  let bal = 0;
  ["engineSpec", "aeroSpec"].forEach((f) => {
    const spec = team[f];
    if (spec?.season === season && spec.homologated === "B") bal += (spec.b.bal || 0) * SLOT_BAL_WEIGHT[spec.b.area || "motor"];
  });
  (team.installedThisSeason || []).forEach((p) => { if (p.season === season) bal += (p.bal || 0) * SLOT_BAL_WEIGHT[p.area]; });
  extraKeys.forEach((k) => { const it = itemByKey(team, k, { season }); if (it) bal += (it.obj.bal || 0) * SLOT_BAL_WEIGHT[it.area]; });
  return bal;
}

/** Cuánto ritmo da a un piloto la base elegida en los circuitos que
 * vienen, frente a una puesta a punto normal (ritmo del juego). */
export function setupValueFor(team, rider, choice, rounds, season) {
  const needs = riderNeeds(rider, rounds);
  const bal = finalMountedBalance(team, season) + (SUSP_SHIFT[choice.susp] || 0);
  const diff = bal - needs.ideal;
  const pen = Math.min(0.8, 0.8 * diff * diff);
  const steps = Math.abs(MAPS.indexOf(choice.map) - MAPS.indexOf(needs.map));
  const mapEff = steps === 0 ? -0.06 : steps === 1 ? 0.06 : 0.18;
  // (en la simulación, una décima por vuelta son ~2 puntos de ritmo: algo
  // más de una posición en clasificación y casi una en carrera)
  return round2(clamp((REF_SETUP_LOSS - pen - mapEff) * SETUP_SEC_TO_PACE, -2.5, 1.2));
}

/** Cierre de la pretemporada: confianza, datos de carrera y puesta a
 * punto con la que se empieza. choices = { riderId: { susp, map } }. */
export function applyPreseasonTally(team, tally, season, choices = {}) {
  const riders = (team.riders || []).map((r) => {
    const base = bikeConfidenceNow(r, team, { categoryKey: "motogp", seasonNumber: season, round: 0 });
    if (base == null) return r;
    const days = tally.setup[r.id] || 0;
    const newcomer = !!r.isNewTeamThisSeason;
    const delta = clamp((days - REF_SETUP_DAYS) * (newcomer ? 8 : 5), newcomer ? -12 : -8, newcomer ? 10 : 7);
    const ceiling = confidenceCeiling(r, team, "motogp");
    let next = withBikeConf(r, team, "motogp", season, Math.min(ceiling, base + delta));
    const sims = tally.racesim[r.id] || 0;
    const value = round1(clamp((sims - REF_RACESIM_DAYS) * 0.9, -1, 0.8));
    next = { ...next, testRaceData: value ? { value, untilRound: PRESEASON_RACEDATA_GPS, season } : null };
    // (pretemporada en manos del equipo: la puesta a punto de cualquier rival)
    if (choices === "auto" || choices[r.id] === "auto") return { ...next, setupBase: null };
    const choice = choices[r.id] || { susp: "equilibrada", map: "normal" };
    const v = setupValueFor(team, r, choice, [0, 1, 2, 3], season);
    next = { ...next, setupBase: { pick: choice.susp, map: choice.map, value: v, untilRound: SETUP_BASE_GPS, season } };
    return next;
  });
  return { ...team, riders };
}

/** Test en temporada: confianza ya; simulación y puesta a punto, en los
 * dos GP siguientes. `round` = índice de la próxima carrera. */
export function applyInSeasonTest(team, session, choices = {}) {
  const riders = (team.riders || []).map((r) => {
    let next = r;
    const runs = session.results?.[r.id] || [];
    const laps = runs.reduce((a, x) => a + x.laps.length, 0);
    if (laps > 0) {
      const now = bikeConfidenceNow(r, team, { categoryKey: "motogp", seasonNumber: session.season, round: session.round });
      if (now != null) {
        const ceiling = confidenceCeiling(r, team, "motogp");
        next = withBikeConf(next, team, "motogp", session.season, now + Math.max(0, ceiling - now) * (1 - Math.pow(0.88, runs.length)));
      }
    }
    const longRuns = runs.filter((x) => x.cfg.run === "larga" && !x.wet && x.laps.length >= 8).length;
    if (longRuns > 0) next = { ...next, testRaceData: { value: round1(Math.min(0.8, longRuns * 0.4)), untilRound: session.round + 2, season: session.season } };
    if (choices[r.id]) {
      const rounds = [session.round, session.round + 1].filter((i) => CIRCUIT_PROFILES[i]);
      next = { ...next, setupBase: { pick: choices[r.id].susp, map: choices[r.id].map, value: setupValueFor(team, r, choices[r.id], rounds, session.season), untilRound: session.round + 2, season: session.season } };
    }
    return next;
  });
  return { ...team, riders };
}

/** Lo que elige cada piloto al acabar si nadie lo toca: lo de su mejor
 * vuelta en seco. */
export function defaultChoices(session) {
  const out = {};
  session.participants.filter((p) => p.role === "titular").forEach((p) => {
    const top = configTable(session, p.id)[0];
    out[p.id] = top ? { susp: top.cfg.susp, map: top.cfg.map } : { susp: "equilibrada", map: "normal" };
  });
  return out;
}

/* ---------- El test, en manos del equipo ----------
   Saltarse un test no castiga ni premia: el equipo hace lo que hace la IA
   (programa de referencia, puesta a punto normal) y decide las piezas como
   ella, con su lectura imperfecta. */

// Lo que suma cada test de pretemporada al programa de referencia
const REF_SHARE = { shakedown: { setup: 0, racesim: 0 }, sepang: { setup: 1.2, racesim: 0.6 }, buriram: { setup: 0.8, racesim: 0.4 } };

export function addReferenceToTally(tally, team, eventId) {
  const share = REF_SHARE[eventId] || { setup: 0, racesim: 0 };
  const out = { ...(tally || {}), setup: { ...(tally?.setup || {}) }, racesim: { ...(tally?.racesim || {}) } };
  (team.riders || []).forEach((r) => {
    out.setup[r.id] = (out.setup[r.id] || 0) + share.setup;
    out.racesim[r.id] = (out.racesim[r.id] || 0) + share.racesim;
  });
  return out;
}

/** El equipo decide las piezas como la IA: homologación y prototipos.
 * Devuelve { team, lines } con lo decidido. */
export function teamDecidesParts(team, season, { recordFn = recordMounted } = {}) {
  let t = withHiddenBalance(team);
  const lines = [];
  const bar = { agresivo: 0.5, equilibrado: 1, conservador: 1.6 }[devProfileOf(t)] ?? 1;
  const keep = availableTestRider(t) ? 0.4 : 0.6;
  ["aero", "motor"].forEach((area) => {
    if (!specOpen(t, season, area)) return;
    const b = t[SPEC_FIELD[area]].b;
    const view = b.gain + ((b.est?.c ?? b.gain) - b.gain) * keep - (Math.random() < 0.6 ? b.downsideAmount : 0);
    const choice = view >= bar ? "B" : "A";
    t = homologateSpec(t, area, choice);
    lines.push(area === "motor" ? (choice === "B" ? tx("motor nuevo") : tx("motor del año pasado")) : (choice === "B" ? tx("carenado nuevo") : tx("carenado del año pasado")));
  });
  (t.pendingPrototypes || []).slice().forEach((p) => {
    const view = p.trueGain + ((p.est?.c ?? p.trueGain) - p.trueGain) * keep - (p.downsideAmount || 0) * 1.15;
    const item = itemByKey(t, `proto:${p.id}`, { season });
    if (view > 0) {
      t = recordFn(t, item, season);
      t = applyPrototype(t, p.id);
      lines.push(tx("se queda el prototipo de {0}", BIKE_LABELS[p.area].toLowerCase()));
    } else {
      t = { ...t, pendingPrototypes: (t.pendingPrototypes || []).filter((x) => x.id !== p.id) };
      lines.push(tx("descarta el prototipo de {0}", BIKE_LABELS[p.area].toLowerCase()));
    }
  });
  return { team: t, lines };
}

/** Test en temporada en manos del equipo: lo mismo que los rivales. */
export function teamInSeasonTest(team, season, round) {
  return aiOfficialTestEffects([{ ...team, id: "__team" }], season, round).map((t) => ({ ...t, id: team.id }))[0];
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
  return { preConcept, deltas, trueAvg, est: makeEstimate(trueAvg, 3.5), hints: [], bal: randomBalance("chasis") };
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

/** Lo que puede probar el probador en un test privado. */
export function privateTestItems(team, season) {
  return testableItems(team, { eventId: "private", season }).map((i) => ({ key: i.key, kind: i.kind, label: i.label, sub: timeRangeLabel(i.obj.est) }));
}

/**
 * Un test privado del probador (1 o 2 días, dos tandas al día) con la
 * pieza elegida montada (una tanda corta y una larga cada día).
 */
export function runPrivateTest(team, itemKey, days, { round, season, scale = 1, roundsLeft = 22 }) {
  const t0 = withHiddenBalance(team);
  const participants = [{ rider: availableTestRider(t0), role: "probador" }];
  const track = pick(PRIVATE_TRACKS);
  let session = startTestSession(t0, "private", { season, round, participants, days, refTimes: { [participants[0].rider.id]: 100 } });
  const it = itemByKey(t0, itemKey, session);
  let t = t0;
  const lines = [];
  const notes = [];
  while (!sessionDone(session)) {
    const cfg = { ...defaultConfig(), ...(it ? { [it.area]: itemKey } : {}), run: session.runIndex % 2 ? "larga" : "corta" };
    session = { ...session, configs: { [participants[0].rider.id]: cfg } };
    const res = runBoxRun(session, t, { roundsLeft });
    session = res.session; t = res.team; notes.push(...res.notes);
    const run = res.session.lastRun.byRider[participants[0].rider.id];
    if (run) {
      lines.push({ text: `${participants[0].rider.name}: ${run.comment}`, tone: run.tone });
      run.parts.forEach((pp) => lines.push({ text: pp.text, tone: pp.tone }));
    }
    if (!availableTestRider(t)) break;
  }
  const after = itemByKey(t, itemKey, session);
  if (after) lines.push({ text: `${after.label}: ${timeRangeLabel(after.obj.est)}${after.obj.est.downsideSeen && after.obj.downsideArea ? ` · ${downsideLabel(after.obj)}` : ""}`, tone: "neutral" });
  const daysDone = Math.ceil(session.runIndex / RUNS_PER_DAY);
  const prevTyres = testTyres(t, season).used;
  t = { ...t, testTyres: { season, used: prevTyres + daysDone * TEST_TYRES_PER_DAY }, privateTest: { season, round, track, itemKey, lines: lines.slice(-6) } };
  return { team: t, cost: privateTestCost(scale, daysDone), report: { track, lines, tyresUsed: daysDone * TEST_TYRES_PER_DAY }, notes };
}

/* ---------- Para enseñar: en tiempo por vuelta ---------- */

const secs = (points) => points * SEC_PER_AREA_POINT;
const fmtS = (v) => (Math.abs(v) < 0.005 ? "0,00" : `${v > 0 ? "−" : "+"}${Math.abs(v).toFixed(2).replace(".", ",")}`);

/** «entre −0,05 y −0,18 s por vuelta» (negativo = más rápido). */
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

/** Un tiempo de vuelta: 1:58.412 */
export function fmtLap(t) {
  if (!Number.isFinite(t)) return "—";
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, "0")}`;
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
