import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, ChevronUp, CloudDrizzle, CloudRain, Expand, FastForward, Flag, Maximize2, Minimize, Pause, Play, Radio, Sun, Wrench, X } from "lucide-react";
import { RAJ, SCANLINES, textOnColor, withAlpha } from "../components/Broadcast.jsx";
import { COLORS } from "../data/colors.js";
import { TeamNumberBadge } from "../components/TeamNumberBadge.jsx";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { CountryFlag } from "../components/CountryFlag.jsx";
import { retryOriginal, webpOf } from "../utils/imageSrc.js";
import { tx, txEn, txj } from "../i18n/index.js";
import { trackForCircuit } from "../data/circuitPaths/index.js";
import { buildRaceTimeline, buildTrackModel, raceStateAt } from "../utils/trackModel.js";
import { RaceTrackMap } from "../components/RaceTrackMap.jsx";
import { ChampionshipLogo } from "../components/ChampionshipLogo.jsx";
import { applyLiveAdjustments } from "../utils/liveRace.js";
import { LIMITS_PENALTY, LIMITS_WARNING, LONG_LAP_SECONDS, RIDE_MODES, TEAMMATE_BATTLE_CRASH, applyTeamOrders, longLapIssuedText, teammateBattleLaps, RIDE_MODE_BY_KEY, finishRide, kindLoss, kindOf, pickTyre, pitEventText, planAiRace, projectRide, rollLap, stockAfter, tyreKindPhrase, wetnessAt } from "../utils/tyreStrategy.js";
import { TYRE_KIND_LABEL } from "../data/tyres.js";
import { TyreDot } from "./TyreStrategy.jsx";

const VIEW_KEY = "mbman-live-race-view";
const Valencia3D = lazy(() => import("../components/race3d/valencia/Valencia3D.jsx").catch(() => ({ default: ViewUnavailable })));
const Austin3D = lazy(() => import("../components/race3d/austin/Austin3D.jsx").catch(() => ({ default: ViewUnavailable })));
const Goiania3D = lazy(() => import("../components/race3d/goiania/Goiania3D.jsx").catch(() => ({ default: ViewUnavailable })));
const Buriram3D = lazy(() => import("../components/race3d/buriram/Buriram3D.jsx").catch(() => ({ default: ViewUnavailable })));
const Jerez3D = lazy(() => import("../components/race3d/jerez/Jerez3D.jsx").catch(() => ({ default: ViewUnavailable })));
const RaceTrack3D = lazy(() => import("../components/RaceTrack3D.jsx").catch(() => ({ default: ViewUnavailable })));

function ViewUnavailable({ onUnavailable }) {
  useEffect(() => { onUnavailable(); }, [onUnavailable]);
  return null;
}

const TICK_MS = 550;

export function LiveRaceScreen(props) {
  const track = trackForCircuit(props.pendingLiveRace?.circuitName);
  return track ? <LiveRace2DScreen {...props} track={track} /> : <ClassicLiveRaceScreen {...props} />;
}

/* Carrera en directo de siempre (solo clasificación vuelta a vuelta),
   para los circuitos que todavía no tienen trazado 2D. */
