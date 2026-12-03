import { tx } from "../i18n/index.js";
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

/* ------------------------------------------------------------------ */
/* Modos de pilotaje en directo (GP gestionado)                        */
/* ------------------------------------------------------------------ */

/**
 * Lo que le pides a un piloto durante la carrera.
 * - pace: segundos por vuelta respecto a su ritmo normal (negativo = más rápido).
 * - wear: multiplicador del desgaste de los neumáticos.
 * - crash: multiplicador del riesgo de caída (no afecta a las averías).
 *
 * Calibrado para que ninguno sea gratis: apretar toda la carrera gana
 * tiempo pero gasta los neumáticos (que luego cuestan tiempo) y
 * multiplica las caídas; reservar pierde tiempo ahora y lo devuelve en
 * forma de neumático y menos riesgo. Ver docs en la respuesta de diseño.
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

/**
 * Simula, vuelta a vuelta, lo que cambia para un piloto según los modos
 * que se le van pidiendo, respecto a haber ido "neutral" toda la carrera
 * (que es lo que ya trae la simulación base).
 * modesByLap[l] = modo de la vuelta l (1..laps).
 * Devuelve el tiempo acumulado ganado/perdido al final de cada vuelta
 * (D[0..laps], positivo = más lento) y el desgaste de cada neumático.
 */
export function rideProjection({ front, rear, temp, abrasion, laps, modesByLap }) {
  const rf = tyreWearRate(front, temp, abrasion, true);
  const rr = tyreWearRate(rear, temp, abrasion, false);
  const D = [0];
  const wearF = [0];
  const wearR = [0];
  let w = 0;
  for (let l = 1; l <= laps; l++) {
    const m = RIDE_MODE_BY_KEY[modesByLap[l]] || RIDE_MODE_BY_KEY.neutral;
    w += m.wear;
    const extraWear = 0.4 * (wearLoss(rf, w) - wearLoss(rf, l)) + 0.6 * (wearLoss(rr, w) - wearLoss(rr, l));
    D.push(D[l - 1] + m.pace + extraWear);
    wearF.push(wearPercent(rf, w));
    wearR.push(wearPercent(rr, w));
  }
  return { D, wearF, wearR, rateF: rf, rateR: rr };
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
  };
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

/**
 * Sortea si un piloto abandona en la vuelta `lap` (caída o avería),
 * con el modo de esa vuelta y el desgaste con el que la empieza.
 * Devuelve null o { crashLap, cause }.
 */
export function rollLapFailure(liveRisk, laps, lap, modeKey, proj) {
  if (!liveRisk) return null;
  const { crash, mechanical } = lapFailureChances(liveRisk, laps, modeKey, proj.wearR[lap - 1] ?? 0, proj.wearF[lap - 1] ?? 0);
  const roll = Math.random();
  if (roll < crash) return { crashLap: lap, cause: "crash" };
  if (roll < crash + mechanical) return { crashLap: lap, cause: Math.random() < liveRisk.electricalShare ? "electrical" : "mechanical" };
  return null;
}

/**
 * Termina la carrera de un piloto gestionado desde la vuelta
 * `rolledUpTo` + 1 con los modos pedidos (para "Saltar al resultado" o
 * si el directo no llegó a decidirla). rider = { front, rear, liveRisk };
 * ctx = { temp, abrasion, laps }. Devuelve { crashLap, cause, D }.
 */
export function finishRide(rider, ctx, changes = [], rolledUpTo = 0, failure = null) {
  const modes = modesByLapFrom(changes, ctx.laps);
  const proj = rideProjection({ front: rider.front, rear: rider.rear, temp: ctx.temp, abrasion: ctx.abrasion, laps: ctx.laps, modesByLap: modes });
  let fail = failure;
  for (let l = rolledUpTo + 1; !fail && l <= ctx.laps; l++) fail = rollLapFailure(rider.liveRisk, ctx.laps, l, modes[l], proj);
  return fail ? { ...fail, D: proj.D[fail.crashLap] } : { crashLap: null, cause: null, D: proj.D[ctx.laps] };
}

/* ------------------------------------------------------------------ */
/* Estrategia de la IA en un GP gestionado                             */
/* ------------------------------------------------------------------ */

/**
 * Modo que pide la IA a su piloto para la vuelta `l`, con lo que ve al
 * cruzar meta: su posición, las diferencias con el de delante y el de
 * detrás y cómo van sus neumáticos. Mismos modos que los tuyos.
 */
