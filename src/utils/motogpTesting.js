import { tx } from "../i18n/index.js";
import { BIKE_AREA_KEYS, BIKE_LABELS } from "../data/bikeAreas.js";
import { CIRCUIT_PROFILES } from "../data/circuits.js";
import { availableTestRider, benchWidth, devProfileOf, ensureRD, estimateRange, makeEstimate, partFeelDelta, riderFeedbackQuality, testRiderQuality } from "./bikeDevelopment.js";
import { bikeConfidenceNow, confidenceCeiling, withBikeConf } from "./bikeConfidence.js";
import { concessionRulesFor } from "./motogpConcessions.js";
import { realCareerOf } from "../data/realCareers.js";
import { rollInjury } from "./raceSimulation.js";
import { clamp, pick, randInt } from "./random.js";

/* ======================================================================
   TEST DE MOTOGP
   ======================================================================
   El calendario real de 2026 (motogp.com, enero de 2026):
     - Pretemporada: shakedown de Sepang (probadores, novatos y marcas con
       concesiones D), test de Sepang (3 días) y test de Buriram (2 días).
     - En temporada: test oficiales de un día tras el GP de España (Jerez)
       y el de Cataluña (Barcelona); lunes no oficiales tras Brno y Austria
       (solo probadores, o titulares de una marca en rango D).
     - Valencia, tras la última carrera: el primer test de la moto del año
       siguiente.
   Fuera de esos días solo rueda el probador (test privados), con los
   neumáticos de test que dé el rango de concesiones (A 170, B 190, C 220,
   D 260) y nunca en el parón de verano.

   Cada test son días de dos tandas (mañana y tarde). En cada tanda se
   decide qué hace cada piloto:
     - probar un paquete, un prototipo o el motor nuevo: estrecha la
       horquilla de lo que da (ver bikeDevelopment.js#makeEstimate), puede
       destapar su contrapartida y el piloto da su opinión;
     - puesta a punto: confianza con la moto (titulares);
     - simulación de carrera: ritmo de carrera en los primeros GP
       (titulares);
     - kilómetros (probador): adelanta los proyectos en marcha;
     - en Valencia, evaluar la moto del año siguiente.
   La lluvia resta (y en mojado no hay simulación) y cada tanda tiene
   riesgo de caída, con lesión posible.

   Lo que no se dedique a la puesta a punto o a la simulación lo paga el
   equipo en las primeras carreras: el programa por defecto equivale a lo
   que hacen los rivales (la IA no tiene pantalla de test). */

export const BLOCKS_PER_DAY = 2;

export const MOTOGP_TESTS = {
  shakedown: { circuit: 18, days: 3, who: "shakedown", phase: "pre", next: "sepang", rain: 0.3 },
  sepang: { circuit: 18, days: 3, who: "all", phase: "pre", next: "buriram", rain: 0.3 },
  buriram: { circuit: 0, days: 2, who: "all", phase: "pre", next: null, rain: 0.12 },
  jerez: { circuit: 3, days: 1, who: "all", phase: "in", afterRound: 3, rain: 0.08 },
  barcelona: { circuit: 5, days: 1, who: "all", phase: "in", afterRound: 5, rain: 0.1 },
  brno: { circuit: 8, days: 1, who: "tester", phase: "in", afterRound: 8, rain: 0.2, unofficial: true },
  austria: { circuit: 14, days: 1, who: "tester", phase: "in", afterRound: 14, rain: 0.25, unofficial: true },
  valencia: { circuit: 21, days: 1, who: "all", phase: "post", afterRound: 21, rain: 0.15 },
};

