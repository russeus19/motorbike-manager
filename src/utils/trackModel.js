/**
 * Modelo de pista para las vistas 2D y 3D de carrera.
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
    const area2 = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const kUnits = a * b * c > 0 ? (2 * area2) / (a * b * c) : 0;
    kappa[i] = kUnits / metersPerUnit;
  }
  // El perfil de velocidad usa el módulo como antes. El signo distingue
  // el interior de cada curva, también cuando se enlazan dos de distinto sentido.
  const signedCurvature = new Array(n);
  const smooth = kappa.map((_, i) => {
    let magnitude = 0, turn = 0;
    for (let j = -3; j <= 3; j++) {
      const k = kappa[(i + j + n) % n];
      magnitude += Math.abs(k);
      turn += k;
    }
    signedCurvature[i] = turn / 7;
    return magnitude / 7;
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

  const model = { n, pts, normals, curvature: smooth, signedCurvature, F, W, minRatio, metersPerUnit, lengthM: track.lengthKm * 1000, lapTimeNatural, brakeSpots, speeds: v };
  model.line = racingLine(signedCurvature, model.lengthM);
  model.pit = buildPitLane(model);
  return model;
}

/**
 * Calle de boxes esquemática: paralela a la recta de meta, solo por el
 * tramo recto (hasta unos 300 m antes de la línea y 250 m después, sin
 * meterse en las curvas). Los trazados no traen el pit lane real; el
 * lado lo elige el mapa según el sitio que haya.
 */
const PIT_ENTRY_M = 300;
const PIT_EXIT_M = 250;
const PIT_MIN_M = 90;
const PIT_MAX_TURN = (14 * Math.PI) / 180;
function buildPitLane(model) {
  const { n, pts, lengthM } = model;
  const heading = (i) => {
    const a = pts[(i - 2 + n) % n], b = pts[(i + 2) % n];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };
  const h0 = heading(0);
  const turn = (i) => Math.abs(Math.atan2(Math.sin(heading(i) - h0), Math.cos(heading(i) - h0)));
  const stepM = lengthM / n;
  const extent = (dir, maxM) => {
    let m = 0;
    for (let k = 1; k * stepM <= maxM; k++) {
      if (turn((dir * k + n * 4) % n) > PIT_MAX_TURN) break;
      m = k * stepM;
    }
    return Math.max(PIT_MIN_M, m);
  };
  return { entry: -extent(-1, PIT_ENTRY_M) / lengthM, exit: extent(1, PIT_EXIT_M) / lengthM, side: 1 };
}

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
  // Misma interpolación que la cinta de pista. El desplazamiento no salta
  // al cambiar de segmento en mitad de una curva.
  const nx = normals[i][0] + (normals[j][0] - normals[i][0]) * t;
  const ny = normals[i][1] + (normals[j][1] - normals[i][1]) * t;
  return [x + nx * off, y + ny * off];
}

const CAMERA_ZOOM_DESKTOP = 3.2;
const CAMERA_ZOOM_MOBILE = 2.6;
export const CAMERA_TRANSITION_MS = 650;

export function cameraEase(k) {
  return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
}

export function trackZoom(focusRow, bigScreen) {
  return focusRow ? (bigScreen ? CAMERA_ZOOM_DESKTOP : CAMERA_ZOOM_MOBILE) : 1;
}

// La calle de boxes depende de la escala del mapa, incluso en la vista 3D.
export function trackLayout(track, px, fill, insets) {
  const [, , vbW, vbH] = track.viewBox;
  // Modo inmersivo (fill): el mapa cubre todo su contenedor y el trazado
  // se encaja en el hueco que dejan libre los rótulos (insets, en px)
  const ins = { left: 0, top: 0, right: 0, bottom: 0, ...(insets || {}) };
  const freeW = Math.max(120, px.w - ins.left - ins.right);
  const freeH = Math.max(120, px.h - ins.top - ins.bottom);
  const u0 = fill
    ? Math.max(vbW / Math.max(60, freeW - 36), vbH / Math.max(60, freeH - 36))
    : vbW / Math.max(240, px.w); // unidades del dibujo por píxel, en plano general
  const bigScreen = fill ? Math.min(freeW, freeH) >= 420 : px.w >= 520;
  return { ins, freeW, freeH, u0, bigScreen };
}

/** Normal del trazado suavizada (media de los puntos vecinos), para que el pit lane no haga picos. */
function smoothNormal(model, frac) {
  const n = model.n;
  const i = Math.floor((((frac % 1) + 1) % 1) * n) % n;
  let x = 0, y = 0;
  for (let k = -4; k <= 4; k++) {
    const [a, b] = model.normals[(i + k + n) % n];
    x += a; y += b;
  }
  const len = Math.hypot(x, y) || 1;
  return [x / len, y / len];
}

