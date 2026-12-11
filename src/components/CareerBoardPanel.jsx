import { useState } from "react";
import { AlertTriangle, Briefcase, CheckCircle2, Circle, Landmark, MessageSquare, Target, XCircle } from "lucide-react";
import { TeamLogo } from "./TeamLogo.jsx";
import { Panel } from "./UIPrimitives.jsx";
import { RAJ, SCANLINES, SlantTag, teamGradient, withAlpha } from "./Broadcast.jsx";
import { COLORS } from "../data/colors.js";
import { CATEGORY_DATA } from "../data/categories.js";
import { mainGradeLabel, objectiveLabel, reputationLabel } from "../utils/managerCareer.js";
import { checkChance, eventTypeLabel } from "../utils/careerEvents.js";
import { managerAttrLabel } from "../utils/managerProfile.js";
import { tx, txj, ordinal } from "../i18n/index.js";

import { seasonYear } from "../data/circuits.js";
const DISPLAY = { fontFamily: "Rajdhani, sans-serif" };
const STATE_COLOR = { ok: COLORS.success, risk: COLORS.gold, fail: COLORS.danger };

export function confidenceColor(v) {
  return v >= 60 ? COLORS.success : v >= 35 ? COLORS.gold : COLORS.danger;
}
export function confidenceLabel(v) {
  if (v >= 80) return tx("Plena confianza");
  if (v >= 60) return tx("Satisfecha");
  if (v >= 45) return tx("Expectante");
  if (v >= 30) return tx("Preocupada");
  return tx("Al límite");
}

function Meter({ value, color, height = 8 }) {
  return (
    <div className="w-full rounded-full overflow-hidden" style={{ height, background: COLORS.rule }}>
      <div className="h-full rounded-full" style={{ width: `${Math.max(2, Math.min(100, value))}%`, background: color, transition: "width 0.4s ease" }} />
    </div>
  );
}

function objectiveCurrentText(o) {
  if (o.current == null) return "";
  if (o.key === "posicion") return txj("Vas {0}", ordinal(o.current));
  if (o.key === "victoria") return txj("{0} victorias", o.current);
  if (o.key === "podio") return txj("{0} podios", o.current);
  if (o.key === "finanzas") return `${o.current >= 0 ? "+" : "−"}€${Math.abs(o.current).toLocaleString()}`;
  if (o.key === "moto") return `${o.current >= 0 ? "+" : ""}${o.current}`;
  return "";
}

export function ObjectiveRow({ o }) {
  const Icon = o.state === "ok" ? CheckCircle2 : o.state === "fail" ? XCircle : Circle;
  const color = STATE_COLOR[o.state] || COLORS.muted;
  return (
    <div className="flex items-start gap-2.5 rounded-lg px-3 py-2" style={{ background: COLORS.panel2, border: `1px solid ${o.main ? `${color}66` : COLORS.rule}` }}>
      <Icon size={16} style={{ color, flexShrink: 0, marginTop: 1 }} />
      <div className="min-w-0 flex-1">
        <p className="text-sm leading-snug" style={{ color: COLORS.text, fontWeight: o.main ? 600 : 400 }}>{objectiveLabel(o)}</p>
        {o.main && <p className="text-[10px] uppercase tracking-wider mt-0.5" style={{ color: COLORS.muted }}>{tx("Objetivo principal")}</p>}
      </div>
      <span className="text-xs tabular-nums font-semibold flex-shrink-0" style={{ color }}>{objectiveCurrentText(o)}</span>
    </div>
  );
}

/** Selector de duración de contrato (1..max años). */
export function YearsPicker({ max, value, onChange }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-[11px]" style={{ color: COLORS.muted }}>{tx("Contrato")}</span>
      {[1, 2, 3].map((y) => (
        <button key={y} disabled={y > max} onClick={() => onChange(y)}
          className="text-xs px-2 py-1 rounded-md disabled:opacity-30"
          style={{ background: value === y ? COLORS.gold : COLORS.panel, color: value === y ? "#12151A" : COLORS.text, border: `1px solid ${value === y ? COLORS.gold : COLORS.rule}`, fontWeight: value === y ? 700 : 400 }}>{txj("{0} a.", y)}</button>
      ))}
    </div>
  );
}

