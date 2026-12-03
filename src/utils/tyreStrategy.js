import { COMPOUNDS, TRACK_TEMP_C, tyreAllocation } from "../data/tyres.js";

/**
 * Estrategia de neumáticos (modo "Gestionar GP").
 *
 * Cada compuesto tiene un agarre inicial, un ritmo de desgaste y una
 * ventana de temperatura. Con la temperatura real del asfalto, la
 * abrasión del circuito y las vueltas de la sesión se calcula el ritmo
 * vuelta a vuelta de cada combinación delantero/trasero:
 * - Blando: más rápido al principio, se degrada antes y sufre con calor.
 * - Duro: aguanta, pero en frío no llega a temperatura (y el delantero
 *   frío provoca caídas).
 * - Slicks con lluvia, o neumáticos de lluvia en seco: muy penalizados.
 *
 * La mejor combinación posible para las condiciones reales no penaliza
 * nada; el resto pierde rendimiento en proporción a lo que se aleja de
 * ella. Así la simulación de siempre sigue siendo la base y la
 * estrategia solo suma o resta encima.
 */

const WINDOW_HALF = 5; // °C a cada lado de la temperatura ideal del compuesto
const PERF_PER_UNIT = 50; // pasa de "unidades de ritmo" a puntos de rendimiento de la simulación
const LAP_SECONDS_PER_UNIT = 1.2; // para dibujar la evolución de diferencias en el directo
const SLICKS_IN_WET = { perfDelta: -80, dnfMult: 2.3 };

export function circuitAbrasion(circuit) {
  const tags = circuit?.tags || [];
  if (tags.includes("Alto desgaste de neumáticos")) return 1.35;
  if (tags.includes("Poco agarre")) return 0.9;
  return 1;
}

export function baseTrackTemp(circuitName) {
  return TRACK_TEMP_C[String(circuitName || "").trim()] ?? 38;
}

/** Previsión que ve el jugador antes de elegir neumáticos. */
export function buildSessionForecast({ circuitName, circuit, qualiWet, categoryKey, sessionKey, laps }) {
  const base = baseTrackTemp(circuitName);
  const abrasion = circuitAbrasion(circuit);
  const hardEvent = base >= 46 || abrasion > 1.2;
  const wetPct = circuit?.wetPct ?? 15;
  const rainPct = qualiWet
    ? 45 + Math.random() * 45
    : Math.min(55, Math.max(0, wetPct * 0.8 + (Math.random() * 18 - 6)));
  return {
    sessionKey,
    laps,
    rainPct: Math.round(rainPct / 5) * 5,
    trackTemp: Math.round(base + (Math.random() * 8 - 4)),
    abrasion,
    hardEvent,
    allocation: tyreAllocation(categoryKey, { hardEvent, superpole: sessionKey === "worldsbk-superpole" }),
  };
}

