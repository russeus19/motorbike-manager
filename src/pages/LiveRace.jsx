import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, FastForward, Flag, Maximize2, Pause, Play } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { TeamNumberBadge } from "../components/TeamNumberBadge.jsx";
import { tx, txj } from "../i18n/index.js";
import { trackForCircuit } from "../data/circuitPaths/index.js";
import { buildRaceTimeline, buildTrackModel, raceStateAt } from "../utils/trackModel.js";
import { RaceTrackMap, TrackMapHeader } from "../components/RaceTrackMap.jsx";
import { applyLiveAdjustments } from "../utils/liveRace.js";
import { LIMITS_PENALTY, LIMITS_WARNING, LONG_LAP_SECONDS, RIDE_MODES, TEAMMATE_BATTLE_CRASH, applyTeamOrders, longLapIssuedText, teammateBattleLaps, RIDE_MODE_BY_KEY, finishRide, kindLoss, kindOf, pickTyre, pitEventText, planAiRace, projectRide, rollLap, stockAfter, tyreKindPhrase, wetnessAt } from "../utils/tyreStrategy.js";
import { TYRE_KIND_LABEL } from "../data/tyres.js";
import { TyreDot } from "./TyreStrategy.jsx";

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
              <span className="w-5 text-right font-mono flex-shrink-0" style={{ color: i < 3 ? accent : COLORS.muted }}>{i + 1}</span>
              <TeamNumberBadge color={r.teamColor} number={r.number} riderId={r.photoId ?? r.id} size={30} />
              <span className="truncate flex-1">{r.name}</span>
              <span className="font-mono text-xs flex-shrink-0" style={{ color: COLORS.muted }}>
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
const BOARD_REFRESH_MS = 200;

function kindTitle(kind) {
  return kind === "sprint" ? tx("Sprint en directo") : kind === "worldsbk-race1" ? tx("Race 1 en directo") : kind === "worldsbk-superpole" ? tx("Superpole Race en directo") : tx("Carrera en directo");
}

function LiveRace2DScreen({ pendingLiveRace, accent, onFinish, onProgress, track }) {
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

  const [speed, setSpeed] = useState(1);
  const [focusId, setFocusId] = useState(null);
  const [state, setState] = useState(() => raceStateAt(model, timeline, savedRef.current?.t ?? 0));
  const [board, setBoard] = useState(state);
  const [ticker, setTicker] = useState([]);
  const tickerRef = useRef(null);
  const timeRef = useRef(savedRef.current?.t ?? 0);
  const speedRef = useRef(1);
  const [paused, setPaused] = useState(false);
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
  const leaderId = state.order[0]?.id;
  const leader = state.order[0];
  const raceProgress = finished ? 1 : Math.min(1, Math.max(0, (leader?.progress ?? 0) / laps));

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="text-xs uppercase tracking-[0.2em] mb-1" style={{ color: COLORS.muted }}>{kindTitle(kind)}</div>
      <h2 className="text-2xl font-bold mb-4 flex items-center gap-2" style={{ fontFamily: "Rajdhani, sans-serif" }}>
        <Flag size={22} style={{ color: accent }} /> {gpName}</h2>

      <div className="flex flex-col sm:flex-row sm:items-start gap-3 mb-3">
        <div className="flex items-center gap-2 sm:flex-1 sm:min-w-[200px]">
          <SpeedControls speed={speed} onSpeed={setSpeed} paused={paused} onPause={setPaused} finished={finished} accent={accent} />
        </div>
        <button onClick={finished ? finish : skipToEnd}
          className="w-full sm:w-auto py-2.5 px-5 rounded-md font-bold flex items-center justify-center gap-2 flex-shrink-0 sm:ml-auto"
          style={{ background: accent, color: "#12151A", fontFamily: "Rajdhani, sans-serif" }}>
          {finished ? tx("Ver resultado") : tx("Saltar al resultado")} {finished ? <ChevronRight size={18} /> : <FastForward size={18} />}
        </button>
      </div>

      <div>
        <div>
          <RaceTrackMap track={track} model={model} rows={state.rows} leaderId={leaderId}
            playerRiderIds={playerRiderIds} accent={accent} isWet={wetNow} focusId={focusId}
            header={(
              <>
                <TrackMapHeader gpName={String(circuitName || "").split("—")[1]?.trim() || gpName} lap={state.leaderLap} laps={laps} isWet={wetNow} damp={waterNow > 0.05 && !wetNow} finished={finished} accent={accent} progress={raceProgress} />
                <CameraSelector riders={timeline.riders.filter((r) => playerRiderIds.includes(r.id))} focusId={focusId} onChange={setFocusId} accent={accent} />
              </>
            )} />

          {managed && (
            <PitWall riders={managedIds.map((id) => ({ id, info: timeline.riders.find((r) => r.id === id)?.info, data: managed.riders[id] })).filter((r) => r.info)}
              board={board} plans={plans} projections={projections} laps={laps} onMode={setMode} onPit={setPit} onLongLap={setLongLap}
              orders={orders} onOrder={setTeamOrder} team={team} names={riderNames}
              ctx={managed.ctx} weather={managed.weather} accent={accent} />
          )}

          <div className="mt-4 mb-4 rounded-lg overflow-hidden" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
            <div className="px-3 py-2 text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: COLORS.muted, borderBottom: `1px solid ${COLORS.rule}`, fontFamily: "Rajdhani, sans-serif" }}>
              {tx("Dirección de carrera")}
            </div>
            <div ref={tickerRef} className="px-3 py-2 text-xs space-y-1.5" style={{ maxHeight: 132, overflowY: "auto" }}>
              {ticker.length === 0 && <p style={{ color: COLORS.muted }}>{tx("La carrera está a punto de arrancar...")}</p>}
              {ticker.map((line, i) => {
                const m = /^([^:]*?\d+):\s*(.*)$/.exec(line);
                return (
                  <p key={i} className="flex items-start gap-2" style={{ color: COLORS.text }}>
                    {m && (
                      <span className="flex-shrink-0 px-1.5 rounded text-[10px] font-bold uppercase" style={{ background: COLORS.panel2, color: COLORS.muted, fontFamily: "Rajdhani, sans-serif", border: `1px solid ${COLORS.rule}` }}>{m[1]}</span>
                    )}
                    <span>{m ? m[2] : line}</span>
                  </p>
                );
              })}
            </div>
          </div>
        </div>

        <LiveStandings board={board} accent={accent} />
      </div>
    </div>
  );
}

