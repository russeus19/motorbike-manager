import { lapRecordFor } from "./raceSimulation.js";
import { tx } from "../i18n/index.js";
/**
 * A "bridge" random walk: starts at 0, ends at 0, but wanders freely in
 * between — the standard technique for generating a believable path
 * between two fixed points without the path itself needing to be
 * decided in advance. Used here so a rider's gap-to-leader can wobble
 * realistically lap to lap while still landing exactly on the gap the
 * real result already decided.
 */
function buildBridge(steps) {
  const raw = [0];
  for (let i = 1; i <= steps; i++) raw.push(raw[i - 1] + (Math.random() * 2 - 1));
  const end = raw[steps];
  return raw.map((v, i) => v - (i / steps) * end);
}

/**
 * One rider's gap-to-leader (seconds) at every lap from 0 to `laps` —
 * linear progress from `startGap` to `finalGap`, plus bridge noise
 * scaled by `amplitude` so it never affects the two fixed endpoints.
 * Bigger amplitude = more back-and-forth battling along the way.
 */
function buildGapTrajectory(laps, startGap, finalGap, amplitude) {
  const bridge = buildBridge(laps);
  const maxAbs = Math.max(...bridge.map(Math.abs), 0.001);
  return bridge.map((noise, lap) => {
    const linear = startGap + (finalGap - startGap) * (lap / laps);
    return linear + (noise / maxAbs) * amplitude;
  });
}

function pickRiderFields(r, lap = 0) {
  // Basta con guardar la publicidad en la parrilla, incluso al recalcular la estrategia.
  return { ...(lap === 0 && r.teamSponsors ? { teamSponsors: r.teamSponsors } : {}),
    ...(lap === 0 && r.teamLogoId ? { teamLogoId: r.teamLogoId } : {}),
    ...(lap === 0 && (r.cause || r.dnfCause) ? { dnfCause: r.cause || r.dnfCause } : {}),
    id: r.id, name: r.name, teamName: r.teamName, teamColor: r.teamColor, number: r.number, photoId: r.photoId, nat: r.nat, gender: r.gender };
}

/**
 * Builds the full lap-by-lap show for one race/sprint from its already-
 * decided classification (buildClassificationDisplay's output) — every
 * rider's live position at every lap, plus the list of overtake and
 * retirement events that happen along the way. Nothing here can change
 * who wins or by how much; it only dramatizes how the field got there.
 *
 * Returns `{ laps, frames }`, where `frames[lap]` is
 * `{ order: [{id, name, teamName, teamColor, number, photoId, gap}], events: [text, ...] }`
 * for that lap (frame 0 is the grid/start, frame `laps` matches the
 * final classification exactly).
 */
export function buildLiveRaceSimulation(classification, laps, playerRiderIds = [], tyreCurves = null, gridPositionById = null) {
  const finishers = [...classification.filter((r) => !r.crashed)].sort((a, b) => a.position - b.position);
  const crashedRiders = classification.filter((r) => r.crashed);
  // Vuelta 0 = parrilla: cada piloto sale desde su puesto de
  // clasificación, no desde el de llegada. Toda la parrilla cabe en 5 s:
  // con muchos pilotos se acorta el hueco por puesto en vez de amontonar
  // a los de atrás en el mismo tiempo (se reordenaban nada más salir).
  const gridRank = {};
  if (gridPositionById) {
    [...classification]
      .sort((a, b) => (gridPositionById[a.id] ?? 999) - (gridPositionById[b.id] ?? 999) || (a.position ?? 999) - (b.position ?? 999))
      .forEach((r, i) => { gridRank[r.id] = i; });
  }
  const gridStep = Math.min(0.35, 5 / Math.max(1, classification.length - 1));
  const startGapFor = (idx) => idx * gridStep;

  const trajectories = {};
  finishers.forEach((r, idx) => {
    const startGap = startGapFor(gridRank[r.id] ?? idx);
    const finalGap = r.gapSeconds ?? 0;
    // Riders close together at the finish get more back-and-forth
    // wobble than ones separated by a huge gap — a few tenths apart
    // invites genuine swapping, half a minute apart mostly doesn't.
    const amplitude = Math.min(2.5, 0.4 + Math.abs(finalGap - startGap) * 0.15);
    trajectories[r.id] = buildGapTrajectory(laps, startGap, finalGap, amplitude);
    // Estrategia de neumáticos: un blando gana tiempo al principio y lo
    // pierde al final (la curva empieza y acaba en 0, así que el
    // resultado final no cambia).
    const curve = tyreCurves?.[r.id];
    if (curve) trajectories[r.id] = trajectories[r.id].map((g, lap) => g + (curve[Math.round((lap / laps) * (curve.length - 1))] ?? 0));
  });
  // A crashed rider was still racing competitively up to the lap they
  // went down — a mild, mostly-flat trajectory around their grid-based
  // starting gap, just enough to feel alive before they vanish.
  crashedRiders.forEach((r) => {
    const idx = gridRank[r.id] ?? (r.gridPosition ?? r.position ?? finishers.length + 1) - 1;
    const startGap = startGapFor(idx);
    trajectories[r.id] = buildGapTrajectory(Math.max(1, r.laps), startGap, startGap, 1.2);
  });

  const riders = [
    ...finishers.map((r) => ({ ...pickRiderFields(r), crashLap: null })),
    ...crashedRiders.map((r) => ({ ...pickRiderFields(r), cause: r.dnfCause, crashLap: r.laps })),
  ];
  const frames = framesFromTrajectories(riders, trajectories, laps, playerRiderIds);
  return { laps, frames, playerRiderIds };
}

