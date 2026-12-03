import { tx } from "../i18n/index.js";
import { COMPOUNDS, TRACK_TEMP_C, tyreAllocation } from "../data/tyres.js";

/**
 * Estrategia de carrera de un GP gestionado: neumáticos, clima que
 * puede cambiar durante la carrera, entradas a boxes (flag-to-flag) y
 * modos de pilotaje. Todo se calcula vuelta a vuelta y con las mismas
 * fórmulas para tus pilotos y para los de la IA.
 *
 * Cada compuesto tiene un agarre inicial, un ritmo de desgaste y una
 * ventana de temperatura:
 * - Blando: más agarre al principio, se degrada antes y sufre con calor.
 * - Duro: aguanta, pero en frío no llega a temperatura (y el delantero
 *   frío provoca caídas).
 * - Neumático equivocado para la pista (slicks en mojado, lluvia en
 *   seco): segundos por vuelta y más caídas, hasta que se entra a boxes.
 *
 * La simulación de siempre da el ritmo base de cada piloto (sin
 * neumáticos); la estrategia suma o resta tiempo encima, vuelta a vuelta.
 */

const WINDOW_HALF = 5; // °C a cada lado de la temperatura ideal del compuesto
const PERF_PER_UNIT = 50; // "unidades de ritmo" → puntos de rendimiento de la simulación
const PERF_TO_SECONDS = 0.18; // puntos de rendimiento → segundos (como buildClassificationDisplay)
const LAP_SECONDS_PER_UNIT = 1.2;
const WET_TEMP_DROP = 14; // °C menos de asfalto con lluvia

/**
 * Neumático equivocado para la pista: segundos perdidos por vuelta,
 * segundos que se suman por cada vuelta más con él (se destroza) y
 * multiplicador de caídas. Referencias reales: con slicks en mojado se
 * pierden más de 10 s por vuelta; con lluvia en seco, 2–3 s al
 * principio y cada vez más según se deshace la goma.
 */
const MISMATCH = {
  "dry>wet": { s: 10, grow: 0, crash: 6 },
  "inter>wet": { s: 1.5, grow: 0.03, crash: 1.3 },
  "wet>dry": { s: 2.5, grow: 0.12, crash: 1.3 },
  "inter>dry": { s: 1.6, grow: 0.06, crash: 1.1 },
};

export function circuitAbrasion(circuit) {
  const tags = circuit?.tags || [];
  if (tags.includes("Alto desgaste de neumáticos")) return 1.35;
  if (tags.includes("Poco agarre")) return 0.9;
  return 1;
}

export function baseTrackTemp(circuitName) {
  return TRACK_TEMP_C[String(circuitName || "").trim()] ?? 38;
}

/** Tiempo que cuesta entrar a boxes a cambiar (respecto a una vuelta normal). */
export function pitLossSeconds(categoryKey) {
  // MotoGP cambia de moto; Moto2, Moto3 y las de Superbikes cambian ruedas.
  if (categoryKey === "motogp") return 27;
  if (categoryKey === "moto2" || categoryKey === "moto3") return 38;
  return 33;
}

/**
 * Lo que se sabe antes de salir: el estado de la pista en parrilla (se
 * ve) y la previsión de que cambie durante la carrera, con la ventana
 * de vueltas en la que se espera el cambio.
 */
export function buildSessionForecast({ circuitName, circuit, qualiWet, categoryKey, sessionKey, laps }) {
  const base = baseTrackTemp(circuitName);
  const abrasion = circuitAbrasion(circuit);
  const hardEvent = base >= 46 || abrasion > 1.2;
  const wetPct = circuit?.wetPct ?? 15;
  const startWet = Math.random() < (qualiWet ? 0.6 : (wetPct / 100) * 0.6);
  const changePct = startWet
    ? 25 + Math.random() * 35
    : Math.min(60, Math.max(0, wetPct * 0.7 + (qualiWet ? 20 : 0) + (Math.random() * 14 - 5)));
  const center = Math.round(laps * (0.3 + Math.random() * 0.45));
  const half = Math.max(1, Math.round(laps * 0.15));
  const dryTemp = Math.round(base + (Math.random() * 8 - 4));
  return {
    sessionKey,
    laps,
    startWet,
    changePct: Math.round(changePct / 5) * 5,
    window: [Math.max(2, center - half), Math.max(2, Math.min(laps, center + half))],
    dryTemp,
    trackTemp: startWet ? dryTemp - WET_TEMP_DROP : dryTemp,
    abrasion,
    hardEvent,
    pitSeconds: pitLossSeconds(categoryKey),
    allocation: tyreAllocation(categoryKey, { hardEvent, superpole: sessionKey === "worldsbk-superpole" }),
  };
}