/** Cámara del mapa: plano general o zoom siguiendo a uno de tus pilotos. */
function CameraSelector({ riders, focusId, onChange, accent }) {
  if (!riders.length) return null;
  const btn = (active) => ({
    background: active ? `${accent}26` : "transparent",
    border: `1px solid ${active ? accent : COLORS.rule}`,
    color: active ? COLORS.text : COLORS.muted,
    fontFamily: "Rajdhani, sans-serif",
  });
  return (
    <div className="flex items-center gap-2 px-3 py-2 overflow-x-auto" style={{ borderBottom: `1px solid ${COLORS.rule}`, background: "#101318" }}>
      <button onClick={() => onChange(null)} className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide px-2.5 py-1 rounded flex-shrink-0" style={btn(focusId == null)} title={tx("Plano general")} aria-label={tx("Plano general")}>
        <Maximize2 size={13} /> <span className="hidden sm:inline">{tx("Plano general")}</span>
      </button>
      {riders.map((r) => {
        const surname = String(r.info.name || "").trim().split(/\s+/).slice(1).join(" ") || r.info.name;
        return (
          <button key={r.id} onClick={() => onChange(r.id)} className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide pl-1 pr-2.5 py-1 rounded flex-shrink-0" style={btn(focusId === r.id)}>
            <TeamNumberBadge color={r.info.teamColor} number={r.info.number} riderId={r.info.photoId ?? r.id} size={24} />
            {surname}
          </button>
        );
      })}
    </div>
  );
}