/**
 * Fotogramas vuelta a vuelta (orden, diferencias y eventos) a partir de
 * la trayectoria de cada piloto. `riders[i].crashLap` = vuelta en la que
 * abandona (null si termina); `cause` opcional ("crash", "mechanical",
 * "electrical") para el texto del abandono.
 */
function framesFromTrajectories(riders, trajectories, laps, playerRiderIds, extraEvents = null) {
  const frames = [];
  let prevPos = null;
  for (let lap = 0; lap <= laps; lap++) {
    const rows = [];
    riders.forEach((r) => {
      if (r.crashLap == null) rows.push({ ...pickRiderFields(r, lap), gap: trajectories[r.id][lap] });
      else if (lap <= r.crashLap) rows.push({ ...pickRiderFields(r, lap), gap: trajectories[r.id][Math.min(lap, trajectories[r.id].length - 1)] });
    });
    rows.sort((a, b) => a.gap - b.gap);
    const events = [];
    if (prevPos) {
      rows.forEach((r, i) => {
        const before = prevPos[r.id];
        if (before == null || before <= i) return; // didn't move up, or is new to the field
        // r moved up from `before` to `i` — scan forward from their new
        // spot to find the first rider who was ahead of them last lap;
        // that's who they most directly just passed.
        for (let j = i + 1; j < rows.length; j++) {
          const other = rows[j];
          const otherBefore = prevPos[other.id];
          if (otherBefore != null && otherBefore < before) {
            const newPos = i + 1;
            const overtakerIsPlayer = playerRiderIds.includes(r.id);
            const passedIsPlayer = playerRiderIds.includes(other.id);
            // Only worth a line for a top-5 spot, or when it involves
            // the player's own rider(s) — otherwise the ticker would
            // drown in midfield noise every single lap.
            if (newPos <= 5 || overtakerIsPlayer || passedIsPlayer) {
              events.push(tx("Vuelta {0}: {1} adelanta a {2} por la {3}ª posición.", lap, r.name, other.name, newPos));
            }
            break;
          }
        }
      });
    }
    // Abandonos: con el piloto, para que la vista 2D lo cuente cuando
    // ocurre en pista y no cuando el líder cierra la vuelta.
    riders.forEach((r) => {
      if (r.crashLap !== lap) return;
      const text = r.cause === "mechanical" || r.cause === "electrical"
        ? tx("Vuelta {0}: avería en la moto de {1} — abandona la carrera.", lap, r.name)
        : tx("Vuelta {0}: caída de {1} — abandona la carrera.", lap, r.name);
      events.push({ text, riderId: r.id, kind: "crash", lap, cause: r.cause || "crash" });
    });

    if (extraEvents?.[lap]) events.push(...extraEvents[lap]);

    const nextPos = {};
    rows.forEach((r, i) => { nextPos[r.id] = i; });
    frames.push({ order: rows, events });
    prevPos = nextPos;
  }

  return frames;
}

/**
 * GP gestionado: rehace los fotogramas del directo a partir de los de
 * la simulación base, sumando a cada uno de tus pilotos el tiempo que
 * gana o pierde por el modo que le pides (D[vuelta], acumulado) y su
 * abandono si lo hay. Las vueltas ya corridas no cambian.
 * adjustById[id] = { D: [...], crashLap: number|null, cause }
 * extra = { causes: {id: cause} de abandonos ya decididos, events: {vuelta: [texto]} }
 */
export function applyLiveAdjustments(baseFrames, laps, playerRiderIds, adjustById, extra = {}) {
  const info = {};
  const trajectories = {};
  const lastLap = {};
  baseFrames.forEach((frame, lap) => {
    frame.order.forEach((r) => {
      if (!info[r.id]) { info[r.id] = r; trajectories[r.id] = []; }
      trajectories[r.id][lap] = r.gap;
      lastLap[r.id] = lap;
    });
  });
  const riders = Object.values(info).map((r) => {
    const adj = adjustById?.[r.id];
    // La vuelta 0 es la parrilla: los ajustes (modos, neumáticos, órdenes)
    // empiezan a contar con la carrera, nunca mueven a nadie de su puesto de salida
    if (adj?.D) trajectories[r.id] = trajectories[r.id].map((g, lap) => (lap === 0 ? g : g + (adj.D[Math.min(lap, adj.D.length - 1)] ?? 0)));
    const baseCrash = lastLap[r.id] < laps ? lastLap[r.id] : null;
    return { ...pickRiderFields(r), crashLap: adj?.crashLap ?? baseCrash, cause: adj?.cause ?? extra.causes?.[r.id] ?? r.dnfCause ?? null };
  });
  return framesFromTrajectories(riders, trajectories, laps, playerRiderIds, extra.events);
}

/** Tiempo de referencia por vuelta en carrera (dato real del circuito y
 * la categoría), para la vista 2D. null si no hay dato: entonces la
 * vista usa el tiempo que sale del propio trazado. */
export function referenceLapSeconds(circuit, categoryKey) {
  const r = lapRecordFor(circuit, categoryKey);
  return r?.winnerSeconds && r?.laps ? r.winnerSeconds / r.laps : null;
}