/** 0 en pista, 1 en la calle de boxes, con transición suave a la entrada y a la salida. */
function pitRamp(d, entry, exit) {
  const ramp = (x) => x * x * (3 - 2 * x);
  if (d < entry || d > exit) return 0;
  if (d < entry * 0.6) return ramp((d - entry) / (-0.4 * entry));
  if (d > exit * 0.6) return ramp((exit - d) / (0.4 * exit));
  return 1;
}

/** Las dos vistas usan los mismos puntos, lado y separación de la calle de boxes. */
export function pitLaneAtScale(model, ut) {
  if (!model.pit) return null;
  const { entry, exit } = model.pit;
  const N = 64;
  const samples = [];
  for (let k = 0; k <= N; k++) {
    const d = entry + ((exit - entry) * k) / N;
    const [x, y] = pointAt(model, d);
    const [nx, ny] = smoothNormal(model, d);
    samples.push({ x, y, nx, ny, b: pitRamp(d, entry, exit) });
  }
  const n = model.n;
  const i0 = Math.floor((((entry % 1) + 1) % 1) * n) - Math.round(n * 0.03);
  const span = Math.ceil((exit - entry) * n) + Math.round(n * 0.06);
  const inWindow = (j) => ((j - i0) % n + n) % n <= span;
  const clearance = (side, off) => {
    let min = Infinity;
    samples.forEach((p) => {
      if (p.b < 0.5) return;
      const x = p.x + p.nx * side * off * p.b;
      const y = p.y + p.ny * side * off * p.b;
      for (let j = 0; j < n; j++) {
        if (inWindow(j)) continue;
        const q = model.pts[j];
        min = Math.min(min, Math.hypot(q[0] - x, q[1] - y));
      }
    });
    return min;
  };
  const need = (8.5 + 4.75 + 3) * ut; // medio trazado + medio pit lane + hueco
  let best = null;
  [19, 16, 13.5].some((k) => {
    const off = k * ut;
    [model.pit.side, -model.pit.side].forEach((side) => {
      const c = clearance(side, off);
      if (!best || c > best.c) best = { side, off, c };
    });
    return best.c >= need;
  });
  const { side, off } = best;
  const pts = samples.map((p) => [p.x + p.nx * side * off * p.b, p.y + p.ny * side * off * p.b]);
  // Garajes: marcas cortas por fuera del tramo recto del pit lane
  const garages = samples.filter((p, k) => p.b >= 0.999 && k % 3 === 0).map((p) => {
    const o1 = off + 5.5 * ut, o2 = off + 8.5 * ut;
    return { x1: p.x + p.nx * side * o1, y1: p.y + p.ny * side * o1, x2: p.x + p.nx * side * o2, y2: p.y + p.ny * side * o2 };
  });
  return { side, off, points: pts, garages };
}

/** Mantiene x e y de la simulación, incluidas parrilla, caída y vuelta de enfriamiento. */
export function placeRider(model, r, pit) {
  if (!r.pitBlend || !pit) return r;
  const f = r.trackProgress ?? r.progress;
  if (pit.followRibbon) {
    const [x0, y0] = pointAt(model, f);
    const [x, y] = pointAt(model, f, pit.side * pit.off * model.metersPerUnit * r.pitBlend);
    return { ...r, x: r.x + (x - x0), y: r.y + (y - y0) };
  }
  const [nx, ny] = smoothNormal(model, f);
  return { ...r, x: r.x + nx * pit.side * pit.off * r.pitBlend, y: r.y + ny * pit.side * pit.off * r.pitBlend };
}