export function testName(eventId) {
  return {
    shakedown: tx("Shakedown de Sepang"), sepang: tx("Test de Sepang"), buriram: tx("Test de Buriram"),
    jerez: tx("Test de Jerez"), barcelona: tx("Test de Barcelona"), brno: tx("Test de Brno"),
    austria: tx("Test del Red Bull Ring"), valencia: tx("Test de Valencia"), private: tx("test privado"),
  }[eventId] || eventId;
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
const isRookie = (r) => (r?.careerRaces?.motogp || 0) === 0 && !realCareerOf(r).some((row) => row[1] === "motogp" && row[0] < 2026);

/** Quién rueda: [{ rider, role: "titular" | "probador" | "fichaje" }].
 * extra: los fichajes ya cerrados (solo en Valencia). */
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

/* ---------- Lo que se puede probar ---------- */

const pkgKey = (id) => `pkg:${id}`;
const protoKey = (id) => `proto:${id}`;

/** El motor que la marca lleva a la pretemporada para homologar: más
 * potencia que el del año pasado, con una contrapartida posible
 * (electrónica o chasis, la moto cuesta más de llevar). */
export function makeEngineSpec(team, season) {
  const { factory } = ensureRD(team);
  const gain = randInt(1, 3) + (factory.level >= 75 ? 1 : 0);
  const hasDown = Math.random() < 0.6;
  const downsideArea = hasDown ? pick(["electronica", "chasis"]) : null;
  const downsideAmount = hasDown ? randInt(1, 2) + (gain >= 4 ? 1 : 0) : 0;
  return { season, homologated: null, b: { gain, downsideArea, downsideAmount, est: makeEstimate(gain, benchWidth(team)) } };
}

/** Homologa el motor ("A", el que ya llevaba, o "B", el nuevo). */
export function homologateEngine(team, choice) {
  const spec = team.engineSpec;
  if (!spec || spec.homologated) return team;
  if (choice !== "B") return { ...team, engineSpec: { ...spec, homologated: "A" } };
  const b = spec.b;
  const bike = { ...team.bike, motor: clamp((team.bike.motor ?? 60) + b.gain, 1, 99) };
  if (b.downsideArea) bike[b.downsideArea] = clamp((bike[b.downsideArea] ?? 60) - b.downsideAmount, 1, 99);
  return { ...team, bike, engineSpec: { ...spec, homologated: "B" } };
}

/** La IA homologa también su motor: lo prueba (lectura imperfecta) y
 * se arriesga más o menos según su perfil. */
export function aiHomologateEngine(team, season) {
  const spec = makeEngineSpec(team, season);
  const b = spec.b;
  const keep = availableTestRider(team) ? 0.4 : 0.6;
  const view = b.gain + (b.est.c - b.gain) * keep - (Math.random() < 0.6 ? b.downsideAmount : 0);
  const bar = { agresivo: 0.5, equilibrado: 1, conservador: 1.6 }[devProfileOf(team)] ?? 1;
  return homologateEngine({ ...team, engineSpec: spec }, view >= bar ? "B" : "A");
}

/** El motor nuevo que homologa la fábrica, en la moto de un cliente top. */
export function applyEngineDelta(team, b) {
  if (!team?.bike || !b) return team;
  const bike = { ...team.bike, motor: clamp((team.bike.motor ?? 60) + b.gain, 1, 99) };
  if (b.downsideArea) bike[b.downsideArea] = clamp((bike[b.downsideArea] ?? 60) - b.downsideAmount, 1, 99);
  return { ...team, bike };
}

/** Al empezar la temporada: cada fábrica de la IA homologa su motor y,
 * si es el nuevo, sus clientes top (el jugador incluido) lo heredan. */
export function aiEnginesForGrid(teams, season, tiers) {
  let out = [...(teams || [])];
  (teams || []).forEach((f) => {
    if (f.id === "player" || !f.manufacturer) return;
    const own = tiers?.[f.name];
    if (!own || !own.every((x) => x === "factory")) return;
    const decided = aiHomologateEngine(f, season);
    out = out.map((t) => (t.id === f.id ? decided : t));
    if (decided.engineSpec?.homologated !== "B") return;
    out = out.map((t) => (t.id !== f.id && t.manufacturer === f.manufacturer && (tiers?.[t.name] || []).includes("customerTop") ? applyEngineDelta(t, decided.engineSpec.b) : t));
  });
  return out;
}

/** El motor sigue abierto a pruebas: hasta homologarlo, o todo el año
 * para una marca en rango D (motor sin congelar). */
export function engineOpen(team, season) {
  const spec = team?.engineSpec;
  return !!spec && spec.season === season && !spec.homologated;
}

export function testItemsFor(team, session, participant) {
  const valencia = session.eventId === "valencia";
  const items = [];
  const isTitular = participant.role !== "probador";
  if (isTitular) {
    items.push({ key: "setup", kind: "setup", label: valencia ? tx("Puesta a punto de la moto nueva") : tx("Puesta a punto") });
    if (!valencia) items.push({ key: "racesim", kind: "racesim", label: tx("Simulación de carrera") });
  }
  if (valencia && session.nextBike) items.push({ key: "nextbike", kind: "nextbike", label: tx("Evaluar la moto nueva") });
  if (!valencia && participant.role !== "fichaje") {
    (team.pendingPackages || []).filter((p) => p.est).forEach((p) => items.push({ key: pkgKey(p.id), kind: "pkg", area: p.area, label: tx("Paquete de {0}", BIKE_LABELS[p.area]) }));
    if (engineOpen(team, session.season)) items.push({ key: "engine", kind: "engine", area: "motor", label: tx("Motor nuevo") });
  }
  if (participant.role !== "fichaje") {
    (team.pendingPrototypes || []).filter((p) => p.est).forEach((p) => items.push({ key: protoKey(p.id), kind: "proto", area: p.area, label: tx("Prototipo de {0}", BIKE_LABELS[p.area]) }));
  }
  if (!isTitular && (team.activeProjects || []).some((p) => p.kind === "dev" && p.remaining > 1)) items.push({ key: "km", kind: "km", label: tx("Kilómetros para los proyectos") });
  return items;
}

/** Plan por defecto (hasta que el jugador toque el de un piloto): los
 * titulares alternan puesta a punto y simulación de carrera; el
 * probador, lo primero que haya por probar. Equivale a lo que hacen los
 * rivales (la IA no tiene pantalla de test). */
function scheduledItem(team, session, participant) {
  const items = testItemsFor(team, session, participant);
  if (!items.length) return null;
  const has = (k) => items.some((i) => i.key === k);
  if (participant.role === "probador") {
    // Lo que menos vueltas lleva (así va repasándolo todo)
    const testable = items.filter((i) => ["pkg", "engine", "proto", "nextbike"].includes(i.kind));
    if (!testable.length) return items[0].key;
    const n = (i) => (i.kind === "nextbike" ? session.nextBike?.est?.n : itemByKey(team, i.key)?.est?.n) || 0;
    return testable.slice().sort((a, b) => n(a) - n(b))[0].key;
  }
  const odd = session.blockIndex % 2 === 1;
  if (session.eventId === "valencia") return participant.role !== "fichaje" && odd && has("nextbike") ? "nextbike" : "setup";
  return odd && has("racesim") ? "racesim" : "setup";
}

function reschedule(session, team) {
  const plan = { ...session.plan };
  sessionRiders(session, team).forEach((p) => {
    const current = plan[p.id];
    const stillValid = current && testItemsFor(team, session, p).some((i) => i.key === current);
    if (!session.touched?.[p.id] || !stillValid) plan[p.id] = scheduledItem(team, session, p);
  });
  return { ...session, plan };
}

export function startTestSession(team, eventId, { season, round, satellite = false, participants, nextBike = null, tally = null }) {
  const ev = MOTOGP_TESTS[eventId];
  const blocks = ev.days * BLOCKS_PER_DAY;
  // La lluvia, más por la tarde (las tormentas de Sepang)
  const weather = Array.from({ length: blocks }, (_, i) => Math.random() < ev.rain * (i % 2 ? 1.3 : 0.7));
  const session = {
    eventId, season, round, blocks, blockIndex: 0, weather, satellite, nextBike,
    participants: participants.map((p) => ({ id: p.rider.id, role: p.role, rider: p.role === "fichaje" ? p.rider : null })),
    plan: {}, touched: {}, setupBlocks: {}, raceSimBlocks: {}, laps: {}, best: {}, lastBlock: null, crashes: [],
    tally: tally || { setup: {}, racesim: {} },
  };
  participants.forEach((p) => { session.plan[p.rider.id] = scheduledItem(team, session, p); });
  return session;
}

/** Los pilotos de la sesión con su objeto actual (el del equipo, que
 * puede haber cambiado: una caída, una lesión). */
export function sessionRiders(session, team) {
  const pool = [...(team.riders || []), ...(team.testRider ? [team.testRider] : [])];
  return session.participants.map((p) => ({ ...p, rider: p.rider || pool.find((r) => String(r.id) === String(p.id)) || null })).filter((p) => p.rider);
}

/* ---------- Una tanda ---------- */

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
  favorable: [(n, a) => tx("{0} vuelve contento al box: nota la mejora en {1}.", n, a), (n, a) => tx("{0}: la pieza de {1} funciona, quiere seguir con ella.", n, a)],
  neutral: [(n, a) => tx("{0} no ve gran diferencia con {1}: habrá que darle más vueltas.", n, a)],
  desfavorable: [(n, a) => tx("{0} no se fía de {1}: dice que la moto va peor así.", n, a), (n, a) => tx("Cara larga de {0} — el trabajo en {1} le genera dudas.", n, a)],
};

