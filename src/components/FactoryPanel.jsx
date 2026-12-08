import { useState } from "react";
import { Box, ChevronDown, ChevronUp, Timer } from "lucide-react";
import { Panel } from "./UIPrimitives.jsx";
import { Ring } from "./RiderProfileStats.jsx";
import { withAlpha as withAlphaHex } from "./Broadcast.jsx";
import { COLORS } from "../data/colors.js";
import { canStartFacilityUpgrade, ensureRD, factoryDowngradeSpec, factoryUpgradeSpec } from "../utils/bikeDevelopment.js";
import { tx, txj } from "../i18n/index.js";

/**
 * Fábrica: infraestructura general del equipo (I+D, banco de motores,
 * simuladores, túnel de viento, fabricación...) representada como un
 * único nivel — no se construyen edificios sueltos. Mejorarla aumenta
 * permanentemente la Capacidad Técnica compartida (ver
 * computeTechCapacity) y reduce el riesgo de los proyectos de Desarrollo
 * e Investigación (ver projectSpec).
 */
export function FactoryPanel({ playerTeam, budget, onStartUpgrade, onStartDowngrade, accent, scale, expanded: expandedProp, onToggleExpanded }) {
  const [expandedLocal, setExpandedLocal] = useState(false);
  const expanded = expandedProp ?? expandedLocal;
  const setExpanded = onToggleExpanded ?? setExpandedLocal;
  const { factory } = ensureRD(playerTeam);
  const spec = factoryUpgradeSpec(playerTeam, scale);
  const downSpec = factoryDowngradeSpec(playerTeam, scale);
  const canStart = !factory.upgrading && !!canStartFacilityUpgrade(playerTeam, "factory", budget, scale);
  const canDowngrade = !factory.upgrading && !!downSpec;

  return (
    <Panel
      title={tx("Fábrica")}
      icon={Box}
      accent={accent}
      onHeaderClick={() => setExpanded((v) => !v)}
      headerRight={
        <span className="flex items-center gap-2">
          <span className="tabular-nums font-semibold text-xs" style={{ color: COLORS.text }}>{txj("Nivel {0}", factory.level)}</span>
          {expanded ? <ChevronUp size={16} style={{ color: COLORS.muted }} /> : <ChevronDown size={16} style={{ color: COLORS.muted }} />}
        </span>
      }
    >
      {expanded && (
        <>
          <p className="text-xs mb-3" style={{ color: COLORS.muted }}>{tx("Infraestructura general del equipo. Cuanto más alto el nivel, más Capacidad Técnica, mejor calidad de fabricación y menos riesgo en los proyectos de Desarrollo e Investigación.")}</p>
          <div className="flex flex-col sm:flex-row sm:items-stretch gap-3">
            <div className="flex items-center gap-3 rounded-xl px-4 py-3 sm:w-56 flex-shrink-0" style={{ background: "rgba(11,13,17,0.55)", border: `1px solid ${COLORS.rule}` }}>
              <Ring value={factory.level} max={99} color={accent} size={68}>
                <span className="text-2xl font-bold italic leading-none" style={{ fontFamily: "Rajdhani, sans-serif" }}>{factory.level}</span>
              </Ring>
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: COLORS.muted, fontFamily: "Rajdhani, sans-serif" }}>{tx("Nivel")}</div>
                <div className="text-sm font-semibold" style={{ color: COLORS.text }}>{factory.level >= 99 ? tx("Nivel máximo alcanzado.") : txj("de {0}", 99)}</div>
              </div>
            </div>
            {factory.upgrading ? (
              <div className="flex-1 rounded-xl p-3.5" style={{ background: "rgba(11,13,17,0.55)", border: `1px solid ${withAlphaHex(accent, 0.5)}` }}>
                <div className="flex items-center justify-between text-sm mb-1.5">
                  <span className="flex items-center gap-1.5 font-bold uppercase italic tracking-wide" style={{ fontFamily: "Rajdhani, sans-serif" }}><Timer size={14} style={{ color: accent }} /> {tx("Ampliación en marcha")}</span>
                  <span className="text-base font-bold italic" style={{ fontFamily: "Rajdhani, sans-serif", color: COLORS.muted }}>{factory.upgrading.remaining}/{factory.upgrading.totalGp} GP</span>
                </div>
                <div className="h-2 rounded-full w-full mb-1.5" style={{ background: COLORS.rule }}>
                  <div className="h-2 rounded-full" style={{ width: `${((factory.upgrading.totalGp - factory.upgrading.remaining) / factory.upgrading.totalGp) * 100}%`, background: accent }} />
                </div>
                <div className="text-xs" style={{ color: COLORS.muted }}>{txj("Al terminar: +{0} niveles", factory.upgrading.gain)}</div>
              </div>
            ) : (
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button disabled={!canStart} onClick={onStartUpgrade}
                  className="relative overflow-hidden text-left rounded-xl pl-4 pr-3 py-3 disabled:opacity-35 hover:brightness-125 transition"
                  style={{ background: `linear-gradient(115deg, ${withAlphaHex(accent, 0.28)}, rgba(11,13,17,0.55) 70%)`, border: `1px solid ${withAlphaHex(accent, 0.6)}` }}>
                  <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: accent }} />
                  <div className="text-base font-bold uppercase italic tracking-wide pr-1" style={{ fontFamily: "Rajdhani, sans-serif" }}>{txj("Ampliar (+{0} niveles)", spec.gain)}</div>
                  <div className="text-xs mt-0.5" style={{ color: COLORS.muted }}>€{spec.money.toLocaleString()} · {spec.gp} GP</div>
                </button>
                {downSpec && (
                  <button disabled={!canDowngrade} onClick={onStartDowngrade}
                    className="relative overflow-hidden text-left rounded-xl pl-4 pr-3 py-3 disabled:opacity-35 hover:brightness-125 transition"
                    style={{ background: "rgba(11,13,17,0.55)", border: `1px solid ${COLORS.rule}` }}>
                    <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: COLORS.gold }} />
                    <div className="text-base font-bold uppercase italic tracking-wide pr-1" style={{ fontFamily: "Rajdhani, sans-serif" }}>{txj("Reducir (-{0} niveles)", downSpec.step)}</div>
                    <div className="text-xs mt-0.5" style={{ color: COLORS.gold }}>+€{downSpec.refund.toLocaleString()}</div>
                  </button>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </Panel>
  );
}
