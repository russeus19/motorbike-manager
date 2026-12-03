/**
 * Modelo de pista para la vista 2D de carrera.
 *
 * La simulación del juego ya decide el resultado y, vuelta a vuelta,
 * la diferencia de cada piloto con el líder (utils/liveRace.js). Este
 * módulo no cambia nada de eso: solo convierte esos tiempos en una
 * posición sobre el trazado en cada instante, con un movimiento creíble.
 *
 * 1. Perfil de velocidad del circuito. A partir de la forma del trazado
 *    se calcula la curvatura de cada tramo. Con ella sale la velocidad
 *    máxima en curva (agarre lateral), y se aplican aceleración y
 *    frenada limitadas. Así las motos van lentas en las curvas, rápidas
 *    en las rectas y frenan antes de cada curva.
 * 2. Zonas de adelantamiento. Lo que un piloto gana o pierde en una
 *    vuelta se reparte sobre todo en las frenadas, así que los
 *    adelantamientos se ven donde se ven en la realidad: al final de
 *    las rectas.
 */

const V_MAX = 92; // m/s (~330 km/h)
const A_LAT = 15; // m/s², agarre lateral máximo
const A_BRAKE = 13; // m/s², frenada
const A_ACC = 10; // m/s², aceleración a baja velocidad (cae con la velocidad)
const W_BRAKE_SHARE = 0.65; // parte de la ganancia/pérdida que se concentra en frenadas

export function buildTrackModel(track) {
  const pts = track.points;
  const n = pts.length;
  const seg = [];
  let totalUnits = 0;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    seg.push(d);
    totalUnits += d;
  }
  const metersPerUnit = (track.lengthKm * 1000) / totalUnits;
  const dsM = seg.map((d) => d * metersPerUnit);

  // Curvatura (circunferencia por tres puntos separados ~15 m)
  const k = Math.max(1, Math.round(15 / (totalUnits * metersPerUnit / n)));
  const kappa = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    const p = pts[(i - k + n) % n], q = pts[i], r = pts[(i + k) % n];
    const a = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const b = Math.hypot(r[0] - q[0], r[1] - q[1]);
    const c = Math.hypot(r[0] - p[0], r[1] - p[1]);
    const area2 = Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    const kUnits = a * b * c > 0 ? (2 * area2) / (a * b * c) : 0;
    kappa[i] = kUnits / metersPerUnit;
  }
  // suavizado de la curvatura
  const smooth = kappa.map((_, i) => {
    let s = 0;
    for (let j = -3; j <= 3; j++) s += kappa[(i + j + n) % n];
    return s / 7;
  });

  const vLim = smooth.map((kv) => Math.min(V_MAX, kv > 1e-6 ? Math.sqrt(A_LAT / kv) : V_MAX));
  const v = vLim.slice();
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const acc = A_ACC * (1 - v[i] / V_MAX) + 1;
      v[j] = Math.min(v[j], vLim[j], Math.sqrt(v[i] * v[i] + 2 * acc * dsM[i]));
    }
    for (let i = n - 1; i >= 0; i--) {
      const j = (i + 1) % n;
      v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * A_BRAKE * dsM[i]));
    }
  }

  // Tiempo acumulado (F) y peso de frenada acumulado (B), ambos 0..1
  const dt = dsM.map((d, i) => d / ((v[i] + v[(i + 1) % n]) / 2));
  const lapTimeNatural = dt.reduce((s, x) => s + x, 0);
  const brake = v.map((vi, i) => Math.max(0, vi - v[(i + 1) % n]));
  const brakeTotal = brake.reduce((s, x) => s + x, 0) || 1;
  const F = [0], W = [0];
  for (let i = 0; i < n; i++) {
    F.push(F[i] + dt[i] / lapTimeNatural);
    const b = brake[i] / brakeTotal;
    W.push(W[i] + (1 - W_BRAKE_SHARE) * (dt[i] / lapTimeNatural) + W_BRAKE_SHARE * b);
  }
  // Límite para que el reparto nunca haga "retroceder" a una moto
  let minRatio = Infinity;
  for (let i = 0; i < n; i++) {
    const dW = W[i + 1] - W[i];
    if (dW > 1e-9) minRatio = Math.min(minRatio, (F[i + 1] - F[i]) / dW);
  }

  // Normales (para colocar la parrilla de salida en varias columnas)
  const normals = pts.map((_, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    return [-dy / len, dx / len];
  });

  // Zonas de frenada más fuertes (para situar las caídas)
  const brakeSpots = brake
    .map((b, i) => [b, i])
    .sort((x, y) => y[0] - x[0])
    .slice(0, Math.max(4, Math.round(n / 40)))
    .map(([, i]) => i);

  const model = { n, pts, normals, F, W, minRatio, metersPerUnit, lengthM: track.lengthKm * 1000, lapTimeNatural, brakeSpots, speeds: v };
  model.pit = buildPitLane(model);
  return model;
}