/** Tiempo real al salir a pista: llueve o no según la probabilidad prevista. */
export function resolveSessionWeather(forecast) {
  const isWet = Math.random() * 100 < forecast.rainPct;
  const trackTemp = isWet
    ? Math.round(forecast.trackTemp - 14 + (Math.random() * 4 - 2))
    : Math.round(forecast.trackTemp + (Math.random() * 6 - 3));
  return { isWet, trackTemp };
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

function kindOf(choice) {
  return COMPOUNDS[choice.rear]?.kind || "dry";
}

/**
 * Efecto de una elección en las condiciones reales: penalización de
 * rendimiento (≤ 0), multiplicador de abandono y curva de ritmo para
 * el directo (segundos ganados/perdidos acumulados en cada vuelta).
 */
export function tyreOutcome(choice, actual, forecast) {
  const { laps, abrasion, allocation } = forecast;
  const kind = kindOf(choice);
  const flat = { curve: null };
  if (actual.isWet) {
    if (kind === "dry") return { ...SLICKS_IN_WET, ...flat };
    if (kind === "inter") return { perfDelta: -18, dnfMult: 1.15, ...flat };
    return evaluateWithin(allocation.wet, choice, actual.trackTemp, abrasion * 0.6, laps);
  }
  if (kind === "wet") return { perfDelta: -Math.min(60, 25 + laps * 1.2), dnfMult: 1.1, ...flat };
  if (kind === "inter") return { perfDelta: -Math.min(40, 15 + laps * 0.8), dnfMult: 1.0, ...flat };
  return evaluateWithin(allocation.dry, choice, actual.trackTemp, abrasion, laps);
}

function evaluateWithin(options, choice, temp, abrasion, laps) {
  const best = bestCombo(options, temp, abrasion, laps);
  const mine = comboPace(choice.front, choice.rear, temp, abrasion, laps);
  const perfDelta = Math.max(-30, (mine.avg - best.avg) * PERF_PER_UNIT);
  const dnfMult = 1 + Math.min(0.6, mine.frontCold * 2) + Math.min(0.15, mine.rearHot * 0.01);
  // Curva para el directo: cuánto gana o pierde respecto a su ritmo medio, acumulado
  let acc = 0;
  const curve = [0];
  mine.pace.forEach((p) => { acc -= (p - mine.avg) * LAP_SECONDS_PER_UNIT; curve.push(acc); });
  return { perfDelta, dnfMult, curve };
}

/**
 * Elección de un equipo de la IA con la previsión (no con el tiempo
 * real): neumáticos de lluvia si es probable que llueva, intermedios
 * en la duda (si existen) y, en seco, la mejor combinación para la
 * temperatura prevista — o la segunda mejor de vez en cuando.
 */
export function aiTyreChoice(forecast) {
  const { allocation, rainPct, trackTemp, abrasion, laps } = forecast;
  if (allocation.inter && rainPct >= 35 && rainPct < 60 && Math.random() < 0.5) {
    return { front: allocation.inter.front[0], rear: allocation.inter.rear[0] };
  }
  if (rainPct >= 55 || (rainPct >= 40 && Math.random() < (rainPct - 35) / 30)) {
    const best = bestCombo(allocation.wet, trackTemp - 14, abrasion * 0.6, laps);
    return { front: best.front, rear: best.rear };
  }
  const ranked = [];
  allocation.dry.front.forEach((front) => allocation.dry.rear.forEach((rear) => {
    ranked.push({ front, rear, avg: comboPace(front, rear, trackTemp, abrasion, laps).avg });
  }));
  ranked.sort((a, b) => b.avg - a.avg);
  const pick = ranked.length > 1 && Math.random() < 0.25 ? ranked[1] : ranked[0];
  return { front: pick.front, rear: pick.rear };
}

/** Elección por defecto en la pantalla: compuestos intermedios de seco. */
export function defaultTyreChoice(forecast) {
  const { dry } = forecast.allocation;
  return { front: dry.front[Math.floor((dry.front.length - 1) / 2)], rear: dry.rear[Math.floor((dry.rear.length - 1) / 2)] };
}

/**
 * Contexto que recibe la simulación: para cada piloto de la categoría
 * jugada, su elección (la tuya o la de la IA) y su efecto real.
 * `entries` son las entradas de la carrera (buildEntries), que ya
 * incluyen sustitutos.
 */
export function buildTyreContext(entries, playerChoices, forecast, actual) {
  const byTeam = {};
  const byRider = {};
  entries.forEach((e) => {
    let choice = playerChoices?.[e.id];
    if (!choice) {
      if (!byTeam[e.teamId]) byTeam[e.teamId] = aiTyreChoice(forecast);
      choice = byTeam[e.teamId];
    }
    byRider[e.id] = { ...choice, ...tyreOutcome(choice, actual, forecast) };
  });
  return { byRider, forecast, actual };
}

/** Ventana de temperatura de asfalto (°C) en la que mejor trabaja un compuesto. */
export function compoundWindow(key) {
  const c = COMPOUNDS[key];
  if (!c) return null;
  const ideal = c.kind === "dry" ? 47 - 18 * c.soft : 26 - 8 * c.soft;
  return [Math.round(ideal - WINDOW_HALF), Math.round(ideal + WINDOW_HALF)];
}