function ClassicLiveRaceScreen({ pendingLiveRace, accent, onFinish }) {
  const { kind, laps, frames } = pendingLiveRace;
  const [lap, setLap] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [ticker, setTicker] = useState([]);
  const tickerRef = useRef(null);

  useEffect(() => {
    if (lap >= laps || paused) return undefined;
    // x0,5: una vuelta cada dos ticks; x4 y x10: varias vueltas por tick
    const id = setInterval(() => {
      setLap((prev) => Math.min(laps, prev + Math.max(1, speed)));
    }, speed < 1 ? TICK_MS / speed : TICK_MS);
    return () => clearInterval(id);
  }, [lap, laps, speed, paused]);

  // Every time the visible lap advances, fold in any events from the
  // laps just passed through (speed > 1 can skip several at once).
  const lastFoldedLap = useRef(0);
  useEffect(() => {
    if (lap <= lastFoldedLap.current) return;
    const newEvents = [];
    for (let l = lastFoldedLap.current + 1; l <= lap; l++) {
      newEvents.push(...(frames[l]?.events || []).map((e) => e?.text ?? e));
    }
    lastFoldedLap.current = lap;
    if (newEvents.length) setTicker((prev) => [...prev, ...newEvents]);
  }, [lap, frames]);

  useEffect(() => {
    tickerRef.current?.scrollTo({ top: tickerRef.current.scrollHeight, behavior: "smooth" });
  }, [ticker]);

  const frame = frames[lap] || frames[frames.length - 1];
  const finished = lap >= laps;

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="text-xs uppercase tracking-[0.2em] mb-1" style={{ color: COLORS.muted }}>
        {kind === "sprint" ? tx("Sprint en directo") : kind === "worldsbk-race1" ? tx("Race 1 en directo") : kind === "worldsbk-superpole" ? tx("Superpole Race en directo") : tx("Carrera en directo")}
      </div>
      <h2 className="text-2xl font-bold mb-4 flex items-center gap-2" style={{ fontFamily: "Rajdhani, sans-serif" }}>
        <Flag size={22} style={{ color: accent }} /> {txj("Vuelta {0} de {1}", lap, laps)}</h2>

      {/* Misma fila/posición/estilo de botón principal que QualifyingScreen
          y ResultScreen: siempre anclado a la derecha (ml-auto), para que
          el usuario pueda ir pasando de pantalla en pantalla pulsando
          siempre en el mismo sitio. Mientras la carrera corre, cumple el
          papel de "saltar al resultado"; en cuanto termina, pasa a ser el
          "Ver resultado" que avanza de pantalla — mismo botón, mismo
          hueco, solo cambia la etiqueta y la acción. */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-3 mb-3">
        <div className="flex items-center gap-2 sm:flex-1 sm:min-w-[200px]">
          <SpeedControls speed={speed} onSpeed={setSpeed} paused={paused} onPause={setPaused} finished={finished} accent={accent} />
        </div>
        <button onClick={finished ? onFinish : () => setLap(laps)}
          className="w-full sm:w-auto py-2.5 px-5 rounded-md font-bold flex items-center justify-center gap-2 flex-shrink-0 sm:ml-auto"
          style={{ background: accent, color: "#12151A", fontFamily: "Rajdhani, sans-serif" }}>
          {finished ? tx("Ver resultado") : tx("Saltar al resultado")} {finished ? <ChevronRight size={18} /> : <FastForward size={18} />}
        </button>
      </div>

      <div ref={tickerRef} className="rounded-lg p-3 mb-4 text-xs space-y-1.5" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, maxHeight: 160, overflowY: "auto" }}>
        {ticker.length === 0 && <p style={{ color: COLORS.muted }}>{tx("La carrera está a punto de arrancar...")}</p>}
        {ticker.map((line, i) => (
          <p key={i} style={{ color: COLORS.text }}>{line}</p>
        ))}
      </div>

      <div className="rounded-lg border overflow-hidden" style={{ borderColor: COLORS.rule }}>
        {frame.order.map((r, i) => {
          const gapAhead = i === 0 ? null : r.gap - frame.order[i - 1].gap;
          return (
            <div key={r.id} className="flex items-center gap-3 px-3 py-2 text-sm"
              style={{ background: i % 2 === 0 ? COLORS.panel : COLORS.panel2, borderBottom: `1px solid ${COLORS.rule}` }}>
              <span className="w-5 text-right tabular-nums font-semibold flex-shrink-0" style={{ color: i < 3 ? accent : COLORS.muted }}>{i + 1}</span>
              <TeamNumberBadge color={r.teamColor} number={r.number} riderId={r.photoId ?? r.id} size={30} />
              <span className="truncate flex-1">{r.name}</span>
              <span className="tabular-nums font-semibold text-xs flex-shrink-0" style={{ color: COLORS.muted }}>
                {gapAhead == null ? tx("Líder") : `+${gapAhead.toFixed(3)}`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Carrera en directo con mapa 2D                                      */
/* ------------------------------------------------------------------ */

// Segundos reales que dura una vuelta a velocidad x1
const SECONDS_PER_LAP_X1 = 6;
// Salida: la parrilla formada con los semáforos antes de arrancar (segundos
// reales a x1; a x4/x10 se acorta). Sin esto la parrilla apenas se veía:
// la primera vuelta dura 6 s y a los dos segundos ya iban por media vuelta.
const START_HOLD_S = 3;
const BOARD_REFRESH_MS = 200;

function kindShort(kind) {
  return kind === "sprint" ? tx("Sprint") : kind === "worldsbk-race1" ? "Race 1" : kind === "worldsbk-superpole" ? "Superpole" : tx("Carrera");
}

function kindTitle(kind) {
  return kind === "sprint" ? tx("Sprint en directo") : kind === "worldsbk-race1" ? tx("Race 1 en directo") : kind === "worldsbk-superpole" ? tx("Superpole Race en directo") : tx("Carrera en directo");
}

function LiveRace2DScreen({ pendingLiveRace, accent, category, onFinish, onProgress, track, showcase = false, lightweight = false }) {
  const { kind, laps, frames: baseFrames, isWet, playerRiderIds = [], circuitName } = pendingLiveRace;
  const model = useMemo(() => buildTrackModel(track), [track]);
  const lapSeconds = pendingLiveRace.lapSeconds || model.lapTimeNatural;

  // GP gestionado: modo pedido a cada piloto y su abandono (si lo hay),
  // que se sortea vuelta a vuelta al empezar cada vuelta.
  const managed = pendingLiveRace.managed?.base ? pendingLiveRace.managed : null;
  const managedIds = useMemo(() => (managed ? Object.keys(managed.riders) : []), [managed]);
  // Lo ya decidido en este directo (modos, paradas, sorteos y momento de
  // la carrera) se guarda en la partida: recargar no vuelve a sortear.
  const savedRef = useRef(managed ? pendingLiveRace.managedLive || null : null);
  const [plans, setPlans] = useState(() => savedRef.current?.plans
    ?? Object.fromEntries(managedIds.map((id) => [id, { changes: [], pits: [], limits: [], failure: null }])));
  const plansRef = useRef(plans);
  plansRef.current = plans;
  const rolledRef = useRef({ ...(savedRef.current?.rolled || {}) });
  const projections = useMemo(() => {
    const out = {};
    managedIds.forEach((id) => {
      const proj = projectRide(managed.riders[id], managed.ctx, plans[id]);
      out[id] = { modes: proj.modes, proj };
    });
    return out;
  }, [managed, managedIds, plans, laps]);
  const projRef = useRef(projections);
  projRef.current = projections;
  // Órdenes de equipo entre tus dos pilotos
  const [orders, setOrders] = useState(() => savedRef.current?.orders ?? []);
  const ordersRef = useRef(orders);
  ordersRef.current = orders;
  const baseGaps = useMemo(() => {
    const g = {};
    baseFrames.forEach((f, lap) => f.order.forEach((r) => { (g[r.id] ||= [])[lap] = r.gap; }));
    return g;
  }, [baseFrames]);
  const riderNames = useMemo(() => Object.fromEntries((baseFrames[0]?.order || []).map((r) => [r.id, r.name])), [baseFrames]);
  const team = useMemo(() => {
    if (!managed) return null;
    const D = Object.fromEntries(managedIds.map((id) => [id, projections[id].proj.D]));
    const crash = Object.fromEntries(managedIds.map((id) => [id, plans[id].failure?.crashLap ?? null]));
    const res = applyTeamOrders({ ids: managedIds, gaps: baseGaps, D, crash, orders, laps, names: riderNames });
    const playerD = Object.fromEntries(managedIds.map((id) => [id, D[id].map((d, l) => d + (res.extra[id]?.[l] ?? 0))]));
    const battle = teammateBattleLaps({ ids: managedIds, gaps: baseGaps, D, extra: res.extra, orders, laps });
    return { ...res, playerD, battle };
  }, [managed, managedIds, projections, plans, orders, baseGaps, laps, riderNames]);
  const teamRef = useRef(team);
  teamRef.current = team;

  // La IA se vuelve a calcular cada vez que cambia algo de tus pilotos
  // (modo, parada, orden, abandono): con la misma semilla, lo ya corrido
  // no cambia y desde ahí reacciona a lo que haces.
  const ai = useMemo(() => {
    if (!managed) return null;
    const players = {};
    managedIds.forEach((id) => { players[id] = { D: team.playerD[id], crashLap: plans[id].failure?.crashLap ?? null }; });
    return planAiRace({ results: managed.base.results, frames: baseFrames, riders: managed.aiRiders, ctx: managed.ctx, isSprint: managed.isSprint, seed: managed.seed, players });
  }, [managed, managedIds, baseFrames, team, plans]);
  const frames = useMemo(() => {
    if (!managed) return baseFrames;
    const adjust = { ...ai.adjust };
    const events = {};
    Object.entries(ai.events || {}).forEach(([k, v]) => { events[k] = [...v]; });
    Object.entries(team.events || {}).forEach(([k, v]) => { (events[k] ||= []).push(...v); });
    managedIds.forEach((id) => {
      const f = plans[id].failure;
      adjust[id] = { D: team.playerD[id], crashLap: f?.crashLap ?? null, cause: f?.cause ?? null };
      const name = baseFrames[0]?.order.find((r) => r.id === id)?.name;
      plans[id].pits.forEach((p) => {
        if (f && p.lap > f.crashLap) return;
        (events[p.lap - 1] ||= []).push({ text: pitEventText(p.lap, name, p), riderId: id, kind: "pit", lap: p.lap });
      });
      const { limitLaps, longLapLaps } = projections[id].proj;
      const warnLap = limitLaps[LIMITS_WARNING - 1];
      if (warnLap && !(f && warnLap >= f.crashLap)) {
        (events[warnLap] ||= []).push({ text: tx("Vuelta {0}: aviso por límites de pista a {1}.", warnLap, name), riderId: id, kind: "lap", lap: warnLap });
      }
      const ll = projections[id].proj.longLap;
      if (ll && !(f && ll.issued >= f.crashLap)) {
        (events[ll.issued] ||= []).push({ text: longLapIssuedText(ll.issued, name, laps), riderId: id, kind: "lap", lap: ll.issued });
      }
      longLapLaps.forEach((l) => {
        if (f && l >= f.crashLap) return;
        (events[l] ||= []).push({ text: tx("Vuelta {0}: {1} cumple la vuelta larga por límites de pista.", l, name), riderId: id, kind: "lap", lap: l });
      });
    });
    return applyLiveAdjustments(baseFrames, laps, playerRiderIds, adjust, { events });
  }, [managed, managedIds, baseFrames, laps, playerRiderIds, plans, projections, ai, team]);
  const framesRef = useRef(frames);
  framesRef.current = frames;

  // Paradas en boxes (para que en el mapa entren por el pit lane)
  const stopsById = useMemo(() => {
    if (!managed) return null;
    const out = {};
    const add = (id, pitLaps, crashLap) => (pitLaps || []).forEach((l) => {
      if (crashLap != null && l > crashLap) return;
      (out[id] ||= {})[l - 1] = managed.ctx.pitSeconds;
    });
    Object.entries(ai.adjust).forEach(([id, a]) => add(id, a.pitLaps, a.crashLap));
    managedIds.forEach((id) => add(id, projections[id].proj.pitLaps, plans[id].failure?.crashLap ?? null));
    return out;
  }, [managed, ai, managedIds, projections, plans]);
  const timeline = useMemo(() => buildRaceTimeline(model, frames, laps, lapSeconds, stopsById), [model, frames, laps, lapSeconds, stopsById]);
  const gpName = tx(String(circuitName || "").split("—")[0].trim());

  const [speed, setSpeed] = useState(showcase ? 1 / (lapSeconds / SECONDS_PER_LAP_X1) : 1);
  const [focusId, setFocusId] = useState(showcase ? playerRiderIds[0] : null);
  const [state, setState] = useState(() => raceStateAt(model, timeline, savedRef.current?.t ?? 0));
  const [board, setBoard] = useState(state);
  const [ticker, setTicker] = useState([]);
  const tickerRef = useRef(null);
  const timeRef = useRef(savedRef.current?.t ?? 0);
  // Solo al empezar la carrera (no al reanudar una guardada ni si ya se saltó)
  const holdRef = useRef(timeRef.current === 0 && !savedRef.current?.skipped ? START_HOLD_S : 0);
  const [startLights, setStartLights] = useState(() => (holdRef.current > 0 ? 0 : null));
  const lightsRef = useRef(holdRef.current > 0 ? 0 : null);
  const speedRef = useRef(1);
  const [paused, setPaused] = useState(false);
  const loadingView = useRef(false);
  const lastBoardRef = useRef(0);
  const foldedRef = useRef(0);
  speedRef.current = paused ? 0 : speed;

  // Los adelantamientos y el clima se cuentan al cerrar el líder la
  // vuelta; caídas y entradas a boxes, cuando le pasan a ese piloto.
  const foldEvents = (completed) => {
    if (completed <= foldedRef.current) return;
    const lines = [];
    for (let l = foldedRef.current + 1; l <= completed; l++) {
      (framesRef.current[l]?.events || []).forEach((e) => { if (typeof e === "string") lines.push(e); });
    }
    foldedRef.current = completed;
    if (lines.length) setTicker((prev) => [...prev, ...lines]);
  };
  const timedEvents = useMemo(() => {
    const list = [];
    frames.forEach((f) => (f.events || []).forEach((e) => {
      if (typeof e !== "string") list.push({ ...e, key: `${e.kind}-${e.riderId}-${e.lap}` });
    }));
    return list;
  }, [frames]);
  const timedRef = useRef(timedEvents);
  timedRef.current = timedEvents;
  const releasedRef = useRef(new Set());
  const releaseTimed = (tl, t) => {
    const due = [];
    timedRef.current.forEach((e) => {
      if (releasedRef.current.has(e.key)) return;
      const rider = tl.riders.find((r) => r.id === e.riderId);
      const at = e.kind === "crash" ? rider?.crash?.time : e.kind === "lap" ? rider?.T?.[e.lap] : rider?.T?.[e.lap - 1];
      if (at != null && t >= at) due.push({ e, at });
    });
    if (!due.length) return;
    due.sort((a, b) => a.at - b.at);
    due.forEach(({ e }) => releasedRef.current.add(e.key));
    setTicker((prev) => [...prev, ...due.map(({ e }) => e.text)]);
  };

  const report = (important = false) => {
    if (!managed || !onProgress) return;
    onProgress({ plans: plansRef.current, orders: ordersRef.current, rolled: { ...rolledRef.current }, t: timeRef.current, skipped: skipRef.current }, important);
  };
  const skipRef = useRef(!!savedRef.current?.skipped);

  const publishBoard = (st) => setBoard(st);
  const stateRef = useRef(state);

  // Al empezar cada vuelta se sortea si tu piloto se cae o rompe en ella
  // (con el modo de esa vuelta y el desgaste que lleva).
  const rollLaps = (st) => {
    if (!managed) return;
    const found = {};
    let advanced = false;
    managedIds.forEach((id) => {
      if (plansRef.current[id].failure) return;
      const row = st.rows.find((r) => r.id === id);
      if (!row || row.status === "grid") return;
      if (row.status !== "running") { rolledRef.current[id] = laps; return; }
      const currentLap = Math.min(laps, Math.floor(row.progress) + 1);
      const done = rolledRef.current[id] || 0;
      if (currentLap <= done) return;
      advanced = true;
      const { proj } = projRef.current[id];
      let fail = null;
      const hits = [];
      for (let l = done + 1; l <= currentLap && !fail; l++) {
        const ch = (teamRef.current?.battle?.byRider?.[id] ?? teamRef.current?.battle)?.has(l) ? { ...proj.chances[l], crash: proj.chances[l].crash * TEAMMATE_BATTLE_CRASH } : proj.chances[l];
        const cause = rollLap(ch);
        if (cause) fail = { crashLap: l, cause };
        else if (Math.random() < proj.chances[l].limits) hits.push(l);
      }
      rolledRef.current[id] = currentLap;
      if (fail || hits.length) found[id] = { fail, hits };
    });
    if (Object.keys(found).length) {
      const next = { ...plansRef.current };
      Object.entries(found).forEach(([id, { fail, hits }]) => {
        next[id] = { ...next[id], failure: fail ?? next[id].failure, limits: [...(next[id].limits || []), ...hits] };
      });
      plansRef.current = next;
      setPlans(next);
    }
    if (advanced) report(Object.values(found).some((x) => x.fail));
  };

  // El cambio de modo se aplica desde la vuelta siguiente a la que está
  // corriendo el piloto (o desde la salida, si aún está en parrilla).
  const setMode = (id, mode) => {
    const row = stateRef.current.rows.find((r) => r.id === id);
    if (!row || row.status === "finished" || row.status === "crashed") return;
    const fromLap = row.status === "grid" ? 1 : Math.floor(row.progress) + 2;
    const plan = plansRef.current[id];
    const next = { ...plansRef.current, [id]: { ...plan, changes: [...plan.changes.filter((c) => c.fromLap < fromLap), { fromLap, mode }] } };
    plansRef.current = next;
    setPlans(next);
    report();
  };

  // Entrada a boxes al final de la vuelta que está corriendo (sale con
  // la mejor combinación del tipo pedido); `kind` null la anula.
  // Vuelta larga: cumplirla en la vuelta siguiente (o anular la petición)
  const setLongLap = (id, lap) => {
    const plan = plansRef.current[id];
    const next = { ...plansRef.current, [id]: { ...plan, longLapAt: lap } };
    plansRef.current = next;
    setPlans(next);
    report();
  };

  // Orden de equipo desde la vuelta siguiente del que va más atrás
  const setTeamOrder = (mode) => {
    const done = managedIds.map((id) => {
      const row = stateRef.current.rows.find((r) => r.id === id);
      return !row || row.status === "grid" ? -1 : Math.floor(Math.max(0, row.progress));
    });
    const fromLap = Math.min(...done) + 2;
    if (fromLap > laps) return;
    const next = [...ordersRef.current.filter((o) => o.fromLap < fromLap), { fromLap, mode }];
    ordersRef.current = next;
    setOrders(next);
    report();
  };

  const setPit = (id, kind) => {
    const row = stateRef.current.rows.find((r) => r.id === id);
    if (!row || row.status !== "running") return;
    const lap = Math.floor(row.progress) + 2;
    if (lap > laps) return;
    const plan = plansRef.current[id];
    const keep = plan.pits.filter((p) => p.lap < lap);
    const rider = managed.riders[id];
    const stock = stockAfter(rider.stock, rider, keep);
    const tyre = kind ? pickTyre(kind, managed.ctx, laps - lap + 1, stock, wetnessAt(managed.weather, lap)) : null;
    if (kind && !tyre) return;
    const next = { ...plansRef.current, [id]: { ...plan, pits: tyre ? [...keep, { lap, ...tyre }] : keep } };
    plansRef.current = next;
    setPlans(next);
    report();
  };

  useEffect(() => {
    let raf = null;
    let last = performance.now();
    const step = (now) => {
      const dtReal = Math.min(0.1, (now - last) / 1000);
      last = now;
      // El tiempo de descarga y de compilación del primer fotograma no
      // consume semáforos ni segundos de carrera al cambiar de vista.
      if (loadingView.current && !stateRef.current.finished) {
        raf = requestAnimationFrame(step);
        return;
      }
      if (holdRef.current > 0) {
        // Parrilla formada: se encienden los cinco semáforos y, al apagarse, salen
        if (speedRef.current > 0) holdRef.current = Math.max(0, holdRef.current - dtReal * Math.max(1, speedRef.current));
        const lit = holdRef.current > 0 ? Math.min(5, Math.floor(((START_HOLD_S - holdRef.current) / START_HOLD_S) * 6)) : null;
        if (lit !== lightsRef.current) { lightsRef.current = lit; setStartLights(lit); }
        if (holdRef.current > 0) {
          if (now - lastBoardRef.current > BOARD_REFRESH_MS) { lastBoardRef.current = now; publishBoard(stateRef.current, now); }
          raf = requestAnimationFrame(step);
          return;
        }
      }
      const rate = (lapSeconds / SECONDS_PER_LAP_X1) * speedRef.current;
      timeRef.current = Math.min(timeline.endTime, timeRef.current + dtReal * rate);
      const st = raceStateAt(model, timeline, timeRef.current);
      stateRef.current = st;
      rollLaps(st);
      setState(st);
      if (now - lastBoardRef.current > BOARD_REFRESH_MS || st.finished) {
        lastBoardRef.current = now;
        publishBoard(st, now);
      }
      foldEvents(st.leaderCompleted);
      releaseTimed(timeline, timeRef.current);
      if (!st.finished) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, timeline, lapSeconds]);

  useEffect(() => {
    tickerRef.current?.scrollTo({ top: tickerRef.current.scrollHeight, behavior: "smooth" });
  }, [ticker]);

  // Saltar al resultado: en un GP gestionado se corren las vueltas que
  // faltan con los modos pedidos (y sus sorteos) antes de ir al final.
  const [skipRequested, setSkipRequested] = useState(() => !!savedRef.current?.skipped);
  const skipToEnd = () => {
    holdRef.current = 0;
    lightsRef.current = null;
    setStartLights(null);
    if (managed) {
      const next = { ...plansRef.current };
      managedIds.forEach((id) => {
        const plan = next[id];
        if (plan.failure) return;
        const r = finishRide(managed.riders[id], managed.ctx, plan, rolledRef.current[id] || 0, teamRef.current?.battle?.byRider?.[id] ?? teamRef.current?.battle);
        rolledRef.current[id] = laps;
        next[id] = { ...plan, limits: r.limits, ...(r.crashLap ? { failure: { crashLap: r.crashLap, cause: r.cause } } : {}) };
      });
      plansRef.current = next;
      setPlans(next);
    }
    skipRef.current = true;
    report(true);
    setSkipRequested(true);
  };
  useEffect(() => {
    if (!skipRequested) return;
    timeRef.current = timeline.endTime;
    const st = raceStateAt(model, timeline, timeline.endTime);
    stateRef.current = st;
    setState(st);
    publishBoard(st, performance.now());
    foldEvents(laps);
    releaseTimed(timeline, timeline.endTime);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skipRequested, timeline]);

  const finish = () => {
    if (!managed) { onFinish(); return; }
    const byRider = {};
    managedIds.forEach((id) => {
      const f = plansRef.current[id].failure;
      byRider[id] = { plan: plansRef.current[id], crashLap: f?.crashLap ?? null, cause: f?.cause ?? null };
    });
    onFinish({ byRider, orders: ordersRef.current });
  };

  const finished = state.finished;
  // Con el clima cambiante, la pista va mojada o seca según la vuelta del líder
  const waterNow = managed ? wetnessAt(managed.weather, Math.max(1, state.leaderLap)) : (isWet ? 1 : 0);
  const wetNow = waterNow >= 0.5;
  const weather = managed?.weather;
  const drying = weather?.changeLap != null && state.leaderLap >= weather.changeLap
    && (weather.startW ?? (weather.startWet ? 1 : 0)) > 0;
  const rainNow = drying ? 0 : waterNow;
  const leaderId = state.order[0]?.id;
  const leader = state.order[0];
  const raceProgress = finished ? 1 : Math.min(1, Math.max(0, (leader?.progress ?? 0) / laps));

  const pitRiders = managed ? managedIds.map((id) => ({ id, info: timeline.riders.find((r) => r.id === id)?.info, data: managed.riders[id] })).filter((r) => r.info) : [];
  return (
    <ImmersiveRace exitPreview={showcase ? onFinish : null} lightweight={lightweight} loadingView={loadingView} lapSeconds={lapSeconds}
      category={category} plansById={plans} projectionsById={projections}
      kind={kind} gpName={gpName} trackName={String(circuitName || "").split("—")[1]?.trim() || gpName}
      track={track} model={model} state={state} board={board} laps={laps} leaderId={leaderId}
      playerRiderIds={playerRiderIds} accent={accent} wetNow={wetNow} waterNow={waterNow} rainNow={rainNow}
      raceRate={lapSeconds / SECONDS_PER_LAP_X1} weather={weather} damp={waterNow > 0.05 && !wetNow}
      finished={finished} raceProgress={raceProgress} focusId={focusId} onFocus={setFocusId}
      cameraRiders={timeline.riders.filter((r) => playerRiderIds.includes(r.id))}
      speed={speed} onSpeed={setSpeed} paused={paused} onPause={setPaused}
      onCta={finished ? finish : skipToEnd} ticker={ticker} startLights={startLights} raceSeconds={timeRef.current}
      pitWall={managed && pitRiders.length ? (
        <PitWall riders={pitRiders}
          board={board} plans={plans} projections={projections} laps={laps} onMode={setMode} onPit={setPit} onLongLap={setLongLap}
          orders={orders} onOrder={setTeamOrder} team={team} names={riderNames}
          ctx={managed.ctx} weather={managed.weather} accent={accent} />
      ) : null}
      pitSummary={pitRiders.map((r) => {
        const row = board.rows.find((x) => x.id === r.id);
        const pos = board.order.filter((x) => x.status !== "crashed").findIndex((x) => x.id === r.id) + 1;
        return { id: r.id, info: r.info, pos, out: row?.status === "crashed" };
      })}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Carrera inmersiva: el circuito a toda pantalla y los rótulos encima */
/* ------------------------------------------------------------------ */

const HUD_BG = "rgba(11,13,17,0.82)";
const surnameOf = (name) => String(name || "").trim().split(/\s+/).slice(1).join(" ") || name || "";

/** Pantalla completa del navegador (no disponible en Safari de iPhone) */
function useFullscreen() {
  const doc = typeof document !== "undefined" ? document : null;
  const supported = !!(doc && (doc.fullscreenEnabled || doc.webkitFullscreenEnabled));
  const current = () => !!(doc && (doc.fullscreenElement || doc.webkitFullscreenElement));
  const [on, setOn] = useState(current);
  useEffect(() => {
    if (!doc) return undefined;
    const h = () => setOn(current());
    doc.addEventListener("fullscreenchange", h);
    doc.addEventListener("webkitfullscreenchange", h);
    return () => {
      doc.removeEventListener("fullscreenchange", h);
      doc.removeEventListener("webkitfullscreenchange", h);
      // Al acabar la carrera se vuelve a la vista normal
      try { screen.orientation?.unlock?.(); } catch (e) { /* sin bloqueo */ }
      if (current()) (doc.exitFullscreen || doc.webkitExitFullscreen)?.call(doc)?.catch?.(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const toggle = async () => {
    if (!doc) return;
    try {
      if (current()) { await (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc); return; }
      const el = doc.documentElement;
      await (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
      // En móvil, en horizontal mientras dure (si el sistema lo permite)
      try { await screen.orientation?.lock?.("landscape"); } catch (e) { /* no todos lo permiten */ }
    } catch (e) { /* el navegador lo ha rechazado */ }
  };
  return { supported, on, toggle };
}

function useViewport() {
  const get = () => (typeof window === "undefined" ? { w: 1280, h: 800 } : { w: window.innerWidth, h: window.innerHeight });
  const [vp, setVp] = useState(get);
  useEffect(() => {
    const on = () => setVp(get());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return vp;
}

function ImmersiveRace({ exitPreview, lightweight, loadingView, lapSeconds, category, plansById, projectionsById, kind, gpName, trackName, track, model, state, board, laps, leaderId, playerRiderIds, accent, wetNow, waterNow, rainNow, raceRate, weather, damp, finished, raceProgress, focusId, onFocus, cameraRiders, speed, onSpeed, paused, onPause, onCta, ticker, pitWall, pitSummary, startLights = null, raceSeconds }) {
  const vp = useViewport();
  const narrow = vp.w < 640;
  const wide = vp.w >= 1024;
  const fs = useFullscreen();
  const [pitOpen, setPitOpen] = useState(() => !!pitWall && typeof window !== "undefined" && window.innerWidth >= 1024);
  const [view3D, setView3D] = useState(() => {
    if (exitPreview) return true;
    try { return window.localStorage.getItem(VIEW_KEY) === "3D"; }
    catch { return false; }
  });
  const [unavailable, setUnavailable] = useState(false);
  const is3D = view3D && !unavailable;
  useLayoutEffect(() => {
    loadingView.current = is3D && (track.id === "valencia" || track.id === "americas");
    return () => { loadingView.current = false; };
  }, [is3D, track.id, loadingView]);
  const toggleView = () => {
    setView3D(!is3D);
    setUnavailable(false);
    if (exitPreview) return;
    try { window.localStorage.setItem(VIEW_KEY, is3D ? "2D" : "3D"); }
    catch { /* La selección sigue funcionando sin almacenamiento. */ }
  };
  const [logOpen, setLogOpen] = useState(false);
  // Grafismo de caída: rótulo del piloto y bandera amarilla con el sector
  // Rótulos de caída: uno por piloto; si caen varios a la vez se apilan
  const [crashCards, setCrashCards] = useState([]);
  const crashSeq = useRef(0);
  const [flag, setFlag] = useState(null);
  const gfxTimers = useRef(new Set());
  useEffect(() => () => gfxTimers.current.forEach(clearTimeout), []);
  const gfxLater = (fn, ms) => {
    const t = setTimeout(() => { gfxTimers.current.delete(t); fn(); }, ms);
    gfxTimers.current.add(t);
  };
  const onCrash = (r) => {
    const sector = r.crash ? sectorOf(model, r.crash.frac) : null;
    const at = performance.now();
    const id = ++crashSeq.current; // dos caídas en el mismo instante tienen el mismo "at"
    const drop = () => setCrashCards((cs) => cs.filter((c) => c.id !== id));
    if (WSBK_CATEGORIES.has(category)) {
      // WorldSBK: el rótulo entra un poco después, dura lo suyo y se va solo
      gfxLater(() => setCrashCards((cs) => [...cs, { id, r, sbk: true }]), SBK_CARD_DELAY_MS);
      gfxLater(drop, SBK_CARD_DELAY_MS + SBK_CARD_MS);
    } else {
      setCrashCards((cs) => [...cs, { id, r }]);
      gfxLater(() => setCrashCards((cs) => cs.map((c) => (c.id === id ? { ...c, leaving: true } : c))), CRASH_CARD_MS);
      gfxLater(drop, CRASH_CARD_MS + 320);
    }
    setFlag((f) => ({ key: f && !f.leaving ? f.key : at, sector, last: at }));
    gfxLater(() => setFlag((f) => (f?.last === at ? { ...f, leaving: true } : f)), YELLOW_FLAG_MS);
    gfxLater(() => setFlag((f) => (f?.last === at ? null : f)), YELLOW_FLAG_MS + 320);
  };
  const color = accent || COLORS.gold;

  const [showGaps, setShowGaps] = useState(false);
  // Paddock de WorldSBK: su propio grafismo; el resto, el de MotoGP
  const wsbk = WSBK_CATEGORIES.has(category);
  const wz = wsbkSizes(narrow);
  const towerW = wsbk ? wz.width : towerSizes(narrow).width();
  // Una sola barra de mandos arriba; en vertical ocupa todo el ancho y la torre va debajo
  const BAR_H = 36;
  const towerTop = narrow ? 12 + BAR_H + 8 : 12;
  const topH = 12 + BAR_H + 8;
  const towerLeft = wsbk ? 12 : narrow ? 24 : 30; // hueco a la izquierda para BOX / LLP
  // La cabecera de WorldSBK es más ancha que la lista: la barra de mandos empieza detrás
  const hudLeft = narrow ? 12 : towerLeft + Math.max(towerW, wsbk ? wz.headerW : 0) + 12;
  const pitSide = wide && pitWall && pitOpen;
  const pitBottomBar = !!pitWall && !wide;
  const insets = {
    left: towerLeft + towerW + 12,
    top: topH,
    right: pitSide ? 420 : 16,
    bottom: pitBottomBar ? 64 : 16,
  };

  const View3D = track.id === "jerez" ? Jerez3D : track.id === "thailand" ? Buriram3D
    : track.id === "brazil" ? Goiania3D : track.id === "valencia" ? Valencia3D
    : track.id === "americas" ? Austin3D : RaceTrack3D;
  const realtime = View3D !== RaceTrack3D ? 1 / raceRate : null;
  const mapProps = { fill: true, insets, track, model, rows: state.rows, leaderId, playerRiderIds, accent: color, isWet: wetNow, focusId };
  const map2D = <RaceTrackMap {...mapProps} />;

  return (
    <div className="fixed inset-0 overflow-hidden select-none" style={{ zIndex: 60, background: "#0C0F13", height: "100dvh" }}>
      {is3D ? (
        <Suspense fallback={map2D}>
          <View3D {...mapProps} lightweight={lightweight} category={category} water={waterNow} rain={rainNow}
            raceSeconds={raceSeconds} startLights={startLights} lapSeconds={lapSeconds}
            onFirstFrame={() => { loadingView.current = false; }}
            raceRate={speed === realtime ? 1 : raceRate}
            onRealtime={realtime != null && speed !== realtime ? () => onSpeed(realtime) : null}
            waterAtLap={lap => weather ? wetnessAt(weather, lap) : waterNow}
            paused={paused || finished} onUnavailable={() => setUnavailable(true)} />
        </Suspense>
      ) : map2D}

      {/* Salida: cinco semáforos rojos que se encienden y se apagan a la vez */}
      {startLights != null && (
        <div className="absolute flex items-center" aria-hidden="true"
          style={{ left: "50%", top: topH + 8, transform: "translateX(-50%)", gap: narrow ? 6 : 9, padding: narrow ? "6px 9px" : "8px 12px", background: "rgba(8,9,12,0.86)", borderRadius: 6, pointerEvents: "none", zIndex: 5 }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} style={{ width: narrow ? 16 : 22, height: narrow ? 16 : 22, borderRadius: "50%",
              background: i < startLights ? "#E10600" : "#2A2D33", boxShadow: i < startLights ? "0 0 10px rgba(225,6,0,0.85)" : "inset 0 1px 2px rgba(0,0,0,0.6)" }} />
          ))}
        </div>
      )}

      {/* Arriba a la izquierda: vueltas; debajo, la torre de tiempos */}
      <div className="absolute flex flex-col gap-2" style={{ left: towerLeft, top: towerTop, width: towerW, bottom: pitBottomBar ? 72 : 12, pointerEvents: "none" }}>
        {wsbk ? (
          <WsbkTower category={category} kind={kind} lap={state.leaderLap} laps={laps} finished={finished} board={board} compact={narrow}
            yellowFlag={!!flag && !flag.leaving} onCrash={onCrash} />
        ) : (
        <BroadcastTower category={category} kind={kind} gpName={gpName} lap={state.leaderLap} laps={laps} finished={finished} speed={paused ? 1 : speed}
          wet={wetNow} damp={damp} board={board} playerRiderIds={playerRiderIds} plansById={plansById} projectionsById={projectionsById}
          open compact={narrow} showGaps={showGaps} onToggleGaps={() => setShowGaps((v) => !v)}
          yellowFlag={!!flag && !flag.leaving} onCrash={onCrash} />
        )}
      </div>
      {wsbk && gpName && (
        <div className="absolute" style={{ right: insets.right + 4, bottom: insets.bottom + 2, pointerEvents: "none", fontFamily: SBK_FONT, fontWeight: 700, fontStyle: "italic", fontSize: narrow ? 12 : 15, color: "#FFFFFF", textShadow: "0 1px 3px rgba(0,0,0,0.7)" }}>
          {sbkHashtag(gpName)}
        </div>
      )}

      {/* Arriba: una sola fila con velocidad, cámara, paneles y botón de avanzar */}
      <HudBar left={hudLeft} fitKey={`${vp.w}x${vp.h}x${finished ? 1 : 0}x${cameraRiders.length}`}>
        {(lvl) => (
          <>
            <button onClick={() => onPause(!paused)} disabled={finished} className="flex-shrink-0 h-9 w-9 flex items-center justify-center"
              style={{ ...hudChip(paused, color), opacity: finished ? 0.5 : 1 }} title={paused ? tx("Reanudar") : tx("Pausa")} aria-label={paused ? tx("Reanudar") : tx("Pausa")}>
              {paused ? <Play size={14} /> : <Pause size={14} />}
            </button>
            <SpeedMenu realtime={realtime} speed={speed} paused={paused} finished={finished} accent={color} onSpeed={(sp) => { onSpeed(sp); onPause(false); }} />
            <HudButton compact onClick={toggleView} active={is3D}
              title={unavailable ? tx("Vista 3D no disponible. Reintentar") : is3D ? tx("Cambiar a vista 2D") : tx("Cambiar a vista 3D")}>
              <span className="text-sm font-bold italic" style={{ fontFamily: RAJ }}>{is3D ? tx("2D") : tx("3D")}</span>
            </HudButton>
            <CameraSelector riders={cameraRiders} focusId={focusId} onChange={onFocus} accent={color} showNames={lvl < 1} showGeneral={lvl < 3} />
            <span data-spacer="1" className="flex-1" style={{ minWidth: 4 }} />
            <HudButton onClick={() => setLogOpen((v) => !v)} active={logOpen} title={tx("Dirección de carrera")}><Radio size={15} /></HudButton>
            {pitWall && wide && <HudButton onClick={() => setPitOpen((v) => !v)} active={pitOpen} title={tx("Muro de boxes")}><Wrench size={15} /></HudButton>}
            {fs.supported && (lvl < 4 || fs.on) && <HudButton onClick={fs.toggle} active={fs.on} title={fs.on ? tx("Salir de pantalla completa") : tx("Pantalla completa")}>{fs.on ? <Minimize size={15} /> : <Expand size={15} />}</HudButton>}
            <CtaButton preview={!!exitPreview} finished={finished} onClick={onCta} compact={lvl >= 2} iconOnly={lvl >= 5} />
            {exitPreview && <HudButton onClick={exitPreview} title="Volver a la prueba del circuito"><X size={16} /></HudButton>}
          </>
        )}
      </HudBar>

      {logOpen && <RaceControlLog ticker={ticker} onClose={() => setLogOpen(false)} insets={insets} />}

      {/* Caída: bandera amarilla centrada sobre el mapa y rótulo del piloto a la derecha */}
      {(() => {
        const areaW = vp.w - insets.left - insets.right;
        const bannerW = narrow ? 200 : 290;
        const cardW = narrow ? 176 : 232;
        const stack = areaW / 2 < bannerW / 2 + cardW + 12;
        // Como mucho tres rótulos a la vez (los más recientes)
        const sbkCards = crashCards.filter((c) => c.sbk).slice(-3);
        const mgpCards = crashCards.filter((c) => !c.sbk).slice(-3);
        return (
          <>
            {flag && !wsbk && (
              <div className={`absolute flex ${narrow ? "justify-end" : "justify-center"}`} style={{ left: insets.left, right: narrow ? 12 : insets.right, top: topH, pointerEvents: "none" }}>
                <YellowFlagBanner key={flag.key} sector={flag.sector} leaving={flag.leaving} compact={narrow} />
              </div>
            )}
            {sbkCards.length > 0 && (
              <div className="absolute flex flex-col items-end" style={{ right: (narrow ? 12 : insets.right) + 4, top: narrow ? towerTop + wz.headerH + 24 : topH + 12, gap: narrow ? 6 : 8, pointerEvents: "none" }}>
                {sbkCards.map((c) => <SbkCrashCard key={c.id} r={c.r} compact={narrow} accent={sbkAccent(category)} />)}
              </div>
            )}
            {mgpCards.length > 0 && (
              <div className="absolute flex flex-col items-end" style={{ right: narrow ? 12 : insets.right, top: topH + (flag && stack ? (narrow ? 34 : 40) : 0), gap: narrow ? 5 : 6, pointerEvents: "none" }}>
                {mgpCards.map((c) => <CrashCard key={c.id} r={c.r} leaving={c.leaving} compact={narrow} width={cardW} maxWidth={Math.max(cardW, Math.min(Math.round(cardW * 1.4), areaW - 8))} />)}
              </div>
            )}
          </>
        );
      })()}

      {/* Muro de boxes: panel lateral en pantallas grandes, hoja inferior en el resto */}
      {pitSide && (
        <div className="absolute overflow-y-auto rounded-2xl" style={{ right: 12, top: topH, bottom: 12, width: 400, background: HUD_BG, border: `1px solid ${COLORS.rule}`, backdropFilter: "blur(6px)" }}>
          {pitWall}
        </div>
      )}
      {pitBottomBar && (
        <PitSheet open={pitOpen} onToggle={() => setPitOpen((v) => !v)} summary={pitSummary} accent={color}>{pitWall}</PitSheet>
      )}
    </div>
  );
}

function HudButton({ children, onClick, active, title, compact }) {
  return (
    <button onClick={onClick} title={title} aria-label={title} aria-pressed={!!active}
      className={`flex-shrink-0 flex items-center justify-center h-9 ${compact ? "w-7 sm:w-8" : "w-9"} transition hover:brightness-125`}
      style={{ background: active ? "rgba(255,255,255,0.14)" : HUD_BG, color: active ? COLORS.text : COLORS.muted, boxShadow: `inset 0 0 0 1px ${COLORS.rule}`, clipPath: "polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)", backdropFilter: "blur(6px)" }}>
      {children}
    </button>
  );
}

/** Sector (1-3, de igual tiempo de vuelta, como en el mapa) en el que cae un punto de la pista */
function sectorOf(model, frac) {
  const i = Math.round((((frac % 1) + 1) % 1) * model.n) % model.n;
  const f = model.F[i];
  return f < 1 / 3 ? 1 : f < 2 / 3 ? 2 : 3;
}

const CRASH_CARD_MS = 7000;
const YELLOW_FLAG_MS = 9000;

/** Rótulo de bandera amarilla: entra en barrido y el sector aparece después */
function YellowFlagBanner({ sector, leaving, compact }) {
  return (
    <div className={`flex items-center ${compact ? "gap-1.5" : "gap-2"}`} style={{ height: compact ? 26 : 32, padding: compact ? "0 9px" : "0 14px", background: FLAG_YELLOW, color: "#0B0B0D",
      clipPath: "polygon(0 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%)",
      animation: leaving ? "crashWipeOut 300ms ease-in both" : "crashWipe 320ms ease-out both" }}>
      <span style={{ fontFamily: MGP_EXPANDED, fontWeight: 700, fontSize: compact ? 11 : 15, whiteSpace: "nowrap", ...CAP_TRIM }}>YELLOW FLAG</span>
      {sector && (
        <span className={`flex items-center ${compact ? "gap-1.5" : "gap-2"}`} style={{ animation: "gfxFadeIn 300ms ease-out 450ms both" }}>
          <span style={{ width: 1.5, height: compact ? 12 : 16, background: "#0B0B0D" }} />
          <span style={{ fontFamily: MGP_DISPLAY, fontWeight: 500, fontSize: compact ? 10 : 13, whiteSpace: "nowrap", ...CAP_TRIM }}>{`SECTOR ${sector}`}</span>
        </span>
      )}
    </div>
  );
}

/** Dorsal del rótulo de caída: la imagen personalizada del piloto si la tiene;
 * si no, el número en recuadro blanco con la tipografía de la retransmisión. */
function CrashDorsal({ riderId, number, compact }) {
  const original = riderId ? `/assets/numbers/${riderId}.png` : null;
  const [src, setSrc] = useState(webpOf(original));
  const [broken, setBroken] = useState(!original);
  const w = compact ? 46 : 58;
  if (!broken) {
    return (
      <span className="flex-shrink-0 relative overflow-hidden" style={{ width: w, height: compact ? 26 : 32 }}>
        <img src={src} alt="" width={w} height={w} decoding="async"
          style={{ position: "absolute", left: 0, top: "50%", width: w, height: w, objectFit: "contain", transform: "translateY(-50%)" }}
          onError={() => { if (!retryOriginal(src, original, setSrc)) setBroken(true); }} />
      </span>
    );
  }
  return (
    <span className="flex-shrink-0 flex items-center justify-center" style={{ minWidth: compact ? 34 : 44, height: compact ? 22 : 28, padding: "0 4px", border: "2px solid #FFFFFF", borderRadius: 3, background: "rgba(0,0,0,0.12)" }}>
      <span style={{ fontFamily: MGP_INLINE, fontWeight: 700, fontSize: compact ? 15 : 19, color: "#FFFFFF", ...CAP_TRIM }}>{number ?? ""}</span>
    </span>
  );
}

/** Rótulo del piloto caído: primero "CAÍDA" grande y luego compacto con dorsal y cara */
function CrashCard({ r, leaving, compact, width, maxWidth }) {
  const [full, setFull] = useState(false);
  useEffect(() => { const t = setTimeout(() => setFull(true), 1200); return () => clearTimeout(t); }, []);
  const name = String(r.info.name || "").trim().split(/\s+/);
  const first = name.length > 1 ? name[0] : "";
  const last = name.length > 1 ? name.slice(1).join(" ") : name[0] || "";
  const topH = compact ? 38 : 48;
  const stripH = compact ? 20 : 25;
  const ease = "transform 380ms cubic-bezier(.3,.7,.2,1), opacity 300ms ease";
  return (
    <div style={{ width: "max-content", minWidth: width, maxWidth, animation: leaving ? "crashWipeOut 300ms ease-in both" : "crashWipe 320ms ease-out both" }}>
      <div className="relative overflow-hidden" style={{ height: topH, background: `repeating-linear-gradient(118deg, rgba(0,0,0,0) 0 22px, rgba(0,0,0,0.16) 22px 34px), linear-gradient(90deg, ${CRASH_RED}, #A8000E)`, borderBottom: `2px solid ${CRASH_RED}` }}>
        {/* Fase 1: CAÍDA grande */}
        <div className="absolute inset-0 flex items-center justify-center" style={{ transform: full ? "translateX(-60%)" : "none", opacity: full ? 0 : 1, transition: ease }}>
          <span style={{ fontFamily: MGP_INLINE, fontWeight: 700, fontSize: compact ? 23 : 30, color: "#FFFFFF", ...CAP_TRIM }}>CRASH</span>
        </div>
        {/* Fase 2: CAÍDA pequeño, dorsal y cara */}
        <div className="absolute inset-0 flex items-center" style={{ transform: full ? "none" : "translateX(35%)", opacity: full ? 1 : 0, transition: ease }}>
          <span className="flex-shrink-0" style={{ paddingLeft: compact ? 9 : 12, fontFamily: MGP_EXPANDED, fontWeight: 700, fontSize: compact ? 12 : 15, color: "#FFFFFF", ...CAP_TRIM }}>CRASH</span>
          <span className="flex-1" />
          <CrashDorsal riderId={r.info.photoId ?? r.id} number={r.info.number} compact={compact} />
          <span className="flex-shrink-0 self-end" style={{ marginLeft: compact ? 4 : 6, width: topH, height: topH }}>
            <RiderPhoto riderId={r.info.photoId ?? r.id} gender={r.info.gender} size={topH} />
          </span>
        </div>
      </div>
      <div className="flex items-center" style={{ height: stripH, padding: `0 ${compact ? 9 : 12}px`, background: "#121216", color: "#FFFFFF",
        clipPath: "polygon(0 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%)",
        animation: "crashWipe 300ms ease-out 220ms both" }}>
        <span className="truncate" style={{ fontFamily: MGP_DISPLAY, fontSize: compact ? 11 : 13, ...CAP_TRIM, paddingBlock: 4 }}>
          {first && <span style={{ fontWeight: 400, marginRight: 4 }}>{first.toUpperCase()}</span>}
          <span style={{ fontWeight: 700 }}>{last.toUpperCase()}</span>
        </span>
      </div>
    </div>
  );
}

/** Mantener pulsado y arrastrar sobre la torre la desplaza arriba/abajo (con ratón o dedo).
 * Si hubo arrastre, el toque no cuenta como "tocar la torre". */
function useDragScroll() {
  const ref = useRef(null);
  const st = useRef(null);
  const moved = useRef(false);
  const end = () => { st.current = null; };
  const handlers = {
    onPointerDown: (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (!ref.current) return;
      st.current = { y: e.clientY, top: ref.current.scrollTop, id: e.pointerId };
      moved.current = false;
    },
    onPointerMove: (e) => {
      const s0 = st.current;
      if (!s0 || !ref.current) return;
      const dy = e.clientY - s0.y;
      if (!moved.current && Math.abs(dy) > 5) {
        moved.current = true;
        try { ref.current.setPointerCapture(s0.id); } catch (err) { /* nada */ }
      }
      if (moved.current) ref.current.scrollTop = s0.top - dy;
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
  // Tras un arrastre, el click que lo cierra no abre/cierra los GAP
  const consumeDrag = () => { const m = moved.current; moved.current = false; return m; };
  return { ref, handlers, consumeDrag };
}

/* ------------------------------------------------------------------ */
/* Grafismo de WorldSBK (Superbike, Supersport, Sportbike y WorldWCR)  */
/* ------------------------------------------------------------------ */
// Grafismo de WorldSBK: Superbike, Supersport, Sportbike, WorldWCR y R3 World Cup.
// El de MotoGP es para MotoGP, Moto2 y Moto3; las de MotoJunior usan su versión en blanco (JUNIOR_GFX).
const WSBK_CATEGORIES = new Set(["superbikes", "supersport", "sportbike", "worldwcr", "r3cup"]);
const SBK_FONT = '"TT Supermolot Neue", "Rajdhani", sans-serif';
const SBK_RED = "#E3001B";
const SBK_GAIN_MS = 3000; // cuadrado rojo en la posición del que acaba de ganar un puesto
const SBK_YELLOW = "#FFE100";
const SBK_CARD_DELAY_MS = 1200; // el rótulo de caída entra poco después de la caída
const SBK_CARD_MS = 4600;       // y dura lo mismo que en la tele
// Código de país de tres letras, como en el rótulo (a partir de la bandera emoji del piloto)
const SBK_NAT3 = { AU: "AUS", ES: "ESP", IT: "ITA", GB: "GBR", FR: "FRA", DE: "GER", NL: "NED", ZA: "RSA", CH: "SUI", PT: "POR", JP: "JPN", TH: "THA", US: "USA", AR: "ARG", BR: "BRA", TR: "TUR", IN: "IND", ID: "INA", MY: "MAL", CZ: "CZE", AT: "AUT", BE: "BEL", SE: "SWE", FI: "FIN", NO: "NOR", DK: "DEN", PL: "POL", HU: "HUN", CO: "COL", CL: "CHI", MX: "MEX", CA: "CAN", CN: "CHN", PH: "PHI", KR: "KOR", IE: "IRL", NZ: "NZL", SI: "SLO", HR: "CRO", RS: "SRB", RO: "ROU", BG: "BUL", UA: "UKR", RU: "RUS", GR: "GRE", VE: "VEN", PE: "PER", EC: "ECU", UY: "URU", QA: "QAT", AE: "UAE", VN: "VIE", SK: "SVK", EE: "EST", LV: "LAT", LT: "LTU", LU: "LUX", SM: "SMR", MC: "MON", AD: "AND", IL: "ISR", SG: "SGP", TW: "TPE", HK: "HKG" };
function natCode(nat) {
  const cps = Array.from(String(nat || "")).map((c) => c.codePointAt(0)).filter((c) => c >= 0x1f1e6 && c <= 0x1f1ff);
  if (cps.length < 2) return "";
  const a2 = String.fromCharCode(cps[0] - 0x1f1e6 + 65, cps[1] - 0x1f1e6 + 65);
  return SBK_NAT3[a2] || a2;
}

/** Rótulo de caída de WorldSBK: "CRASHED" en vertical, cara del piloto y su placa con nombre, dorsal y país */
function SbkCrashCard({ r, compact, accent = SBK_RED }) {
  const k = compact ? 0.8 : 1;
  const stripW = Math.round(34 * k);
  // La placa se ensancha con nombres largos ("Tarran Mackenzie") para no cortarlos
  const photoW = Math.max(Math.round(132 * k), Math.round((String(r.info.name || "").length * 6.7 + 44) * k));
  const h = Math.round(142 * k);
  const plateH = Math.round(34 * k);
  const color = r.info.teamColor || "#3A4AA8";
  return (
    <div data-sbk-card className="flex items-stretch" style={{ fontFamily: SBK_FONT, color: "#FFFFFF", height: h, animation: `sbkCardOut ${SBK_CARD_MS}ms linear both` }}>
      {/* Franja con CRASHED en vertical y el remate rojo arriba */}
      <div className="relative flex-shrink-0 overflow-hidden" style={{ width: stripW, marginRight: Math.round(4 * k), background: "rgba(10,10,12,0.92)", animation: "sbkStripIn 220ms ease-out 650ms both" }}>
        <span className="absolute left-0 right-0 top-0" style={{ height: Math.round(10 * k), background: accent }} />
        <span className="absolute left-0 right-0 bottom-0 flex items-center justify-center" style={{ top: Math.round(10 * k) }}>
          <span style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontWeight: 600, fontSize: Math.round(23 * k), letterSpacing: "0.03em", whiteSpace: "nowrap", lineHeight: 1, animation: `sbkCrashedBlink ${SBK_CARD_MS}ms steps(1, end) both` }}>
            CRASHED
          </span>
        </span>
      </div>
      {/* Cara y placa */}
      <div className="relative flex-shrink-0 overflow-hidden" style={{ width: photoW, background: "rgba(14,14,18,0.55)" }}>
        <div className="absolute inset-0 flex justify-center items-end" style={{ bottom: plateH - Math.round(6 * k), animation: "sbkPhotoIn 400ms ease-out 650ms both" }}>
          <RiderPhoto riderId={r.info.photoId ?? r.id} gender={r.info.gender} size={Math.round(photoW * 0.86)} />
        </div>
        <div className="absolute left-0 right-0 bottom-0 flex flex-col justify-center" style={{ height: plateH, padding: `0 ${Math.round(7 * k)}px`, background: "rgba(12,12,15,0.88)", animation: "crashWipe 260ms ease-out 150ms both" }}>
          <div className="flex items-center overflow-hidden" style={{ gap: Math.round(5 * k) }}>
            <span style={{ width: 1.5, height: Math.round(13 * k), background: "rgba(255,255,255,0.85)" }} />
            <span className="flex-1 truncate" style={{ fontWeight: 400, fontSize: Math.round(13 * k), lineHeight: 1.1, animation: "sbkTextIn 320ms ease-out 300ms both" }}>{r.info.name}</span>
            <span style={{ fontWeight: 700, fontStyle: "italic", fontSize: Math.round(14 * k), color: lighten(color), lineHeight: 1 }}>{r.info.number ?? ""}</span>
          </div>
          <div className="flex items-center" style={{ gap: Math.round(4 * k), marginTop: 2, paddingLeft: Math.round(6 * k), fontSize: Math.round(10 * k), lineHeight: 1, animation: "gfxFadeIn 250ms ease-out 650ms both" }}>
            <span>{natCode(r.info.nat)}</span>
            {r.info.nat && <CountryFlag nat={r.info.nat} width={Math.round(14 * k)} />}
          </div>
        </div>
        <span className="absolute left-0 right-0 bottom-0" style={{ height: 2, background: color, transformOrigin: "left", animation: "sbkLineIn 250ms ease-out both" }} />
      </div>
    </div>
  );
}

/** Aclara un color oscuro de equipo para que el dorsal se lea sobre la placa negra */
function lighten(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
  if (!m) return "#8FA0FF";
  const n = parseInt(m[1], 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const lum = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  if (lum > 110) return `#${m[1]}`;
  return `rgb(${ch.map((c) => Math.round(c + (255 - c) * 0.35)).join(",")})`;
}

const SBK_CLASS = { superbikes: "SUPERBIKE", supersport: "SUPERSPORT", sportbike: "SPORTBIKE", worldwcr: "WORLDWCR", r3cup: "R3 WORLD CUP" };
// Ancho de cada título en TT Supermolot Medium (em, con el espaciado), para que quepa en la cabecera
const SBK_TITLE_EM = { SUPERBIKE: 5.45, SUPERSPORT: 6.44, SPORTBIKE: 5.42, WORLDWCR: 5.74, "R3 WORLD CUP": 7.31 };
// WorldWCR lleva en amarillo lo que en el resto es rojo
const SBK_WCR_YELLOW = "#FFD200";
const sbkAccent = (category) => (category === "worldwcr" ? SBK_WCR_YELLOW : SBK_RED);

function wsbkSizes(compact) {
  const z = compact
    ? { rowH: 20, posW: 24, posF: 13, nameF: 13, numW: 22, boxH: 16, numF: 12, bar: 2.5, headerH: 40, redW: 40, titleF: 16, subF: 13, lapsF: 30, lapsSmF: 10 }
    : { rowH: 23, posW: 28, posF: 15, nameF: 15, numW: 26, boxH: 19, numF: 14, bar: 3, headerH: 48, redW: 50, titleF: 20, subF: 16, lapsF: 38, lapsSmF: 12 };
  z.nameW = Math.ceil(z.nameF * 2.15); // tres letras ("Mon", "SLo")
  z.listW = 3 + z.posW + 5 + z.bar + 5 + z.nameW + 4 + z.numW + 4;
  z.width = z.redW + z.listW;
  z.headerW = z.redW + (compact ? 116 : 146) + 3 + (compact ? 78 : 96);
  return z;
}

/** "#ThaiWorldSBK", como en la retransmisión */
function sbkHashtag(gpName) {
  const g = gpHashtag(String(txEn(gpName || "")).replace(/\s+Round$/i, ""));
  return g ? g.replace(/GP$/, "WorldSBK") : "";
}

/** Tres letras del apellido ("Lec"); si dos coinciden, inicial + dos letras ("SLo", "ALo");
 * y si aún así coinciden, se alarga hasta que se distingan. */
function sbkAbbrevs(order) {
  const cap = (x) => x.charAt(0).toUpperCase() + x.slice(1).toLowerCase();
  const clean = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z]/g, "");
  const parts = order.map((r) => {
    const words = String(r.info.name || "").trim().split(/\s+/);
    const first = words.length > 1 ? clean(words[0]) : "";
    const sur = clean(words.slice(1).join("")) || clean(words[0]);
    return { id: r.id, cands: [cap(sur.slice(0, 3)), first.charAt(0).toUpperCase() + cap(sur.slice(0, 2)), first.charAt(0).toUpperCase() + cap(sur.slice(0, 3)), cap(first.slice(0, 2)) + cap(sur.slice(0, 2)), cap(sur.slice(0, 4))] };
  });
  const out = {};
  let level = new Map(parts.map((p) => [p.id, 0]));
  for (let round = 0; round < 5; round++) {
    const label = new Map(parts.map((p) => [p.id, p.cands[Math.min(level.get(p.id), p.cands.length - 1)]]));
    const count = {};
    label.forEach((v) => { count[v] = (count[v] || 0) + 1; });
    let clash = false;
    parts.forEach((p) => { if (count[label.get(p.id)] > 1 && level.get(p.id) < p.cands.length - 1) { level.set(p.id, level.get(p.id) + 1); clash = true; } });
    if (!clash) { label.forEach((v, id) => { out[id] = v; }); break; }
    if (round === 4) label.forEach((v, id) => { out[id] = v; });
  }
  return out;
}

function WsbkTower({ category, kind, lap, laps, finished, board, compact, yellowFlag, onCrash }) {
  const z = wsbkSizes(compact);
  const drag = useDragScroll();
  const [showGaps, setShowGaps] = useState(false);
  const toggle = () => setShowGaps((v) => !v);
  // Como en la retransmisión, el que se cae se queda en su puesto (parado donde cayó) y va
  // bajando a medida que los demás le pasan; quien le pasa gana el puesto y se marca en rojo.
  const running = [...board.order].sort((a, b) => {
    const fa = a.status === "finished", fb = b.status === "finished";
    if (fa !== fb) return fa ? -1 : 1;
    if (fa) return a.finishTime - b.finishTime;
    return b.progress - a.progress;
  });
  const out = [];
  // Caídas nuevas: rótulo y bandera amarilla
  const seenOut = useRef(null);
  useEffect(() => {
    const crashed = board.order.filter((r) => r.status === "crashed");
    if (seenOut.current == null) { seenOut.current = new Set(crashed.map((r) => r.id)); return; }
    const fresh = crashed.filter((r) => !seenOut.current.has(r.id));
    fresh.forEach((r) => seenOut.current.add(r.id));
    if (fresh.length && fresh.length <= 3 && !finished) fresh.forEach((r) => onCrash?.(r));
  }); // eslint-disable-line react-hooks/exhaustive-deps
  const abbr = useMemo(() => sbkAbbrevs(board.order), [board.order.map((r) => r.id).join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  // Quien gana un puesto (sin contar a los caídos) lleva su posición en rojo un momento
  const prevRef = useRef(null);
  const [gain, setGain] = useState({});
  const timers = useRef(new Set());
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const runningKey = running.map((r) => r.id).join(",");
  useEffect(() => {
    const ids = runningKey ? runningKey.split(",") : [];
    const prev = prevRef.current;
    prevRef.current = ids;
    if (!prev || finished) return;
    const now = new Set(ids);
    const before = prev.filter((id) => now.has(id));
    const prevIdx = new Map(before.map((id, k) => [id, k]));
    const up = ids.filter((id, k) => prevIdx.has(id) && prevIdx.get(id) > k);
    if (!up.length || up.length > 8) return;
    const at = performance.now();
    setGain((g) => { const n = { ...g }; up.forEach((id) => { n[id] = at; }); return n; });
    const t = setTimeout(() => {
      timers.current.delete(t);
      setGain((g) => { const n = { ...g }; up.forEach((id) => { if (n[id] === at) delete n[id]; }); return n; });
    }, SBK_GAIN_MS);
    timers.current.add(t);
  }, [runningKey, finished]);

  const toGo = Math.max(0, laps - lap + 1);
  const title = SBK_CLASS[category] || "SUPERBIKE";
  const accent = sbkAccent(category);
  const titleAvail = (compact ? 116 : 146) - (compact ? 16 : 20);
  const titleF = Math.min(z.titleF, Math.floor((titleAvail / (SBK_TITLE_EM[title] ?? title.length * 0.62)) * 10) / 10);
  const race = kind === "worldsbk-race1" ? "Race 1" : kind === "worldsbk-superpole" ? "Superpole Race" : "Race 2";
  const rows = [...running.map((r, i) => ({ r, pos: i + 1 })), ...out.map((r) => ({ r, pos: null }))];
  const slot = new Map(rows.map((x, k) => [x.r.id, k]));
  // Alturas: con los GAP abiertos, una fila GAP antes de cada piloto en carrera (menos el primero)
  const yOf = new Map();
  const gapRows = [];
  let totalH = 0;
  rows.forEach(({ r }, k) => {
    const prev = rows[k - 1]?.r;
    const live = (x) => x && x.status !== "crashed" && x.gap != null;
    if (showGaps && live(r) && live(prev)) {
      gapRows.push({ id: r.id, gap: Math.abs(r.gap - prev.gap), y: totalH });
      totalH += z.rowH;
    }
    yOf.set(r.id, totalH);
    totalH += z.rowH;
  });

  return (
    <div className="flex flex-col min-h-0 cursor-pointer" role="button" tabIndex={0} aria-pressed={showGaps}
      title={showGaps ? tx("Ver solo posiciones") : tx("Ver diferencias")}
      onClick={() => { if (!drag.consumeDrag()) toggle(); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } }}
      style={{ fontFamily: SBK_FONT, color: "#FFFFFF", maxHeight: "100%", pointerEvents: "auto" }}>
      {/* Cabecera: cuadrado rojo, campeonato y carrera, separador rojo y vueltas que faltan */}
      <div className="flex-shrink-0 flex items-stretch" style={{ height: z.headerH, width: z.headerW }}>
        <span style={{ width: z.redW, background: accent }} />
        <div className="flex flex-col justify-center" style={{ flex: 1, padding: `0 ${compact ? 8 : 10}px`, background: "rgba(12,12,15,0.82)", lineHeight: 1 }}>
          <span style={{ fontWeight: 500, fontSize: titleF, letterSpacing: "0.04em", whiteSpace: "nowrap" }}>{title}</span>
          <span style={{ fontWeight: 400, fontSize: z.subF, textAlign: "right", marginTop: compact ? 2 : 3, whiteSpace: "nowrap" }}>{race}</span>
        </div>
        <span style={{ width: 3, background: accent }} />
        <div className="relative flex items-center" style={{ width: compact ? 78 : 96, padding: `0 ${compact ? 7 : 9}px`, background: "rgba(12,12,15,0.82)", gap: compact ? 4 : 6,
          boxShadow: yellowFlag ? `inset 0 0 0 ${compact ? 2 : 3}px ${SBK_YELLOW}` : "none" }}>
          {yellowFlag && (
            <span className="absolute left-0 right-0 flex items-center justify-center" style={{ top: "100%", height: compact ? 15 : 19, background: SBK_YELLOW, color: "#0B0B0D", fontWeight: 600, fontSize: compact ? 10 : 12.5, letterSpacing: "0.03em", whiteSpace: "nowrap", animation: "crashWipe 260ms ease-out both" }}>
              YELLOW FLAG
            </span>
          )}
          {finished || toGo <= 1 ? (
            <span style={{ fontWeight: 600, fontSize: compact ? 15 : 19, lineHeight: 1, whiteSpace: "nowrap" }}>{finished ? "Finish" : "Last Lap"}</span>
          ) : (
            <>
              <span className="tabular-nums" style={{ fontWeight: 500, fontSize: z.lapsF, lineHeight: 0.8 }}>{toGo}</span>
              <span style={{ fontWeight: 400, fontSize: z.lapsSmF, lineHeight: 1.05 }}>Laps<br />to Go</span>
            </>
          )}
        </div>
      </div>
      {/* Lista: fondo translúcido con la línea roja a la izquierda */}
      <div ref={drag.ref} {...drag.handlers} className="min-h-0 overflow-y-auto" style={{ marginLeft: z.redW, width: z.listW + 24, scrollbarWidth: "none", touchAction: "pan-y" }}>
        <div className="relative" style={{ width: z.listW, height: totalH + 4, background: "rgba(12,12,15,0.6)", borderLeft: `3px solid ${accent}`, transition: "height 320ms cubic-bezier(.3,.7,.2,1)" }}>
          {/* Filas GAP entre cada dos pilotos en carrera, con la tipografía del marcador */}
          {gapRows.map(({ id, gap, y }) => (
            <div key={`gap-${id}`} className="absolute left-0 flex items-center tabular-nums" style={{ top: 2, height: z.rowH, width: z.listW - 3, padding: `0 ${compact ? 6 : 8}px`, background: "rgba(78,78,86,0.78)", transform: `translateY(${y}px)`, transition: "transform 320ms cubic-bezier(.3,.7,.2,1)", animation: "gfxFadeIn 220ms ease-out both" }}>
              <span style={{ fontWeight: 400, fontSize: z.nameF - 1, lineHeight: 1 }}>Gap</span>
              <span className="flex-1" />
              <span style={{ fontWeight: 600, fontSize: z.nameF, lineHeight: 1 }}>{gap == null ? "" : gap.toFixed(3)}</span>
            </div>
          ))}
          {/* Orden fijo en el DOM; el puesto lo da el transform */}
          {[...rows].sort((a, b) => (a.r.id < b.r.id ? -1 : 1)).map(({ r, pos }) => {
            const k = slot.get(r.id);
            const isOut = pos == null;
            const hot = !isOut && gain[r.id];
            const inPit = !isOut && r.pitBlend > 0.05 && !finished;
            const color = isOut ? "#5A5D64" : r.info.teamColor || "#666";
            return (
              <div key={r.id} className="absolute left-0 flex items-center" style={{ top: 2, height: z.rowH, width: z.listW + 20, opacity: isOut ? 0.5 : 1, transform: `translateY(${yOf.get(r.id)}px)`, transition: "transform 320ms cubic-bezier(.3,.7,.2,1)" }}>
                <span className="flex-shrink-0 flex items-center justify-end tabular-nums" style={{ width: z.posW, height: z.rowH - 2, paddingRight: compact ? 4 : 5, background: hot ? accent : "transparent", color: hot ? textOnColor(accent) : "#FFFFFF", fontWeight: 400, fontSize: z.posF, transition: "background 150ms" }}>
                  {isOut ? "–" : pos}
                </span>
                <span className="flex-shrink-0" style={{ marginLeft: 5, width: z.bar, height: Math.round(z.rowH * 0.72), background: color }} />
                <span className="flex-shrink-0" style={{ marginLeft: 5, width: z.nameW, fontWeight: 400, fontSize: z.nameF, whiteSpace: "nowrap", lineHeight: 1 }}>{abbr[r.id]}</span>
                <span className="flex-shrink-0 flex items-center justify-center tabular-nums" style={{ marginLeft: 4, width: z.numW, height: z.boxH, background: color, color: textOnColor(color), fontWeight: 700, fontStyle: "italic", fontSize: z.numF, lineHeight: 1 }}>
                  {r.info.number ?? ""}
                </span>
                {inPit && <span className="flex-shrink-0" style={{ marginLeft: compact ? 5 : 7, fontWeight: 500, fontSize: z.nameF, lineHeight: 1 }}>P</span>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** Fila única de mandos: si no cabe, va recortando etiquetas (apellidos,
 * botón de avanzar, "General"), luego quita pantalla completa, junta los
 * botones y deja el de avanzar solo con el icono. Bug corregido: en un
 * móvil de 360 px el botón de avanzar se salía por la derecha ("RE…"). */
function HudBar({ left, fitKey, children }) {
  const ref = useRef(null);
  const [fit, setFit] = useState({ key: fitKey, lvl: 0 });
  const lvl = fit.key === fitKey ? fit.lvl : 0;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const kids = Array.from(el.children);
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    const need = kids.reduce((w, k) => w + (k.dataset.spacer ? 4 : k.offsetWidth), 0) + gap * Math.max(0, kids.length - 1);
    if (need > el.clientWidth + 0.5 && lvl < 5) setFit({ key: fitKey, lvl: lvl + 1 });
    else if (fit.key !== fitKey) setFit({ key: fitKey, lvl });
  });
  return (
    <div ref={ref} className={`absolute flex items-center ${lvl >= 4 ? "gap-1" : "gap-1.5"} flex-nowrap`} style={{ left, right: 12, top: 12, height: 36 }}>
      {children(lvl)}
    </div>
  );
}

function hudChip(active, accent) {
  return {
    background: active ? accent : HUD_BG,
    color: active ? textOnColor(accent) : COLORS.muted,
    boxShadow: active ? "none" : `inset 0 0 0 1px ${COLORS.rule}`,
    fontFamily: RAJ,
    clipPath: "polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)",
    backdropFilter: "blur(6px)",
  };
}

/** Velocidad: un botón con la actual; al tocarlo se despliegan las demás hacia abajo */
function SpeedMenu({ realtime, speed, paused, finished, accent, onSpeed }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const label = (sp) => sp === realtime ? "1:1" : `x${sp === 0.5 ? tx("0,5") : sp}`;
  return (
    <div ref={ref} className="relative flex-shrink-0">
      <button onClick={() => setOpen((v) => !v)} disabled={finished} title={tx("Velocidad")} aria-label={tx("Velocidad")} aria-expanded={open}
        className="h-9 pl-2.5 pr-2 flex items-center gap-1 text-sm font-bold italic"
        style={{ ...hudChip(!paused && !finished, accent), opacity: finished ? 0.5 : 1 }}>
        {label(speed)} <ChevronDown size={13} style={{ transform: open ? "rotate(180deg)" : "none", transition: "transform 150ms" }} />
      </button>
      {open && (
        <div className="absolute left-0 flex flex-col gap-1" style={{ top: "calc(100% + 4px)", zIndex: 5 }}>
          {[realtime, 0.5, 1, 4, 10].filter(Boolean).map((sp) => (
            <button key={sp} onClick={() => { onSpeed(sp); setOpen(false); }}
              className="h-9 px-2.5 text-sm font-bold italic text-left" style={{ ...hudChip(!paused && speed === sp, accent), minWidth: "100%" }}>
              {label(sp)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function CtaButton({ finished, onClick, compact, iconOnly = false, preview = false }) {
  const title = !finished ? tx("Saltar al resultado") : preview ? "Volver al visor" : tx("Ver resultado");
  const short = !finished ? null : preview ? "Volver" : tx("Resultado");
  return (
    <button onClick={onClick} title={title} aria-label={title}
      className={`flex-shrink-0 h-9 ${compact ? "px-2.5" : "px-4"} flex items-center justify-center gap-1.5 text-sm font-bold uppercase italic tracking-wide whitespace-nowrap transition hover:brightness-110 active:scale-[0.98]`}
      style={{ fontFamily: RAJ, background: finished ? COLORS.gold : HUD_BG, color: finished ? "#12151A" : COLORS.text, boxShadow: finished ? "none" : `inset 0 0 0 1px ${COLORS.rule}`, clipPath: "polygon(7px 0, 100% 0, calc(100% - 7px) 100%, 0 100%)" }}>
      {iconOnly ? null : compact ? short : title} {finished ? <ChevronRight size={16} /> : <FastForward size={15} />}
    </button>
  );
}

/* Torre de tiempos como la de la retransmisión oficial: bloque negro con
   el logo del campeonato, la vuelta, y cada piloto con su posición,
   inicial y tres letras del apellido y su dorsal con el color del equipo.
   Tocándola alterna entre posiciones y diferencias con el de delante. */
const MGP_DISPLAY = '"MGP Display", Rajdhani, sans-serif';
const MGP_TEXT = '"MGP Text", Inter, sans-serif';
const MGP_EXPANDED = '"MGP Display Expanded", "MGP Display", Rajdhani, sans-serif';
// Recorta la caja de línea a la altura de mayúsculas: así posición, nombre y dorsal quedan centrados ópticamente en la fila.
const CAP_TRIM = { textBox: "trim-both cap alphabetic", lineHeight: 1 };
const TOWER_BG = "#0B0B0D";
// Road to MotoGP (Moto3 Junior, Moto2 ECh, Moto4 EC y Stock ECh): la misma torre que MotoGP pero en blanco,
// texto negro y el dorsal sobre un degradado (claro → oscuro) del color de cada campeonato.
const JUNIOR_GFX = {
  moto3junior: { from: "#1A34B8", to: "#07103A", lapOf: true },
  moto2ech: { from: "#BCC93F", to: "#97A535" },
  moto4ec: { from: "#E8A85A", to: "#CC803A" },
  stockech: { from: "#46907C", to: "#24443A" },
};
const JR_BG = "#F6F6F6";
const JR_INK = "#0B0B0D";
// Los logos son claros (pensados para fondo oscuro): un contorno fino los hace legibles sobre blanco
const JR_LOGO_FILTER = "saturate(1.6) drop-shadow(0 0 0.6px rgba(0,0,0,0.75)) drop-shadow(0 0 0.4px rgba(0,0,0,0.6))";
const OVERTAKE_MS = 3000; // lo que dura la barra de adelantamiento en la torre
// Las dos barras entran a la vez (0,26 s), se quedan iluminadas en su sitio y, al cabo de este
// tiempo, el verde sube a la posición del amarillo y el amarillo baja a la del verde.
const OVERTAKE_SWAP_MS = 1100;
const OVERTAKE_MIN_MS = 600;   // a x10 no baja de aquí (más corto no se llega a leer)
const OVERTAKE_LAG_MS = 9000;  // retraso máximo de la torre respecto a la pista (a x1; a más velocidad, en proporción)
const OVERTAKE_SNAP = 15;      // más adelantamientos que estos de golpe = vuelco masivo, sin animar
// Caída en la torre (tiempos sacados de la retransmisión)
const CRASH_BIG_MS = 1300;   // "CAÍDA" grande ocupando la fila
const CRASH_HOLD_MS = 3400;  // quieta en su puesto antes de bajar
const CRASH_STEP_MS = 330;   // cada puesto que baja
const CRASH_RED = "#D90012";
const FLAG_YELLOW = "#FFD500";
const MGP_INLINE = '"MGP Inline", "MGP Display Expanded", Rajdhani, sans-serif';

function towerName(name) {
  const parts = String(name || "").trim().split(/\s+/);
  const initial = parts.length > 1 ? parts[0][0] : "";
  const surname = (parts.length > 1 ? parts.slice(1).join(" ") : parts[0] || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z]/g, "");
  return { initial: initial.toUpperCase(), short: surname.slice(0, 3).toUpperCase() };
}

/** Etiqueta del Gran Premio para el pie, en inglés como en la tele: "#ThaiGP", "#AmericasGP" */
function gpHashtag(gpName) {
  const clean = String(txEn(gpName || ""))
    .replace(/^Gran Premio (de |del )?(la |las |los |el )?/i, "")
    .replace(/^(Grand Prix of (the )?)/i, "")
    .replace(/ Grand Prix$/i, "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .split(/\s+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("");
  return clean ? `#${clean}GP` : "";
}

// Ancho de cada título en MGP Display Regular (em), para que entre en una sola línea
const TITLE_EM = { "GRAND PRIX": 7.81, SPRINT: 4.86, "RACE 1": 4.37, "SUPERPOLE RACE": 10.76 };
function titleSize(title, z) {
  const avail = z.width() - 2 * z.padX - 2;
  const em = (TITLE_EM[title] ?? title.length * 0.8) + 0.01 * title.length;
  return Math.min(z.titleF, Math.floor((avail / em) * 10) / 10);
}

function sessionTitle(kind) {
  return kind === "sprint" ? "Sprint" : kind === "worldsbk-race1" ? "Race 1" : kind === "worldsbk-superpole" ? "Superpole Race" : "Grand Prix";
}

/** Medidas de la torre: la misma maqueta en vertical y en horizontal, solo cambia la escala */
function towerSizes(compact) {
  const z = compact
    ? { rowH: 21, posW: 31, posF: 10, nameF: 11.5, numF: 11.5, numW: 28, boxH: 16, padX: 8, mark: 17, markF: 6, logoH: 15, logoW: 80, titleF: 13, labelF: 10, lapF: 22, deF: 10, footF: 10 }
    : { rowH: 24, posW: 36, posF: 11.5, nameF: 13, numF: 13, numW: 32, boxH: 18, padX: 10, mark: 20, markF: 7, logoH: 18, logoW: 96, titleF: 15, labelF: 11, lapF: 26, deF: 11, footF: 11 };
  // Inicial + tres letras del apellido: ~4,6 em en MGP Display (M y W son las más anchas)
  z.nameW = Math.ceil(z.nameF * 4.6);
  z.width = () => z.posW + z.nameW + 6 + z.numW + z.padX - 2;
  return z;
}

function BroadcastTower({ category, kind, gpName, lap, laps, finished, speed, wet, damp, board, playerRiderIds, plansById, projectionsById, open, compact, showGaps, onToggleGaps, yellowFlag, onCrash }) {
  const z = towerSizes(compact);
  const jr = JUNIOR_GFX[category] || null;
  const bg = jr ? JR_BG : TOWER_BG;
  const ink = jr ? JR_INK : "#FFFFFF";
  const drag = useDragScroll();
  const running = board.order.filter((r) => r.status !== "crashed");
  const out = board.order.filter((r) => r.status === "crashed");
  const shownLap = finished ? laps : lap;
  const toGo = Math.max(0, laps - lap + 1);
  const jrTitle = kind === "sprint" ? "SPRINT" : "RACE";
  const jrLapF = compact ? 19 : z.lapF;
  const jrDeF = compact ? 8.5 : z.deF;
  // Adelantamientos: comparando el orden con el anterior (sin contar a los caídos),
  // quien sube se marca en verde con flecha arriba y quien baja en amarillo con flecha abajo.
  // Orden que se pinta: va un paso por detrás del real para que, al haber un adelantamiento,
  // primero entren las barras y después el que adelanta suba por encima del adelantado.
  // Cada cambio de orden se descompone en adelantamientos uno a uno (A pasa a B) que van a una cola
  // y se animan en orden; los que no comparten piloto salen a la vez. Así no se pierde ninguno,
  // tampoco el que adelanta y le devuelven la posición enseguida.
  const shownRef = useRef(null);
  const [shownIds, setShownIds] = useState(null);
  const tailRef = useRef(null);   // orden que queda al aplicar toda la cola (= el real)
  const queueRef = useRef([]);    // [{ up, down, at }] pendientes, en el orden en que pasaron
  const wakeRef = useRef(0);
  const inflightRef = useRef(new Set()); // pilotos con un adelantamiento a medio animar (aún sin cambiar de fila)
  const genRef = useRef(0);
  const finishedRef = useRef(finished);
  finishedRef.current = finished;
  // A x4 y x10 la animación va más rápida en proporción, para que la torre no se quede atrás
  const speedK = Math.max(1, speed || 1);
  const durRef = useRef(OVERTAKE_MS);
  durRef.current = Math.max(OVERTAKE_MIN_MS, Math.round(OVERTAKE_MS / speedK));
  const lagRef = useRef(OVERTAKE_LAG_MS);
  lagRef.current = Math.max(1500, Math.round(OVERTAKE_LAG_MS / speedK));
  const [flash, setFlash] = useState({});
  const timersRef = useRef(new Set());
  const later = (fn, ms) => {
    const t = setTimeout(() => { timersRef.current.delete(t); fn(); }, ms);
    timersRef.current.add(t);
  };
  const commit = (list) => { shownRef.current = list; setShownIds(list); };
  // piloto -> { up, leaveAt, goneAt }: color de su barra, cuándo empieza a recogerse y cuándo ha salido del todo
  const activeRef = useRef(new Map());
  const isBusy = (id, t) => (activeRef.current.get(id)?.goneAt || 0) > t;
  const flashIds = (pairs) => {
    const t = performance.now();
    const dur = durRef.current;
    const leaveAt = t + Math.round(dur * 0.92);
    const goneAt = t + dur + 120; // un pelín después de que termine la animación, para no cortar la salida
    pairs.forEach(([id, up]) => activeRef.current.set(id, { up, leaveAt, goneAt }));
    setFlash((f) => {
      const next = { ...f };
      // Si ya tenía su barra del mismo color (gana o pierde varios puestos seguidos), sigue la misma: solo se alarga
      pairs.forEach(([id, up]) => { next[id] = f[id] && f[id].up === up && !f[id].leaving ? f[id] : { up, at: t, dur }; });
      return next;
    });
    later(() => {
      const now = performance.now();
      const ids = pairs.map(([id]) => id).filter((id) => (activeRef.current.get(id)?.leaveAt || 0) <= now + 5);
      if (!ids.length) return;
      setFlash((f) => {
        const next = { ...f };
        ids.forEach((id) => { if (next[id]) next[id] = { ...next[id], leaving: true }; });
        return next;
      });
      later(() => setFlash((f) => {
        const next = { ...f };
        ids.forEach((id) => { if (next[id]?.leaving && !isBusy(id, performance.now() + 5)) delete next[id]; });
        return next;
      }), goneAt - leaveAt);
    }, leaveAt - t);
  };
  const snap = (ids) => { genRef.current++; inflightRef.current = new Set(); queueRef.current = []; tailRef.current = ids; commit(ids); };
  const pump = () => {
    if (finishedRef.current) return;
    const q = queueRef.current;
    if (!q.length) return;
    const t = performance.now();
    // Si la torre se ha quedado demasiado atrás respecto a la pista, se pone al día de golpe
    if (t - q[0].at > lagRef.current) return snap(tailRef.current);
    // Un adelantamiento sale si sus dos pilotos están libres y ninguno tiene otro pendiente antes
    // (si comparten piloto hay que respetar el orden; si no, da igual cuál vaya primero).
    const blocked = new Set(inflightRef.current);
    const batch = [];
    let wake = Infinity;
    // Libre: sin barra, o con la barra del mismo color todavía puesta (encadena sin esperar).
    const waitFor = (id, up) => {
      const a = activeRef.current.get(id);
      return !a || a.goneAt <= t || (a.up === up && a.leaveAt > t) ? 0 : a.goneAt;
    };
    for (const s of q) {
      const free = !blocked.has(s.up) && !blocked.has(s.down);
      const busy = Math.max(waitFor(s.up, true), waitFor(s.down, false));
      if (free && !busy) batch.push(s);
      else if (free) wake = Math.min(wake, busy);
      blocked.add(s.up);
      blocked.add(s.down);
    }
    if (!batch.length) {
      // Se vuelve a mirar cuando se vaya la primera barra que lo impide
      if (wake < Infinity && !(wakeRef.current > t && wakeRef.current <= wake + 40)) {
        wakeRef.current = wake + 40;
        later(pump, wake - t + 40);
      }
      return;
    }
    const taken = new Set(batch);
    queueRef.current = q.filter((s) => !taken.has(s));
    flashIds(batch.flatMap((s) => [[s.up, true], [s.down, false]]));
    // Los dos pilotos cambian de fila al cabo de un rato; mientras, los demás pueden empezar los suyos
    const gen = genRef.current;
    batch.forEach((s) => { inflightRef.current.add(s.up); inflightRef.current.add(s.down); });
    later(() => {
      if (finishedRef.current || gen !== genRef.current) return;
      batch.forEach((s) => { inflightRef.current.delete(s.up); inflightRef.current.delete(s.down); });
      const list = shownRef.current.slice();
      batch.forEach(({ up, down }) => {
        const i = list.indexOf(up);
        const j = list.indexOf(down);
        if (i > j && j >= 0) { list.splice(i, 1); list.splice(j, 0, up); }
      });
      commit(list);
      pump();
    }, Math.round(OVERTAKE_SWAP_MS * durRef.current / OVERTAKE_MS));
  };
  const onOrder = (ids) => {
    const prevTail = tailRef.current;
    if (!shownRef.current || !prevTail) return snap(ids);
    const now = new Set(ids);
    const tail = prevTail.filter((id) => now.has(id)); // los caídos salen sin contar como adelantamiento
    if (tail.length !== ids.length) return snap(ids);
    if (tail.length !== prevTail.length) {
      queueRef.current = queueRef.current.filter((s) => now.has(s.up) && now.has(s.down));
      commit(shownRef.current.filter((id) => now.has(id)));
    }
    // De lo pendiente al orden nuevo, adelantamiento a adelantamiento (cambios de dos en dos vecinos)
    const target = new Map(ids.map((id, k) => [id, k]));
    const cur = tail.slice();
    const swaps = [];
    const t = performance.now();
    for (let changed = true; changed && swaps.length <= OVERTAKE_SNAP;) {
      changed = false;
      for (let i = 0; i + 1 < cur.length; i++) {
        if (target.get(cur[i]) > target.get(cur[i + 1])) {
          swaps.push({ up: cur[i + 1], down: cur[i], at: t });
          [cur[i], cur[i + 1]] = [cur[i + 1], cur[i]];
          changed = true;
        }
      }
    }
    if (!swaps.length) { tailRef.current = ids; return; }
    // Un vuelco masivo (la salida, saltar al resultado) se aplica tal cual
    if (swaps.length > OVERTAKE_SNAP) return snap(ids);
    queueRef.current = [...queueRef.current, ...swaps];
    tailRef.current = ids;
    pump();
  };
  const runningKey = running.map((r) => r.id).join(",");
  useEffect(() => {
    const ids = runningKey ? runningKey.split(",") : [];
    if (finished) { snap(ids); return; }
    onOrder(ids);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runningKey, finished]);
  useEffect(() => () => timersRef.current.forEach(clearTimeout), []);
  // Vuelta larga pendiente de tus pilotos (LLP, como en la tele)
  const llp = (id) => {
    const pr = projectionsById?.[id]?.proj;
    if (!pr?.longLap || pr.longLap.timePenalty) return false;
    const row = board.rows.find((x) => x.id === id);
    const cur = !row || row.status === "grid" ? 1 : Math.floor(Math.max(0, row.progress)) + 1;
    return pr.longLap.issued < cur && !(pr.longLap.servedLap != null && pr.longLap.servedLap < cur);
  };
  const byId = new Map(running.map((r) => [r.id, r]));
  const shownRunning = shownIds
    ? [...shownIds.filter((id) => byId.has(id)).map((id) => byId.get(id)), ...running.filter((r) => !shownIds.includes(r.id))]
    : running;

  // Caídas: la fila se queda en su puesto convertida en CAÍDA y luego baja puesto a puesto
  // hasta el final; cada piloto al que deja atrás se lleva su barra verde.
  const crashRef = useRef(new Map()); // id -> { slot, phase, fresh }
  const seenOutRef = useRef(null);
  const displayRef = useRef([]);
  const [, setTick] = useState(0);
  const bump = () => setTick((t) => t + 1);
  const outById = new Map(out.map((r) => [r.id, r]));
  if (finished && crashRef.current.size) crashRef.current.clear();
  if (seenOutRef.current == null) seenOutRef.current = new Set(out.map((r) => r.id));
  else {
    const fresh = out.filter((r) => !seenOutRef.current.has(r.id));
    fresh.forEach((r) => seenOutRef.current.add(r.id));
    // Un montón de golpe (saltar al resultado) no se anima
    if (fresh.length && fresh.length <= 3 && !finished) {
      fresh.forEach((r) => {
        if (crashRef.current.has(r.id)) return;
        const prev = displayRef.current;
        let slot = prev.findIndex((d) => d.id === r.id);
        if (slot < 0) slot = prev.filter((d) => d.kind !== "out").length;
        crashRef.current.set(r.id, { slot, phase: "big", fresh: true });
      });
    }
  }
  const stepCrash = (id) => {
    const c = crashRef.current.get(id);
    if (!c) return;
    const disp = displayRef.current;
    const k = disp.findIndex((d) => d.id === id);
    const next = disp[k + 1];
    if (k < 0 || !next || next.kind === "out") { crashRef.current.delete(id); bump(); return; }
    if (next.kind === "run") {
      // Si ya tenía barra, se vuelve verde sin reiniciarla; si no, entra la suya
      if (isBusy(next.id, performance.now())) setFlash((f) => (f[next.id] ? { ...f, [next.id]: { ...f[next.id], up: true } } : f));
      else flashIds([[next.id, true]]);
    }
    c.slot = k + 1;
    bump();
    later(() => stepCrash(id), CRASH_STEP_MS);
  };
  useEffect(() => {
    crashRef.current.forEach((c, id) => {
      if (!c.fresh) return;
      c.fresh = false;
      const r = outById.get(id);
      if (r) onCrash?.(r);
      later(() => { c.phase = "row"; bump(); }, CRASH_BIG_MS);
      later(() => stepCrash(id), CRASH_HOLD_MS);
    });
  });
  const display = shownRunning.map((r) => ({ id: r.id, r, kind: "run" }));
  [...crashRef.current.entries()].filter(([id]) => outById.has(id)).sort((a, b) => a[1].slot - b[1].slot)
    .forEach(([id, c]) => display.splice(Math.min(c.slot, display.length), 0, { id, r: outById.get(id), kind: "crash", c }));
  out.filter((r) => !crashRef.current.has(r.id)).forEach((r) => display.push({ id: r.id, r, kind: "out" }));
  useEffect(() => { displayRef.current = display.map(({ id, kind }) => ({ id, kind })); });

  const renderCrashRow = (r, c, slot) => {
    const { initial, short: sn } = towerName(r.info.name);
    const big = c.phase === "big";
    return (
      <div key={r.id} data-crash-row={c.phase} className="absolute top-0 flex items-center overflow-hidden" style={{ left: -4, right: 0, height: z.rowH, zIndex: 4, transform: `translateY(${slot}px)`, transition: "transform 320ms cubic-bezier(.3,.7,.2,1)" }}>
        <span className="absolute inset-0" style={{ background: CRASH_RED, animation: "crashWipe 300ms ease-out both" }} />
        {big ? (
          <span className="relative w-full text-center" style={{ fontFamily: MGP_INLINE, fontWeight: 700, fontSize: Math.round(z.rowH * 0.8), color: "#FFFFFF", letterSpacing: "0.02em", ...CAP_TRIM, paddingBlock: 4 }}>
            CRASH
          </span>
        ) : (
          <>
            <span className="relative flex-shrink-0 truncate" style={{ paddingLeft: 4 + Math.round(z.posW * 0.25), fontFamily: MGP_DISPLAY, fontSize: z.nameF, color: "#FFFFFF", ...CAP_TRIM, paddingBlock: 4 }}>
              {initial && <span style={{ fontWeight: 300, marginRight: Math.round(z.nameF * 0.3) }}>{initial}</span>}
              <span style={{ fontWeight: 500 }}>{sn}</span>
            </span>
            <span className="flex-1" />
            <span className="relative flex-shrink-0" style={{ paddingLeft: 6, paddingRight: z.padX - 2, fontFamily: MGP_DISPLAY, fontWeight: 700, fontSize: z.nameF, letterSpacing: "0.02em", color: "#FFFFFF", ...CAP_TRIM, paddingBlock: 4 }}>
              CRASH
            </span>
          </>
        )}
      </div>
    );
  };
  const renderGapRow = (id, gap, y) => (
    <div key={`gap-${id}`} className="absolute left-0 right-0 top-0 flex items-center" aria-label={gap == null ? undefined : `GAP ${gap.toFixed(3)}`}
      style={{ height: z.rowH, padding: `0 ${z.padX}px 0 ${Math.round(z.posW * 0.3)}px`, background: jr ? "#E1E1E1" : "linear-gradient(90deg, #5C5C61, #45454A)", color: jr ? "#2A2A2C" : "#FFFFFF",
        transform: `translateY(${y}px)`, transition: "transform 320ms cubic-bezier(.3,.7,.2,1)", animation: "gfxFadeIn 220ms ease-out both" }}>
      <span style={{ fontFamily: MGP_EXPANDED, fontWeight: 300, fontSize: z.nameF, color: jr ? "#7A7A7E" : undefined, ...CAP_TRIM }}>GAP</span>
      <span className="flex-1" />
      <span className="tabular-nums" style={{ fontFamily: MGP_EXPANDED, fontWeight: 500, fontSize: z.nameF, ...CAP_TRIM }}>{gap == null ? "" : gap.toFixed(3)}</span>
    </div>
  );
  const renderRow = (r, i, isOut, slot) => {
    const { initial, short: sn } = towerName(r.info.name);
    const mine = playerRiderIds.includes(r.id);
    const inPit = !isOut && r.pitBlend > 0.05 && !finished;
    const marker = isOut ? null : inPit ? "BOX" : llp(r.id) ? "LLP" : null;
    const fl = !isOut && flash[r.id];
    const boxBg = isOut ? "#3A3D44" : jr ? `linear-gradient(90deg, ${jr.from}, ${jr.to})` : r.info.teamColor || "#555";
    const boxInk = jr ? "#FFFFFF" : textOnColor(boxBg);
    return (
      <div key={r.id} className="absolute left-0 right-0 top-0 flex items-center" style={{ height: z.rowH, paddingRight: z.padX - 2, opacity: isOut ? 0.45 : 1, transform: `translateY(${slot}px)`, transition: "transform 320ms cubic-bezier(.3,.7,.2,1)" }}>
        {marker && (
          <span className="absolute flex items-center justify-center rounded-full font-bold" style={{ left: -(z.mark + 5), width: z.mark, height: z.mark, fontSize: z.markF, fontFamily: MGP_TEXT, background: marker === "LLP" ? "#E8C21A" : "#FFFFFF", color: "#0B0B0D", boxShadow: "0 0 0 2px rgba(11,11,13,0.85)" }}>{marker}</span>
        )}
        {mine && <span className="absolute inset-y-[3px] w-[3px] rounded-sm" style={{ left: -5, background: "#FFFFFF" }} />}
        <span className="flex-shrink-0 text-right tabular-nums" style={{ width: z.posW, paddingRight: Math.round(z.posF * 0.5), fontFamily: MGP_EXPANDED, fontWeight: 700, fontSize: z.posF, color: ink, ...CAP_TRIM }}>{isOut ? "–" : i + 1}</span>
        <span className="flex-shrink-0 truncate" style={{ width: z.nameW, fontFamily: MGP_DISPLAY, fontSize: z.nameF, letterSpacing: "0.01em", color: ink, ...CAP_TRIM, paddingBlock: 4 }}>
          {initial && <span style={{ fontWeight: 300, marginRight: Math.round(z.nameF * 0.3) }}>{initial}</span>}
          <span style={{ fontWeight: 500 }}>{sn}</span>
        </span>
        <span className="flex-1" style={{ minWidth: 6 }} />
        <span className="flex-shrink-0 flex items-center justify-center tabular-nums" style={{ width: z.numW, height: z.boxH, borderRadius: 2, background: boxBg, color: boxInk, fontFamily: MGP_EXPANDED, fontWeight: 500, fontSize: z.numF, lineHeight: 1 }}>
          <span style={CAP_TRIM}>{r.info.number ?? ""}</span>
        </span>
        {fl && (
          <span key={fl.at} data-flash={fl.up ? "up" : "down"} data-flash-at={fl.at} className="absolute inset-0 flex items-center" aria-hidden
            style={{ background: fl.up ? "#7DDB3F" : "#F4DE2E", color: "#0B0B0D", animation: fl.leaving ? `towerSweepOut ${Math.round(fl.dur * 0.08)}ms linear both` : `towerSweepIn ${Math.round(fl.dur * 0.09)}ms linear both` }}>
            <span className="flex-shrink-0 flex items-center justify-end" style={{ width: z.posW, paddingRight: Math.round(z.posF * 0.5) }}>
              {fl.up ? <ChevronUp size={Math.round(z.nameF * 1.15)} strokeWidth={3} /> : <ChevronDown size={Math.round(z.nameF * 1.15)} strokeWidth={3} />}
            </span>
            <span className="flex-shrink-0 truncate" style={{ fontFamily: MGP_DISPLAY, fontSize: z.nameF, letterSpacing: "0.01em", ...CAP_TRIM, paddingBlock: 4 }}>
              {initial && <span style={{ fontWeight: 300, marginRight: Math.round(z.nameF * 0.3) }}>{initial}</span>}
              <span style={{ fontWeight: 500 }}>{sn}</span>
            </span>
          </span>
        )}
      </div>
    );
  };
  return (
    <div className="flex flex-col min-h-0 cursor-pointer" role="button" tabIndex={0} aria-pressed={showGaps}
      onClick={() => { if (!drag.consumeDrag()) onToggleGaps(); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onToggleGaps(); } }}
      title={showGaps ? tx("Ver solo posiciones") : tx("Ver diferencias")} style={{ pointerEvents: "auto", maxHeight: "100%" }}>
      {jr ? (
        <div className="flex-shrink-0 text-center" style={{ background: JR_BG, padding: `${z.padX}px ${z.padX}px ${z.padX - 3}px`, borderRadius: "4px 4px 0 0", color: JR_INK }}>
          <ChampionshipLogo categoryKey={category} area={z.logoW * z.logoH * 1.5} maxHeight={Math.round(z.logoH * 1.9)} maxWidth={Math.round(z.width() * 0.6)} className="mx-auto" style={{ filter: jr.logoFilter || JR_LOGO_FILTER }} />
          <div style={{ fontFamily: MGP_DISPLAY, fontWeight: 400, fontSize: titleSize(jrTitle, z), lineHeight: 1.05, color: "#6E6E72", letterSpacing: "0.01em", marginTop: 2, whiteSpace: "nowrap" }}>{jrTitle}</div>
          {/* Raya gris con lo recorrido de carrera en el color del campeonato */}
          <div className="relative overflow-hidden" style={{ height: 3, background: "#C0C0C2", margin: "5px 0 6px", borderRadius: 2 }}>
            <span className="absolute inset-y-0 left-0" style={{ width: `${Math.round(100 * Math.min(1, finished ? 1 : Math.max(0, lap - 1) / Math.max(1, laps)))}%`, background: jr.to, transition: "width 600ms ease-out" }} />
          </div>
          {jr.lapOf ? (
            <div className="flex items-baseline justify-center gap-1" style={{ fontFamily: MGP_DISPLAY, lineHeight: 1, whiteSpace: "nowrap" }}>
              <span style={{ fontWeight: 500, fontSize: jrDeF }}>{finished ? "FINAL" : "LAP"}</span>
              <span className="tabular-nums" style={{ fontWeight: 500, fontSize: jrLapF }}>{shownLap}</span>
              <span style={{ fontWeight: 500, fontSize: jrDeF }}>OF</span>
              <span className="tabular-nums" style={{ fontWeight: 500, fontSize: jrLapF }}>{laps}</span>
            </div>
          ) : finished || toGo <= 1 ? (
            <div style={{ fontFamily: MGP_DISPLAY, fontWeight: 700, fontSize: Math.round(jrLapF * 0.62), lineHeight: 1, whiteSpace: "nowrap", paddingBlock: Math.round(jrLapF * 0.16) }}>{finished ? "FINISH" : "LAST LAP"}</div>
          ) : (
            <div className="flex items-baseline justify-center gap-1.5" style={{ fontFamily: MGP_DISPLAY, lineHeight: 1, whiteSpace: "nowrap" }}>
              <span className="tabular-nums" style={{ fontWeight: 500, fontSize: jrLapF }}>{toGo}</span>
              <span style={{ fontWeight: 700, fontSize: jrDeF }}>LAPS TO GO</span>
            </div>
          )}
        </div>
      ) : (
        <div className="flex-shrink-0 text-left" style={{ background: TOWER_BG, padding: `${z.padX}px ${z.padX}px ${z.padX - 2}px`, borderRadius: "4px 4px 0 0" }}>
          <ChampionshipLogo categoryKey={category} area={z.logoW * z.logoH * 0.7} maxHeight={z.logoH} maxWidth={z.logoW} style={{ filter: "brightness(0) invert(1)" }} />
          <div style={{ fontFamily: MGP_DISPLAY, fontWeight: 400, fontSize: titleSize(sessionTitle(kind).toUpperCase(), z), lineHeight: 1.05, color: "#FFFFFF", letterSpacing: "0.01em", marginTop: 1, whiteSpace: "nowrap" }}>{sessionTitle(kind).toUpperCase()}</div>
          <div style={{ height: 3, background: "rgba(255,255,255,0.35)", margin: "6px 0 5px", borderRadius: 2 }} />
          <div style={{ fontFamily: MGP_DISPLAY, fontWeight: 500, fontSize: z.labelF, lineHeight: 1, color: "#FFFFFF" }}>{finished ? "FINAL" : "LAP"}</div>
          <div className="flex items-baseline gap-1" style={{ fontFamily: MGP_DISPLAY, color: "#FFFFFF", lineHeight: 1, marginTop: 2 }}>
            <span style={{ fontWeight: 500, fontSize: z.lapF }}>{shownLap}</span>
            <span style={{ fontWeight: 500, fontSize: z.deF }}>OF</span>
            <span style={{ fontWeight: 500, fontSize: z.lapF }}>{laps}</span>
          </div>
        </div>
      )}
      {open && (
        <div ref={drag.ref} {...drag.handlers} className="min-h-0 overflow-y-auto" style={{ marginLeft: -(z.mark + 8), paddingLeft: z.mark + 8, scrollbarWidth: "none", touchAction: "pan-y" }}>
          <div style={{ background: jr ? "rgba(246,246,246,0.97)" : TOWER_BG, padding: "3px 0 2px" }}>
          {(() => {
            // Con las diferencias abiertas, entre cada dos pilotos en carrera va una fila GAP
            const nodes = [];
            let y = 0;
            display.forEach((d, k) => {
              if (d.kind === "crash") { nodes.push(renderCrashRow(d.r, d.c, y)); y += z.rowH; return; }
              if (d.kind === "out") { nodes.push(renderRow(d.r, -1, true, y, null)); y += z.rowH; return; }
              const prevD = display[k - 1];
              if (showGaps && prevD?.kind === "run") {
                const gap = d.r.gap != null && prevD.r.gap != null ? Math.abs(d.r.gap - prevD.r.gap) : null; // abs: durante una barra el orden pintado va un instante por detrás
                nodes.push(renderGapRow(d.r.id, gap, y));
                y += z.rowH;
              }
              nodes.push(renderRow(d.r, k, false, y, null));
              y += z.rowH;
            });
            return (
              <div className="relative" style={{ height: y, transition: "height 320ms cubic-bezier(.3,.7,.2,1)" }}>
                {/* Bandera amarilla: línea pegada al borde izquierdo, de la primera a la última fila;
                    por encima de las filas y las barras, por debajo de la fila roja de CRASH */}
                {yellowFlag && <span className="absolute left-0 top-0 bottom-0" style={{ width: compact ? 2.5 : 3, background: FLAG_YELLOW, zIndex: 3, animation: "crashWipeDown 400ms ease-out both" }} />}
                {/* Orden fijo en el DOM (la posición la da el transform): si React moviera el nodo
                    al cambiar de puesto, el navegador reiniciaría la animación de su barra. */}
                {nodes.sort((p, q) => (String(p.key) < String(q.key) ? -1 : 1))}
              </div>
            );
          })()}
          </div>
        </div>
      )}
      <div className="flex-shrink-0 flex items-center gap-1.5" style={{ background: bg, padding: `5px ${z.padX}px 7px`, borderRadius: "0 0 4px 4px", borderTop: open ? `1px solid ${jr ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.08)"}` : "none" }}>
        <span className="min-w-0 flex-1 truncate" style={{ fontFamily: MGP_TEXT, fontWeight: 500, fontSize: z.footF, color: jr ? "#5E5E62" : "#FFFFFF" }}>{jr ? "#MotoJunior" : gpHashtag(gpName)}</span>
        <span className="flex-shrink-0" style={{ color: wet || damp ? (jr ? "#2E7FC1" : COLORS.ice) : jr ? "rgba(0,0,0,0.45)" : "rgba(255,255,255,0.6)" }} title={wet ? tx("Mojado") : damp ? tx("Húmedo") : tx("Seco")}>
          {wet ? <CloudRain size={12} /> : damp ? <CloudDrizzle size={12} /> : <Sun size={12} />}
        </span>
      </div>
    </div>
  );
}

/** Mensajes de dirección de carrera: rótulos que aparecen y se van */
function parseLine(line) {
  const m = /^([^:]*?\d+):\s*(.*)$/.exec(line);
  return m ? { tag: m[1], text: m[2] } : { tag: null, text: line };
}
function RaceControlLog({ ticker, onClose, insets }) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.scrollTo({ top: ref.current.scrollHeight }); }, [ticker.length]);
  return (
    <div className="absolute rounded-2xl overflow-hidden flex flex-col" style={{ left: insets.left, right: insets.right, top: insets.top + 8, maxHeight: "45%", background: HUD_BG, border: `1px solid ${COLORS.rule}`, backdropFilter: "blur(8px)" }}>
      <div className="flex items-center gap-2 px-3 py-2" style={{ borderBottom: `1px solid ${COLORS.rule}` }}>
        <span className="h-3.5 w-1.5" style={{ background: COLORS.gold, transform: "skewX(-18deg)" }} />
        <span className="flex-1 text-xs font-bold uppercase italic tracking-wider" style={{ fontFamily: RAJ }}>{tx("Dirección de carrera")}</span>
        <button onClick={onClose} aria-label={tx("Cerrar")} className="p-1 rounded-full hover:brightness-150" style={{ color: COLORS.muted }}><X size={15} /></button>
      </div>
      <div ref={ref} className="overflow-y-auto px-3 py-2 space-y-1.5 text-xs">
        {ticker.length === 0 && <p style={{ color: COLORS.muted }}>{tx("La carrera está a punto de arrancar...")}</p>}
        {ticker.map((line, i) => {
          const { tag, text } = parseLine(line);
          return (
            <p key={i} className="flex items-start gap-2" style={{ color: COLORS.text }}>
              {tag && <span className="flex-shrink-0 px-1.5 text-[10px] font-bold uppercase" style={{ background: "rgba(255,255,255,0.08)", color: COLORS.muted, fontFamily: RAJ }}>{tag}</span>}
              <span>{text}</span>
            </p>
          );
        })}
      </div>
    </div>
  );
}

/** Muro de boxes en móvil: barra abajo con tus pilotos; al tocarla, se despliega */
function PitSheet({ open, onToggle, summary, accent, children }) {
  return (
    <div className="absolute inset-x-0 bottom-0 flex flex-col" style={{ maxHeight: open ? "68%" : 64, background: "rgba(11,13,17,0.94)", borderTop: `1px solid ${COLORS.rule}`, backdropFilter: "blur(8px)", transition: "max-height 0.25s ease" }}>
      <button onClick={onToggle} className="flex-shrink-0 flex items-center gap-2 px-3 h-16 text-left">
        <Wrench size={16} style={{ color: accent }} className="flex-shrink-0" />
        <span className="text-xs font-bold uppercase italic tracking-wider flex-shrink-0" style={{ fontFamily: RAJ }}>{tx("Muro de boxes")}</span>
        <span className="flex-1 min-w-0 flex items-center justify-end gap-2 overflow-hidden">
          {summary.map((r) => (
            <span key={r.id} className="flex items-center gap-1 flex-shrink-0">
              <TeamNumberBadge color={r.info.teamColor} number={r.info.number} riderId={r.info.photoId ?? r.id} size={24} />
              <span className="text-sm font-bold italic" style={{ fontFamily: RAJ, color: r.out ? COLORS.danger : COLORS.text }}>{r.out ? "OUT" : r.pos ? `P${r.pos}` : ""}</span>
            </span>
          ))}
        </span>
        {open ? <ChevronDown size={18} style={{ color: COLORS.muted }} /> : <ChevronUp size={18} style={{ color: COLORS.muted }} />}
      </button>
      {open && <div className="flex-1 min-h-0 overflow-y-auto">{children}</div>}
    </div>
  );
}

/** Cámara del mapa: plano general o zoom siguiendo a uno de tus pilotos. */
function CameraSelector({ riders, focusId, onChange, accent, showNames = true, showGeneral = true }) {
  if (!riders.length) return null;
  const style = (active) => ({
    background: active ? withAlpha(accent, 0.3) : HUD_BG,
    boxShadow: `inset 0 0 0 1px ${active ? accent : COLORS.rule}`,
    color: active ? COLORS.text : COLORS.muted,
    fontFamily: RAJ,
    clipPath: "polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)",
    backdropFilter: "blur(6px)",
  });
  return (
    <>
      <button onClick={() => onChange(null)} className={`flex-shrink-0 h-9 flex items-center gap-1.5 text-xs font-bold uppercase italic ${showGeneral ? "px-2.5" : "px-2.5"}`} style={style(focusId == null)} title={tx("General")} aria-label={tx("General")}>
        <Maximize2 size={13} /> {showGeneral && <span className="pr-0.5">{tx("General")}</span>}
      </button>
      {riders.map((r) => (
        <button key={r.id} onClick={() => onChange(r.id)} className={`flex-shrink-0 h-9 flex items-center gap-1.5 text-xs font-bold uppercase italic pl-1.5 ${showNames ? "pr-2.5" : "pr-1.5"}`} style={style(focusId === r.id)} title={surnameOf(r.info.name)}>
          <TeamNumberBadge color={r.info.teamColor} number={r.info.number} riderId={r.info.photoId ?? r.id} size={24} />
          {showNames && <span className="pr-0.5">{surnameOf(r.info.name)}</span>}
        </button>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Muro de boxes (GP gestionado): neumáticos y modo de cada piloto     */
/* ------------------------------------------------------------------ */

const MODE_LABEL = {
  attack2: () => tx("Más agresivo"),
  attack1: () => tx("Agresivo"),
  neutral: () => tx("Neutral"),
  save1: () => tx("Conservador"),
  save2: () => tx("Más conservador"),
};

const signed = (v, digits) => (v === 0 ? "±0" : `${v > 0 ? "+" : "−"}${Math.abs(v).toFixed(digits)}`);

function wearAt(arr, row, laps) {
  if (!row || row.status === "grid") return 0;
  const p = row.status === "finished" ? laps : Math.max(0, Math.min(laps, row.progress));
  const i = Math.floor(p);
  const a = arr[i] ?? arr[arr.length - 1];
  const b = arr[i + 1] ?? a;
  return a + (b - a) * (p - i);
}

function PitWall({ riders, board, plans, projections, laps, onMode, onPit, onLongLap, orders, onOrder, team, names, ctx, weather, accent }) {
  const { allocation, pitSeconds } = ctx;
  if (!riders.length) return null;
  const running = board.order.filter((r) => r.status !== "crashed");
  return (
    <div>
      <div className="flex items-center gap-2 px-3 py-2.5" style={{ borderBottom: `1px solid ${COLORS.rule}` }}>
        <span className="h-3.5 w-1.5" style={{ background: accent, transform: "skewX(-18deg)" }} />
        <span className="text-xs font-bold uppercase italic tracking-wider" style={{ fontFamily: RAJ, color: COLORS.text }}>{tx("Muro de boxes")}</span>
      </div>
      <TeamOrdersBar riders={riders} board={board} plans={plans} laps={laps} orders={orders} onOrder={onOrder} team={team} names={names} accent={accent} />
      <div className="grid gap-px" style={{ background: COLORS.rule }}>
        {riders.map((r) => {
          const row = board.rows.find((x) => x.id === r.id);
          const plan = plans[r.id];
          const { modes, proj } = projections[r.id];
          const pos = running.findIndex((x) => x.id === r.id) + 1;
          const out = !!plan.failure && row?.status === "crashed";
          const done = out || row?.status === "finished";
          const currentLap = !row || row.status === "grid" ? 1 : Math.min(laps, Math.floor(Math.max(0, row.progress)) + 1);
          const requested = plan.changes.length ? plan.changes[plan.changes.length - 1] : { fromLap: 1, mode: "neutral" };
          const pending = !done && requested.fromLap > currentLap && requested.fromLap <= laps;
          const wF = wearAt(proj.wearF, row, laps);
          const wR = wearAt(proj.wearR, row, laps);
          const lapInfo = proj.chances[currentLap];
          const risk = lapInfo?.crash ?? 0;
          const tyreNow = proj.tyreAt[row?.status === "finished" ? laps : currentLap] || r.data;
          const kindNow = kindOf(tyreNow);
          const water = wetnessAt(weather, currentLap);
          const typeLoss = lapInfo?.typeLoss ?? 0;
          const weatherChanged = weather.changeLap != null && currentLap >= weather.changeLap;
          const pendingPit = plan.pits.find((p) => p.lap > currentLap);
          const showPit = !done && (typeLoss >= 0.5 || weatherChanged || pendingPit || (water > 0.02 && water < 0.98)) && currentLap < laps;
          const stockNow = stockAfter(r.data.stock, r.data, plan.pits.filter((p) => p.lap <= currentLap));
          const pitKinds = ["dry", "inter", "wet"].filter((k) => allocation[k] && k !== kindNow).map((k) => ({
            k, loss: kindLoss(k, water), ok: !!pickTyre(k, ctx, Math.max(1, laps - currentLap), stockNow, water),
          }));
          const m = RIDE_MODE_BY_KEY[requested.mode];
          const surname = String(r.info.name || "").trim().split(/\s+/).slice(1).join(" ") || r.info.name;
          return (
            <div key={r.id} className="p-3" style={{ background: "rgba(18,21,27,0.92)" }}>
              <div className="flex items-center gap-2.5 mb-3">
                <TeamNumberBadge color={r.info.teamColor} number={r.info.number} riderId={r.info.photoId ?? r.id} size={30} />
                <span className="font-bold uppercase italic truncate flex-1 pr-1" style={{ color: COLORS.text, fontFamily: RAJ, fontSize: 17 }}>{surname}</span>
                <span className="text-lg font-bold italic flex-shrink-0 pr-0.5" style={{ fontFamily: RAJ, color: out ? COLORS.danger : COLORS.gold }}>
                  {out ? (plan.failure.cause === "crash" ? tx("Caída") : tx("Avería")) : pos ? `P${pos}` : ""}
                </span>
              </div>

              <div className="space-y-1.5 mb-3">
                <WearBar compound={tyreNow.front} label={tx("Delantero")} pct={wF} />
                <WearBar compound={tyreNow.rear} label={tx("Trasero")} pct={wR} />
              </div>

              {!done && typeLoss >= 0.5 && (
                <div className="mb-2 text-[11px] leading-snug font-semibold" style={{ color: typeLoss >= 2 ? COLORS.danger : COLORS.gold }}>
                  {txj("Con {0} pierde {1} s por vuelta con este agua en pista", tyreKindPhrase(kindNow), typeLoss.toFixed(1))}
                  {kindNow === "dry" && water >= 0.5 ? ` · ${tx("mucho riesgo de caída")}` : ""}
                </div>
              )}
              {showPit && (
                <div className="mb-3 rounded-md p-2" style={{ background: COLORS.panel2, border: `1px solid ${pendingPit ? accent : COLORS.rule}` }}>
                  {pendingPit ? (
                    <div className="flex items-center gap-2">
                      <TyreDot compound={pendingPit.rear} size={22} />
                      <span className="text-xs flex-1 min-w-0" style={{ color: COLORS.text }}>
                        {txj("Entra a boxes al final de esta vuelta · sale con {0}", TYRE_KIND_LABEL[kindOf(pendingPit)])}
                      </span>
                      <button onClick={() => onPit(r.id, null)} className="text-xs px-2 py-1 rounded flex-shrink-0"
                        style={{ border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>{tx("Anular")}</button>
                    </div>
                  ) : (
                    <>
                      <div className="text-[11px] mb-1.5" style={{ color: COLORS.muted }}>
                        {txj("Agua en pista {0} % · Entrar a boxes cuesta unos {1} s", Math.round(water * 100), pitSeconds)}
                      </div>
                      <div className="flex gap-1.5 flex-wrap">
                        {pitKinds.map(({ k, loss, ok }) => (
                          <button key={k} onClick={() => ok && onPit(r.id, k)} disabled={!ok}
                            className="text-xs font-bold px-2.5 py-1.5 rounded text-left leading-tight"
                            style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, color: ok ? COLORS.text : COLORS.muted, fontFamily: "Rajdhani, sans-serif", opacity: ok ? 1 : 0.5 }}>
                            {txj("Boxes: {0}", TYRE_KIND_LABEL[k])}
                            <span className="block text-[10px] font-semibold" style={{ color: COLORS.muted }}>
                              {ok ? (loss < 0.05 ? tx("el mejor ahora") : txj("+{0} s/vuelta ahora", loss.toFixed(1))) : tx("sin juegos")}
                            </span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              <LongLapBox longLap={proj.longLap} currentLap={currentLap} done={done} requested={plan.longLapAt}
                onServe={(lap) => onLongLap(r.id, lap)} accent={accent} />

              <div className="grid grid-cols-5 gap-1">
                {RIDE_MODES.map((mode) => {
                  const active = requested.mode === mode.key;
                  return (
                    <button key={mode.key} onClick={() => onMode(r.id, mode.key)} disabled={done}
                      className="text-[10px] sm:text-[11px] leading-tight font-bold italic px-1 py-1.5 min-w-0"
                      style={{
                        background: active ? accent : "rgba(255,255,255,0.05)",
                        boxShadow: active ? "none" : `inset 0 0 0 1px ${COLORS.rule}`,
                        color: active ? textOnColor(accent) : COLORS.muted,
                        fontFamily: RAJ,
                        clipPath: "polygon(4px 0, 100% 0, calc(100% - 4px) 100%, 0 100%)",
                        opacity: done ? 0.5 : 1,
                        cursor: done ? "default" : "pointer",
                      }}>
                      {MODE_LABEL[mode.key]()}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 text-[11px] leading-snug" style={{ color: COLORS.muted }}>
                <div>{txj("Ritmo {0} s/vuelta · Desgaste ×{1} · Caídas ×{2} · Límites ×{3}", signed(m.pace, 2), m.wear.toFixed(2), m.crash.toFixed(2), (m.limits / RIDE_MODE_BY_KEY.neutral.limits).toFixed(1))}</div>
                {(plan.limits?.length ?? 0) > 0 && (
                  <div className="font-semibold" style={{ color: plan.limits.length >= LIMITS_PENALTY ? COLORS.danger : plan.limits.length >= LIMITS_WARNING ? COLORS.gold : COLORS.muted }}>
                    {txj("Límites de pista: {0}/{1}", Math.min(plan.limits.length, LIMITS_PENALTY), LIMITS_PENALTY)}
                    {plan.limits.length >= LIMITS_WARNING && plan.limits.length < LIMITS_PENALTY ? ` · ${tx("avisado")}` : ""}
                  </div>
                )}
                {!done && (
                  <div>
                    {pending ? txj("Se aplica desde la vuelta {0}", requested.fromLap) : txj("Riesgo de caída en esta vuelta: {0} %", (risk * 100).toFixed(2))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WearBar({ compound, label, pct }) {
  const color = pct >= 85 ? COLORS.danger : pct >= 60 ? COLORS.gold : COLORS.success;
  return (
    <div className="flex items-center gap-2">
      <TyreDot compound={compound} size={22} />
      <span className="text-xs w-16 flex-shrink-0" style={{ color: COLORS.muted }}>{label}</span>
      <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: COLORS.panel2 }}>
        <div className="h-full rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: color }} />
      </div>
      <span className="text-xs tabular-nums font-semibold w-10 text-right flex-shrink-0" style={{ color: COLORS.text }}>{Math.round(pct)}%</span>
    </div>
  );
}

/** Velocidad del directo: pausa y x0,5 / x1 / x4 / x10. */
function SpeedControls({ speed, onSpeed, paused, onPause, finished, accent, compact = false }) {
  const style = (active) => ({
    background: active ? accent : HUD_BG,
    color: active ? textOnColor(accent) : COLORS.muted,
    boxShadow: active ? "none" : `inset 0 0 0 1px ${COLORS.rule}`,
    fontFamily: RAJ,
    clipPath: "polygon(5px 0, 100% 0, calc(100% - 5px) 100%, 0 100%)",
    backdropFilter: "blur(6px)",
  });
  return (
    <>
      <button onClick={() => onPause(!paused)} disabled={finished}
        className={`h-8 ${compact ? "px-1.5" : "px-2.5"} flex items-center justify-center`}
        style={{ ...style(paused), opacity: finished ? 0.5 : 1 }}
        title={paused ? tx("Reanudar") : tx("Pausa")} aria-label={paused ? tx("Reanudar") : tx("Pausa")}>
        {paused ? <Play size={14} /> : <Pause size={14} />}
      </button>
      {[0.5, 1, 4, 10].map((sp) => (
        <button key={sp} onClick={() => { onSpeed(sp); onPause(false); }}
          className={`h-8 ${compact ? "px-1.5 text-xs" : "px-2.5 text-sm"} font-bold italic pr-2`} style={style(!paused && speed === sp)}>
          x{sp === 0.5 ? tx("0,5") : sp}
        </button>
      ))}
    </>
  );
}

/** Vuelta larga pendiente: plazo y botón para cumplirla en la vuelta siguiente. */
function LongLapBox({ longLap, currentLap, done, requested, onServe, accent }) {
  if (!longLap || done || longLap.issued >= currentLap) return null;
  if (longLap.timePenalty) {
    return (
      <div className="mb-3 text-[11px] font-semibold" style={{ color: COLORS.danger }}>
        {txj("Penalización de {0} s al final por límites de pista", LONG_LAP_SECONDS.toLocaleString())}
      </div>
    );
  }
  if (longLap.servedLap != null && longLap.servedLap < currentLap) return null;
  const next = currentLap + 1;
  const asked = requested != null && requested >= currentLap;
  return (
    <div className="mb-3 rounded-md p-2 flex items-center gap-2 flex-wrap" style={{ background: COLORS.panel2, border: `1px solid ${asked ? accent : COLORS.danger}` }}>
      <span className="text-xs flex-1 min-w-0" style={{ color: COLORS.text }}>
        {asked
          ? txj("La cumple en la vuelta {0} (plazo: vuelta {1})", requested, longLap.deadline)
          : txj("Vuelta larga pendiente · plazo: vuelta {0} · si no, se cumple sola entonces", longLap.deadline)}
      </span>
      {asked ? (
        <button onClick={() => onServe(null)} className="text-xs px-2 py-1 rounded flex-shrink-0" style={{ border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>{tx("Anular")}</button>
      ) : next <= longLap.deadline && (
        <button onClick={() => onServe(next)} className="text-xs font-bold px-2.5 py-1 rounded flex-shrink-0"
          style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, color: COLORS.text, fontFamily: "Rajdhani, sans-serif" }}>
          {txj("Cumplirla en la vuelta {0}", next)}
        </button>
      )}
    </div>
  );
}

const ORDER_LABEL = {
  free: () => tx("Libertad"),
  hold: () => tx("Mantened posiciones"),
  swap: () => tx("Intercambiad posiciones"),
};

/** Órdenes de equipo entre tus pilotos. */
function TeamOrdersBar({ riders, board, plans, laps, orders, onOrder, team, names, accent }) {
  if (riders.length < 2) return null;
  const rows = riders.map((r) => board.rows.find((x) => x.id === r.id));
  const out = riders.some((r) => plans[r.id].failure && board.rows.find((x) => x.id === r.id)?.status === "crashed");
  const finished = rows.every((row) => row?.status === "finished");
  if (out || finished) return null;
  const minLap = Math.min(...rows.map((row) => (!row || row.status === "grid" ? 1 : Math.floor(Math.max(0, row.progress)) + 1)));
  const current = [...orders].reverse().find((o) => o.fromLap <= minLap)?.mode ?? "free";
  const upcoming = orders.length ? orders[orders.length - 1] : null;
  const pending = upcoming && upcoming.fromLap > minLap;
  const surname = (id) => String(names?.[id] || "").trim().split(/\s+/).slice(1).join(" ") || names?.[id] || "";
  let status = null;
  if (current === "swap") {
    status = team?.swappedLap != null
      ? txj("{0} ya ha dejado pasar a su compañero", surname(team.yielded))
      : txj("El de delante dejará pasar a su compañero cuando esté a menos de {0} s", 2);
  } else if (current === "hold") status = tx("El de detrás no adelantará a su compañero");
  else if (team?.battle?.size) status = tx("Con libertad, si van pegados aumenta algo el riesgo de caída entre ellos");
  return (
    <div className="px-3 py-2" style={{ borderBottom: `1px solid ${COLORS.rule}` }}>
      <div className="text-[11px] font-bold uppercase italic tracking-wider mb-1.5" style={{ color: COLORS.muted, fontFamily: RAJ }}>{tx("Órdenes de equipo")}</div>
      <div className="grid grid-cols-3 gap-1">
        {["free", "hold", "swap"].map((k) => {
          const active = (pending ? upcoming.mode : current) === k;
          return (
            <button key={k} onClick={() => onOrder(k)}
              className="text-[10px] sm:text-[11px] leading-tight font-bold italic px-1 py-1.5 min-w-0"
              style={{ background: active ? accent : "rgba(255,255,255,0.05)", boxShadow: active ? "none" : `inset 0 0 0 1px ${COLORS.rule}`, color: active ? textOnColor(accent) : COLORS.muted, fontFamily: RAJ, clipPath: "polygon(4px 0, 100% 0, calc(100% - 4px) 100%, 0 100%)" }}>
              {ORDER_LABEL[k]()}
            </button>
          );
        })}
      </div>
      {(status || pending) && (
        <div className="mt-1 text-[11px]" style={{ color: COLORS.muted }}>
          {pending ? txj("Desde la vuelta {0}", upcoming.fromLap) : status}
        </div>
      )}
    </div>
  );
}
