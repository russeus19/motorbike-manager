import { tx } from "../i18n/index.js";
import { COMPOUNDS, TRACK_TEMP_C, tyreAllocation } from "../data/tyres.js";

/**
 * Estrategia de carrera de un GP gestionado: neumáticos (nuevos y usados,
 * limitados por fin de semana), pista que se moja o se seca durante la
 * carrera (nivel de agua del 0 al 100 %), entradas a boxes (flag-to-flag)
 * y modos de pilotaje. Todo vuelta a vuelta y con las mismas fórmulas
 * para tus pilotos y para los de la IA.
 *
 * Cada compuesto tiene un agarre inicial, un ritmo de desgaste y una
 * ventana de temperatura:
 * - Blando: más agarre al principio, se degrada antes y sufre con calor.
 * - Duro: aguanta, pero en frío no llega a temperatura (y el delantero
 *   frío provoca caídas).
 * - Según el agua en pista, cada tipo (slick, intermedio, lluvia) pierde
 *   segundos por vuelta y aumenta el riesgo de caída.
 *
 * La simulación de siempre da el ritmo base de cada piloto (sin
 * neumáticos); la estrategia suma o resta tiempo encima, vuelta a vuelta.
 */

const WINDOW_HALF = 5; // °C a cada lado de la temperatura ideal del compuesto
const PERF_PER_UNIT = 50; // "unidades de ritmo" → puntos de rendimiento de la simulación
const PERF_TO_SECONDS = 0.18; // puntos de rendimiento → segundos (como buildClassificationDisplay)
const LAP_SECONDS_PER_UNIT = 1.2;
const WET_TEMP_DROP = 14; // °C menos de asfalto con la pista mojada del todo
const RAIN_RAMP = 2; // vueltas que tarda la pista en mojarse cuando llueve
const DRY_RAMP = 5; // vueltas que tarda en secarse cuando deja de llover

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
  if (categoryKey === "moto2" || categoryKey === "moto3" || categoryKey === "moto3junior" || categoryKey === "moto2ech" || categoryKey === "moto4ec") return 38;
  return 33;
}

/* ------------------------------------------------------------------ */
/* Clima                                                               */
/* ------------------------------------------------------------------ */

/**
 * Lo que se sabe antes de salir: el estado de la pista en parrilla (se
 * ve, con su nivel de agua) y la previsión de que cambie durante la
 * carrera, con la ventana de vueltas en la que se espera el cambio.
 */
export function buildSessionForecast({ circuitName, circuit, qualiWet, categoryKey, sessionKey, laps }) {
  const base = baseTrackTemp(circuitName);
  const abrasion = circuitAbrasion(circuit);
  const hardEvent = base >= 46 || abrasion > 1.2;
  const wetPct = circuit?.wetPct ?? 15;
  // El % de lluvia del circuito es el de carreras con lluvia en algún
  // momento: unas dos terceras partes salen ya en mojado y el tercio
  // restante empieza en seco y le llega la lluvia a mitad. Con la
  // clasificación en mojado, todo es más probable (mismo fin de semana).
  const p = Math.min(0.9, Math.max(0, wetPct / 100));
  const wetStartIfDryQuali = p / 15 / (1 - p);
  const startWet = Math.random() < (qualiWet ? 0.6 : wetStartIfDryQuali);
  const startW = startWet ? Math.round((0.45 + Math.random() * 0.55) * 20) / 20 : 0;
  const rainLater = p / 3 / (0.8 * p + (1 - p) * (1 - wetStartIfDryQuali));
  const rainChance = qualiWet ? Math.min(0.6, rainLater * 2) : rainLater;
  const changePct = startWet
    ? 25 + Math.random() * 35
    : Math.min(60, rainChance * 100 * (0.75 + Math.random() * 0.5));
  const center = Math.round(laps * (0.3 + Math.random() * 0.45));
  const half = Math.max(1, Math.round(laps * 0.15));
  const dryTemp = Math.round(base + (Math.random() * 8 - 4));
  return {
    sessionKey,
    laps,
    startWet,
    startW,
    changePct: Math.round(changePct / 5) * 5,
    window: [Math.max(2, center - half), Math.max(2, Math.min(laps, center + half))],
    dryTemp,
    trackTemp: Math.round(dryTemp - WET_TEMP_DROP * startW),
    abrasion,
    hardEvent,
    pitSeconds: pitLossSeconds(categoryKey),
    allocation: tyreAllocation(categoryKey, { hardEvent, superpole: sessionKey === "worldsbk-superpole" }),
  };
}

/**
 * Al salir a pista se decide si cambia el tiempo, en qué vuelta y, si
 * llueve, con qué intensidad (de llovizna que deja la pista húmeda a
 * lluvia que la moja del todo).
 */
export function resolveSessionWeather(forecast) {
  const changes = Math.random() * 100 < (forecast.changePct ?? 0);
  const [a, b] = forecast.window ?? [2, 2];
  const dryTemp = Math.round((forecast.dryTemp ?? forecast.trackTemp ?? 38) + (Math.random() * 6 - 3));
  const startW = forecast.startW ?? (forecast.startWet ? 1 : 0);
  return {
    startWet: startW > 0,
    startW,
    changeLap: changes ? a + Math.floor(Math.random() * (b - a + 1)) : null,
    peak: Math.round((0.4 + Math.random() * 0.6) * 20) / 20,
    dryTemp,
    wetTemp: dryTemp - WET_TEMP_DROP,
  };
}

/** Nivel de agua en pista (0 seca … 1 mojada del todo) en la vuelta `lap`. */
export function wetnessAt(weather, lap) {
  if (!weather) return 0;
  const startW = weather.startW ?? (weather.startWet ? 1 : 0);
  if (weather.changeLap == null || lap < weather.changeLap) return startW;
  const k = lap - weather.changeLap + 1;
  if (startW > 0) return Math.max(0, Math.round(startW * (1 - k / DRY_RAMP) * 100) / 100);
  const peak = weather.peak ?? 1;
  return Math.min(peak, Math.round(((peak * k) / RAIN_RAMP) * 100) / 100);
}

