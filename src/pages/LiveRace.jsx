import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, FastForward, Flag } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { TeamNumberBadge } from "../components/TeamNumberBadge.jsx";
import { tx, txj } from "../i18n/index.js";
import { trackForCircuit } from "../data/circuitPaths/index.js";
import { buildRaceTimeline, buildTrackModel, raceStateAt } from "../utils/trackModel.js";
import { RaceTrackMap, TrackMapHeader } from "../components/RaceTrackMap.jsx";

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
  const [ticker, setTicker] = useState([]);
  const tickerRef = useRef(null);

  useEffect(() => {
    if (lap >= laps) return undefined;
    const id = setInterval(() => {
      setLap((prev) => Math.min(laps, prev + speed));
    }, TICK_MS);
    return () => clearInterval(id);
  }, [lap, laps, speed]);

  // Every time the visible lap advances, fold in any events from the
  // laps just passed through (speed > 1 can skip several at once).
  const lastFoldedLap = useRef(0);
  useEffect(() => {
    if (lap <= lastFoldedLap.current) return;
    const newEvents = [];
    for (let l = lastFoldedLap.current + 1; l <= lap; l++) {
      newEvents.push(...(frames[l]?.events || []));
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
          {[1, 4, 10].map((s) => (
            <button key={s} onClick={() => setSpeed(s)}
              className="text-xs px-3 py-1.5 rounded font-semibold"
              style={{
                background: speed === s ? accent : COLORS.panel2,
                color: speed === s ? "#12151A" : COLORS.muted,
                border: `1px solid ${speed === s ? accent : COLORS.rule}`,
                fontFamily: "Rajdhani, sans-serif",
              }}>
              x{s}
            </button>
          ))}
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

function LiveRace2DScreen({ pendingLiveRace, accent, onFinish, track }) {
  const { kind, laps, frames, isWet, playerRiderIds = [], circuitName } = pendingLiveRace;
  const model = useMemo(() => buildTrackModel(track), [track]);
  const lapSeconds = pendingLiveRace.lapSeconds || model.lapTimeNatural;
  const timeline = useMemo(() => buildRaceTimeline(model, frames, laps, lapSeconds), [model, frames, laps, lapSeconds]);
  const gpName = tx(String(circuitName || "").split("—")[0].trim());

  const [speed, setSpeed] = useState(1);
  const [state, setState] = useState(() => raceStateAt(model, timeline, 0));
  const [board, setBoard] = useState(state);
  const [ticker, setTicker] = useState([]);
  const tickerRef = useRef(null);
  const timeRef = useRef(0);
  const speedRef = useRef(1);
  const lastBoardRef = useRef(0);
  const foldedRef = useRef(0);
  const posMemoRef = useRef({});
  speedRef.current = speed;

  const foldEvents = (completed) => {
    if (completed <= foldedRef.current) return;
    const lines = [];
    for (let l = foldedRef.current + 1; l <= completed; l++) lines.push(...(frames[l]?.events || []));
    foldedRef.current = completed;
    if (lines.length) setTicker((prev) => [...prev, ...lines]);
  };

  const publishBoard = (st, now) => {
    const memo = posMemoRef.current;
    st.order.forEach((r, i) => {
      const prev = memo[r.id];
      if (prev && prev.pos !== i && r.status === "running") memo[r.id] = { pos: i, dir: i < prev.pos ? "up" : "down", at: now };
      else if (!prev) memo[r.id] = { pos: i, dir: null, at: 0 };
      else memo[r.id] = { ...prev, pos: i };
    });
    setBoard(st);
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
      setState(st);
      if (now - lastBoardRef.current > BOARD_REFRESH_MS || st.finished) {
        lastBoardRef.current = now;
        publishBoard(st, now);
      }
      foldEvents(st.leaderCompleted);
      if (!st.finished) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, timeline, lapSeconds]);

  useEffect(() => {
    tickerRef.current?.scrollTo({ top: tickerRef.current.scrollHeight, behavior: "smooth" });
  }, [ticker]);

  const skipToEnd = () => {
    timeRef.current = timeline.endTime;
    const st = raceStateAt(model, timeline, timeline.endTime);
    setState(st);
    publishBoard(st, performance.now());
    foldEvents(laps);
  };

  const finished = state.finished;
  const leaderId = state.order[0]?.id;
  const leader = state.order[0];
  const raceProgress = finished ? 1 : Math.min(1, Math.max(0, (leader?.progress ?? 0) / laps));
  const nowMs = typeof performance !== "undefined" ? performance.now() : 0;

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <div className="text-xs uppercase tracking-[0.2em] mb-1" style={{ color: COLORS.muted }}>{kindTitle(kind)}</div>
      <h2 className="text-2xl font-bold mb-4 flex items-center gap-2" style={{ fontFamily: "Rajdhani, sans-serif" }}>
        <Flag size={22} style={{ color: accent }} /> {gpName}</h2>

      <div className="flex flex-col sm:flex-row sm:items-start gap-3 mb-3">
        <div className="flex items-center gap-2 sm:flex-1 sm:min-w-[200px]">
          {[1, 4, 10].map((s) => (
            <button key={s} onClick={() => setSpeed(s)}
              className="text-xs px-3 py-1.5 rounded font-semibold"
              style={{
                background: speed === s ? accent : COLORS.panel2,
                color: speed === s ? "#12151A" : COLORS.muted,
                border: `1px solid ${speed === s ? accent : COLORS.rule}`,
                fontFamily: "Rajdhani, sans-serif",
              }}>
              x{s}
            </button>
          ))}
        </div>
        <button onClick={finished ? onFinish : skipToEnd}
          className="w-full sm:w-auto py-2.5 px-5 rounded-md font-bold flex items-center justify-center gap-2 flex-shrink-0 sm:ml-auto"
          style={{ background: accent, color: "#12151A", fontFamily: "Rajdhani, sans-serif" }}>
          {finished ? tx("Ver resultado") : tx("Saltar al resultado")} {finished ? <ChevronRight size={18} /> : <FastForward size={18} />}
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] items-start">
        <div className="min-w-0">
          <RaceTrackMap track={track} model={model} rows={state.rows} leaderId={leaderId}
            playerRiderIds={playerRiderIds} accent={accent} isWet={isWet}
            header={<TrackMapHeader gpName={String(circuitName || "").split("—")[1]?.trim() || gpName} lap={state.leaderLap} laps={laps} isWet={isWet} finished={finished} accent={accent} progress={raceProgress} />} />

          <div className="mt-4 rounded-lg overflow-hidden" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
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

        <TimingTower board={board} accent={accent} playerRiderIds={playerRiderIds} memo={posMemoRef.current} nowMs={nowMs} />
      </div>
    </div>
  );
}