function MidOfferRow({ o, onAccept }) {
  const [years, setYears] = useState(o.maxYears);
  return (
    <div className="rounded-lg p-2.5" style={{ background: COLORS.panel2, border: `1px solid ${COLORS.rule}` }}>
      <div className="flex items-center gap-2.5 min-w-0">
        <TeamLogo team={{ logoId: o.logoId, name: o.teamName, color: o.color }} sizeClassName="w-8 h-8" className="rounded-md flex-shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold truncate" style={{ ...DISPLAY, color: o.color || COLORS.text }}>{o.teamName}</p>
          <p className="text-[11px]" style={{ color: COLORS.muted }}>{CATEGORY_DATA[o.categoryKey]?.label}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 mt-2">
        <YearsPicker max={o.maxYears} value={years} onChange={setYears} />
        <button onClick={() => onAccept(o.teamId, years)} className="text-xs px-3 py-1.5 rounded-md font-semibold" style={{ background: COLORS.gold, color: "#12151A" }}>{tx("Firmar precontrato")}</button>
      </div>
      {o.breakCost > 0 && <p className="text-[11px] mt-1.5" style={{ color: COLORS.danger }}>{txj("Romper tu contrato actual: −{0} de reputación", o.breakCost)}</p>}
      {o.leavingBrand && <p className="text-[11px] mt-1" style={{ color: COLORS.gold }}>{o.leavingWorks ? txj("{0} deja MotoGP a final de temporada: este equipo dejará de ser su oficial y llevará motos de cliente de otra marca.", o.leavingBrand) : txj("{0} deja MotoGP a final de temporada: este equipo correrá con motos de otra marca.", o.leavingBrand)}</p>}
    </div>
  );
}