/** La moto sigue la tangente local. Solo la cámara anticipa la curva. */
export function riderAngle(model, r, lookAhead = false) {
  if (r.status === "crashed") return 0;
  const f = ((r.trackProgress ?? r.progress) % 1 + 1) % 1;
  const start = lookAhead ? f : f - 0.003;
  const [ax, ay] = pointAt(model, start);
  const [bx, by] = pointAt(model, start + 0.006);
  return (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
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
const SLOT_M = 2.8; // longitud de la moto y margen entre filas compactas
const LAUNCH_S = 3;

export function gridPosition(gridIdx) {
  const row = Math.floor(gridIdx / GRID_COLUMNS);
  const col = gridIdx % GRID_COLUMNS;
  return {
    gridDistM: 6 + row * GRID_ROW_M + (col === 1 ? GRID_ROW_M / 3 : col === 2 ? (2 * GRID_ROW_M) / 3 : 0),
    gridLateralM: (col - 1) * GRID_COL_M,
  };
}

/**
 * A partir de los fotogramas por vuelta de buildLiveRaceSimulation
 * (diferencia de cada piloto con el líder al cruzar meta) construye,
 * para cada piloto, el instante en que cruza meta en cada vuelta.
 */
export function buildRaceTimeline(model, frames, laps, lapSeconds, stopsById = null) {
  const finalIds = new Set((frames[laps]?.order || []).map((r) => r.id));
  const riders = {};
  frames.forEach((frame, lap) => {
    // La simulación puede asignar el mismo tiempo a todo el fondo de la
    // parrilla (tope de 5 s). Solo escalonar la representación del grupo
    // si no cabe en paralelo. Los tiempos oficiales T no se modifican.
    let queue = 0;
    frame.order.forEach((r, i) => {
      if (!riders[r.id]) riders[r.id] = { info: r, gaps: [], stagger: [], lastLap: 0 };
      if (i) {
        const dt = Math.abs((r.gap ?? 0) - (frame.order[i - 1].gap ?? 0));
        queue = Math.max(0, queue + SLOT_M - 35 * dt);
      }
      riders[r.id].stagger[lap] = Math.max(0, queue - (GRID_COLUMNS - 1) * SLOT_M);
      riders[r.id].gaps[lap] = r.gap;
      riders[r.id].lastLap = lap;
    });
  });
  const gridOrder = [...(frames[0]?.order || [])];

  const list = Object.values(riders).map((rd) => {
    // En la última vuelta no existe otro fotograma donde desaparezca el
    // piloto. El evento explícito sigue indicando el abandono de esa vuelta.
    const event = frames[rd.lastLap]?.events?.find(e => e?.kind === "crash" && e.riderId === rd.info.id);
    const crashed = !!event || !finalIds.has(rd.info.id);
    const gridIdx = Math.max(0, gridOrder.findIndex((r) => r.id === rd.info.id));
    const T = rd.gaps.map((g, lap) => LAUNCH_S + lap * lapSeconds + (g ?? 0));
    let crash = null;
    if (crashed) {
      const crashLap = Math.max(1, rd.lastLap);
      if (T[crashLap] == null) T[crashLap] = T[crashLap - 1] + lapSeconds;
      const spots = model.brakeSpots;
      const spot = spots[Math.floor(hashString(rd.info.id) * spots.length)];
      const frac = spot / model.n;
      const cause = event?.cause || rd.info.dnfCause || "crash";
      crash = { lap: crashLap, frac, cause, seed: hashString(rd.info.id + ":fall") };
    }
    const seed = hashString(String(rd.info.id) + ":line");
    return {
      // La columna de salida fija el lado preferente, el piloto matiza el
      // punto de giro y la amplitud sin introducir ruido en cada fotograma.
      stagger: rd.stagger,
      preference: ((gridIdx % GRID_COLUMNS) - 1 + (seed - 0.5) * 0.9) / 1.45,
      apexShift: (seed - 0.5) * 10 / model.lengthM,
      lineScale: 0.91 + 0.18 * hashString("apex:" + rd.info.id),
      id: rd.info.id,
      info: rd.info,
      T,
      crash,
      ...gridPosition(gridIdx),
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
  const timeline = { riders: list, laps, lapSeconds, endTime };
  // La simulación conserva el punto oficial de abandono. Guardar aparte el
  // último apoyo real, con la separación del tráfico incluso en un adelantamiento.
  for (const rider of list) {
    if (!rider.crash) continue;
    const before = raceStateAt(model, timeline, rider.crash.time - 1e-5).rows.find(r => r.id === rider.id);
    const { x, y, lateralM, trackProgress, pitBlend } = before;
    rider.crash.origin = { x, y, lateralM, trackProgress, pitBlend };
  }
  return timeline;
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
  return pitRamp(d, entry, exit);
}

// Se resuelve sobre el fotograma, sin memoria del render anterior. Saltar a
// una vuelta, cambiar de velocidad o reanudar produce las mismas trazadas.
const ROAD_LIMIT = 4.95; // deja 1,55 m para el piloto inclinado y el borde
const PASS_GAP = 2.15;

function racingLine(turns, length) {
  // Abrirse en la frenada, buscar el vértice y volver al exterior a la salida.
  const n = turns.length;
  const reach = Math.max(1, Math.round(68 * n / length));
  const bend = turns.map(k => Math.max(-1, Math.min(1, k * 65)));
  const at = i => bend[((i % n) + n) % n];
  const target = bend.map((k, i) => 3.6 * k - 1.35 * (at(i - reach) + at(i + reach)));
  return target.map((k, i) => {
    const smooth = (target[(i + n - 1) % n] + 2 * k + target[(i + 1) % n]) / 4;
    return Math.max(-3.2, Math.min(3.2, smooth));
  });
}

function preferredLine(model, r) {
  const pos = (((r.trackProgress + r.apexShift) % 1 + 1) % 1) * model.n;
  const i = Math.floor(pos);
  const a = model.line[i], b = model.line[(i + 1) % model.n];
  const racing = (a + (b - a) * (pos - i)) * r.lineScale + r.preference * 0.65;
  const launch = Math.min(1, Math.max(0, r.progress * model.lengthM / 230));
  const blend = launch * launch * (3 - 2 * launch);
  return (r.gridLateralM + (racing - r.gridLateralM) * blend) * (1 - (r.pitBlend || 0));
}

export function placeTraffic(model, rows, { lineAt=preferredLine, limit=ROAD_LIMIT, clearance=2.95 }={}) {
  // El orden lateral es estable aunque se invierta el orden de carrera.
  // Los dos sentidos de propagación reparten el espacio entre los pilotos
  // y evitan que al esquivar a uno empujemos a un tercero fuera de pista.
  const bikes = rows.filter(r => r.status !== "crashed")
    .sort((a, b) => a.preference - b.preference || a.gridDistM - b.gridDistM)
    .map(row => {
      const ideal = lineAt(model, row);
      const bound = limit - 2.35 * (row.pitBlend || 0);
      return { row, bound, left: ideal, right: ideal, min: -bound, max: bound, before: [] };
    });

  for (let j = 0; j < bikes.length; j++) {
    const b = bikes[j];
    for (let i = 0; i < j; i++) {
      const a = bikes[i];
      // Distancia circular, también al cruzar la meta o doblar a otro piloto.
      const laps = b.row.trackProgress - a.row.trackProgress;
      const d = Math.abs(laps - Math.round(laps)) * model.lengthM;
      if (d >= 18) continue;
      // Cuando uno entra en boxes, las dos trayectorias ya se separan.
      const pit = Math.abs((a.row.pitBlend || 0) - (b.row.pitBlend || 0));
      // Dejar el hueco completo antes de llegar a la rueda del rival y
      // cerrarlo progresivamente una vez rebasado, sin intercambiar lados.
      const gap = PASS_GAP * (1 - (Math.max(0, d - clearance) / 3.8) ** 2) - 25 * pit;
      if (gap < -2 * limit) continue;
      b.before.push({ a, gap });
      b.left = Math.max(b.left, a.left + gap);
      b.min = Math.max(b.min, a.min + gap);
    }
  }
  for (let i = bikes.length - 1; i >= 0; i--) {
    const b = bikes[i];
    for (const { a, gap } of b.before) {
      a.right = Math.min(a.right, b.right - gap);
      a.max = Math.min(a.max, b.max - gap);
    }
  }
  for (const { row, bound, left, right, min, max } of bikes) {
    // Si hay más de cinco en paralelo, repartir proporcionalmente el
    // ancho disponible entre las dos restricciones, sin rebasar los bordes.
    const lateral = min > max ? bound * (min + max) / (2 * bound + min - max)
      : Math.max(min, Math.min(max, (left + right) * 0.5));
    row.lateralM = lateral;
    [row.x, row.y] = pointAt(model, row.trackProgress, lateral);
  }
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
      const trackProgress = frac - (r.stagger[0] || 0) * k * k / model.lengthM;
      return { ...r, trackProgress, progress: frac, status: "grid" };
    }
    if (r.crash && t >= r.crash.time) {
      const [x, y] = pointAt(model, r.crash.frac);
      return { ...r, x, y, progress: r.crash.lap - 1 + r.crash.frac, status: "crashed", secondsOut: t - r.crash.time };
    }
    if (r.finishTime != null && t >= r.finishTime) {
      // vuelta de enfriamiento: siguen rodando, más despacio
      const cool = ((t - r.finishTime) / (lapSeconds * 2.2)) % 1;
      const trackProgress = cool - (r.stagger[laps] || 0) / model.lengthM;
      return { ...r, trackProgress, progress: laps, status: "finished" };
    }
    const progress = progressAt(model, r, lapSeconds, t);
    const lap = Math.floor(progress);
    const f = progress - lap;
    const stagger = (r.stagger[lap] || 0) * (1 - f) + (r.stagger[lap + 1] || 0) * f;
    const trackProgress = progress - stagger / model.lengthM;
    return { ...r, trackProgress, progress, status: "running", pitBlend: pitBlendAt(model, r, progress) };
  });
  placeTraffic(model, rows);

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
