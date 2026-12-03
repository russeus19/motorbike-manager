import { useEffect, useMemo, useState } from "react";
import { ChevronRight, CloudRain, Gauge, Layers, RotateCw, Sun, Thermometer } from "lucide-react";
import { COLORS } from "../data/colors.js";
import { COMPOUNDS, TYRE_KIND_LABEL } from "../data/tyres.js";
import { TeamNumberBadge } from "../components/TeamNumberBadge.jsx";
import { buildEntries } from "../utils/raceSimulation.js";
import { compoundWindow, defaultTyreChoice } from "../utils/tyreStrategy.js";
import { tx, txj, tGp } from "../i18n/index.js";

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
export function TyreStrategyScreen({ session, playerTeam, category, circuitName, accent, onConfirm }) {
  const { sessionKey, forecast } = session;
  const { allocation } = forecast;
  const riders = useMemo(() => buildEntries([playerTeam]), [playerTeam]);
  const [choices, setChoices] = useState(() => {
    const d = defaultTyreChoice(forecast);
    return Object.fromEntries(riders.map((r) => [r.id, { ...d }]));
  });

  useEffect(() => { window.scrollTo(0, 0); }, []);

  const isSbkCalendar = ["superbikes", "supersport", "sportbike", "worldwcr"].includes(category);
  const kinds = ["dry", ...(allocation.inter ? ["inter"] : []), "wet"];
  const setKind = (id, kind) => {
    const opts = allocation[kind];
    setChoices((c) => {
      const prev = c[id];
      const keep = (list, cur) => (list.includes(cur) ? cur : list[Math.floor((list.length - 1) / 2)]);
      return { ...c, [id]: { kind, front: keep(opts.front, prev.front), rear: keep(opts.rear, prev.rear) } };
    });
  };
  const setCompound = (id, axle, key) => setChoices((c) => ({ ...c, [id]: { ...c[id], [axle]: key } }));
  const copyToAll = (fromId) => setChoices((c) => Object.fromEntries(riders.map((r) => [r.id, { ...c[fromId] }])));

  const confirm = () => onConfirm(Object.fromEntries(Object.entries(choices).map(([id, ch]) => [id, { front: ch.front, rear: ch.rear }])));

  const changePct = forecast.changePct ?? 0;
  const changeColor = changePct >= 50 ? COLORS.danger : changePct >= 25 ? COLORS.gold : COLORS.success;
  const [fromLap, toLap] = forecast.window ?? [1, forecast.laps];
  const wearLabel = forecast.abrasion > 1.2 ? tx("Alto") : forecast.abrasion < 0.95 ? tx("Bajo") : tx("Medio");
  const guide = [...new Set([...allocation.dry.front, ...allocation.dry.rear])].sort((a, b) => COMPOUNDS[b].soft - COMPOUNDS[a].soft);

  return (
    <div className="max-w-3xl mx-auto px-6 py-10">
      <div className="text-xs uppercase tracking-[0.2em] mb-1" style={{ color: COLORS.muted }}>{txj("Estrategia · {0}", sessionKey === "race" && isSbkCalendar ? tx("Race 2") : (SESSION_TITLE[sessionKey]?.() ?? ""))}</div>
      <div className="flex flex-col sm:flex-row sm:items-start gap-3 mb-5">
        <h2 className="text-2xl font-bold flex items-center gap-2 sm:flex-1 min-w-0" style={{ fontFamily: "Rajdhani, sans-serif" }}>
          <Gauge size={22} style={{ color: accent }} /> {tGp(circuitName)}
        </h2>
        <button onClick={confirm}
          className="w-full sm:w-auto py-2.5 px-5 rounded-md font-bold flex items-center justify-center gap-2 flex-shrink-0 sm:ml-auto"
          style={{ background: accent, color: "#12151A", fontFamily: "Rajdhani, sans-serif" }}>
          {tx("Salir a pista")} <ChevronRight size={18} />
        </button>
      </div>

      {/* Previsión */}
      <div className="rounded-lg overflow-hidden mb-4" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
        <div className="px-4 py-2 text-[11px] font-bold uppercase tracking-[0.14em]" style={{ color: COLORS.muted, borderBottom: `1px solid ${COLORS.rule}`, fontFamily: "Rajdhani, sans-serif" }}>
          {tx("Previsión")} · {allocation.brand}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5">
          <Stat icon={forecast.startWet ? CloudRain : Sun} label={tx("Pista en parrilla")} value={forecast.startWet ? tx("Mojada") : tx("Seca")} color={forecast.startWet ? COLORS.ice : COLORS.text} />
          <Stat icon={forecast.startWet ? Sun : CloudRain} label={forecast.startWet ? tx("Que se seque") : tx("Lluvia en carrera")} value={`${changePct}%`} color={changeColor} />
          <Stat icon={Thermometer} label={tx("Asfalto")} value={`${forecast.trackTemp} °C`} />
          <Stat icon={Layers} label={tx("Desgaste del asfalto")} value={wearLabel} />
          <Stat icon={RotateCw} label={tx("Vueltas")} value={forecast.laps} />
        </div>
        <p className="px-4 py-2.5 text-xs" style={{ color: COLORS.muted, borderTop: `1px solid ${COLORS.rule}` }}>
          {changePct > 0
            ? txj(forecast.startWet
              ? "Si deja de llover, se espera hacia las vueltas {0}–{1}. Con neumáticos de lluvia en seco se pierden 2–3 s por vuelta y cada vez más; puedes entrar a boxes a cambiar (unos {2} s)."
              : "Si llueve, se espera hacia las vueltas {0}–{1}. Con slicks en mojado se pierden más de 10 s por vuelta y es fácil caerse; puedes entrar a boxes a cambiar (unos {2} s).", fromLap, toLap, forecast.pitSeconds ?? 30)
            : tx("No se espera que cambie el tiempo durante la carrera.")}
        </p>
      </div>

      {/* Guía de compuestos de seco */}
      <div className="rounded-lg p-3 mb-4" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
        <div className="text-[11px] font-bold uppercase tracking-[0.14em] mb-2" style={{ color: COLORS.muted, fontFamily: "Rajdhani, sans-serif" }}>{tx("Compuestos de seco en este GP")}</div>
        <div className="grid gap-2 sm:grid-cols-2">
          {guide.map((key) => {
            const w = compoundWindow(key);
            const soft = COMPOUNDS[key].soft;
            const desc = soft >= 0.7 ? tx("Más agarre al principio · se degrada antes") : soft >= 0.45 ? tx("Equilibrio entre agarre y duración") : tx("Menos agarre · aguanta toda la carrera");
            return (
              <div key={key} className="flex items-center gap-3">
                <TyreDot compound={key} size={30} />
                <div className="min-w-0">
                  <div className="text-sm font-semibold" style={{ color: COLORS.text }}>{COMPOUNDS[key].label}</div>
                  <div className="text-xs" style={{ color: COLORS.muted }}>{desc} · {txj("asfalto ideal {0}–{1} °C", w[0], w[1])}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Elección por piloto */}
      <div className="space-y-3">
        {riders.map((r, i) => {
          const ch = choices[r.id];
          const opts = allocation[ch.kind];
          return (
            <div key={r.id} className="rounded-lg p-3" style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}` }}>
              <div className="flex items-center gap-3 mb-3">
                <TeamNumberBadge color={r.teamColor} number={r.number} riderId={r.photoId ?? r.id} size={34} />
                <span className="font-semibold truncate flex-1" style={{ color: COLORS.text }}>{r.name}</span>
                {riders.length > 1 && i === 0 && (
                  <button onClick={() => copyToAll(r.id)} className="text-xs px-2.5 py-1 rounded flex-shrink-0"
                    style={{ border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>{tx("Aplicar a los dos")}</button>
                )}
              </div>
              <div className="flex gap-1.5 mb-3 flex-wrap">
                {kinds.map((k) => (
                  <button key={k} onClick={() => setKind(r.id, k)}
                    className="text-xs font-bold uppercase tracking-wide px-3 py-1.5 rounded"
                    style={{
                      background: ch.kind === k ? `${accent}26` : "transparent",
                      border: `1px solid ${ch.kind === k ? accent : COLORS.rule}`,
                      color: ch.kind === k ? COLORS.text : COLORS.muted,
                      fontFamily: "Rajdhani, sans-serif",
                    }}>{TYRE_KIND_LABEL[k]}</button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <AxlePicker label={tx("Delantero")} options={opts.front} value={ch.front} onChange={(k) => setCompound(r.id, "front", k)} accent={accent} />
                <AxlePicker label={tx("Trasero")} options={opts.rear} value={ch.rear} onChange={(k) => setCompound(r.id, "rear", k)} accent={accent} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, color }) {
  return (
    <div className="px-4 py-3" style={{ borderRight: `1px solid ${COLORS.rule}` }}>
      <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide mb-1" style={{ color: COLORS.muted }}>
        <Icon size={13} /> {label}
      </div>
      <div className="text-xl font-bold" style={{ fontFamily: "Rajdhani, sans-serif", color: color || COLORS.text }}>{value}</div>
    </div>
  );
}

function AxlePicker({ label, options, value, onChange, accent }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide mb-1.5" style={{ color: COLORS.muted }}>{label}</div>
      <div className="flex gap-2 flex-wrap">
        {options.map((key) => {
          const active = key === value;
          return (
            <button key={key} onClick={() => onChange(key)}
              className="flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-md"
              style={{
                background: active ? `${accent}1F` : COLORS.panel2,
                border: `1px solid ${active ? accent : COLORS.rule}`,
                color: active ? COLORS.text : COLORS.muted,
              }}>
              <TyreDot compound={key} size={24} />
              <span className="text-sm font-semibold">{COMPOUNDS[key].label}</span>
            </button>
          );
        })}
      </div>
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