/**
 * Calle de boxes esquemática: paralela a la recta de meta, desde unos
 * 300 m antes de la línea hasta unos 250 m después, en el lado que deja
 * más sitio (los trazados no traen el pit lane real).
 */
const PIT_ENTRY_M = 300;
const PIT_EXIT_M = 250;
function buildPitLane(model) {
  const { n, pts, normals, lengthM } = model;
  const entry = -PIT_ENTRY_M / lengthM;
  const exit = PIT_EXIT_M / lengthM;
  const test = 18; // unidades del dibujo
  const skip = Math.ceil(n * (exit - entry)) + Math.round(n * 0.04);
  const room = (side) => {
    let min = Infinity;
    for (let k = 0; k <= 20; k++) {
      const f = entry + ((exit - entry) * k) / 20;
      const i = Math.round((((f % 1) + 1) % 1) * n) % n;
      const x = pts[i][0] + normals[i][0] * side * test;
      const y = pts[i][1] + normals[i][1] * side * test;
      for (let j = 0; j < n; j++) {
        const d = Math.min(Math.abs(j - i), n - Math.abs(j - i));
        if (d < skip) continue;
        min = Math.min(min, Math.hypot(pts[j][0] - x, pts[j][1] - y));
      }
    }
    return min;
  };
  return { entry, exit, side: room(1) >= room(-1) ? 1 : -1 };
}

/** Punto (x, y) a una fracción 0..1 de la vuelta, más un desplazamiento lateral en metros. */
export function pointAt(model, frac, lateralM = 0) {
  const { n, pts, normals, metersPerUnit } = model;
  const f = ((frac % 1) + 1) % 1;
  const pos = f * n;
  const i = Math.floor(pos) % n;
  const j = (i + 1) % n;
  const t = pos - Math.floor(pos);
  const x = pts[i][0] + (pts[j][0] - pts[i][0]) * t;
  const y = pts[i][1] + (pts[j][1] - pts[i][1]) * t;
  if (!lateralM) return [x, y];
  const off = lateralM / metersPerUnit;
  return [x + normals[i][0] * off, y + normals[i][1] * off];
}

/* ---------------- Línea de tiempo de cada piloto ---------------- */

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

const GRID_COLUMNS = 3;
const GRID_ROW_M = 9;
const GRID_COL_M = 4.5;
const LAUNCH_S = 3;

/**
 * A partir de los fotogramas por vuelta de buildLiveRaceSimulation
 * (diferencia de cada piloto con el líder al cruzar meta) construye,
 * para cada piloto, el instante en que cruza meta en cada vuelta.
 */