/** Al salir a pista se decide si cambia el tiempo y en qué vuelta. */
export function resolveSessionWeather(forecast) {
  const changes = Math.random() * 100 < (forecast.changePct ?? 0);
  const [a, b] = forecast.window ?? [2, 2];
  const dryTemp = Math.round((forecast.dryTemp ?? forecast.trackTemp ?? 38) + (Math.random() * 6 - 3));
  return {
    startWet: !!forecast.startWet,
    changeLap: changes ? a + Math.floor(Math.random() * (b - a + 1)) : null,
    dryTemp,
    wetTemp: dryTemp - WET_TEMP_DROP,
  };
}

/** Estado de la pista ("wet" o "dry") en la vuelta `lap`. */
export function conditionAt(weather, lap) {
  const flipped = weather?.changeLap != null && lap >= weather.changeLap;
  return (flipped ? !weather.startWet : weather?.startWet) ? "wet" : "dry";
}

export function wetLapCount(weather, laps) {
  let n = 0;
  for (let l = 1; l <= laps; l++) if (conditionAt(weather, l) === "wet") n++;
  return n;
}

/** Ritmo vuelta a vuelta (en unidades relativas) de un compuesto. */
function compoundPace(key, temp, abrasion, laps, isFront) {
  const c = COMPOUNDS[key];
  const s = c.soft;
  const ideal = c.kind === "dry" ? 47 - 18 * s : 26 - 8 * s;
  const dev = temp - ideal;
  const cold = dev < -WINDOW_HALF ? Math.min(0.3, (-dev - WINDOW_HALF) * 0.035) : 0;
  const hot = dev > WINDOW_HALF ? dev - WINDOW_HALF : 0;
  const wear = (0.35 + 0.65 * s) * abrasion * (1 + hot * 0.07) * (isFront ? 0.6 : 1);
  const grip = 0.25 * s - cold - hot * 0.012;
  const pace = [];
  for (let l = 1; l <= laps; l++) pace.push(grip - wear * 0.9 * Math.pow(l / 24, 1.8));
  return { pace, cold, hot };
}

function comboPace(front, rear, temp, abrasion, laps) {
  const f = compoundPace(front, temp, abrasion, laps, true);
  const r = compoundPace(rear, temp, abrasion, laps, false);
  const pace = f.pace.map((p, i) => 0.4 * p + 0.6 * r.pace[i]);
  const avg = pace.reduce((s, x) => s + x, 0) / pace.length;
  return { pace, avg, frontCold: f.cold, rearHot: r.hot };
}

function bestCombo(options, temp, abrasion, laps) {
  let best = null;
  options.front.forEach((front) => options.rear.forEach((rear) => {
    const c = comboPace(front, rear, temp, abrasion, laps);
    if (!best || c.avg > best.avg) best = { front, rear, avg: c.avg };
  }));
  return best;
}

export function kindOf(choice) {
  return COMPOUNDS[choice?.rear]?.kind || "dry";
}

function condTemp(ctx, cond) {
  return cond === "wet" ? ctx.weather.wetTemp : ctx.weather.dryTemp;
}
function condAbrasion(ctx, cond) {
  return cond === "wet" ? ctx.abrasion * 0.6 : ctx.abrasion;
}

/** Mejor combinación de un tipo de neumático para lo que queda de carrera. */
export function bestTyreFor(kind, ctx, lapsLeft) {
  const options = ctx.allocation[kind];
  if (!options) return null;
  const cond = kind === "dry" ? "dry" : "wet";
  const best = bestCombo(options, condTemp(ctx, cond), condAbrasion(ctx, cond), Math.max(1, lapsLeft));
  return { front: best.front, rear: best.rear };
}