/** Evento de decisión pendiente: el texto y sus opciones. */
function PendingEventCard({ event, attrs, onResolve }) {
  return (
    <div id="career-event" className="rounded-xl p-3.5 mb-3" style={{ background: `${COLORS.gold}12`, border: `1px solid ${COLORS.gold}66` }}>
      <div className="flex items-center gap-2 mb-1">
        <MessageSquare size={15} style={{ color: COLORS.gold }} />
        <span className="text-[11px] uppercase tracking-wider" style={{ color: COLORS.muted }}>{eventTypeLabel(event.type)}</span>
      </div>
      <p className="font-bold" style={{ ...DISPLAY, fontSize: 17 }}>{event.title}</p>
      <p className="text-sm mt-1 mb-3" style={{ color: COLORS.text }}>{event.text}</p>
      <div className="space-y-1.5">
        {event.options.map((o) => (
          <button key={o.key} onClick={() => onResolve(o.key)}
            className="w-full text-left rounded-lg px-3 py-2 text-sm flex items-center justify-between gap-2 transition-transform active:scale-[0.99]"
            style={{ background: COLORS.panel, border: `1px solid ${COLORS.rule}`, color: COLORS.text }}>
            <span>{o.label}</span>
            {o.check && <span className="text-[11px] flex-shrink-0" style={{ color: COLORS.muted }}>{txj("{0} · {1} %", managerAttrLabel(o.check.attr), Math.round(checkChance(attrs, o.check.attr) * 100))}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Inicio: la directiva (confianza, objetivos, contrato y ultimátum). */
export function CareerBoardPanel({ board, accent, seasonNumber, round }) {
  if (!board?.career) return null;
  const { career, objectives } = board;
  const u = career.ultimatum;
  const challenges = (career.challenges || []).filter((c) => c.season === seasonNumber);
  return (
    <Panel title={tx("Directiva")} icon={Landmark} accent={accent}>
      {u && (
        <div className="rounded-xl p-3 mb-3 flex gap-2.5" style={{ background: `${COLORS.danger}14`, border: `1px solid ${COLORS.danger}88` }}>
          <AlertTriangle size={18} style={{ color: COLORS.danger, flexShrink: 0 }} />
          <div className="text-sm" style={{ color: COLORS.text }}>
            <p className="font-semibold" style={DISPLAY}>{tx("Ultimátum")}</p>
            <p className="text-xs mt-0.5" style={{ color: COLORS.muted }}>{txj("Suma {0} puntos antes de la ronda {1} o serás destituido.", u.targetPoints, u.endRound + 1)}</p>
          </div>
        </div>
      )}
      <div className="flex items-end justify-between gap-3 mb-1.5">
        <span className="text-sm" style={{ color: COLORS.text }}>{tx("Confianza de la directiva")}</span>
        <span className="text-xs font-semibold" style={{ color: confidenceColor(career.confidence) }}>{confidenceLabel(career.confidence)}</span>
      </div>
      <Meter value={career.confidence} color={confidenceColor(career.confidence)} />
      <div className="space-y-1.5 mt-4">
        {(objectives || []).map((o) => <ObjectiveRow key={o.key} o={o} />)}
      </div>
      {challenges.length > 0 && (
        <div className="space-y-1.5 mt-2">
          {challenges.map((c) => (
            <div key={c.id} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm" style={{ background: COLORS.panel2, border: `1px dashed ${COLORS.gold}88` }}>
              <Target size={15} style={{ color: COLORS.gold, flexShrink: 0 }} />
              <span className="flex-1 min-w-0" style={{ color: COLORS.text }}>{c.label}</span>
              <span className="text-[11px] flex-shrink-0" style={{ color: COLORS.muted }}>{txj("hasta la ronda {0}", c.endRound)}</span>
            </div>
          ))}
        </div>
      )}
      {career.precontract && (
        <p className="text-xs mt-3 rounded-lg px-3 py-2" style={{ background: COLORS.panel2, color: COLORS.gold }}>{txj("Precontrato firmado con {0} ({1}) para la temporada {2}.", career.precontract.teamName, CATEGORY_DATA[career.precontract.categoryKey]?.label, seasonYear(seasonNumber + 1))}</p>
      )}
      {!career.precontract && (career.midOffers || []).length > 0 && (
        <div className="mt-4">
          <p className="text-sm font-semibold mb-1" style={{ ...DISPLAY, color: COLORS.gold }}>{tx("Ofertas para la próxima temporada")}</p>
          <p className="text-xs mb-2" style={{ color: COLORS.muted }}>{tx("Si firmas, te irás al acabar el año y tu directiva lo sabrá desde ya (baja su confianza).")}</p>
          <div className="space-y-2">{career.midOffers.map((o) => <MidOfferRow key={o.teamId} o={o} onAccept={board.onAcceptMidOffer} />)}</div>
          <button onClick={board.onDeclineMidOffers} className="text-xs mt-2 px-3 py-1.5 rounded-md" style={{ background: COLORS.panel2, color: COLORS.muted, border: `1px solid ${COLORS.rule}` }}>{tx("Rechazarlas todas")}</button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 text-xs" style={{ color: COLORS.muted }}>
        <span>{career.contract ? txj("Contrato hasta la temporada {0}", seasonYear(career.contract.endSeason)) : ""}{career.contract && career.contract.endSeason === seasonNumber ? ` · ${tx("último año")}` : ""}</span>
        <span>{txj("Reputación {0} · {1}", career.reputation, reputationLabel(career.reputation))}</span>
      </div>
    </Panel>
  );
}

/** Pantalla de ofertas: el balance de la directiva de la temporada. */
export function CareerReviewCard({ review, career, teamName }) {
  if (!review) return null;
  const d = review.decision;
  const tone = d === "fired" || d === "notRenewed" ? COLORS.danger : d === "unemployed" ? COLORS.muted : COLORS.success;
  const title = {
    continue: tx("La directiva sigue contando contigo"),
    renewed: txj("{0} te ofrece renovar {1} temporadas", teamName, review.contract?.years),
    notRenewed: txj("{0} no te renueva el contrato", teamName),
    fired: review.midSeason ? txj("Destituido tras la ronda {0}", (review.firedRound ?? 0)) : txj("{0} te destituye", teamName),
    unemployed: tx("Un año fuera del paddock"),
  }[d];
  const repDelta = (review.repAfter ?? 0) - (review.repBefore ?? 0);
  return (
    <div className="relative overflow-hidden rounded-2xl border pl-5 pr-4 py-4 mb-6" style={{ background: `linear-gradient(115deg, ${tone}26, ${COLORS.panel} 55%)`, borderColor: `${tone}88`, boxShadow: "0 4px 14px rgba(0,0,0,0.18)" }}>
      <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: tone }} />
      <div className="flex items-center gap-2 mb-1">
        <Briefcase size={16} style={{ color: tone }} />
        <span className="text-xs tracking-widest uppercase font-semibold" style={{ ...DISPLAY, color: COLORS.muted }}>{txj("Balance de la temporada {0}", seasonYear(review.season))}</span>
      </div>
      <h3 className="text-xl sm:text-2xl font-bold uppercase italic leading-tight mb-3" style={{ ...DISPLAY, color: tone }}>{title}</h3>
      {review.grade && <p className="text-sm mb-2" style={{ color: COLORS.text }}>{txj("Objetivo principal: {0}", mainGradeLabel(review.grade))}</p>}
      {review.midSeason && <p className="text-sm mb-3" style={{ color: COLORS.muted }}>{tx("No superaste el ultimátum de la directiva. El resto de la temporada lo dirigió un interino.")}</p>}
      {(review.objectives || []).length > 0 && (
        <div className="space-y-1.5 mb-3">{review.objectives.map((o) => <ObjectiveRow key={o.key} o={o} />)}</div>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: COLORS.muted }}>
        {review.confidence != null && <span>{txj("Confianza final: {0}", review.confidence)}</span>}
        <span>{txj("Reputación: {0} → {1} ({2})", review.repBefore, review.repAfter, `${repDelta >= 0 ? "+" : ""}${repDelta}`)}</span>
        {d === "continue" && career?.contract && <span>{txj("Contrato hasta la temporada {0}", seasonYear(career.contract.endSeason))}</span>}
      </div>
    </div>
  );
}

/** Mientras no puedes decidir: destituido a mitad de año o en paro. */
export function CareerAutoSimOverlay({ career, round, totalRounds, seasonNumber }) {
  const unemployed = career.status === "unemployed";
  const color = unemployed ? COLORS.muted : COLORS.danger;
  const pct = (Math.min(round, totalRounds) / totalRounds) * 100;
  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 sm:p-6" style={{ background: "rgba(10,12,16,0.92)", zIndex: 90 }}>
      <div className="relative w-full max-w-lg rounded-2xl overflow-hidden" style={{ background: teamGradient(color, 1), border: `1px solid ${withAlpha(color, 0.5)}`, boxShadow: "0 24px 60px rgba(0,0,0,0.6)" }}>
        <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
        <div className="absolute inset-x-0 top-0 h-1" style={{ background: color }} />
        <div className="relative p-5 sm:p-6">
          <SlantTag color={color} textColor="#fff"><Briefcase size={11} />{tx("Modo carrera")}</SlantTag>
          <h2 className="mt-2 text-4xl sm:text-5xl font-bold uppercase italic leading-none tracking-tight pr-1" style={{ fontFamily: RAJ }}>{unemployed ? tx("Año sabático") : tx("Destituido")}</h2>
          <p className="text-sm mt-3" style={{ color: "rgba(255,255,255,0.8)" }}>
            {unemployed
              ? tx("Sin equipo esta temporada. Sigues el campeonato desde fuera mientras esperas una oportunidad.")
              : tx("La directiva ha puesto a un interino al frente del equipo. La temporada sigue sin ti.")}
          </p>
          <div className="mt-5 flex items-end justify-between gap-3">
            <span className="text-xs uppercase tracking-wider font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{txj("Temporada {0}", seasonYear(seasonNumber))}</span>
            <span className="font-bold italic leading-none" style={{ fontFamily: RAJ }}>
              <span className="text-3xl" style={{ color: COLORS.gold }}>{Math.min(round + 1, totalRounds)}</span>
              <span className="text-lg pr-0.5" style={{ color: COLORS.muted }}>/{totalRounds}</span>
            </span>
          </div>
          <div className="relative h-2 mt-2 overflow-hidden" style={{ background: "rgba(11,13,17,0.7)", clipPath: "polygon(4px 0, 100% 0, calc(100% - 4px) 100%, 0 100%)" }}>
            <div className="absolute inset-y-0 left-0 transition-all duration-500" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${withAlpha(COLORS.gold, 0.7)}, ${COLORS.gold})` }} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Mi Perfil: reputación y trayectoria de esta carrera. */
export function CareerHistoryPanel({ career, accent }) {
  if (!career) return null;
  const rows = [...(career.history || [])].reverse();
  const text = (h) => {
    const cat = CATEGORY_DATA[h.categoryKey]?.label || "";
    if (h.kind === "fichaje") return txj("Ficha por {0} ({1})", h.teamName, cat);
    if (h.kind === "despido") return txj("Destituido por {0} tras la ronda {1}", h.teamName, (h.round ?? 0));
    if (h.kind === "paro") return tx("Año sin equipo");
    const dec = { fired: tx("despedido"), notRenewed: tx("sin renovar"), renewed: tx("renueva"), continue: "" }[h.decision] || "";
    return [txj("{0} ({1})", h.teamName, cat), h.position ? ordinal(h.position) : null, mainGradeLabel(h.grade), dec].filter(Boolean).join(" · ");
  };
  return (
    <Panel title={tx("Carrera profesional")} icon={Landmark} accent={accent}>
      <div className="flex items-end justify-between gap-2 mb-1.5">
        <span className="text-sm" style={{ color: COLORS.text }}>{txj("Reputación · {0}", reputationLabel(career.reputation))}</span>
        <span className="text-lg font-bold leading-none" style={{ ...DISPLAY, color: accent }}>{career.reputation}</span>
      </div>
      <Meter value={career.reputation} color={accent} height={6} />
      {career.contract && career.status === "employed" && (
        <p className="text-xs mt-2" style={{ color: COLORS.muted }}>{txj("Contrato con {0} hasta la temporada {1}", career.contract.teamName, seasonYear(career.contract.endSeason))}</p>
      )}
      {rows.length > 0 && (
        <div className="space-y-1 mt-3">
          {rows.map((h, i) => (
            <div key={i} className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs" style={{ background: COLORS.panel2 }}>
              <span className="tabular-nums font-semibold flex-shrink-0" style={{ color: COLORS.muted }}>{seasonYear(h.season)}</span>
              <span className="truncate" style={{ color: h.kind === "despido" || h.decision === "fired" ? COLORS.danger : COLORS.text }}>{text(h)}</span>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