function aiLapMode({ s, pos, ahead, behind, l, laps, isSprint, farFromPoints }) {
  const left = laps - l + 1;
  const late = left <= Math.max(2, Math.round(laps * 0.15));
  const wearNow = Math.max(wearPercent(s.rr, s.w), wearPercent(s.rf, s.w));
  const projEnd = Math.max(wearPercent(s.rr, s.w + left), wearPercent(s.rf, s.w + left));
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

/**
 * Corre, vuelta a vuelta, la carrera de los pilotos de la IA con sus
 * modos: decide el modo de cada vuelta con lo que ve en pista, suma el
 * tiempo que gana o pierde (ritmo y desgaste, igual que los tuyos) y
 * sortea su abandono con el mismo riesgo por vuelta.
 * `frames` son los fotogramas base (diferencias con el líder por vuelta).
 * Devuelve adjust[id] = { D, crashLap, cause } y eventos para el directo.
 */
export function planAiRace({ results, frames, laps, playerIds, temp, abrasion, isSprint }) {
  const gaps = {};
  frames.forEach((f, lap) => f.order.forEach((r) => { (gaps[r.id] ||= [])[lap] = r.gap; }));
  const byId = Object.fromEntries(results.map((r) => [r.id, r]));
  const st = {};
  results.forEach((r) => {
    if (playerIds.includes(r.id) || !r.liveRisk || !gaps[r.id]) return;
    const aggr = Math.max(-1, Math.min(1, ((r.adelantamientos ?? 60) - (r.mental ?? 60)) / 30 + (Math.random() * 0.6 - 0.3)));
    st[r.id] = {
      rf: tyreWearRate(r.tyres?.front, temp, abrasion, true),
      rr: tyreWearRate(r.tyres?.rear, temp, abrasion, false),
      aggr, w: 0, D: [0], mode: "neutral", out: null, told: {},
    };
  });
  const pointsPlaces = isSprint ? 9 : 15;
  const events = {};
  const out = new Set();
  for (let l = 1; l <= laps; l++) {
    const alive = results
      .filter((r) => gaps[r.id] && !out.has(r.id))
      .map((r) => ({ id: r.id, g: gaps[r.id][l - 1] + (st[r.id]?.D[l - 1] ?? 0) }))
      .sort((a, b) => a.g - b.g);
    const lastPointsGap = alive[Math.min(pointsPlaces, alive.length) - 1]?.g ?? Infinity;
    alive.forEach((x, i) => {
      const s = st[x.id];
      if (!s) return;
      const pos = i + 1;
      const ahead = i > 0 ? x.g - alive[i - 1].g : Infinity;
      const behind = i < alive.length - 1 ? alive[i + 1].g - x.g : Infinity;
      const farFromPoints = pos > pointsPlaces + 2 && x.g - lastPointsGap > 6 && l / laps > 0.4;
      const { mode, why } = aiLapMode({ s, pos, ahead, behind, l, laps, isSprint, farFromPoints });
      const m = RIDE_MODE_BY_KEY[mode];
      // En el directo solo se cuentan los cambios de los de delante
      if (pos <= 6 && mode !== s.mode) {
        const name = byId[x.id].name;
        if (why === "attack" && !s.told.attack) { (events[l - 1] ||= []).push(tx("Vuelta {0}: {1} aprieta el ritmo.", l, name)); s.told.attack = true; }
        if (why === "tyres" && !s.told.tyres) { (events[l - 1] ||= []).push(tx("Vuelta {0}: {1} levanta el pie para cuidar los neumáticos.", l, name)); s.told.tyres = true; }
      }
      s.mode = mode;
      const fail = rollLapFailure(byId[x.id].liveRisk, laps, l, mode, {
        wearR: { [l - 1]: wearPercent(s.rr, s.w) }, wearF: { [l - 1]: wearPercent(s.rf, s.w) },
      });
      s.w += m.wear;
      s.D[l] = s.D[l - 1] + m.pace + 0.4 * (wearLoss(s.rf, s.w) - wearLoss(s.rf, l)) + 0.6 * (wearLoss(s.rr, s.w) - wearLoss(s.rr, l));
      if (fail) { s.out = fail; out.add(x.id); }
    });
  }
  const adjust = {};
  Object.entries(st).forEach(([id, s]) => { adjust[id] = { D: s.D, crashLap: s.out?.crashLap ?? null, cause: s.out?.cause ?? null }; });
  return { adjust, events };
}