/**
 * Lo que cuesta un juego de neumáticos en una condición de pista:
 * segundos por vuelta respecto a la mejor elección posible, su aumento
 * por vuelta (neumático equivocado que se destroza) y el multiplicador
 * de caídas (delantero frío, trasero sobrecalentado, goma equivocada).
 */
function stintFit(tyre, cond, ctx, lapsLeft) {
  const kind = kindOf(tyre);
  const right = cond === "wet" ? "wet" : "dry";
  if (kind !== right) {
    const m = MISMATCH[`${kind}>${cond}`] || MISMATCH["dry>wet"];
    return { perLap: m.s, grow: m.grow, crash: m.crash, mismatch: true };
  }
  const n = Math.max(1, lapsLeft);
  const temp = condTemp(ctx, cond);
  const abr = condAbrasion(ctx, cond);
  const best = bestCombo(ctx.allocation[right], temp, abr, n);
  const mine = comboPace(tyre.front, tyre.rear, temp, abr, n);
  const units = Math.min(30, Math.max(0, (best.avg - mine.avg) * PERF_PER_UNIT));
  return {
    perLap: (units * PERF_TO_SECONDS) / n,
    grow: 0,
    crash: 1 + Math.min(0.6, mine.frontCold * 2) + Math.min(0.15, mine.rearHot * 0.01),
    mismatch: false,
  };
}

/** Ventana de temperatura de asfalto (°C) en la que mejor trabaja un compuesto. */
export function compoundWindow(key) {
  const c = COMPOUNDS[key];
  if (!c) return null;
  const ideal = c.kind === "dry" ? 47 - 18 * c.soft : 26 - 8 * c.soft;
  return [Math.round(ideal - WINDOW_HALF), Math.round(ideal + WINDOW_HALF)];
}

/** Elección por defecto en la pantalla: compuestos intermedios del tipo que pide la pista. */
export function defaultTyreChoice(forecast) {
  const kind = forecast.startWet ? "wet" : "dry";
  const o = forecast.allocation[kind];
  return { kind, front: o.front[Math.floor((o.front.length - 1) / 2)], rear: o.rear[Math.floor((o.rear.length - 1) / 2)] };
}

/**
 * Neumáticos con los que sale un equipo de la IA: los del estado de la
 * pista en parrilla (lo ve), con algún intermedio si se espera cambio y
 * existe, y en seco la mejor combinación — o la segunda de vez en cuando.
 */
export function aiStartChoice(forecast, ctx) {
  const { allocation, startWet, changePct, laps } = forecast;
  if (allocation.inter && changePct >= 50 && Math.random() < (startWet ? 0.4 : 0.15)) {
    return { front: allocation.inter.front[0], rear: allocation.inter.rear[0] };
  }
  if (startWet) return bestTyreFor("wet", ctx, laps);
  const temp = ctx.weather.dryTemp;
  const ranked = [];
  allocation.dry.front.forEach((front) => allocation.dry.rear.forEach((rear) => {
    ranked.push({ front, rear, avg: comboPace(front, rear, temp, ctx.abrasion, laps).avg });
  }));
  ranked.sort((a, b) => b.avg - a.avg);
  const pick = ranked.length > 1 && Math.random() < 0.25 ? ranked[1] : ranked[0];
  return { front: pick.front, rear: pick.rear };
}

/* ------------------------------------------------------------------ */
/* Modos de pilotaje                                                   */
/* ------------------------------------------------------------------ */

/**
 * Lo que se le pide a un piloto durante la carrera.
 * - pace: segundos por vuelta respecto a su ritmo normal (negativo = más rápido).
 * - wear: multiplicador del desgaste de los neumáticos.
 * - crash: multiplicador del riesgo de caída (no afecta a las averías).
 *
 * Ninguno es gratis: apretar toda la carrera gana tiempo pero gasta los
 * neumáticos (que luego cuestan tiempo) y multiplica las caídas;
 * reservar pierde tiempo ahora y lo devuelve en neumático y menos riesgo.
 */