/** "wet" o "dry" según el agua en pista (para textos y lesiones). */
export function conditionAt(weather, lap) {
  return wetnessAt(weather, lap) >= 0.5 ? "wet" : "dry";
}

/** Nivel medio de agua de la carrera (para mezclar el ritmo base seco/mojado). */
export function meanWetness(weather, laps) {
  let s = 0;
  for (let l = 1; l <= laps; l++) s += wetnessAt(weather, l);
  return s / Math.max(1, laps);
}

export function wetnessLabel(w) {
  if (w >= 0.6) return tx("Mojada");
  if (w > 0.05) return tx("Húmeda");
  return tx("Seca");
}

/* ------------------------------------------------------------------ */
/* Neumáticos                                                          */
/* ------------------------------------------------------------------ */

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

function bestCombo(options, temp, abrasion, laps, usable = null) {
  let best = null;
  options.front.forEach((front) => options.rear.forEach((rear) => {
    if (usable && !usable(front, rear)) return;
    const c = comboPace(front, rear, temp, abrasion, laps);
    if (!best || c.avg > best.avg) best = { front, rear, avg: c.avg };
  }));
  return best;
}

export function kindOf(choice) {
  return COMPOUNDS[choice?.rear]?.kind || "dry";
}

function trackTempAt(ctx, w) {
  return ctx.weather.dryTemp + (ctx.weather.wetTemp - ctx.weather.dryTemp) * w;
}
function abrasionAt(ctx, w) {
  return ctx.abrasion * (1 - 0.4 * w);
}

/**
 * Segundos por vuelta que pierde cada tipo de neumático con un nivel de
 * agua `w`, respecto al mejor posible. Referencias reales: con slicks en
 * mojado se pierden más de 10 s por vuelta; con lluvia en seco, 2–3 s y
 * cada vez más según se deshace la goma; el intermedio es el mejor en
 * pista húmeda.
 */
export function kindLoss(kind, w) {
  if (kind === "dry") return 10 * Math.pow(w, 1.6);
  if (kind === "wet") return 2.5 * Math.pow(1 - w, 1.4);
  const d = w > 0.45 ? (w - 0.45) / 0.55 : (0.45 - w) / 0.45;
  return 1.6 * d * d;
}
/** Segundos que se suman cada vuelta más que se rueda así (goma que se destroza). */
function kindGrow(kind, w) {
  if (kind === "wet") return 0.12 * Math.pow(1 - w, 1.4);
  if (kind === "inter") return (0.06 * Math.max(0, 0.3 - w)) / 0.3;
  return 0;
}
/** Multiplicador de caídas de cada tipo según el agua. */
function kindCrash(kind, w) {
  if (kind === "dry") return 1 + 5 * Math.pow(w, 1.5);
  if (kind === "wet") return 1 + 0.3 * (1 - w);
  return 1 + 0.3 * Math.abs(w - 0.45);
}

/**
 * Lo que cuesta el compuesto elegido dentro de su tipo (frente al mejor
 * para la temperatura y las vueltas que quedan) y su efecto en caídas
 * (delantero frío, trasero sobrecalentado).
 */
function compoundFit(tyre, kind, w, ctx, lapsLeft) {
  const opts = ctx.allocation[kind];
  if (kind === "inter" || !opts) return { perLap: 0, crash: 1 };
  const n = Math.max(1, lapsLeft);
  const temp = trackTempAt(ctx, w);
  const abr = abrasionAt(ctx, w);
  const best = bestCombo(opts, temp, abr, n);
  const mine = comboPace(tyre.front, tyre.rear, temp, abr, n);
  const units = Math.min(30, Math.max(0, (best.avg - mine.avg) * PERF_PER_UNIT));
  const weight = kind === "dry" ? 1 - w : w;
  return {
    perLap: ((units * PERF_TO_SECONDS) / n) * weight,
    crash: 1 + (Math.min(0.6, mine.frontCold * 2) + Math.min(0.15, mine.rearHot * 0.01)) * weight,
  };
}

/** Ventana de temperatura de asfalto (°C) en la que mejor trabaja un compuesto. */
export function compoundWindow(key) {
  const c = COMPOUNDS[key];
  if (!c) return null;
  const ideal = c.kind === "dry" ? 47 - 18 * c.soft : 26 - 8 * c.soft;
  return [Math.round(ideal - WINDOW_HALF), Math.round(ideal + WINDOW_HALF)];
}

/* ------------------------------------------------------------------ */
/* Juegos de neumáticos del fin de semana                              */
/* ------------------------------------------------------------------ */

const isGpClass = (cat) => cat === "motogp" || cat === "moto2" || cat === "moto3" || cat === "moto3junior" || cat === "moto2ech" || cat === "moto4ec";

/**
 * Juegos con los que cada piloto llega a las carreras del fin de semana,
 * tras libres y clasificación. Parte de las asignaciones reales (MotoGP
 * 2025: 5 delanteros por compuesto y 12 traseros de seco; WorldSBK, unos
 * 8 por compuesto); lo que queda para carrera es una estimación.
 * stock[axle][compuesto] = { new: n, used: [vueltas de uso de cada usado] }
 */
export function initialStock(categoryKey, { hardEvent = false } = {}) {
  const all = tyreAllocation(categoryKey, { hardEvent, superpole: true });
  const sbk = !isGpClass(categoryKey);
  const stock = { front: {}, rear: {} };
  const usedLaps = (min, max) => Math.round(min + Math.random() * (max - min));
  ["front", "rear"].forEach((axle) => {
    all.dry[axle].forEach((key) => {
      if (key === "pi-scq") { stock[axle][key] = { new: 2, used: [] }; return; }
      const nUsed = axle === "rear" ? 2 : 1;
      stock[axle][key] = {
        new: sbk ? 3 : 2,
        used: Array.from({ length: nUsed }, () => (axle === "rear" ? usedLaps(4, 9) : usedLaps(3, 6))),
      };
    });
    (all.inter?.[axle] || []).forEach((key) => { stock[axle][key] = { new: 2, used: [] }; });
    all.wet[axle].forEach((key) => { stock[axle][key] = { new: 3, used: [] }; });
  });
  return stock;
}