export function buildRaceTimeline(model, frames, laps, lapSeconds, stopsById = null) {
  const finalIds = new Set((frames[laps]?.order || []).map((r) => r.id));
  const riders = {};
  frames.forEach((frame, lap) => {
    frame.order.forEach((r) => {
      if (!riders[r.id]) riders[r.id] = { info: r, gaps: [], lastLap: 0 };
      riders[r.id].gaps[lap] = r.gap;
      riders[r.id].lastLap = lap;
    });
  });
  const gridOrder = [...(frames[0]?.order || [])];

  const list = Object.values(riders).map((rd) => {
    const crashed = !finalIds.has(rd.info.id);
    const gridIdx = Math.max(0, gridOrder.findIndex((r) => r.id === rd.info.id));
    const T = rd.gaps.map((g, lap) => LAUNCH_S + lap * lapSeconds + (g ?? 0));
    let crash = null;
    if (crashed) {
      const crashLap = Math.max(1, rd.lastLap);
      if (T[crashLap] == null) T[crashLap] = T[crashLap - 1] + lapSeconds;
      const spots = model.brakeSpots;
      const spot = spots[Math.floor(hashString(rd.info.id) * spots.length)];
      const frac = spot / model.n;
      crash = { lap: crashLap, frac };
    }
    const row = Math.floor(gridIdx / GRID_COLUMNS);
    const col = gridIdx % GRID_COLUMNS;
    return {
      id: rd.info.id,
      info: rd.info,
      T,
      crash,
      gridDistM: 6 + row * GRID_ROW_M + (col === 1 ? GRID_ROW_M / 3 : col === 2 ? (2 * GRID_ROW_M) / 3 : 0),
      gridLateralM: (col - 1) * GRID_COL_M,
      finishTime: crashed ? null : T[laps],
      // Paradas en boxes: segundos perdidos al cruzar la línea k (vuelta k + 1)
      stops: stopsById?.[rd.info.id] || null,
    };
  });
  list.forEach((r) => {
    if (r.crash) r.crash.time = timeAtProgress(model, r, lapSeconds, r.crash.lap - 1 + r.crash.frac);
  });
  const finishers = list.filter((r) => r.finishTime != null);
  const endTime = finishers.length ? Math.max(...finishers.map((r) => r.finishTime)) : LAUNCH_S + laps * lapSeconds;
  return { riders: list, laps, lapSeconds, endTime };
}

function lapDelta(model, rider, lap, lapSeconds) {
  const D = rider.T[lap + 1] - rider.T[lap] - (rider.stops?.[lap] || 0);
  let delta = D - lapSeconds;
  const lim = 0.9 * lapSeconds * model.minRatio;
  if (delta < -lim) delta = -lim;
  return delta;
}

/** Instante en que un piloto alcanza un progreso dado (vueltas, con decimales). */
export function timeAtProgress(model, rider, lapSeconds, progress) {
  const lap = Math.max(0, Math.floor(progress));
  const frac = progress - lap;
  if (rider.T[lap + 1] == null) return rider.T[lap] ?? Infinity;
  // Vuelta con parada: de la línea a la salida del pit lane va despacio
  // (limitador y cambio); el resto de la vuelta, a ritmo normal.
  const stop = rider.stops?.[lap] || 0;
  if (stop) {
    const b = model.pit.exit;
    const tb = lapSeconds * fracTime(model, b);
    if (frac <= b) return rider.T[lap] + (frac / b) * (stop + tb);
    return normalTime(model, rider, lapSeconds, lap, frac) + stop;
  }
  return normalTime(model, rider, lapSeconds, lap, frac);
}

function fracTime(model, frac) {
  const pos = frac * model.n;
  const i = Math.min(model.n - 1, Math.floor(pos));
  return model.F[i] + (model.F[i + 1] - model.F[i]) * (pos - i);
}

function normalTime(model, rider, lapSeconds, lap, frac) {
  const pos = frac * model.n;
  const i = Math.min(model.n - 1, Math.floor(pos));
  const t = pos - i;
  const f = model.F[i] + (model.F[i + 1] - model.F[i]) * t;
  const w = model.W[i] + (model.W[i + 1] - model.W[i]) * t;
  return rider.T[lap] + lapSeconds * f + lapDelta(model, rider, lap, lapSeconds) * w;
}

