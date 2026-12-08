import { AlertTriangle, ArrowRight, Cpu, Handshake, Timer, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { RAJ, SCANLINES, SlantTag, teamGradient, withAlpha } from "./Broadcast.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { compactMoneyHub } from "./EscTile.jsx";
import { COLORS } from "../data/colors.js";
import { MOTOGP_BIKE_TIER_LABELS } from "../data/motogpBikeTiers.js";
import { SAT_CONCESSIONS, SAT_PRIORITY_COST, SAT_REQUEST_AT, SAT_ULTIMATUM_AT, gpsLeft } from "../utils/satelliteRelations.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { tx, txj } from "../i18n/index.js";

export function moodColor(mood) {
  if (mood >= SAT_REQUEST_AT) return COLORS.success;
  if (mood >= SAT_ULTIMATUM_AT) return COLORS.gold;
  return COLORS.danger;
}
export function moodLabel(mood) {
  if (mood >= 72) return tx("Encantado");
  if (mood >= SAT_REQUEST_AT) return tx("Contento");
  if (mood >= SAT_ULTIMATUM_AT) return tx("Inquieto");
  return tx("Al límite");
}

/** Barra de satisfacción con las marcas de petición y ultimátum. */
export function MoodBar({ mood, target, h = 8 }) {
  const c = moodColor(mood);
  return (
    <div className="relative" style={{ height: h }}>
      <div className="absolute inset-0" style={{ background: "rgba(11,13,17,0.7)", clipPath: "polygon(4px 0, 100% 0, calc(100% - 4px) 100%, 0 100%)" }}>
        <div className="h-full transition-all duration-500" style={{ width: `${Math.max(2, mood)}%`, background: `linear-gradient(90deg, ${withAlpha(c, 0.55)}, ${c})` }} />
      </div>
      {[SAT_ULTIMATUM_AT, SAT_REQUEST_AT].map((m) => (
        <span key={m} className="absolute -top-0.5 -bottom-0.5 w-px" style={{ left: `${m}%`, background: "rgba(255,255,255,0.35)" }} />
      ))}
      {target != null && Math.abs(target - mood) >= 1 && (
        <span className="absolute -top-1 -bottom-1 w-[3px]" title={tx("Hacia dónde va")} style={{ left: `${target}%`, background: COLORS.text, opacity: 0.55, transform: "translateX(-50%) skewX(-14deg)" }} />
      )}
    </div>
  );
}

function Trend({ mood, target }) {
  const d = target - mood;
  if (Math.abs(d) < 2) return null;
  const Icon = d > 0 ? TrendingUp : TrendingDown;
  return <Icon size={14} style={{ color: d > 0 ? COLORS.success : COLORS.danger }} />;
}

/** Qué le pasa ahora mismo (para tarjetas y cajón). */
export function satelliteStatus(sat, round) {
  if (sat.leaving) return { color: COLORS.danger, text: txj("Se va a {0} al acabar la temporada", sat.leaving) };
  if (sat.rel.ultimatum) return { color: COLORS.danger, text: txj("Ultimátum · {0} GP", gpsLeft(sat.rel.ultimatum.deadlineRound, round)) };
  if (sat.rel.request) return { color: COLORS.gold, text: txj("Pide: {0} · {1} GP", SAT_CONCESSIONS[sat.rel.request.type].label, gpsLeft(sat.rel.request.expiresRound, round)) };
  return null;
}

/** Contenido de la tarjeta "Satélites" del box de Escudería. */
export function SatellitesBlockBody({ satellites, round }) {
  const lease = satellites.reduce((s, v) => s + (v.leaving ? 0 : v.lease), 0);
  const data = satellites.reduce((s, v) => s + v.data, 0);
  return (
    <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
      <div className="flex-1 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(1, satellites.length)}, minmax(0, 1fr))` }}>
        {satellites.map((v) => {
          const st = satelliteStatus(v, round);
          return (
            <div key={v.name} className="relative overflow-hidden rounded-lg px-2.5 py-2 min-w-0" style={{ background: teamGradient(v.team.color || COLORS.panel2, 0.55), border: `1px solid ${st ? withAlpha(st.color, 0.6) : COLORS.rule}` }}>
              <div className="flex items-center gap-2 min-w-0">
                <TeamLogo team={v.team} size={26} className="flex-shrink-0" />
                <span className="text-xs font-bold uppercase italic truncate pr-0.5" style={{ fontFamily: RAJ }}>{teamDisplayName(v.team)}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1.5">
                <span className="text-lg font-bold italic leading-none tabular-nums pr-0.5" style={{ fontFamily: RAJ, color: moodColor(v.rel.mood) }}>{Math.round(v.rel.mood)}</span>
                <div className="flex-1"><MoodBar mood={v.rel.mood} h={6} /></div>
                <Trend mood={v.rel.mood} target={v.target} />
              </div>
              <div className="text-[10px] mt-1 truncate font-semibold" style={{ color: st?.color || COLORS.muted }}>{st?.text || moodLabel(v.rel.mood)}</div>
            </div>
          );
        })}
      </div>
      <div className="flex sm:flex-col gap-3 sm:gap-1.5 sm:w-32 flex-shrink-0 justify-center">
        <span className="flex items-center gap-1.5 text-[11px]" style={{ color: COLORS.muted }}><Wallet size={12} style={{ color: COLORS.success }} />{txj("+{0}/GP", compactMoneyHub(lease))}</span>
        <span className="flex items-center gap-1.5 text-[11px]" style={{ color: COLORS.muted }}><Cpu size={12} style={{ color: COLORS.gold }} />{txj("+{0} capacidad", data)}</span>
      </div>
    </div>
  );
}

function TierChips({ tiers }) {
  return (
    <div className="flex flex-wrap gap-1">
      {tiers.map((t, i) => (
        <span key={i} className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded" style={{ fontFamily: RAJ, background: t === "customerTop" ? withAlpha(COLORS.success, 0.2) : withAlpha(COLORS.gold, 0.18), color: t === "customerTop" ? COLORS.success : COLORS.gold }}>{MOTOGP_BIKE_TIER_LABELS[t]}</span>
      ))}
    </div>
  );
}

/** Cajón "Satélites" de Escudería: cada satélite con su satisfacción,
 *  motos, contrato, lo que te aporta y lo que pide. */
export function SatellitesDrawer({ satellites, round, accent, onOpen, onRevokePriority }) {
  const lease = satellites.reduce((s, v) => s + (v.leaving ? 0 : v.lease), 0);
  const data = satellites.reduce((s, v) => s + v.data, 0);
  const cost = satellites.filter((v) => v.rel.priority).length;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl px-3 py-2.5" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
          <div className="text-[10px] uppercase tracking-wider font-bold" style={{ fontFamily: RAJ, color: COLORS.muted }}>{tx("Alquiler de motos")}</div>
          <div className="text-lg sm:text-xl font-bold italic tabular-nums pr-0.5 whitespace-nowrap" style={{ fontFamily: RAJ, color: COLORS.success }}>{txj("+{0}/GP", compactMoneyHub(lease))}</div>
        </div>
        <div className="rounded-xl px-3 py-2.5" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
          <div className="text-[10px] uppercase tracking-wider font-bold" style={{ fontFamily: RAJ, color: COLORS.muted }}>{tx("Datos de desarrollo")}</div>
          <div className="text-lg sm:text-xl font-bold italic tabular-nums pr-0.5 whitespace-nowrap" style={{ fontFamily: RAJ, color: COLORS.gold }}>{txj("+{0} capacidad", data - cost * SAT_PRIORITY_COST)}</div>
          {cost > 0 && <div className="text-[10px]" style={{ color: COLORS.muted }}>{txj("{0} con prioridad (−{1})", cost, cost * SAT_PRIORITY_COST)}</div>}
        </div>
      </div>
      {satellites.map((v) => {
        const st = satelliteStatus(v, round);
        const c = v.team.color || accent;
        const req = v.rel.ultimatum || v.rel.request;
        return (
          <div key={v.name} className="relative overflow-hidden rounded-2xl" style={{ background: COLORS.panel2, border: `1px solid ${st ? withAlpha(st.color, 0.55) : COLORS.rule}` }}>
            <div className="relative flex items-end gap-3 px-3.5 pt-3 pb-2.5" style={{ background: teamGradient(c, 0.75) }}>
              <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
              <TeamLogo team={v.team} size={44} className="relative flex-shrink-0" />
              <div className="relative min-w-0 flex-1">
                <div className="text-base sm:text-lg font-bold uppercase italic leading-tight truncate pr-1" style={{ fontFamily: RAJ }}>{teamDisplayName(v.team)}</div>
                <div className="text-[11px]" style={{ color: "rgba(255,255,255,0.8)" }}>{v.leaving ? txj("Correrá con {0}", v.leaving) : v.contractYears <= 1 ? tx("Último año de contrato") : txj("Contrato: {0} temporadas", v.contractYears)}</div>
              </div>
              <div className="relative flex -space-x-3 flex-shrink-0">
                {(v.team.riders || []).slice(0, 2).map((r) => <RiderPhoto key={r.id} rider={r} size={44} />)}
              </div>
            </div>
            <div className="px-3.5 py-3 space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="text-2xl font-bold italic leading-none tabular-nums pr-0.5" style={{ fontFamily: RAJ, color: moodColor(v.rel.mood) }}>{Math.round(v.rel.mood)}</span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-wider font-bold mb-1" style={{ fontFamily: RAJ, color: COLORS.muted }}>
                    <span>{tx("Satisfacción")}</span><span className="flex items-center gap-1" style={{ color: moodColor(v.rel.mood) }}>{moodLabel(v.rel.mood)}<Trend mood={v.rel.mood} target={v.target} /></span>
                  </div>
                  <MoodBar mood={v.rel.mood} target={v.target} />
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {v.parts.map((p) => (
                  <span key={p.key} className="text-[10px] px-1.5 py-0.5 rounded tabular-nums" style={{ background: withAlpha(p.value > 0 ? COLORS.success : COLORS.danger, 0.13), color: p.value > 0 ? COLORS.success : COLORS.danger }}>{p.label} {p.value > 0 ? "+" : "−"}{Math.abs(p.value)}</span>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <TierChips tiers={v.tiers} />
                <span className="flex items-center gap-2 text-[11px]" style={{ color: COLORS.muted }}>
                  {v.rel.priority && <span style={{ color: COLORS.gold }}>{tx("Prioridad en paquetes")}</span>}
                  {v.rel.promise && <span style={{ color: COLORS.success }}>{tx("Cliente-top prometida")}</span>}
                  <span>{txj("+{0}/GP", compactMoneyHub(v.lease))}</span>
                </span>
              </div>
              {req && !v.leaving && (
                <div className="flex items-start gap-2 rounded-lg px-2.5 py-2 text-xs" style={{ background: withAlpha(st.color, 0.12), border: `1px solid ${withAlpha(st.color, 0.45)}` }}>
                  {v.rel.ultimatum ? <AlertTriangle size={14} className="flex-shrink-0 mt-px" style={{ color: st.color }} /> : <Timer size={14} className="flex-shrink-0 mt-px" style={{ color: st.color }} />}
                  <span style={{ color: COLORS.text }}>{satelliteAsk(v)}</span>
                </div>
              )}
              {!v.leaving && (
                <div className="flex gap-2">
                  <button onClick={() => onOpen(v.name)} className="flex-1 flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold uppercase italic hover:brightness-110"
                    style={{ fontFamily: RAJ, background: req ? st.color : withAlpha(accent, 0.9), color: "#12151A" }}>
                    <Handshake size={15} />{req ? tx("Responder") : tx("Negociar")}<ArrowRight size={14} />
                  </button>
                  {v.rel.priority && (
                    <button onClick={() => onRevokePriority(v.name)} className="rounded-lg px-3 py-2 text-xs font-bold hover:brightness-125" title={tx("Le sentará mal")}
                      style={{ fontFamily: RAJ, background: "rgba(11,13,17,0.6)", border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>{tx("Quitar prioridad")}</button>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
      <p className="text-[11px] leading-snug" style={{ color: COLORS.muted }}>{txj("Con la satisfacción por debajo de {0} te piden cosas; por debajo de {1}, dan un ultimátum, y si no lo atiendes se van con otra marca. Cada moto satélite te paga alquiler y te da datos para desarrollar.", SAT_REQUEST_AT, SAT_ULTIMATUM_AT)}</p>
    </div>
  );
}

/** Lo que pide el satélite, en una frase. */
export function satelliteAsk(v) {
  const wants = (v.rel.ultimatum || v.rel.request)?.wants || [];
  const list = wants.map((w) => SAT_CONCESSIONS[w].label.toLowerCase()).join(" + ");
  if (v.rel.ultimatum) return wants.length ? txj("Ultimátum: exige {0} o buscará otra marca.", list) : tx("Ultimátum: si la moto no mejora, buscará otra marca.");
  return txj("Pide: {0}.", list);
}