function withItem(team, key, fn) {
  if (key === "engine") return team.engineSpec ? { ...team, engineSpec: { ...team.engineSpec, b: fn(team.engineSpec.b, team.engineSpec.b.gain) } } : team;
  if (key.startsWith("pkg:")) {
    const id = key.slice(4);
    return { ...team, pendingPackages: (team.pendingPackages || []).map((p) => (p.id === id ? fn(p, p.gain) : p)) };
  }
  if (key.startsWith("proto:")) {
    const id = key.slice(6);
    return { ...team, pendingPrototypes: (team.pendingPrototypes || []).map((p) => (p.id === id ? fn(p, p.trueGain) : p)) };
  }
  return team;
}

export function itemByKey(team, key) {
  if (key === "engine") return team.engineSpec?.b ? { ...team.engineSpec.b, area: "motor", trueGain: team.engineSpec.b.gain } : null;
  if (key?.startsWith("pkg:")) return (team.pendingPackages || []).find((p) => p.id === key.slice(4)) || null;
  if (key?.startsWith("proto:")) return (team.pendingPrototypes || []).find((p) => p.id === key.slice(6)) || null;
  return null;
}

const AREA_SAY = {
  up: (a) => tx("va mejor de {0}", a),
  down: (a) => tx("le falta {0}", a),
};