export const RIDE_MODES = [
  { key: "attack2", pace: -0.3, wear: 1.4, crash: 2.6 },
  { key: "attack1", pace: -0.16, wear: 1.18, crash: 1.6 },
  { key: "neutral", pace: 0, wear: 1, crash: 1 },
  { key: "save1", pace: 0.15, wear: 0.84, crash: 0.65 },
  { key: "save2", pace: 0.3, wear: 0.7, crash: 0.45 },
];
export const RIDE_MODE_BY_KEY = Object.fromEntries(RIDE_MODES.map((m) => [m.key, m]));

const LIFE_LAPS = 28; // vueltas de "desgaste normal" que agotan un compuesto de desgaste 1

/** Ritmo de desgaste por vuelta de un compuesto en estas condiciones. */
export function tyreWearRate(key, temp, abrasion, isFront) {
  const c = COMPOUNDS[key];
  if (!c) return 0.6;
  const ideal = c.kind === "dry" ? 47 - 18 * c.soft : 26 - 8 * c.soft;
  const hot = Math.max(0, temp - ideal - WINDOW_HALF);
  return (0.35 + 0.65 * c.soft) * abrasion * (1 + hot * 0.07) * (isFront ? 0.6 : 1);
}

/** Segundos por vuelta perdidos por desgaste con `w` vueltas-equivalentes de uso. */
function wearLoss(rate, w) {
  return rate * 0.9 * Math.pow(Math.max(0, w) / 24, 1.8) * LAP_SECONDS_PER_UNIT;
}

/** Desgaste visible (0–100 %) tras `w` vueltas-equivalentes. */
export function wearPercent(rate, w) {
  return Math.min(100, (100 * w * rate) / LIFE_LAPS);
}

/** Modo de cada vuelta (índice 1..laps) a partir de los cambios pedidos. */
export function modesByLapFrom(changes, laps) {
  const out = [null];
  for (let l = 1; l <= laps; l++) {
    let mode = "neutral";
    changes.forEach((c) => { if (c.fromLap <= l) mode = c.mode; });
    out.push(mode);
  }
  return out;
}

/** Probabilidad de caída y de avería en una vuelta concreta. */
export function lapFailureChances(liveRisk, laps, modeKey, rearWearPct, frontWearPct) {
  const perLap = 1 - Math.pow(1 - liveRisk.dnfChance, 1 / Math.max(1, laps));
  const m = RIDE_MODE_BY_KEY[modeKey] || RIDE_MODE_BY_KEY.neutral;
  const worn = Math.max(rearWearPct, frontWearPct);
  const wornMult = worn > 85 ? 1 + ((worn - 85) / 15) * 0.8 : 1;
  return {
    crash: perLap * liveRisk.crashShare * m.crash * wornMult,
    mechanical: perLap * (1 - liveRisk.crashShare),
    electricalShare: liveRisk.electricalShare,
  };
}

/* ------------------------------------------------------------------ */
/* Motor vuelta a vuelta (tus pilotos y los de la IA)                  */
/* ------------------------------------------------------------------ */

/**
 * ctx = { laps, weather, abrasion, allocation, pitSeconds }
 * rider = { front, rear, liveRisk: { dry, wet } }
 */
function newRideState(rider) {
  const tyre = { front: rider.front, rear: rider.rear };
  return { tyre, w: 0, onSet: 0, fitKey: null, fit: null, D: [0], wearF: [0], wearR: [0], tyreAt: [tyre], chances: [null] };
}

/**
 * Corre una vuelta: entrada a boxes al empezar la vuelta si `pitTo`
 * (nuevo juego de neumáticos), el modo pedido y el estado de la pista.
 * Guarda el tiempo acumulado respecto al ritmo base (D, + = más lento),
 * el desgaste y la probabilidad de abandono de la vuelta.
 */