/** Columna de tiempos al estilo de la retransmisión. */
function TimingTower({ board, accent, playerRiderIds, memo, nowMs }) {
  return (
    <div className="rounded-lg overflow-hidden" style={{ background: "#0F1216", border: `1px solid ${COLORS.rule}`, boxShadow: "0 10px 30px rgba(0,0,0,0.35)" }}>
      <div className="px-3 py-2 flex items-center justify-between" style={{ background: "linear-gradient(180deg, #161A21 0%, #12151B 100%)", borderBottom: `1px solid ${COLORS.rule}` }}>
        <span className="text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: COLORS.text, fontFamily: "Rajdhani, sans-serif" }}>{tx("Clasificación en directo")}</span>
        <span className="text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: COLORS.muted, fontFamily: "Rajdhani, sans-serif" }}>{tx("Int.")}</span>
      </div>
      {board.order.map((r, i) => {
        const prev = board.order[i - 1];
        const interval = i === 0 || r.gap == null || prev?.gap == null ? null : r.gap - prev.gap;
        const isPlayer = playerRiderIds.includes(r.id);
        const out = r.status === "crashed";
        const change = memo[r.id];
        const showChange = change?.dir && nowMs - change.at < 2500;
        const surname = String(r.info.name || "").trim().split(/\s+/).slice(1).join(" ") || r.info.name;
        return (
          <div key={r.id} className="flex items-center gap-2 pr-3 text-sm"
            style={{
              height: 30,
              background: isPlayer ? `${accent}24` : i % 2 === 0 ? "#12161B" : "#0F1216",
              borderBottom: "1px solid #1A1E25",
              opacity: out ? 0.55 : 1,
            }}>
            <span style={{ width: 3, alignSelf: "stretch", background: r.info.teamColor || "#888" }} />
            <span className="w-6 text-right font-bold flex-shrink-0" style={{ fontFamily: "Rajdhani, sans-serif", fontSize: 15, color: out ? COLORS.muted : i === 0 ? COLORS.gold : COLORS.text }}>{out ? "—" : i + 1}</span>
            <span className="w-3 flex-shrink-0 text-[9px] text-center" style={{ color: change?.dir === "up" ? COLORS.success : COLORS.danger }}>
              {showChange ? (change.dir === "up" ? "▲" : "▼") : ""}
            </span>
            <span className="w-7 text-right flex-shrink-0 font-bold" style={{ fontFamily: "Rajdhani, sans-serif", fontSize: 14, color: COLORS.muted }}>{r.info.number}</span>
            <span className="truncate flex-1 uppercase" style={{ fontFamily: "Rajdhani, sans-serif", fontWeight: isPlayer ? 700 : 600, fontSize: 14, letterSpacing: "0.03em", color: isPlayer ? accent : COLORS.text }}>{surname}</span>
            <span className="font-mono text-xs flex-shrink-0 text-right" style={{ minWidth: 56, color: out ? COLORS.danger : COLORS.muted }}>
              {out ? "DNF"
                : r.status === "finished" && i === 0 ? "🏁"
                : i === 0 ? tx("Líder")
                : r.status === "grid" || interval == null ? "—"
                : `+${Math.max(0, interval).toFixed(3)}`}
            </span>
          </div>
        );
      })}
    </div>
  );
}