/**
 * Rueda la tanda actual. Devuelve { session, team, notes } con el equipo
 * actualizado (horquillas, lesiones, proyectos) y lo que ha pasado en
 * cada box (session.lastBlock).
 */
export function runTestBlock(session, team, { roundsLeft = 22 } = {}) {
  const wet = !!session.weather[session.blockIndex];
  const circuit = CIRCUIT_PROFILES[MOTOGP_TESTS[session.eventId]?.circuit ?? 13];
  let t = team;
  const s = { ...session, setupBlocks: { ...session.setupBlocks }, raceSimBlocks: { ...session.raceSimBlocks }, laps: { ...session.laps }, crashes: [...session.crashes] };
  const lines = [];
  const notes = [];
  sessionRiders(s, t).forEach((p) => {
    const r = p.rider;
    const key = s.plan[r.id];
    if (!key) return;
    const q = readingQuality(p, t);
    const isNew = ["pkg", "proto", "engine"].some((k) => key === k || key.startsWith(`${k}:`));
    const confNow = p.role === "titular" ? bikeConfidenceNow(r, t, { categoryKey: "motogp", seasonNumber: s.season, round: s.round }) : 80;
    const crashChance = 0.035 + (wet ? 0.035 : 0) + ((confNow ?? 80) < 60 ? 0.02 : 0) + (isNew ? 0.01 : 0) - ((r.mental ?? 60) - 60) * 0.0004;
    const crashed = Math.random() < crashChance;
    s.laps[r.id] = (s.laps[r.id] || 0) + (crashed ? 6 : wet ? 12 : 24);
    const line = { riderId: r.id, name: r.name, role: p.role, key, wet, crashed: false, text: "", tone: "neutral" };
    if (crashed) {
      line.crashed = true;
      s.crashes.push({ riderId: r.id, block: s.blockIndex });
      // (un fichaje que aún es de otro equipo no se lesiona aquí)
      const inj = p.role === "fichaje" ? null : rollInjury(r, circuit, wet, roundsLeft);
      if (inj) {
        const injury = { ...inj, deferSubstituteDecision: true };
        t = p.role === "probador" ? { ...t, testRider: { ...t.testRider, injury } } : p.role === "titular" ? { ...t, riders: t.riders.map((x) => (x.id === r.id ? { ...x, injury } : x)) } : t;
        line.text = tx("{0} se cae y se diagnostica {1} (lesión {2}).", r.name, inj.name.toLowerCase(), inj.severityLabel);
        notes.push({ type: "injury", riderId: r.id, text: tx("{0} se cae en el {1} y se diagnostica {2} (lesión {3}).", r.name, testName(s.eventId), inj.name.toLowerCase(), inj.severityLabel) });
      } else {
        line.text = tx("{0} se va al suelo: sale ileso, pero la tanda queda a medias.", r.name);
      }
      line.tone = "desfavorable";
      // Media tanda perdida: sin lectura
      if (Math.random() < 0.5) { lines.push(line); return; }
    }
    if (key === "setup") {
      s.setupBlocks[r.id] = (s.setupBlocks[r.id] || 0) + (wet ? 0.5 : 1);
      line.text = line.text || (wet ? tx("Pista mojada: {0} apenas avanza con la puesta a punto.", r.name) : tx("{0} trabaja en la puesta a punto y gana confianza con la moto.", r.name));
      line.tone = line.crashed ? line.tone : wet ? "neutral" : "favorable";
    } else if (key === "racesim") {
      if (wet) line.text = line.text || tx("Con la pista mojada no se puede hacer la simulación de carrera.");
      else {
        s.raceSimBlocks[r.id] = (s.raceSimBlocks[r.id] || 0) + 1;
        line.text = line.text || tx("{0} completa una simulación de carrera: datos de neumáticos y de consumo.", r.name);
        if (!line.crashed) line.tone = "favorable";
      }
    } else if (key === "km") {
      const dev = (t.activeProjects || []).map((pr, i) => ({ pr, i })).filter(({ pr }) => pr.kind === "dev" && pr.remaining > 1);
      if (dev.length && Math.random() < 0.5 * (wet ? 0.5 : 1) * (0.6 + q * 0.4)) {
        const { pr, i } = pick(dev);
        t = { ...t, activeProjects: t.activeProjects.map((x, j) => (j === i ? { ...x, remaining: x.remaining - 1 } : x)) };
        line.text = line.text || tx("{0} acumula kilómetros: el proyecto de {1} se adelanta un GP.", r.name, BIKE_LABELS[pr.area]);
        if (!line.crashed) line.tone = "favorable";
      } else line.text = line.text || tx("{0} acumula kilómetros sin novedades para los proyectos.", r.name);
    } else if (key === "nextbike" && s.nextBike) {
      const nb = s.nextBike;
      const est = readEstimate(nb.est, nb.trueAvg, q, wet);
      const deltas = Object.entries(nb.deltas).map(([a, d]) => ({ a, d: d + (Math.random() * 2 - 1) * (1.4 - q) * 2.5 }));
      const worst = deltas.sort((x, y) => x.d - y.d)[0];
      const best = deltas[deltas.length - 1];
      const say = worst.d < -0.5 ? AREA_SAY.down(BIKE_LABELS[worst.a].toLowerCase()) : AREA_SAY.up(BIKE_LABELS[best.a].toLowerCase());
      s.nextBike = { ...nb, est, hints: [...(nb.hints || []).slice(-5), { riderId: r.id, name: r.name, area: worst.d < -0.5 ? worst.a : best.a, up: !(worst.d < -0.5) }] };
      line.text = line.text || tx("{0} prueba la moto nueva: «{1}».", r.name, say);
      if (!line.crashed) line.tone = worst.d < -0.5 ? "neutral" : "favorable";
    } else {
      const item = itemByKey(t, key);
      if (item?.est) {
        const trueGain = key.startsWith("pkg:") || key === "engine" ? (item.gain ?? item.trueGain) : item.trueGain;
        const tone = opinionTone(r, trueGain, item.downsideAmount, item.area, q);
        const spotChance = (0.3 + q * 0.4) * (wet ? 0.5 : 1);
        t = withItem(t, key, (obj, tv) => {
          const est = readEstimate(obj.est, tv, q, wet);
          const seen = obj.est.downsideSeen || (!!obj.downsideArea && Math.random() < spotChance);
          const opinions = [...(obj.est.opinions || []).filter((o) => String(o.riderId) !== String(r.id)), { riderId: r.id, name: r.name, tone }];
          return { ...obj, est: { ...est, downsideSeen: seen, opinions } };
        });
        const after = itemByKey(t, key);
        const label = key === "engine" ? tx("el motor nuevo") : BIKE_LABELS[item.area];
        line.text = line.text || pick(OPINION_TEXT[tone])(r.name, label);
        if (after?.est?.downsideSeen && !item.est.downsideSeen) line.extra = tx("Se detecta una contrapartida: {0} en {1}.", `-${after.downsideAmount}`, BIKE_LABELS[after.downsideArea]);
        if (!line.crashed) line.tone = tone;
      }
    }
    lines.push(line);
  });
  s.lastBlock = { index: s.blockIndex, wet, lines };
  s.blockIndex += 1;
  return { session: s.blockIndex < s.blocks ? reschedule(s, t) : s, team: t, notes };
}