function lapStep(s, ctx, l, modeKey, pitTo, liveRisk) {
  const cond = conditionAt(ctx.weather, l);
  let pitTime = 0;
  if (pitTo) {
    s.tyre = { front: pitTo.front, rear: pitTo.rear };
    s.w = 0;
    s.onSet = 0;
    s.fitKey = null;
    pitTime = ctx.pitSeconds;
  }
  const key = `${s.tyre.front}|${s.tyre.rear}|${cond}`;
  if (s.fitKey !== key) {
    s.fit = stintFit(s.tyre, cond, ctx, ctx.laps - l + 1);
    s.fitKey = key;
    s.mismatchLaps = 0;
  }
  const m = RIDE_MODE_BY_KEY[modeKey] || RIDE_MODE_BY_KEY.neutral;
  const temp = condTemp(ctx, cond);
  const abr = condAbrasion(ctx, cond);
  const rf = tyreWearRate(s.tyre.front, temp, abr, true);
  const rr = tyreWearRate(s.tyre.rear, temp, abr, false);
  const risk = liveRisk?.[cond] ?? liveRisk?.dry;
  const ch = risk
    ? lapFailureChances(risk, ctx.laps, modeKey, wearPercent(rr, s.w), wearPercent(rf, s.w))
    : { crash: 0, mechanical: 0, electricalShare: 0.35 };
  ch.crash *= s.fit.crash;
  s.w += m.wear;
  s.onSet += 1;
  const extraWear = 0.4 * (wearLoss(rf, s.w) - wearLoss(rf, s.onSet)) + 0.6 * (wearLoss(rr, s.w) - wearLoss(rr, s.onSet));
  const delta = m.pace + extraWear + s.fit.perLap + s.fit.grow * s.mismatchLaps + pitTime;
  s.mismatchLaps += 1;
  s.D[l] = s.D[l - 1] + delta;
  s.wearF[l] = wearPercent(rf, s.w);
  s.wearR[l] = wearPercent(rr, s.w);
  s.tyreAt[l] = s.tyre;
  s.chances[l] = { ...ch, cond, mismatch: s.fit.mismatch };
  return s.chances[l];
}

/** Sortea el abandono de una vuelta con sus probabilidades. */
export function rollLap(ch) {
  if (!ch) return null;
  const roll = Math.random();
  if (roll < ch.crash) return "crash";
  if (roll < ch.crash + ch.mechanical) return Math.random() < ch.electricalShare ? "electrical" : "mechanical";
  return null;
}

/**
 * Proyección completa de un piloto con su plan (modos y entradas a
 * boxes): tiempo acumulado, desgaste, neumáticos y riesgo de cada vuelta.
 * plan = { changes: [{fromLap, mode}], pits: [{lap, front, rear}] }
 */
export function projectRide(rider, ctx, plan) {
  const modes = modesByLapFrom(plan.changes || [], ctx.laps);
  const s = newRideState(rider);
  for (let l = 1; l <= ctx.laps; l++) {
    const pit = (plan.pits || []).find((p) => p.lap === l) || null;
    lapStep(s, ctx, l, modes[l], pit, rider.liveRisk);
  }
  return { modes, D: s.D, wearF: s.wearF, wearR: s.wearR, tyreAt: s.tyreAt, chances: s.chances };
}

/**
 * Termina la carrera de un piloto gestionado desde la vuelta
 * `rolledUpTo` + 1 con su plan (para "Saltar al resultado" o si el
 * directo no llegó a decidirla). Devuelve { crashLap, cause, D, tyres }.
 */
export function finishRide(rider, ctx, plan, rolledUpTo = 0) {
  const p = projectRide(rider, ctx, plan);
  for (let l = rolledUpTo + 1; l <= ctx.laps; l++) {
    const cause = rollLap(p.chances[l]);
    if (cause) return { crashLap: l, cause, D: p.D[l], tyres: p.tyreAt[l] };
  }
  return { crashLap: null, cause: null, D: p.D[ctx.laps], tyres: p.tyreAt[ctx.laps] };
}

/* ------------------------------------------------------------------ */
/* Estrategia de la IA                                                 */
/* ------------------------------------------------------------------ */

/**
 * ¿Entra a boxes la IA al empezar la vuelta `l`? Solo si lleva el
 * neumático equivocado para la pista y lo que perdería quedándose fuera
 * hasta el final supera lo que cuesta la parada. Unos reaccionan antes
 * que otros (al secarse la pista, más tarde: no se seca de golpe).
 */
