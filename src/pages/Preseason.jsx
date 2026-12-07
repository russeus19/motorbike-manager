import { AlertTriangle, Check, FlaskConical, Timer, TrendingDown, TrendingUp, X } from "lucide-react";
import { BIKE_LABELS } from "../data/bikeAreas.js";
import { CIRCUITS, CIRCUIT_PROFILES } from "../data/circuits.js";
import { COLORS } from "../data/colors.js";
import { RiderPhoto } from "../components/RiderPhoto.jsx";
import { TeamNumberBadge } from "../components/TeamNumberBadge.jsx";
import { BroadcastHeader, RAJ, SCANLINES, SectionBar, SlantButton, SlantTag, teamGradient, withAlpha } from "../components/Broadcast.jsx";
import { PosBlock } from "../components/Standings.jsx";
import { tx, txj, tGp } from "../i18n/index.js";

// Sepang, Jerez, Tailandia — must match App.jsx's PRESEASON_TEST_ROUNDS.
// With more prototypes than venues, these three simply repeat in a cycle.
const TEST_ROUNDS = [18, 3, 0];

const GOOD = "#4CAF7D";
const TONE_COLOR = { favorable: GOOD, desfavorable: COLORS.danger };

/** Lectura del test: cifra grande con el área */
function Readout({ value, label, good }) {
  const color = good ? GOOD : COLORS.danger;
  const Icon = good ? TrendingUp : TrendingDown;
  return (
    <div className="relative overflow-hidden rounded-xl px-4 py-3 flex items-center gap-3 min-w-0"
      style={{ background: `linear-gradient(115deg, ${withAlpha(color, 0.22)}, rgba(11,13,17,0.6) 70%)`, border: `1px solid ${withAlpha(color, 0.5)}` }}>
      <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: color }} />
      <Icon size={22} style={{ color }} className="flex-shrink-0" />
      <span className="text-4xl font-bold italic leading-none pr-1" style={{ fontFamily: RAJ, color }}>{value}</span>
      <span className="text-sm font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ, color: COLORS.text }}>{label}</span>
    </div>
  );
}