/** Guarda en la sesión la mejor vuelta de cada piloto (tabla combinada). */
export function mergeBestTimes(best, results, crashedIds) {
  const out = { ...best };
  (results || []).forEach((r) => {
    // (en la tanda, cada uno con su vuelta: el que se cae no marca)
    if (!Number.isFinite(r.qualyTimeSeconds)) return;
    const crashedNow = crashedIds.has(String(r.id));
    const prev = out[r.id];
    if (crashedNow && prev) return;
    // Un poco de dispersión entre tandas: no todos buscan la vuelta rápida
    const time = Math.round((r.qualyTimeSeconds + Math.random() * 0.35) * 1000) / 1000;
    if (!prev || time < prev.time) out[r.id] = { id: r.id, time, name: r.name, teamName: r.teamName, teamColor: r.teamColor, teamId: r.teamId, number: r.number, photoId: r.photoId ?? r.id, crashed: crashedNow };
  });
  return out;
}

export function sessionDone(session) {
  return session.blockIndex >= session.blocks;
}

/* ---------- Al acabar ---------- */

/** Se suman las tandas de la pretemporada (shakedown + Sepang + Buriram,
 * y la puesta a punto de Valencia del año anterior). */
export function addToTally(tally, session) {
  const out = { setup: { ...(tally?.setup || {}) }, racesim: { ...(tally?.racesim || {}) } };
  Object.entries(session.setupBlocks).forEach(([id, v]) => { out.setup[id] = (out.setup[id] || 0) + v; });
  Object.entries(session.raceSimBlocks).forEach(([id, v]) => { out.racesim[id] = (out.racesim[id] || 0) + v; });
  return out;
}