export function stockLeft(stock, axle, key) {
  const s = stock?.[axle]?.[key];
  return s ? s.new + s.used.length : 0;
}

/** Saca un juego del stock (nuevo, o el usado de `usedLaps` vueltas). Devuelve una copia. */
export function takeFromStock(stock, axle, key, usedLaps = null) {
  const next = { front: { ...stock.front }, rear: { ...stock.rear } };
  const s = next[axle][key];
  if (!s) return next;
  if (usedLaps == null) next[axle][key] = { ...s, new: Math.max(0, s.new - 1) };
  else {
    const i = s.used.indexOf(usedLaps);
    next[axle][key] = { ...s, used: i >= 0 ? [...s.used.slice(0, i), ...s.used.slice(i + 1)] : s.used };
  }
  return next;
}

/** Devuelve al stock un juego ya usado, con sus vueltas de uso. */
export function returnToStock(stock, axle, key, laps) {
  const next = { front: { ...stock.front }, rear: { ...stock.rear } };
  const s = next[axle][key] || { new: 0, used: [] };
  next[axle][key] = { ...s, used: [...s.used, Math.round(laps * 10) / 10] };
  return next;
}

/** El mejor juego disponible de un eje: nuevo si queda; si no, el usado menos gastado. */
export function bestSource(stock, axle, key) {
  const s = stock?.[axle]?.[key];
  if (!s) return null;
  if (s.new > 0) return { used: null };
  if (s.used.length) return { used: Math.min(...s.used) };
  return null;
}

/**
 * Mejor juego disponible de un tipo ("dry", "inter", "wet") para lo que
 * queda de carrera con el agua `w`, según lo que quede en el stock.
 * Devuelve { front, rear, wF0, wR0, srcF, srcR } o null.
 */
export function pickTyre(kind, ctx, lapsLeft, stock, w = kind === "dry" ? 0 : 1) {
  const options = ctx.allocation[kind];
  if (!options) return null;
  const usable = stock ? (f, r) => stockLeft(stock, "front", f) > 0 && stockLeft(stock, "rear", r) > 0 : null;
  const best = bestCombo(options, trackTempAt(ctx, w), abrasionAt(ctx, w), Math.max(1, lapsLeft), usable);
  if (!best) return null;
  const srcF = stock ? bestSource(stock, "front", best.front) : { used: null };
  const srcR = stock ? bestSource(stock, "rear", best.rear) : { used: null };
  return { front: best.front, rear: best.rear, wF0: srcF.used ?? 0, wR0: srcR.used ?? 0, srcF, srcR };
}

/** Elección por defecto en la pantalla: compuestos intermedios del tipo que pide la pista, nuevos. */
export function defaultTyreChoice(forecast, stock = null) {
  const w = forecast.startW ?? (forecast.startWet ? 1 : 0);
  const kind = w >= 0.6 || !forecast.allocation.inter ? (w >= 0.35 ? "wet" : "dry") : (w > 0.2 ? "inter" : "dry");
  const o = forecast.allocation[kind];
  const pickMid = (axle, list) => {
    const mid = list[Math.floor((list.length - 1) / 2)];
    if (!stock || stockLeft(stock, axle, mid) > 0) return mid;
    return list.find((k) => stockLeft(stock, axle, k) > 0) ?? mid;
  };
  const front = pickMid("front", o.front);
  const rear = pickMid("rear", o.rear);
  return { kind, front, rear, srcF: bestSource(stock, "front", front) ?? { used: null }, srcR: bestSource(stock, "rear", rear) ?? { used: null } };
}

/**
 * Neumáticos con los que sale un equipo de la IA: el tipo que pide la
 * pista en parrilla (la ve) y la mejor combinación disponible en su
 * stock — o la segunda de vez en cuando en seco.
 */
export function aiStartChoice(forecast, ctx, stock) {
  const w = forecast.startW ?? 0;
  let kind = "dry";
  if (w >= 0.35) kind = "wet";
  if (forecast.allocation.inter && w > 0.2 && w < 0.7) kind = "inter";
  if (kind === "dry" && forecast.allocation.inter && forecast.changePct >= 50 && Math.random() < 0.15) kind = "inter";
  const pick = pickTyre(kind, ctx, forecast.laps, stock, w) || pickTyre(kind, ctx, forecast.laps, null, w);
  if (kind !== "dry" || Math.random() >= 0.25) return pick;
  // A veces, la segunda mejor combinación de seco
  const temp = trackTempAt(ctx, 0);
  const ranked = [];
  forecast.allocation.dry.front.forEach((front) => forecast.allocation.dry.rear.forEach((rear) => {
    if (stock && (stockLeft(stock, "front", front) === 0 || stockLeft(stock, "rear", rear) === 0)) return;
    ranked.push({ front, rear, avg: comboPace(front, rear, temp, ctx.abrasion, forecast.laps).avg });
  }));
  ranked.sort((a, b) => b.avg - a.avg);
  const alt = ranked[1];
  if (!alt) return pick;
  const srcF = bestSource(stock, "front", alt.front) ?? { used: null };
  const srcR = bestSource(stock, "rear", alt.rear) ?? { used: null };
  return { front: alt.front, rear: alt.rear, wF0: srcF.used ?? 0, wR0: srcR.used ?? 0, srcF, srcR };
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
  { key: "attack2", pace: -0.3, wear: 1.4, crash: 2.6, limits: 0.12 },
  { key: "attack1", pace: -0.16, wear: 1.18, crash: 1.6, limits: 0.06 },
  { key: "neutral", pace: 0, wear: 1, crash: 1, limits: 0.03 },
  { key: "save1", pace: 0.15, wear: 0.84, crash: 0.65, limits: 0.015 },
  { key: "save2", pace: 0.3, wear: 0.7, crash: 0.45, limits: 0.01 },
];