function aiPitDecision(s, ctx, l, cond) {
  const kind = kindOf(s.tyre);
  const right = cond === "wet" ? "wet" : "dry";
  if (kind === right) return null;
  const left = ctx.laps - l + 1;
  const m = MISMATCH[`${kind}>${cond}`] || MISMATCH["dry>wet"];
  const lossIfStay = left * m.s + (m.grow * left * left) / 2;
  if (lossIfStay < ctx.pitSeconds * 1.1) return null;
  if (s.pitDelay == null) s.pitDelay = cond === "wet" ? (Math.random() < 0.7 ? 0 : 1) : Math.floor(Math.random() * 3);
  if ((s.waited || 0) < s.pitDelay) { s.waited = (s.waited || 0) + 1; return null; }
  s.pitDelay = null;
  s.waited = 0;
  return bestTyreFor(right, ctx, left);
}

/**
 * Modo que pide la IA a su piloto para la vuelta `l`, con lo que ve al
 * cruzar meta: su posición, las diferencias con el de delante y el de
 * detrás y cómo van sus neumáticos. Mismos modos que los tuyos.
 */
function aiLapMode({ s, ctx, cond, pos, ahead, behind, l, isSprint, farFromPoints }) {
  const { laps } = ctx;
  const kind = kindOf(s.tyre);
  const right = cond === "wet" ? "wet" : "dry";
  // Neumático equivocado: rodar con cuidado hasta poder cambiar
  if (kind !== right) return { mode: kind === "inter" ? "save1" : "save2", why: null };
  const left = laps - l + 1;
  const late = left <= Math.max(2, Math.round(laps * 0.15));
  const temp = condTemp(ctx, cond);
  const abr = condAbrasion(ctx, cond);
  const rf = tyreWearRate(s.tyre.front, temp, abr, true);
  const rr = tyreWearRate(s.tyre.rear, temp, abr, false);
  const wearNow = Math.max(wearPercent(rr, s.w), wearPercent(rf, s.w));
  const projEnd = Math.max(wearPercent(rr, s.w + left), wearPercent(rf, s.w + left));
  // Neumático al límite: no queda otra que levantar el pie
  if (wearNow >= 92) return { mode: "save2", why: "tyres" };
  if (wearNow >= 85) return { mode: "save1", why: "tyres" };
  // Final de carrera: a por el de delante o defenderse del de detrás
  if (late && ahead < 1 && pos <= 10) return { mode: s.aggr > 0.3 || pos <= 4 ? "attack2" : "attack1", why: "attack" };
  if (late && behind < 0.6) return { mode: "attack1", why: "attack" };
  // El neumático no llega al final a este ritmo: gestionarlo (los más
  // agresivos se la juegan)
  if (projEnd > 95 && l / laps < 0.75) return { mode: s.aggr > 0.5 ? "neutral" : "save1", why: "tyres" };
  if (farFromPoints) return { mode: "save1", why: "cruise" };
  // Solo, sin nadie cerca: asegurar el resultado
  if (ahead > 4 && behind > 4 && l / laps > 0.5) return { mode: "save1", why: "cruise" };
  // Neumático de sobra: los agresivos aprietan (y en el Sprint, más)
  if (projEnd < 70 && (s.aggr > 0.4 || (isSprint && s.aggr > 0))) return { mode: "attack1", why: "push" };
  return { mode: "neutral", why: null };
}

const KIND_SHORT = {
  dry: () => tx("slicks"),
  inter: () => tx("intermedios"),
  wet: () => tx("neumáticos de lluvia"),
};
export function tyreKindPhrase(kind) {
  return (KIND_SHORT[kind] || KIND_SHORT.dry)();
}

/** Línea de Dirección de carrera para una entrada a boxes. */
export function pitEventText(lap, name, tyre) {
  return tx("Vuelta {0}: {1} entra a boxes y sale con {2}.", lap, name, tyreKindPhrase(kindOf(tyre)));
}

/** Línea de Dirección de carrera para el cambio de tiempo. */
export function weatherEventText(weather) {
  if (weather?.changeLap == null) return null;
  return weather.startWet
    ? tx("Vuelta {0}: deja de llover y la pista empieza a secarse.", weather.changeLap)
    : tx("Vuelta {0}: empieza a llover.", weather.changeLap);
}