// Programa de referencia de la pretemporada (lo que hacen los rivales):
// unas 4 tandas de puesta a punto y 3 de simulación por piloto, de las
// 10 de Sepang y Buriram (el plan por defecto hace 5 y 5)
const DEFAULT_PRE_SETUP = 4;
const DEFAULT_PRE_RACESIM = 3;
const PRESEASON_RACEDATA_GPS = 3;

/** Cierre de la pretemporada: confianza y datos de carrera de los
 * titulares según el programa hecho. */
export function applyPreseasonTally(team, tally, season) {
  const riders = (team.riders || []).map((r) => {
    const base = bikeConfidenceNow(r, team, { categoryKey: "motogp", seasonNumber: season, round: 0 });
    if (base == null) return r;
    const blocks = tally.setup[r.id] || 0;
    const newcomer = !!r.isNewTeamThisSeason;
    const per = newcomer ? 4 : 2.5;
    const delta = clamp((blocks - DEFAULT_PRE_SETUP) * per, newcomer ? -12 : -8, newcomer ? 10 : 7);
    const ceiling = confidenceCeiling(r, team, "motogp");
    let next = withBikeConf(r, team, "motogp", season, Math.min(ceiling, base + delta));
    const sims = tally.racesim[r.id] || 0;
    const value = round1(clamp((sims - DEFAULT_PRE_RACESIM) * 0.2, -0.4, 0.6));
    next = { ...next, testRaceData: value ? { value, untilRound: PRESEASON_RACEDATA_GPS, season } : null };
    return next;
  });
  return { ...team, riders };
}

/** Test en temporada: la puesta a punto se nota ya; la simulación, en
 * los dos GP siguientes. `round` = índice de la próxima carrera. */