/** Progreso (vueltas, con decimales) de un piloto en el instante t. */
function progressAt(model, rider, lapSeconds, t) {
  const { T } = rider;
  let lap = 0;
  while (T[lap + 1] != null && T[lap + 1] <= t) lap++;
  if (T[lap + 1] == null) return lap;
  const delta = lapDelta(model, rider, lap, lapSeconds);
  let target = t - T[lap];
  const stop = rider.stops?.[lap] || 0;
  if (stop) {
    const b = model.pit.exit;
    const slow = stop + lapSeconds * fracTime(model, b);
    if (target <= slow) return lap + (b * target) / slow;
    target -= stop;
  }
  const G = (k) => lapSeconds * model.F[k] + delta * model.W[k];
  let lo = 0, hi = model.n;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (G(mid) <= target) lo = mid; else hi = mid;
  }
  const g0 = G(lo), g1 = G(hi);
  const t01 = g1 > g0 ? (target - g0) / (g1 - g0) : 0;
  return lap + (lo + Math.min(1, Math.max(0, t01))) / model.n;
}

/**
 * Cuánto está metido en la calle de boxes un piloto (0 en pista, 1 en el
 * pit lane), con una transición suave a la entrada y a la salida.
 */
function pitBlendAt(model, rider, progress) {
  if (!rider.stops) return 0;
  const { entry, exit } = model.pit;
  const c = Math.round(progress);
  if (!rider.stops[c]) return 0;
  const d = progress - c;
  if (d < entry || d > exit) return 0;
  const ramp = (x) => x * x * (3 - 2 * x);
  if (d < entry * 0.6) return ramp((d - entry) / (-0.4 * entry));
  if (d > exit * 0.6) return ramp((exit - d) / (exit * 0.4));
  return 1;
}

/**
 * Estado de la carrera en el instante t (segundos de carrera):
 * posición en pantalla y clasificación en directo de cada piloto.
 */
export function raceStateAt(model, timeline, t) {
  const { riders, laps, lapSeconds } = timeline;
  const rows = riders.map((r) => {
    // En parrilla, antes de cruzar la línea por primera vez
    if (t < r.T[0]) {
      const k = Math.min(1, Math.max(0, t / r.T[0]));
      const distM = r.gridDistM * (1 - k * k);
      const frac = -distM / model.lengthM;
      const [x, y] = pointAt(model, frac, r.gridLateralM);
      return { ...r, x, y, progress: frac, status: "grid" };
    }
    if (r.crash && t >= r.crash.time) {
      const [x, y] = pointAt(model, r.crash.frac);
      return { ...r, x, y, progress: r.crash.lap - 1 + r.crash.frac, status: "crashed" };
    }
    if (r.finishTime != null && t >= r.finishTime) {
      // vuelta de enfriamiento: siguen rodando, más despacio
      const cool = ((t - r.finishTime) / (lapSeconds * 2.2)) % 1;
      const [x, y] = pointAt(model, cool);
      return { ...r, x, y, progress: laps, status: "finished" };
    }
    const progress = progressAt(model, r, lapSeconds, t);
    const fade = Math.max(0, 1 - progress * 8); // la columna de parrilla se deshace en la primera recta
    const [x, y] = pointAt(model, progress % 1, r.gridLateralM * fade);
    return { ...r, x, y, progress, status: "running", pitBlend: pitBlendAt(model, r, progress) };
  });

  const order = [...rows].sort((a, b) => {
    const rank = (r) => (r.status === "finished" ? 0 : r.status === "crashed" ? 2 : 1);
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    if (a.status === "finished") return a.finishTime - b.finishTime;
    if (a.status === "crashed") return b.crash.time - a.crash.time;
    return b.progress - a.progress;
  });
  const leader = order[0];
  order.forEach((r, i) => {
    if (r.status === "crashed") { r.gap = null; return; }
    if (i === 0) { r.gap = 0; return; }
    if (r.status === "finished") { r.gap = r.finishTime - leader.finishTime; return; }
    r.gap = t - timeAtProgress(model, leader, lapSeconds, Math.max(0, r.progress));
  });
  const leaderLap = leader.status === "finished" ? laps : Math.min(laps, Math.floor(Math.max(0, leader.progress)) + 1);
  const leaderCompleted = leader.status === "finished" ? laps : Math.max(0, Math.floor(leader.progress));
  return { rows, order, leaderLap, leaderCompleted, finished: t >= timeline.endTime };
}