/** Clasificación en directo, con el mismo diseño de siempre. */
function LiveStandings({ board, accent }) {
  const running = board.order.filter((r) => r.status !== "crashed");
  return (
    <div className="rounded-lg border overflow-hidden" style={{ borderColor: COLORS.rule }}>
      {running.map((r, i) => {
        const prev = running[i - 1];
        const gapAhead = i === 0 || r.gap == null || prev?.gap == null ? null : Math.max(0, r.gap - prev.gap);
        return (
          <div key={r.id} className="flex items-center gap-3 px-3 py-2 text-sm"
            style={{ background: i % 2 === 0 ? COLORS.panel : COLORS.panel2, borderBottom: `1px solid ${COLORS.rule}` }}>
            <span className="w-5 text-right font-mono flex-shrink-0" style={{ color: i < 3 ? accent : COLORS.muted }}>{i + 1}</span>
            <TeamNumberBadge color={r.info.teamColor} number={r.info.number} riderId={r.info.photoId ?? r.id} size={30} />
            <span className="truncate flex-1">{r.info.name}</span>
            <span className="font-mono text-xs flex-shrink-0" style={{ color: COLORS.muted }}>
              {i === 0 ? tx("Líder") : gapAhead == null ? "—" : `+${gapAhead.toFixed(3)}`}
            </span>
          </div>
        );
      })}
    </div>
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
    <div className="mt-4 rounded-lg overflow-hidden" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
      <div className="px-3 py-2 text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: COLORS.muted, borderBottom: `1px solid ${COLORS.rule}`, fontFamily: "Rajdhani, sans-serif" }}>
        {tx("Muro de boxes")}
      </div>
      <TeamOrdersBar riders={riders} board={board} plans={plans} laps={laps} orders={orders} onOrder={onOrder} team={team} names={names} accent={accent} />
      <div className="grid gap-px sm:grid-cols-2" style={{ background: COLORS.rule }}>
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
            <div key={r.id} className="p-3" style={{ background: COLORS.panel }}>
              <div className="flex items-center gap-2.5 mb-3">
                <TeamNumberBadge color={r.info.teamColor} number={r.info.number} riderId={r.info.photoId ?? r.id} size={30} />
                <span className="font-semibold truncate flex-1" style={{ color: COLORS.text }}>{surname}</span>
                <span className="text-sm font-bold flex-shrink-0" style={{ fontFamily: "Rajdhani, sans-serif", color: out ? COLORS.danger : COLORS.text }}>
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
                      className="text-[10px] sm:text-[11px] leading-tight font-bold px-0.5 py-1.5 rounded min-w-0"
                      style={{
                        background: active ? `${accent}26` : COLORS.panel2,
                        border: `1px solid ${active ? accent : COLORS.rule}`,
                        color: active ? COLORS.text : COLORS.muted,
                        fontFamily: "Rajdhani, sans-serif",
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
      <span className="text-xs font-mono w-10 text-right flex-shrink-0" style={{ color: COLORS.text }}>{Math.round(pct)}%</span>
    </div>
  );
}

/** Velocidad del directo: pausa y x0,5 / x1 / x4 / x10. */
function SpeedControls({ speed, onSpeed, paused, onPause, finished, accent }) {
  const btn = (active) => ({
    background: active ? accent : COLORS.panel2,
    color: active ? "#12151A" : COLORS.muted,
    border: `1px solid ${active ? accent : COLORS.rule}`,
    fontFamily: "Rajdhani, sans-serif",
  });
  return (
    <>
      <button onClick={() => onPause(!paused)} disabled={finished}
        className="text-xs px-2.5 py-1.5 rounded font-semibold flex items-center gap-1"
        style={{ ...btn(paused), opacity: finished ? 0.5 : 1 }}
        title={paused ? tx("Reanudar") : tx("Pausa")} aria-label={paused ? tx("Reanudar") : tx("Pausa")}>
        {paused ? <Play size={14} /> : <Pause size={14} />}
      </button>
      {[0.5, 1, 4, 10].map((s) => (
        <button key={s} onClick={() => { onSpeed(s); onPause(false); }}
          className="text-xs px-3 py-1.5 rounded font-semibold" style={btn(!paused && speed === s)}>
          x{s === 0.5 ? tx("0,5") : s}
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
      <div className="text-[11px] uppercase tracking-wide mb-1.5" style={{ color: COLORS.muted }}>{tx("Órdenes de equipo")}</div>
      <div className="grid grid-cols-3 gap-1">
        {["free", "hold", "swap"].map((k) => {
          const active = (pending ? upcoming.mode : current) === k;
          return (
            <button key={k} onClick={() => onOrder(k)}
              className="text-[10px] sm:text-[11px] leading-tight font-bold px-1 py-1.5 rounded min-w-0"
              style={{ background: active ? `${accent}26` : COLORS.panel2, border: `1px solid ${active ? accent : COLORS.rule}`, color: active ? COLORS.text : COLORS.muted, fontFamily: "Rajdhani, sans-serif" }}>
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