export function PreseasonScreen({ preseasonState, accent, onTest, onDecide }) {
  const { prototypes, sessionIndex, perceivedGain, riderOpinions, classification, tested } = preseasonState;
  const round = TEST_ROUNDS[sessionIndex % TEST_ROUNDS.length];
  const circuit = CIRCUIT_PROFILES[round];
  const circuitName = CIRCUITS[round];
  const proto = prototypes[sessionIndex];
  const areaLabel = BIKE_LABELS[proto.area];
  const color = accent || COLORS.gold;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <BroadcastHeader Icon={FlaskConical} kicker={txj("Pretemporada · Entrenamiento {0} de {1}", sessionIndex + 1, prototypes.length)}
        title={tGp(circuitName)} sub={`${circuit.country} ${circuit.flag}`} />

      {/* El prototipo que se prueba */}
      <div className="relative overflow-hidden rounded-2xl mb-5" style={{ background: teamGradient(color, 1), border: `1px solid ${withAlpha(color, 0.45)}`, boxShadow: "0 12px 30px rgba(0,0,0,0.4)" }}>
        <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
        <div className="relative p-4 sm:p-5">
          <SlantTag color={withAlpha(color, 0.9)} textColor="#fff"><FlaskConical size={11} />{tx("Prototipo")}</SlantTag>
          <div className="mt-2 text-3xl sm:text-4xl font-bold uppercase italic leading-none tracking-tight pr-1" style={{ fontFamily: RAJ }}>{areaLabel}</div>

          {!tested && (
            <>
              <p className="text-sm mt-3 mb-4" style={{ color: "rgba(255,255,255,0.8)" }}>{txj("Vais a probar la mejora investigada en {0} durante la temporada pasada.", <strong key="a">{areaLabel}</strong>)}</p>
              <SlantButton color={color} onClick={onTest}><Timer size={18} />{tx("Realizar el entrenamiento")}</SlantButton>
            </>
          )}

          {tested && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-4">
                <Readout value={`+${perceivedGain}`} label={areaLabel} good />
                {proto.downsideArea && <Readout value={`-${proto.downsideAmount}`} label={BIKE_LABELS[proto.downsideArea]} good={false} />}
              </div>
              <p className="text-xs mt-3" style={{ color: COLORS.muted }}>{tx("La mejora es solo una estimación con margen de error — cuanto mejor sea vuestra Fábrica y Staff, más fiable será esta lectura, pero nunca es exacta del todo.")}</p>
            </>
          )}
        </div>
      </div>

      {tested && (
        <>
          {riderOpinions && riderOpinions.length > 0 && (
            <>
              <SectionBar color={color}>{tx("Lo que dicen los pilotos")}</SectionBar>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-5">
                {riderOpinions.map(({ rider, tone, text }) => {
                  const tc = TONE_COLOR[tone] || COLORS.muted;
                  return (
                    <div key={rider.id} className="relative overflow-hidden rounded-xl flex items-end gap-2"
                      style={{ background: `linear-gradient(115deg, ${withAlpha(tc, 0.16)}, ${COLORS.panel2} 65%)`, border: `1px solid ${COLORS.rule}` }}>
                      <span className="absolute left-0 inset-y-0 w-1" style={{ background: tc }} />
                      <div className="self-end -mb-px ml-2 flex-shrink-0" style={{ filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.5))" }}>
                        <RiderPhoto rider={rider} size={64} />
                      </div>
                      <div className="min-w-0 flex-1 py-2.5 pr-3">
                        <div className="text-sm font-bold uppercase italic truncate pr-1" style={{ fontFamily: RAJ }}>{rider.name}</div>
                        <p className="text-xs mt-0.5 leading-snug" style={{ color: tc === COLORS.muted ? COLORS.muted : "rgba(255,255,255,0.82)" }}>{text}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-6">
            <SlantButton color={GOOD} textColor="#fff" onClick={() => onDecide(true)}><Check size={18} />{tx("Quedarnos con la pieza")}</SlantButton>
            <SlantButton variant="ghost" color={COLORS.danger} onClick={() => onDecide(false)}><X size={18} />{tx("Descartarla")}</SlantButton>
          </div>

          {classification && (
            <>
              <SectionBar color={color} Icon={Timer}>{tx("Tiempos del entrenamiento")}</SectionBar>
              <div className="space-y-1.5">
                {classification.map((r, i) => {
                  const mine = r.teamId === "player";
                  const tc = r.teamColor || COLORS.muted;
                  return (
                    <div key={r.id} className="relative overflow-hidden flex items-center gap-2 sm:gap-2.5 pl-1.5 pr-3 rounded-lg"
                      style={{ minHeight: 42, background: mine ? `linear-gradient(90deg, ${withAlpha(color, 0.3)}, ${withAlpha(color, 0.06)} 70%)` : `linear-gradient(90deg, ${withAlpha(tc, 0.16)}, rgba(11,13,17,0.5) 45%)`, border: `1px solid ${mine ? withAlpha(color, 0.6) : COLORS.rule}` }}>
                      <PosBlock pos={r.gridPosition ?? i + 1} />
                      <span className="self-stretch w-1 flex-shrink-0" style={{ background: tc }} />
                      <TeamNumberBadge color={r.teamColor} number={r.number} riderId={r.photoId ?? r.id} />
                      <span className="min-w-0 flex-1 py-1">
                        <span className="flex items-center gap-1.5 min-w-0">
                          <span className="truncate text-sm sm:text-[15px] font-bold uppercase italic pr-1" style={{ fontFamily: RAJ }}>{r.name}</span>
                          {r.crashed && <AlertTriangle size={13} style={{ color: COLORS.danger }} className="flex-shrink-0" />}
                        </span>
                        <span className="block text-[11px] truncate" style={{ color: COLORS.muted }}>{r.teamName}</span>
                      </span>
                      <span className="flex-shrink-0 text-sm sm:text-base font-bold italic pr-0.5" style={{ fontFamily: RAJ, color: r.crashed ? COLORS.danger : i === 0 ? COLORS.gold : COLORS.text }}>{r.qualyTimeDisplay}</span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