export function applyInSeasonTest(team, session) {
  const riders = (team.riders || []).map((r) => {
    let next = r;
    const blocks = session.setupBlocks[r.id] || 0;
    if (blocks > 0) {
      const now = bikeConfidenceNow(r, team, { categoryKey: "motogp", seasonNumber: session.season, round: session.round });
      if (now != null) {
        const ceiling = confidenceCeiling(r, team, "motogp");
        next = withBikeConf(next, team, "motogp", session.season, now + Math.max(0, ceiling - now) * (1 - Math.pow(0.88, blocks)));
      }
    }
    const sims = session.raceSimBlocks[r.id] || 0;
    if (sims > 0) next = { ...next, testRaceData: { value: round1(Math.min(0.45, sims * 0.2)), untilRound: session.round + 2, season: session.season } };
    return next;
  });
  return { ...team, riders };
}

/** Los rivales también ruedan en los test oficiales en temporada (una
 * tanda de puesta a punto y otra de simulación por piloto). */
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

/** Ritmo de carrera que dan los datos de los test (solo carrera). */
export function testRaceDataMod(rider, ctx) {
  const d = rider?.testRaceData;
  if (!d || !ctx || ctx.categoryKey !== "motogp" || d.season !== ctx.seasonNumber) return 0;
  return (ctx.round ?? 0) < d.untilRound ? d.value : 0;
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
  return {
    ...team,
    nextYearPlan: { season: session.season, concept, focus, fixConcept: !!fixConcept && Number.isFinite(preConcept) && preConcept < 0, preConcept },
  };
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
  const fake = { eventId: "private", season };
  return testItemsFor(team, fake, { role: "probador" });
}

/**
 * Un test privado del probador (1 o 2 días, dos tandas al día). Marca en
 * rango D: los titulares también ruedan (y ganan confianza).
 */
export function runPrivateTest(team, itemKey, days, { round, season, scale = 1, roundsLeft = 22 }) {
  const rules = concessionRulesFor(team, "motogp");
  const participants = [{ rider: availableTestRider(team), role: "probador" }];
  if (rules?.raceRiderTests) (team.riders || []).filter((r) => !r.onLoan && !isOut(r)).forEach((rider) => participants.push({ rider, role: "titular" }));
  const track = pick(PRIVATE_TRACKS);
  let session = {
    eventId: "private", season, round, blocks: days * BLOCKS_PER_DAY, blockIndex: 0,
    weather: Array.from({ length: days * BLOCKS_PER_DAY }, () => Math.random() < 0.15),
    participants: participants.map((p) => ({ id: p.rider.id, role: p.role, rider: null })),
    plan: Object.fromEntries(participants.map((p) => [p.rider.id, p.role === "probador" ? itemKey : "setup"])),
    touched: Object.fromEntries(participants.map((p) => [p.rider.id, true])),
    setupBlocks: {}, raceSimBlocks: {}, laps: {}, best: {}, crashes: [], lastBlock: null,
  };
  let t = team;
  const allLines = [];
  const notes = [];
  while (session.blockIndex < session.blocks) {
    const res = runTestBlock(session, t, { roundsLeft });
    session = res.session; t = res.team; notes.push(...res.notes);
    allLines.push(...res.session.lastBlock.lines.map((l) => ({ ...l, block: res.session.lastBlock.index, wet: res.session.lastBlock.wet })));
    // Si se cae y se lesiona el probador, se acaba el test
    if (!availableTestRider(t)) break;
  }
  const blocksDone = session.blockIndex;
  const tyresUsed = Math.ceil(blocksDone / BLOCKS_PER_DAY) * TEST_TYRES_PER_DAY;
  const prevTyres = testTyres(t, season).used;
  t = applyInSeasonTest(t, { ...session, raceSimBlocks: {} });
  t = { ...t, testTyres: { season, used: prevTyres + tyresUsed }, privateTest: { season, round, track, itemKey, lines: allLines.slice(-8) } };
  return { team: t, cost: privateTestCost(scale, Math.ceil(blocksDone / BLOCKS_PER_DAY)), report: { track, lines: allLines, tyresUsed }, notes };
}

/* ---------- Para enseñar ---------- */

export function itemRangeLabel(est) {
  const r = estimateRange(est);
  if (!r) return "";
  const f = (v) => (v > 0 ? `+${v}` : `${v}`);
  return r.lo === r.hi ? f(r.lo) : `${f(r.lo)} / ${f(r.hi)}`;
}

/** Cuánto de fiable es la lectura: 0 (banco) … 1 (muy probada). */
export function estimateConfidence(est) {
  if (!est) return 0;
  return clamp(1 - (est.w - 0.6) / 4, 0, 1);
}