/**
 * Límites de pista (reglamento de MotoGP): no cuentan en la primera
 * vuelta; a las 3 infracciones llega un aviso y a las 5, una vuelta
 * larga de penalización, que hay que cumplir en las 3 vueltas
 * siguientes (si quedan menos, se cambia por el tiempo equivalente).
 * `limits` de cada modo es la probabilidad de pisar fuera en una vuelta.
 */
export const LIMITS_WARNING = 3;
export const LIMITS_PENALTY = 5;
export const LONG_LAP_SECONDS = 2.5;
export const LONG_LAP_WINDOW = 3;
export function limitsChance(modeKey, w, lap) {
  if (lap < 2) return 0;
  return (RIDE_MODE_BY_KEY[modeKey] || RIDE_MODE_BY_KEY.neutral).limits * (1 + 0.3 * w);
}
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

/** Desgaste (%) de un juego usado de `laps` vueltas, en condiciones de seco. */
export function usedWearPercent(key, laps, ctx, isFront) {
  return wearPercent(tyreWearRate(key, trackTempAt(ctx, 0), abrasionAt(ctx, 0), isFront), laps);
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

/** Riesgo base mezclado entre seco y mojado según el agua. */
function riskAt(liveRisk, w) {
  const d = liveRisk?.dry;
  const m = liveRisk?.wet ?? d;
  if (!d) return null;
  return {
    dnfChance: d.dnfChance + (m.dnfChance - d.dnfChance) * w,
    crashShare: d.crashShare + (m.crashShare - d.crashShare) * w,
    electricalShare: d.electricalShare,
  };
}

/* ------------------------------------------------------------------ */
/* Motor vuelta a vuelta (tus pilotos y los de la IA)                  */
/* ------------------------------------------------------------------ */

/**
 * ctx = { laps, weather, abrasion, allocation, pitSeconds }
 * rider = { front, rear, wF0, wR0, liveRisk: { dry, wet } }
 */
function newRideState(rider) {
  const tyre = { front: rider.front, rear: rider.rear, wF0: rider.wF0 || 0, wR0: rider.wR0 || 0, srcF: rider.srcF, srcR: rider.srcR };
  return {
    tyre, wF: tyre.wF0, wR: tyre.wR0, onSet: 0, grow: 0, fitKey: null, fit: null,
    D: [0], wearF: [0], wearR: [0], tyreAt: [tyre], chances: [null], pitLaps: [], sets: [],
    limits: 0, limitLaps: [], longLapDue: null, longLapLaps: [], longLapTimeLap: null,
  };
}

/** Cierra el juego que lleva puesto (para devolverlo al stock al acabar). */
function closeSet(s, keep) {
  s.sets.push({ ...s.tyre, endWF: s.wF, endWR: s.wR, keep });
}

/**
 * Corre una vuelta: entrada a boxes al empezar la vuelta si `pitTo`
 * (nuevo juego de neumáticos), el modo pedido y el agua en pista.
 * Guarda el tiempo acumulado respecto al ritmo base (D, + = más lento),
 * el desgaste y la probabilidad de abandono de la vuelta.
 */
function lapStep(s, ctx, l, modeKey, pitTo, liveRisk, limitHit = false, serveLongLap = false) {
  const w = wetnessAt(ctx.weather, l);
  let pitTime = 0;
  if (pitTo) {
    closeSet(s, true);
    s.tyre = { ...pitTo };
    s.wF = pitTo.wF0 || 0;
    s.wR = pitTo.wR0 || 0;
    s.onSet = 0;
    s.grow = 0;
    s.fitKey = null;
    s.pitLaps.push(l);
    pitTime = ctx.pitSeconds;
  }
  const kind = kindOf(s.tyre);
  const key = `${s.tyre.front}|${s.tyre.rear}|${Math.round(w * 10)}`;
  if (s.fitKey !== key) {
    s.fit = compoundFit(s.tyre, kind, w, ctx, ctx.laps - l + 1);
    s.fitKey = key;
  }
  const m = RIDE_MODE_BY_KEY[modeKey] || RIDE_MODE_BY_KEY.neutral;
  const temp = trackTempAt(ctx, w);
  const abr = abrasionAt(ctx, w);
  const rf = tyreWearRate(s.tyre.front, temp, abr, true);
  const rr = tyreWearRate(s.tyre.rear, temp, abr, false);
  const risk = riskAt(liveRisk, w);
  const ch = risk
    ? lapFailureChances(risk, ctx.laps, modeKey, wearPercent(rr, s.wR), wearPercent(rf, s.wF))
    : { crash: 0, mechanical: 0, electricalShare: 0.35 };
  ch.crash *= s.fit.crash * kindCrash(kind, w);
  s.wF += m.wear;
  s.wR += m.wear;
  s.onSet += 1;
  const extraWear = 0.4 * (wearLoss(rf, s.wF) - wearLoss(rf, s.onSet)) + 0.6 * (wearLoss(rr, s.wR) - wearLoss(rr, s.onSet));
  const typeLoss = kindLoss(kind, w) + s.grow;
  s.grow += kindGrow(kind, w);
  // Vuelta larga pendiente: se cumple en esta vuelta
  let penalty = 0;
  // Vuelta larga pendiente: se cumple cuando se pide o, como tarde, en
  // la última vuelta del plazo
  if (s.longLapDue && (serveLongLap || l >= s.longLapDue.deadline)) {
    penalty += LONG_LAP_SECONDS;
    s.longLapDue = null;
    s.longLapLaps.push(l);
  }
  if (limitHit) {
    s.limits += 1;
    s.limitLaps.push(l);
    if (s.limits === LIMITS_PENALTY) {
      if (ctx.laps - l >= LONG_LAP_WINDOW) s.longLapDue = { issued: l, deadline: l + LONG_LAP_WINDOW };
      else s.longLapTimeLap = l; // sin vueltas suficientes: tiempo equivalente al final
    }
  }
  if (s.longLapTimeLap != null && l === ctx.laps) penalty += LONG_LAP_SECONDS;
  s.D[l] = s.D[l - 1] + m.pace + extraWear + s.fit.perLap + typeLoss + pitTime + penalty;
  s.wearF[l] = wearPercent(rf, s.wF);
  s.wearR[l] = wearPercent(rr, s.wR);
  s.tyreAt[l] = s.tyre;
  s.chances[l] = { ...ch, w, typeLoss, kind, limits: limitsChance(modeKey, w, l) };
  return s.chances[l];
}

/** Sortea el abandono de una vuelta (con dos números al azar dados, o nuevos). */
export function rollLap(ch, u1 = Math.random(), u2 = Math.random()) {
  if (!ch) return null;
  if (u1 < ch.crash) return "crash";
  if (u1 < ch.crash + ch.mechanical) return u2 < ch.electricalShare ? "electrical" : "mechanical";
  return null;
}

/**
 * Proyección completa de un piloto con su plan (modos y entradas a
 * boxes): tiempo acumulado, desgaste, neumáticos y riesgo de cada vuelta.
 * plan = { changes: [{fromLap, mode}], pits: [{lap, front, rear, wF0, wR0, srcF, srcR}] }
 */
export function projectRide(rider, ctx, plan) {
  const modes = modesByLapFrom(plan.changes || [], ctx.laps);
  const s = newRideState(rider);
  for (let l = 1; l <= ctx.laps; l++) {
    const pit = (plan.pits || []).find((p) => p.lap === l) || null;
    const due = s.longLapDue;
    lapStep(s, ctx, l, modes[l], pit, rider.liveRisk, (plan.limits || []).includes(l), plan.longLapAt === l);
    if (due && !s.longLapDue) s.longLapServed = { ...due, lap: l };
  }
  // Vuelta larga: cuándo se impuso, plazo y en qué vuelta se cumple
  const issued = s.limitLaps[LIMITS_PENALTY - 1] ?? null;
  const longLap = issued == null ? null
    : s.longLapTimeLap != null ? { issued, timePenalty: true }
      : { issued, deadline: issued + LONG_LAP_WINDOW, servedLap: s.longLapLaps[0] ?? null };
  return {
    modes, D: s.D, wearF: s.wearF, wearR: s.wearR, tyreAt: s.tyreAt, chances: s.chances, pitLaps: s.pitLaps,
    limitLaps: s.limitLaps, longLapLaps: s.longLapLaps, longLap, state: s,
  };
}

/**
 * Juegos usados en la carrera de un piloto (para el stock): los que
 * cambió en boxes y el último, con sus vueltas de uso. Si abandona, el
 * último no se aprovecha.
 */
export function setsUsed(proj, crashLap) {
  const s = proj.state;
  const last = crashLap ?? proj.D.length - 1;
  const k = proj.pitLaps.filter((l) => l <= last).length;
  const sets = s.sets.slice(0, k); // cada uno se cerró al entrar a boxes
  if (crashLap) sets.push({ ...s.tyreAt[crashLap], keep: false });
  else sets.push({ ...s.tyre, endWF: s.wF, endWR: s.wR, keep: true });
  return sets;
}

/** Aplica al stock los juegos usados por un piloto en una carrera. */
export function consumeSets(stock, sets) {
  let next = stock;
  sets.forEach((set) => {
    next = takeFromStock(next, "front", set.front, set.srcF?.used ?? null);
    next = takeFromStock(next, "rear", set.rear, set.srcR?.used ?? null);
    if (set.keep) {
      next = returnToStock(next, "front", set.front, set.endWF);
      next = returnToStock(next, "rear", set.rear, set.endWR);
    }
  });
  return next;
}

/** Stock que le queda a un piloto descontando la salida y las paradas ya pedidas. */
export function stockAfter(stock, start, pits = []) {
  let next = stock;
  [start, ...pits].forEach((t) => {
    if (!t) return;
    next = takeFromStock(next, "front", t.front, t.srcF?.used ?? null);
    next = takeFromStock(next, "rear", t.rear, t.srcR?.used ?? null);
  });
  return next;
}

/**
 * Termina la carrera de un piloto gestionado desde la vuelta
 * `rolledUpTo` + 1 con su plan (para "Saltar al resultado" o si el
 * directo no llegó a decidirla). Devuelve { crashLap, cause }.
 */
export function finishRide(rider, ctx, plan, rolledUpTo = 0, battleLaps = null) {
  const p = projectRide(rider, ctx, plan);
  const limits = [...(plan.limits || [])];
  for (let l = rolledUpTo + 1; l <= ctx.laps; l++) {
    const ch = battleLaps?.has(l) ? { ...p.chances[l], crash: p.chances[l].crash * TEAMMATE_BATTLE_CRASH } : p.chances[l];
    const cause = rollLap(ch);
    if (cause) return { crashLap: l, cause, limits };
    if (Math.random() < p.chances[l].limits) limits.push(l);
  }
  return { crashLap: null, cause: null, limits };
}

/* ------------------------------------------------------------------ */
/* Azar reproducible (para que la IA reaccione sin cambiar el pasado)  */
/* ------------------------------------------------------------------ */

export function seededRandom(seed, ...parts) {
  const str = `${seed}|${parts.join("|")}`;
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  let t = (h + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/* ------------------------------------------------------------------ */
/* Estrategia de la IA                                                 */
/* ------------------------------------------------------------------ */

/** Segundos que perdería un tipo de neumático en las vueltas que quedan, si el agua sigue la tendencia actual. */
function expectedTypeLoss(kind, wNow, trend, left, growNow = 0) {
  let total = 0;
  let g = growNow;
  // Que se seca, se ve venir; cuánto va a llover, no: si está empezando
  // a llover, solo se cuenta con la vuelta siguiente.
  const horizon = trend < 0 ? Infinity : 1;
  for (let k = 0; k < left; k++) {
    const w = Math.max(0, Math.min(1, wNow + trend * Math.min(k + 1, horizon)));
    total += kindLoss(kind, w) + g;
    g += kindGrow(kind, w);
  }
  return total;
}

/**
 * ¿Entra a boxes la IA al empezar la vuelta `l`? Mira cómo estaba la
 * pista en la vuelta anterior y hacia dónde va, y para si lo que
 * perdería quedándose fuera hasta el final supera la parada más lo que
 * perdería con el otro neumático. Unos reaccionan antes que otros.
 */
function aiPitDecision(s, ctx, l, seed, id) {
  const left = ctx.laps - l + 1;
  if (left < 2 || l < 2) return null;
  const wPrev = wetnessAt(ctx.weather, l - 1);
  const wPrev2 = wetnessAt(ctx.weather, Math.max(1, l - 2));
  const trend = Math.max(-0.3, Math.min(0.5, wPrev - wPrev2));
  const kind = kindOf(s.tyre);
  const stay = expectedTypeLoss(kind, wPrev, trend, left, s.grow);
  let best = null;
  ["dry", "inter", "wet"].forEach((k) => {
    if (k === kind || !ctx.allocation[k]) return;
    const cost = ctx.pitSeconds + expectedTypeLoss(k, wPrev, trend, left);
    if (!best || cost < best.cost) best = { k, cost };
  });
  if (!best || best.cost + 2 >= stay) { s.waited = 0; s.pitDelay = null; return null; }
  if (s.pitDelay == null) {
    const u = seededRandom(seed, id, l, "delay");
    s.pitDelay = trend > 0 ? (u < 0.7 ? 0 : 1) : Math.floor(u * 3);
  }
  if ((s.waited || 0) < s.pitDelay) { s.waited = (s.waited || 0) + 1; return null; }
  s.pitDelay = null;
  s.waited = 0;
  const wNext = Math.max(0, Math.min(1, wPrev + trend));
  return pickTyre(best.k, ctx, left, s.stock, wNext);
}

/**
 * Modo que pide la IA a su piloto para la vuelta `l`, con lo que ve al
 * cruzar meta: su posición, las diferencias con el de delante y el de
 * detrás y cómo van sus neumáticos. Mismos modos que los tuyos.
 */
function aiLapMode({ s, ctx, pos, ahead, behind, l, isSprint, farFromPoints }) {
  const { laps } = ctx;
  const w = wetnessAt(ctx.weather, Math.max(1, l - 1));
  const kind = kindOf(s.tyre);
  // Neumático que no va con la pista: rodar con cuidado hasta poder cambiar
  if (kindLoss(kind, w) >= 1) return { mode: kind === "dry" ? "save2" : "save1", why: null };
  const left = laps - l + 1;
  const late = left <= Math.max(2, Math.round(laps * 0.15));
  const temp = trackTempAt(ctx, w);
  const abr = abrasionAt(ctx, w);
  const rf = tyreWearRate(s.tyre.front, temp, abr, true);
  const rr = tyreWearRate(s.tyre.rear, temp, abr, false);
  const wearNow = Math.max(wearPercent(rr, s.wR), wearPercent(rf, s.wF));
  const projEnd = Math.max(wearPercent(rr, s.wR + left), wearPercent(rf, s.wF + left));
  // Neumático al límite: no queda otra que levantar el pie
  if (wearNow >= 92) return { mode: "save2", why: "tyres" };
  if (wearNow >= 85) return { mode: "save1", why: "tyres" };
  // Final de carrera: a por el de delante o defenderse del de detrás
  if (late && ahead < 1 && pos <= 10) return { mode: s.aggr > 0.3 || pos <= 4 ? "attack2" : "attack1", why: "attack" };
  if (late && behind < 0.6) return { mode: "attack1", why: "attack" };
  // Se le acerca alguien con ritmo: defenderse
  if (behind < 0.4 && s.lastBehind != null && s.lastBehind - behind > 0.25 && pos <= 10) return { mode: "attack1", why: "defend" };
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

/** Línea de Dirección de carrera al imponerse la vuelta larga. */
export function longLapIssuedText(lap, name, laps) {
  return laps - lap >= LONG_LAP_WINDOW
    ? tx("Vuelta {0}: vuelta larga para {1} por límites de pista; debe cumplirla antes del final de la vuelta {2}.", lap, name, lap + LONG_LAP_WINDOW)
    : tx("Vuelta {0}: {1} recibe {2} s de penalización por límites de pista.", lap, name, LONG_LAP_SECONDS.toLocaleString());
}

/** Línea de Dirección de carrera para una entrada a boxes. */
export function pitEventText(lap, name, tyre) {
  return tx("Vuelta {0}: {1} entra a boxes y sale con {2}.", lap, name, tyreKindPhrase(kindOf(tyre)));
}

/** Líneas de Dirección de carrera del cambio de tiempo, por fotograma. */
export function weatherEvents(weather, laps) {
  const out = {};
  if (weather?.changeLap == null || weather.changeLap > laps) return out;
  const c = weather.changeLap;
  if ((weather.startW ?? 0) > 0) {
    (out[c - 1] ||= []).push(tx("Vuelta {0}: deja de llover y la pista empieza a secarse.", c));
    for (let l = c; l <= laps; l++) {
      if (wetnessAt(weather, l) === 0) { (out[l - 1] ||= []).push(tx("Vuelta {0}: la pista ya está seca.", l)); break; }
    }
  } else {
    (out[c - 1] ||= []).push((weather.peak ?? 1) < 0.6 ? tx("Vuelta {0}: empieza a lloviznar.", c) : tx("Vuelta {0}: empieza a llover.", c));
  }
  return out;
}

/**
 * Corre, vuelta a vuelta, la carrera de los pilotos de la IA: decide el
 * modo y las entradas a boxes con lo que ve en pista — incluidos tus
 * pilotos (players[id] = { D, crashLap }) —, suma el tiempo que gana o
 * pierde (igual que los tuyos) y sortea su abandono. Con la misma
 * semilla y lo mismo de tus pilotos sale siempre lo mismo: así se puede
 * volver a calcular cada vez que cambias algo, sin tocar lo ya corrido.
 * `frames` son los fotogramas base (diferencias con el líder por vuelta).
 * riders[id] = { front, rear, wF0, wR0, srcF, srcR, liveRisk, stock } solo de la IA.
 */
export function planAiRace({ results, frames, riders, ctx, isSprint, seed, players = {} }) {
  const { laps } = ctx;
  const gaps = {};
  frames.forEach((f, lap) => f.order.forEach((r) => { (gaps[r.id] ||= [])[lap] = r.gap; }));
  const byId = Object.fromEntries(results.map((r) => [r.id, r]));
  const st = {};
  Object.entries(riders).forEach(([id, rd]) => {
    if (!gaps[id]) return;
    const r = byId[id];
    const noise = seededRandom(seed, id, "aggr") * 0.6 - 0.3;
    const aggr = Math.max(-1, Math.min(1, ((r?.adelantamientos ?? 60) - (r?.mental ?? 60)) / 30 + noise));
    st[id] = { ...newRideState(rd), aggr, mode: "neutral", out: null, told: {}, rd, stock: stockAfter(rd.stock, rd), lastBehind: null };
  });
  const pointsPlaces = isSprint ? 9 : 15;
  const events = weatherEvents(ctx.weather, laps);
  const push = (frameIdx, ev) => { (events[frameIdx] ||= []).push(ev); };
  const out = new Set();
  for (let l = 1; l <= laps; l++) {
    const alive = results
      .filter((r) => gaps[r.id] && !out.has(r.id) && !(players[r.id]?.crashLap != null && players[r.id].crashLap <= l - 1))
      .map((r) => ({ id: r.id, g: gaps[r.id][l - 1] + (st[r.id]?.D[l - 1] ?? players[r.id]?.D?.[l - 1] ?? 0) }))
      .sort((a, b) => a.g - b.g);
    const lastPointsGap = alive[Math.min(pointsPlaces, alive.length) - 1]?.g ?? Infinity;
    alive.forEach((x, i) => {
      const s = st[x.id];
      if (!s) return;
      const pos = i + 1;
      const name = byId[x.id]?.name;
      const pitTo = aiPitDecision(s, ctx, l, seed, x.id);
      if (pitTo) {
        s.stock = stockAfter(s.stock, pitTo);
        if (pos <= 8) push(l - 1, { text: pitEventText(l, name, pitTo), riderId: x.id, kind: "pit", lap: l });
      }
      const ahead = i > 0 ? x.g - alive[i - 1].g : Infinity;
      const behind = i < alive.length - 1 ? alive[i + 1].g - x.g : Infinity;
      const farFromPoints = pos > pointsPlaces + 2 && x.g - lastPointsGap > 6 && l / laps > 0.4;
      const probe = pitTo ? { ...s, tyre: pitTo, wF: pitTo.wF0, wR: pitTo.wR0 } : s;
      const { mode, why } = aiLapMode({ s: probe, ctx, pos, ahead, behind, l, isSprint, farFromPoints });
      s.lastBehind = behind;
      // En el directo solo se cuentan los cambios de los de delante
      if (pos <= 6 && mode !== s.mode) {
        if ((why === "attack" || why === "defend") && !s.told.attack) {
          push(l - 1, tx("Vuelta {0}: {1} aprieta el ritmo.", l, name));
          s.told.attack = true;
        }
        if (why === "tyres" && !s.told.tyres) {
          push(l - 1, tx("Vuelta {0}: {1} levanta el pie para cuidar los neumáticos.", l, name));
          s.told.tyres = true;
        }
      }
      s.mode = mode;
      const hit = seededRandom(seed, x.id, l, "limits") < limitsChance(mode, wetnessAt(ctx.weather, l), l);
      const warnBefore = s.limits;
      // La IA cumple la vuelta larga cuando tiene hueco detrás (o al final del plazo)
      const serve = !!s.longLapDue && behind > LONG_LAP_SECONDS + 0.3;
      const ch = lapStep(s, ctx, l, mode, pitTo, s.rd.liveRisk, hit, serve);
      if (pos <= 8 && hit && s.limits === LIMITS_WARNING && warnBefore < LIMITS_WARNING) {
        push(l, { text: tx("Vuelta {0}: aviso por límites de pista a {1}.", l, name), riderId: x.id, kind: "lap", lap: l });
      }
      if (pos <= 8 && hit && s.limits === LIMITS_PENALTY) push(l, { text: longLapIssuedText(l, name, ctx.laps), riderId: x.id, kind: "lap", lap: l });
      if (pos <= 8 && s.longLapLaps.includes(l)) {
        push(l, { text: tx("Vuelta {0}: {1} cumple la vuelta larga por límites de pista.", l, name), riderId: x.id, kind: "lap", lap: l });
      }
      const cause = rollLap(ch, seededRandom(seed, x.id, l, "fail"), seededRandom(seed, x.id, l, "cause"));
      if (cause) { s.out = { crashLap: l, cause }; out.add(x.id); }
    });
  }
  const adjust = {};
  Object.entries(st).forEach(([id, s]) => {
    const proj = { D: s.D, tyreAt: s.tyreAt, pitLaps: s.pitLaps, state: s };
    adjust[id] = {
      D: s.D, crashLap: s.out?.crashLap ?? null, cause: s.out?.cause ?? null, tyres: s.tyre,
      pitLaps: s.pitLaps, longLapLaps: s.longLapLaps, sets: setsUsed(proj, s.out?.crashLap ?? null),
    };
  });
  return { adjust, events };
}

/**
 * Vuelta rápida de la carrera, vuelta a vuelta: el ritmo de cada piloto
 * (su tirada de vuelta rápida de siempre) más lo que gana o pierde en
 * cada vuelta por modo, neumáticos y agua. No cuentan la primera vuelta
 * ni las vueltas en que entra a boxes.
 * byRider[id] = { D, crashLap, pitLaps }
 */
export function fastestLapOf({ results, ctx, byRider, refLap = 100 }) {
  let best = null;
  results.forEach((r) => {
    const a = byRider[r.id];
    if (!a?.D || r.crashed) return;
    const last = a.crashLap ? a.crashLap - 1 : ctx.laps;
    const roll = Number.isFinite(r.bestLapRoll) ? r.bestLapRoll : 0;
    for (let l = 2; l <= last; l++) {
      if (a.pitLaps?.includes(l) || a.longLapLaps?.includes(l)) continue;
      const t = refLap * (1 + 0.08 * wetnessAt(ctx.weather, l)) + (a.D[l] - a.D[l - 1]) - 0.04 * roll;
      if (!best || t < best.t) best = { id: r.id, t };
    }
  });
  return best?.id ?? null;
}

/* ------------------------------------------------------------------ */
/* Órdenes de equipo (tus pilotos: 2, o 1-3 en equipos de otras plazas) */
/* ------------------------------------------------------------------ */

const ORDER_GAP = 0.3; // décimas a las que se queda el que no puede pasar
const SWAP_RANGE = 2; // el de detrás tiene que estar a menos de esto para el intercambio

/**
 * Aplica las órdenes de equipo a la carrera de tus pilotos (dos, o los
 * que tenga el equipo).
 * orders = [{ fromLap, mode: "free" | "hold" | "swap" }]; el orden entre
 * ellos se toma al final de la vuelta anterior a la orden.
 * - hold: nadie adelanta al compañero que tiene delante; se queda a unas
 *   décimas y el tiempo que pierde no lo recupera.
 * - swap: el primer compañero que llega a menos de 2 s del que tiene
 *   delante pasa (el de delante le deja); después, posiciones mantenidas.
 *   Con dos pilotos es exactamente el intercambio entre ellos.
 * gaps[id][lap]: diferencia base (fotogramas); D[id]: tiempo de su plan;
 * crash[id]: vuelta de abandono o null.
 * Devuelve el tiempo extra de cada uno (acumulado por vuelta), los
 * eventos y la "factura" en moral (yielded: cedió; heldFasterIds: los
 * retenidos siendo más rápidos; heldFaster: el primero de ellos).
 */
export function applyTeamOrders({ ids, gaps, D, crash, orders, laps, names }) {
  const list = (ids || []).filter(Boolean);
  const extra = Object.fromEntries(list.map((id) => [id, [0]]));
  const out = { extra, events: {}, yielded: null, heldFaster: null, heldFasterIds: [], swappedLap: null };
  if (list.length < 2 || !orders?.length) {
    for (let l = 1; l <= laps; l++) list.forEach((id) => extra[id].push(0));
    return out;
  }
  const g = (id, l, ex) => (gaps[id]?.[l] ?? 0) + (D[id]?.[l] ?? 0) + ex;
  const orderAt = (l) => {
    let o = null;
    orders.forEach((x) => { if (x.fromLap <= l) o = x; });
    return o && o.mode !== "free" ? o : null;
  };
  const carry = Object.fromEntries(list.map((id) => [id, 0]));
  const heldLoss = Object.fromEntries(list.map((id) => [id, 0]));
  let rank = null; // de delante a atrás, fijado al dar la orden
  let swapDone = false;
  let lastOrder = null;
  for (let l = 1; l <= laps; l++) {
    const o = orderAt(l);
    const alive = (id) => crash[id] == null || l < crash[id];
    if (o !== lastOrder) {
      // Nueva orden: el orden entre ellos al final de la vuelta anterior
      lastOrder = o;
      swapDone = false;
      if (o) rank = [...list].sort((x, y) => g(x, l - 1, carry[x]) - g(y, l - 1, carry[y]));
    }
    const run = o ? rank.filter(alive) : [];
    if (run.length >= 2) {
      if (o.mode === "swap" && !swapDone) {
        for (let i = 0; i < run.length - 1; i++) {
          const front = run[i];
          const rear = run[i + 1];
          const gf = g(front, l, carry[front]);
          const gr = g(rear, l, carry[rear]);
          if (gr - gf < SWAP_RANGE) {
            // El de delante levanta y deja pasar
            carry[front] = Math.max(carry[front], gr + ORDER_GAP - (gaps[front]?.[l] ?? 0) - (D[front]?.[l] ?? 0));
            swapDone = true;
            out.yielded = front;
            out.swappedLap = l;
            (out.events[l] ||= []).push(tx("Vuelta {0}: orden de equipo — {1} deja pasar a {2}.", l, names?.[front] ?? "", names?.[rear] ?? ""));
            const a = rank.indexOf(front);
            const b = rank.indexOf(rear);
            [rank[a], rank[b]] = [rank[b], rank[a]];
            break;
          }
        }
      } else {
        // Mantener posiciones: de delante a atrás, nadie pasa al de delante
        for (let i = 1; i < run.length; i++) {
          const front = run[i - 1];
          const rear = run[i];
          const need = g(front, l, carry[front]) + ORDER_GAP - (gaps[rear]?.[l] ?? 0) - (D[rear]?.[l] ?? 0);
          if (need > carry[rear]) { heldLoss[rear] += need - carry[rear]; carry[rear] = need; }
          if (heldLoss[rear] > 1 && !out.heldFasterIds.includes(rear)) out.heldFasterIds.push(rear);
        }
      }
    }
    list.forEach((id) => extra[id].push(carry[id]));
  }
  out.heldFaster = out.heldFasterIds[0] ?? null;
  return out;
}

/** Vueltas en que dos de tus pilotos van pegados (menos de medio segundo)
 * con libertad para luchar. Devuelve el conjunto de vueltas (cualquier
 * pareja) y, en `.byRider`, las de cada piloto: solo arriesga más el que
 * está en la pelea. */
export function teammateBattleLaps({ ids, gaps, D, extra, orders, laps }) {
  const list = (ids || []).filter(Boolean);
  const close = new Set();
  close.byRider = Object.fromEntries(list.map((id) => [id, new Set()]));
  if (list.length < 2) return close;
  const at = (id, l) => (gaps[id]?.[l] ?? 0) + (D[id]?.[l] ?? 0) + (extra?.[id]?.[l] ?? 0);
  for (let l = 2; l <= laps; l++) {
    let o = null;
    (orders || []).forEach((x) => { if (x.fromLap <= l) o = x; });
    if (o && o.mode !== "free") continue;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (Math.abs(at(list[i], l - 1) - at(list[j], l - 1)) < 0.5) {
          close.add(l);
          close.byRider[list[i]].add(l);
          close.byRider[list[j]].add(l);
        }
      }
    }
  }
  return close;
}
export const TEAMMATE_BATTLE_CRASH = 1.3;