/**
 * Corre, vuelta a vuelta, la carrera de los pilotos de la IA: decide el
 * modo y las entradas a boxes con lo que ve en pista, suma el tiempo que
 * gana o pierde (igual que los tuyos) y sortea su abandono.
 * `frames` son los fotogramas base (diferencias con el líder por vuelta).
 * riders[id] = { front, rear, liveRisk } solo de la IA.
 * Devuelve adjust[id] = { D, crashLap, cause, tyres } y eventos por fotograma.
 */
export function planAiRace({ results, frames, riders, ctx, isSprint }) {
  const { laps } = ctx;
  const gaps = {};
  frames.forEach((f, lap) => f.order.forEach((r) => { (gaps[r.id] ||= [])[lap] = r.gap; }));
  const byId = Object.fromEntries(results.map((r) => [r.id, r]));
  const st = {};
  Object.entries(riders).forEach(([id, rd]) => {
    if (!gaps[id]) return;
    const r = byId[id];
    const aggr = Math.max(-1, Math.min(1, ((r?.adelantamientos ?? 60) - (r?.mental ?? 60)) / 30 + (Math.random() * 0.6 - 0.3)));
    st[id] = { ...newRideState(rd), aggr, mode: "neutral", out: null, told: {}, rd };
  });
  const pointsPlaces = isSprint ? 9 : 15;
  const events = {};
  const push = (frameIdx, text) => { (events[frameIdx] ||= []).push(text); };
  const wText = weatherEventText(ctx.weather);
  if (wText && ctx.weather.changeLap <= laps) push(ctx.weather.changeLap - 1, wText);
  const out = new Set();
  for (let l = 1; l <= laps; l++) {
    const cond = conditionAt(ctx.weather, l);
    const alive = results
      .filter((r) => gaps[r.id] && !out.has(r.id))
      .map((r) => ({ id: r.id, g: gaps[r.id][l - 1] + (st[r.id]?.D[l - 1] ?? 0) }))
      .sort((a, b) => a.g - b.g);
    const lastPointsGap = alive[Math.min(pointsPlaces, alive.length) - 1]?.g ?? Infinity;
    alive.forEach((x, i) => {
      const s = st[x.id];
      if (!s) return;
      const pos = i + 1;
      const name = byId[x.id]?.name;
      const pitTo = aiPitDecision(s, ctx, l, cond);
      if (pitTo && pos <= 8) push(l - 1, { text: pitEventText(l, name, pitTo), riderId: x.id, kind: "pit", lap: l });
      if (pitTo) { s.tyre = pitTo; s.w = 0; } // para decidir el modo con la goma nueva
      const ahead = i > 0 ? x.g - alive[i - 1].g : Infinity;
      const behind = i < alive.length - 1 ? alive[i + 1].g - x.g : Infinity;
      const farFromPoints = pos > pointsPlaces + 2 && x.g - lastPointsGap > 6 && l / laps > 0.4;
      const { mode, why } = aiLapMode({ s, ctx, cond, pos, ahead, behind, l, isSprint, farFromPoints });
      // En el directo solo se cuentan los cambios de los de delante
      if (pos <= 6 && mode !== s.mode) {
        if (why === "attack" && !s.told.attack) { push(l - 1, tx("Vuelta {0}: {1} aprieta el ritmo.", l, name)); s.told.attack = true; }
        if (why === "tyres" && !s.told.tyres) { push(l - 1, tx("Vuelta {0}: {1} levanta el pie para cuidar los neumáticos.", l, name)); s.told.tyres = true; }
      }
      s.mode = mode;
      const ch = lapStep(s, ctx, l, mode, pitTo, s.rd.liveRisk);
      const cause = rollLap(ch);
      if (cause) { s.out = { crashLap: l, cause }; out.add(x.id); }
    });
  }
  const adjust = {};
  Object.entries(st).forEach(([id, s]) => {
    adjust[id] = { D: s.D, crashLap: s.out?.crashLap ?? null, cause: s.out?.cause ?? null, tyres: s.tyre };
  });
  return { adjust, events };
}
