import { useEffect, useMemo, useState } from "react";
import { ChevronRight, CloudRain, CloudSun, Gauge, Layers, RotateCw, Sun, Thermometer } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { COMPOUNDS, TYRE_KIND_LABEL } from "../data/tyres.js";
import { TeamNumberBadge } from "../components/TeamNumberBadge.jsx";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { trackForCircuit } from "../data/circuitPaths/index.js";
import { buildEntries } from "../utils/raceSimulation.js";
import { bestSource, compoundWindow, defaultTyreChoice, stockLeft, usedWearPercent, wetnessLabel } from "../utils/tyreStrategy.js";
import { tx, txj, tGp } from "../i18n/index.js";

const DISPLAY = { fontFamily: "Rajdhani, sans-serif" };

const SESSION_TITLE = {
  sprint: () => tx("Sprint"),
  "worldsbk-race1": () => tx("Race 1"),
  "worldsbk-superpole": () => tx("Superpole Race"),
  race: () => tx("Carrera"),
};

/**
 * Estrategia de neumáticos antes de cada carrera de un GP gestionado.
 * Se elige con la previsión (la lluvia real se decide al salir a pista)
 * el tipo de neumático y los compuestos delantero y trasero de cada uno
 * de tus pilotos.
 */
export function TyreStrategyScreen({ session, playerTeam, category, circuitName, accent, onConfirm, weekendTyres, hasRace1 = false }) {
  const { sessionKey, forecast } = session;
  const { allocation } = forecast;
  const riders = useMemo(() => buildEntries([playerTeam]), [playerTeam]);
  const stockOf = (id) => weekendTyres?.byRider?.[id] ?? null;
  const [choices, setChoices] = useState(() => Object.fromEntries(riders.map((r) => [r.id, defaultTyreChoice(forecast, stockOf(r.id))])));
  // Para enseñar el desgaste de los usados (medido en seco)
  const wearCtx = { weather: { dryTemp: forecast.dryTemp ?? forecast.trackTemp, wetTemp: (forecast.dryTemp ?? forecast.trackTemp) - 14 }, abrasion: forecast.abrasion };
  const srcFor = (id, axle, key) => bestSource(stockOf(id), axle, key) ?? { used: null };

  useEffect(() => { window.scrollTo(0, 0); }, []);

  // Hay una Carrera 1 antes: la principal es la "Race 2"
  const isSbkCalendar = hasRace1;
  const kinds = ["dry", ...(allocation.inter ? ["inter"] : []), "wet"];
  const setKind = (id, kind) => {
    const opts = allocation[kind];
    setChoices((c) => {
      const prev = c[id];
      const stock = stockOf(id);
      const keep = (axle, list, cur) => {
        const ok = (k) => !stock || stockLeft(stock, axle, k) > 0;
        if (list.includes(cur) && ok(cur)) return cur;
        const mid = list[Math.floor((list.length - 1) / 2)];
        return ok(mid) ? mid : (list.find(ok) ?? mid);
      };
      const front = keep("front", opts.front, prev.front);
      const rear = keep("rear", opts.rear, prev.rear);
      return { ...c, [id]: { kind, front, rear, srcF: srcFor(id, "front", front), srcR: srcFor(id, "rear", rear) } };
    });
  };
  const setCompound = (id, axle, key) => setChoices((c) => ({
    ...c, [id]: { ...c[id], [axle]: key, [axle === "front" ? "srcF" : "srcR"]: srcFor(id, axle, key) },
  }));
  const setSource = (id, axle, src) => setChoices((c) => ({ ...c, [id]: { ...c[id], [axle === "front" ? "srcF" : "srcR"]: src } }));
  // "Aplicar a los dos": mismos compuestos; cada uno con sus propios juegos
  const copyToAll = (fromId) => setChoices((c) => Object.fromEntries(riders.map((r) => {
    const ch = c[fromId];
    const okF = !stockOf(r.id) || stockLeft(stockOf(r.id), "front", ch.front) > 0;
    const okR = !stockOf(r.id) || stockLeft(stockOf(r.id), "rear", ch.rear) > 0;
    if (!okF || !okR) return [r.id, c[r.id]];
    return [r.id, { ...ch, srcF: srcFor(r.id, "front", ch.front), srcR: srcFor(r.id, "rear", ch.rear) }];
  })));

  const confirm = () => onConfirm(Object.fromEntries(Object.entries(choices).map(([id, ch]) => [id, { front: ch.front, rear: ch.rear, srcF: ch.srcF, srcR: ch.srcR }])));

  const changePct = forecast.changePct ?? 0;
  const changeColor = changePct >= 50 ? COLORS.danger : changePct >= 25 ? COLORS.gold : COLORS.success;
  const [fromLap, toLap] = forecast.window ?? [1, forecast.laps];
  const wearLabel = forecast.abrasion > 1.2 ? tx("Alto") : forecast.abrasion < 0.95 ? tx("Bajo") : tx("Medio");
  const guide = [...new Set([...allocation.dry.front, ...allocation.dry.rear])].sort((a, b) => COMPOUNDS[b].soft - COMPOUNDS[a].soft);

  const sessionLabel = sessionKey === "race" && isSbkCalendar ? tx("Race 2") : (SESSION_TITLE[sessionKey]?.() ?? "");
  const kindIcon = { dry: Sun, inter: CloudSun, wet: CloudRain };
  const choiceSummary = (ch) => `${TYRE_KIND_LABEL[ch.kind]} · ${COMPOUNDS[ch.front]?.label ?? "—"} / ${COMPOUNDS[ch.rear]?.label ?? "—"}`;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-32">
      {/* Cabecera del muro: sesión, circuito y trazado */}
      <div className="rounded-2xl overflow-hidden mb-4" style={{ background: `linear-gradient(135deg, ${COLORS.panel2} 0%, ${COLORS.panel} 70%)`, border: `1px solid ${COLORS.rule}` }}>
        <div className="flex items-center gap-4 px-5 pt-5 pb-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 text-sm mb-1" style={{ color: COLORS.muted }}>
              <Gauge size={16} style={{ color: accent }} />
              <span>{txj("Estrategia · {0}", sessionLabel)}</span>
              <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.06)", border: `1px solid ${COLORS.rule}` }}>{allocation.brand}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold leading-tight" style={DISPLAY}>{tGp(circuitName)}</h2>
          </div>
          <TrackOutline circuitName={circuitName} accent={accent} />
        </div>

        {/* Previsión, estilo retransmisión */}
        <div className="grid grid-cols-2 sm:grid-cols-5" style={{ borderTop: `1px solid ${COLORS.rule}` }}>
          <WeatherTile icon={forecast.startWet ? CloudRain : Sun} label={tx("Pista en parrilla")} value={forecast.startWet ? wetnessLabel(forecast.startW ?? 1) : tx("Seca")} sub={forecast.startWet ? `${Math.round((forecast.startW ?? 1) * 100)} %` : null} color={forecast.startWet ? COLORS.ice : COLORS.text} />
          <WeatherTile icon={forecast.startWet ? Sun : CloudRain} label={forecast.startWet ? tx("Que se seque") : tx("Lluvia en carrera")} value={`${changePct} %`} color={changeColor} />
          <WeatherTile icon={Thermometer} label={tx("Asfalto")} value={`${forecast.trackTemp} °C`} />
          <WeatherTile icon={Layers} label={tx("Desgaste del asfalto")} value={wearLabel} />
          <WeatherTile icon={RotateCw} label={tx("Vueltas")} value={forecast.laps} last />
        </div>

        {/* Línea de vueltas: cuándo puede cambiar el tiempo */}
        <div className="px-5 py-4" style={{ borderTop: `1px solid ${COLORS.rule}` }}>
          <LapTimeline laps={forecast.laps} from={changePct > 0 ? fromLap : null} to={changePct > 0 ? toLap : null}
            color={forecast.startWet ? COLORS.gold : COLORS.ice} startWet={forecast.startWet} />
          <p className="text-xs mt-3 leading-relaxed" style={{ color: COLORS.muted }}>
            {changePct > 0
              ? txj(forecast.startWet
                ? "Si deja de llover, se espera hacia las vueltas {0}–{1}, y la pista tarda unas 5 vueltas en secarse. Con neumáticos de lluvia en seco se pierden 2–3 s por vuelta y cada vez más; puedes entrar a boxes a cambiar (unos {2} s)."
                : "Si llueve, se espera hacia las vueltas {0}–{1}: puede ser llovizna (pista húmeda) o lluvia de verdad. Con slicks se pierden unos 3 s por vuelta en húmedo y más de 10 s en mojado; puedes entrar a boxes a cambiar (unos {2} s).", fromLap, toLap, forecast.pitSeconds ?? 30)
              : tx("No se espera que cambie el tiempo durante la carrera.")}
          </p>
        </div>
      </div>

      {/* Compuestos de seco */}
      <div className="rounded-2xl p-4 mb-4" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
        <h3 className="text-base font-bold mb-3" style={DISPLAY}>{tx("Compuestos de seco en este GP")}</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          {guide.map((key) => {
            const w = compoundWindow(key);
            const soft = COMPOUNDS[key].soft;
            const desc = soft >= 0.7 ? tx("Más agarre al principio · se degrada antes") : soft >= 0.45 ? tx("Equilibrio entre agarre y duración") : tx("Menos agarre · aguanta toda la carrera");
            const inWindow = forecast.trackTemp >= w[0] && forecast.trackTemp <= w[1];
            return (
              <div key={key} className="flex items-center gap-3 rounded-xl p-2.5" style={{ background: COLORS.panel2, border: `1px solid ${inWindow ? `${COLORS.success}66` : COLORS.rule}` }}>
                <TyreDot compound={key} size={44} />
                <div className="min-w-0">
                  <div className="text-base font-bold leading-tight" style={{ ...DISPLAY, color: COLORS.text }}>{COMPOUNDS[key].label}</div>
                  <div className="text-xs leading-snug" style={{ color: COLORS.muted }}>{desc}</div>
                  <div className="text-xs mt-0.5" style={{ color: inWindow ? COLORS.success : COLORS.muted }}>{txj("asfalto ideal {0}–{1} °C", w[0], w[1])}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tus pilotos */}
      <div className="space-y-4">
        {riders.map((r, i) => {
          const ch = choices[r.id];
          const opts = allocation[ch.kind];
          return (
            <div key={r.id} className="rounded-2xl overflow-hidden" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
              <div className="flex items-center gap-3 px-4 py-3" style={{ background: `linear-gradient(90deg, ${r.teamColor || accent}26 0%, transparent 60%)`, borderBottom: `1px solid ${COLORS.rule}` }}>
                <div className="relative flex-shrink-0">
                  <RiderPhoto riderId={r.photoId ?? r.id} size={46} className="rounded-lg" />
                </div>
                <TeamNumberBadge color={r.teamColor} number={r.number} riderId={r.photoId ?? r.id} size={34} />
                <span className="text-lg font-bold truncate flex-1" style={{ ...DISPLAY, color: COLORS.text }}>{r.name}</span>
                {riders.length > 1 && i === 0 && (
                  <button onClick={() => copyToAll(r.id)} className="text-xs font-semibold px-3 py-1.5 rounded-lg flex-shrink-0"
                    style={{ border: `1px solid ${COLORS.rule}`, color: COLORS.text, background: COLORS.panel2 }}>{tx("Aplicar a los dos")}</button>
                )}
              </div>

              <div className="p-4">
                {/* Tipo de neumático: control segmentado */}
                <div className="grid rounded-xl p-1 mb-4" style={{ gridTemplateColumns: `repeat(${kinds.length}, minmax(0, 1fr))`, background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
                  {kinds.map((k) => {
                    const Icon = kindIcon[k];
                    const on = ch.kind === k;
                    return (
                      <button key={k} onClick={() => setKind(r.id, k)}
                        className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-bold transition"
                        style={{ ...DISPLAY, background: on ? accent : "transparent", color: on ? "#12151A" : COLORS.muted }}>
                        <Icon size={15} /> {TYRE_KIND_LABEL[k]}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <AxlePicker label={tx("Delantero")} axle="front" options={opts.front} value={ch.front} src={ch.srcF} stock={stockOf(r.id)} wearCtx={wearCtx}
                    onChange={(k) => setCompound(r.id, "front", k)} onSource={(src) => setSource(r.id, "front", src)} accent={accent} />
                  <AxlePicker label={tx("Trasero")} axle="rear" options={opts.rear} value={ch.rear} src={ch.srcR} stock={stockOf(r.id)} wearCtx={wearCtx}
                    onChange={(k) => setCompound(r.id, "rear", k)} onSource={(src) => setSource(r.id, "rear", src)} accent={accent} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Barra fija: resumen y salir a pista */}
      <div className="fixed inset-x-0 bottom-0 z-30" style={{ background: "rgba(18,21,26,0.92)", borderTop: `1px solid ${COLORS.rule}`, backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)" }}>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-4">
          <div className="hidden sm:block flex-1 min-w-0 text-xs space-y-0.5" style={{ color: COLORS.muted }}>
            {riders.map((r) => (
              <div key={r.id} className="truncate"><span className="font-semibold" style={{ color: COLORS.text }}>{r.name}</span> · {choiceSummary(choices[r.id])}</div>
            ))}
          </div>
          <button onClick={confirm}
            className="w-full sm:w-auto py-3 px-8 rounded-xl text-base font-bold flex items-center justify-center gap-2 flex-shrink-0"
            style={{ ...DISPLAY, background: accent, color: "#12151A" }}>
            {tx("Salir a pista")} <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* Silueta del circuito (mismo trazado GPS de la carrera en directo). */
function TrackOutline({ circuitName, accent }) {
  const track = trackForCircuit(circuitName);
  const d = useMemo(() => {
    if (!track) return null;
    const p = track.points;
    return `M${p[0][0]} ${p[0][1]} ` + p.slice(1).map((q) => `L${q[0]} ${q[1]}`).join(" ") + " Z";
  }, [track]);
  if (!track) return null;
  const [, , w, h] = track.viewBox;
  const pad = Math.max(w, h) * 0.05;
  const [sx, sy] = track.points[0];
  return (
    <svg viewBox={`${-pad} ${-pad} ${w + 2 * pad} ${h + 2 * pad}`} preserveAspectRatio="xMidYMid meet" className="flex-shrink-0 w-24 h-16 sm:w-36 sm:h-24" aria-hidden="true">
      <path d={d} fill="none" stroke="#000" strokeOpacity="0.5" strokeWidth="6" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <path d={d} fill="none" stroke="#FFFFFF" strokeOpacity="0.9" strokeWidth="2.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={sx} cy={sy} r={Math.max(w, h) * 0.022} fill={accent} stroke="#0B0D11" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function WeatherTile({ icon: Icon, label, value, sub, color, last }) {
  return (
    <div className={`px-4 py-3 ${last ? "col-span-2 sm:col-span-1" : ""}`} style={{ borderRight: last ? "none" : `1px solid ${COLORS.rule}`, borderBottom: `1px solid ${COLORS.rule}` }}>
      <div className="flex items-center gap-2">
        <Icon size={18} style={{ color: color || COLORS.muted, opacity: 0.9 }} />
        <span className="text-2xl font-bold leading-none" style={{ ...DISPLAY, color: color || COLORS.text }}>{value}</span>
        {sub && <span className="text-xs whitespace-nowrap" style={{ color: COLORS.muted }}>{sub}</span>}
      </div>
      <div className="text-xs mt-1.5" style={{ color: COLORS.muted }}>{label}</div>
    </div>
  );
}

/* Las vueltas de la carrera en una línea, con la ventana en la que puede
   cambiar el tiempo resaltada. */
function LapTimeline({ laps, from, to, color, startWet }) {
  const n = Math.max(1, laps || 1);
  const base = startWet ? COLORS.ice : "#3A404B";
  return (
    <div>
      <div className="flex items-end justify-between text-xs mb-1.5" style={{ color: COLORS.muted }}>
        <span>{tx("Vuelta 1")}</span>
        {from != null
          ? <span className="font-semibold" style={{ color }}>{startWet ? txj("Puede secarse: vueltas {0}–{1}", from, to) : txj("Puede llover: vueltas {0}–{1}", from, to)}</span>
          : <span>{startWet ? tx("Lluvia toda la carrera") : tx("Seco toda la carrera")}</span>}
        <span>{txj("Vuelta {0}", n)}</span>
      </div>
      <div className="flex gap-[2px] h-3">
        {Array.from({ length: n }).map((_, i) => {
          const lap = i + 1;
          const inWin = from != null && lap >= from && lap <= to;
          return <span key={i} className="flex-1 rounded-[2px]" style={{ background: inWin ? color : base, opacity: inWin ? 1 : startWet ? 0.45 : 1 }} />;
        })}
      </div>
    </div>
  );
}

function AxlePicker({ label, axle, options, value, src, stock, wearCtx, onChange, onSource, accent }) {
  const left = (key) => (stock ? stockLeft(stock, axle, key) : null);
  const sel = stock?.[axle]?.[value];
  const chip = (active) => ({
    background: active ? `${accent}1F` : COLORS.panel2,
    border: `1px solid ${active ? accent : COLORS.rule}`,
    color: active ? COLORS.text : COLORS.muted,
  });
  const usedSel = src?.used != null;
  return (
    <div className="rounded-xl p-3" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
      <div className="flex items-center gap-3 mb-3">
        <TyreDot compound={value} size={64} />
        <div className="min-w-0">
          <div className="text-xs" style={{ color: COLORS.muted }}>{label}</div>
          <div className="text-xl font-bold leading-tight" style={{ ...DISPLAY, color: COLORS.text }}>{COMPOUNDS[value]?.label}</div>
          <div className="text-xs" style={{ color: usedSel ? COLORS.gold : COLORS.success }}>
            {usedSel ? txj("Usado · {0} %", Math.round(usedWearPercent(value, src.used, wearCtx, axle === "front"))) : tx("Juego nuevo")}
          </div>
        </div>
      </div>
      <div className="flex gap-1.5 flex-wrap">
        {options.map((key) => {
          const active = key === value;
          const n = left(key);
          const empty = n === 0;
          return (
            <button key={key} onClick={() => !empty && onChange(key)} disabled={empty}
              className="flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-lg text-left"
              style={{ ...chip(active), opacity: empty ? 0.4 : 1 }}>
              <TyreDot compound={key} size={22} />
              <span className="leading-tight">
                <span className="block text-xs font-semibold">{COMPOUNDS[key].label}</span>
                {n != null && <span className="block text-[10px]" style={{ color: COLORS.muted }}>{empty ? tx("sin juegos") : txj("{0} juegos", n)}</span>}
              </span>
            </button>
          );
        })}
      </div>
      {sel && (sel.new > 0 || sel.used.length > 0) && (
        <div className="flex gap-1.5 flex-wrap mt-2">
          {sel.new > 0 && (
            <button onClick={() => onSource({ used: null })} className="text-[11px] font-semibold px-2 py-1 rounded-md" style={chip(src?.used == null)}>
              {txj("Nuevo ({0})", sel.new)}
            </button>
          )}
          {[...new Set(sel.used)].sort((a, b) => a - b).map((laps) => (
            <button key={laps} onClick={() => onSource({ used: laps })} className="text-[11px] font-semibold px-2 py-1 rounded-md" style={chip(src?.used === laps)}>
              {txj("Usado · {0} %", Math.round(usedWearPercent(value, laps, wearCtx, axle === "front")))}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Neumático visto de lado: goma negra con el anillo del color del compuesto. */
export function TyreDot({ compound, size = 24 }) {
  const c = COMPOUNDS[compound];
  if (!c) return null;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="flex-shrink-0" aria-label={c.label}>
      <circle cx="12" cy="12" r="11" fill="#14161A" stroke="#2C3038" strokeWidth="1" />
      <circle cx="12" cy="12" r="7.6" fill="none" stroke={c.color} strokeWidth="2.4" />
      <text x="12" y="12.5" textAnchor="middle" dominantBaseline="central" fontSize={c.short.length > 1 ? 6.5 : 8} fontWeight="700"
        fill="#F2F2F2" style={{ fontFamily: "Rajdhani, sans-serif" }}>{c.short}</text>
    </svg>
  );
}
