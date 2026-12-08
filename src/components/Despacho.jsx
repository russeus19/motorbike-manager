import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AlertTriangle, Briefcase, ChevronDown, ChevronRight, ChevronUp, Clock, Inbox, Landmark, Mail, Megaphone, PackageCheck, RotateCcw, Users, Wrench, X } from "lucide-react";
import { RAJ, SCANLINES, SlantTag, teamGradient, textOnColor, withAlpha } from "./Broadcast.jsx";
import { ProfileShell, useNarrow } from "./ProfileShell.jsx";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { StaffPhoto } from "./StaffPhoto.jsx";
import { TeamLogo } from "./TeamLogo.jsx";
import { SponsorLogo } from "./SponsorLogo.jsx";
import { ManagerPhoto } from "./ManagerProfileCard.jsx";
import { CountryFlag } from "./CountryFlag.jsx";
import { ChampionshipLogo } from "./ChampionshipLogo.jsx";
import { COLORS } from "../data/colors.js";
import { checkChance, eventTypeLabel } from "../utils/careerEvents.js";
import { managerAttrLabel } from "../utils/managerProfile.js";
import { teamDisplayName } from "../utils/teamNaming.js";
import { tx, txj } from "../i18n/index.js";

import { seasonYear } from "../data/circuits.js";
/*
 * Despacho del mánager: todo lo que pide una decisión tuya, en un solo
 * sitio, con su plazo y su urgencia. Sale de los avisos prioritarios de
 * siempre (que se calculan al vuelo y desaparecen solos al resolverse)
 * más lo del Modo Carrera: eventos, ultimátum y ofertas para el año que viene.
 */

const URG = {
  alta: { color: COLORS.danger, label: tx("Urgente") },
  media: { color: COLORS.gold, label: tx("Importante") },
  baja: { color: "#7FA39A", label: tx("Pendiente") },
};
const RANK = { alta: 0, media: 1, baja: 2 };

const stripEmoji = (t) => String(t || "").replace(/^[^\p{L}\p{N}¿¡"(]+/u, "").replace(/\s*Toca para[^.]*\.?$/u, "").replace(/\s*—\s*toca para revisarlo\.?$/u, "");

function deadlineFor(a) {
  if (a.id.startsWith("staff-offer") || a.target === "offers" || a.target === "warehouse") return { key: "gp", text: tx("Antes del próximo GP") };
  if (a.target === "brand") return { key: "season", text: tx("Antes de fin de temporada") };
  if (a.id.startsWith("contract-expiring") || a.id.endsWith("expiring")) return { key: "season", text: tx("Al acabar la temporada") };
  if (a.target === "package") return { key: null, text: tx("Cuando quieras") };
  return { key: null, text: tx("Sin plazo") };
}

const ICON_FOR = { package: PackageCheck, warehouse: Wrench, staff: Users, sporting: Users, brand: Mail, offers: Mail, roster: Briefcase };

/** Junta los avisos y lo del Modo Carrera en asuntos del Despacho */
export function buildDespachoItems({ priorityAlerts = [], career = null, missingParts = [], partLabel = (p) => p, seasonNumber, onAlert, onEvent, onBoard, extraItems = [] }) {
  const items = [...extraItems];
  if (career?.pendingEvent) {
    const ev = career.pendingEvent;
    items.push({ id: `event-${ev.id}`, urgency: "alta", Icon: Megaphone, kind: eventTypeLabel(ev.type), title: ev.title, deadline: { key: "gp", text: tx("Antes del próximo GP") }, action: { label: tx("Decidir"), onClick: onEvent } });
  }
  if (career?.ultimatum) {
    const u = career.ultimatum;
    items.push({ id: "ultimatum", urgency: "alta", Icon: AlertTriangle, kind: tx("Directiva"), title: txj("Ultimátum: suma {0} puntos o serás destituido", u.targetPoints), deadline: { key: "gp", text: txj("Hasta la ronda {0}", u.endRound + 1) }, action: { label: tx("Ver"), onClick: onBoard } });
  }
  if (missingParts.length) {
    items.push({ id: "missing-parts", urgency: "alta", Icon: Wrench, kind: tx("Almacén"), title: txj("No puedes correr el GP: faltan {0}", missingParts.map(partLabel).join(", ")), deadline: { key: "gp", text: tx("Antes del próximo GP") }, action: { label: tx("Ir"), onClick: () => onAlert({ target: "warehouse" }) } });
  }
  if (career && !career.precontract && (career.midOffers || []).length) {
    const n = career.midOffers.length;
    items.push({ id: "mid-offers", urgency: "media", Icon: Briefcase, kind: tx("Tu carrera"), title: n === 1 ? txj("{0} te quiere para la temporada {1}", career.midOffers[0].teamName, seasonYear(seasonNumber + 1)) : txj("{0} equipos te quieren para la temporada {1}", n, seasonYear(seasonNumber + 1)), deadline: { key: "season", text: tx("Antes de fin de temporada") }, action: { label: tx("Ver"), onClick: onBoard } });
  }
  priorityAlerts.forEach((a) => {
    items.push({
      id: a.id, target: a.target, urgency: a.priority === 1 ? "alta" : a.priority === 2 ? "media" : "baja",
      Icon: ICON_FOR[a.target] || Inbox, kind: { package: tx("I+D"), warehouse: tx("Almacén"), staff: tx("Staff"), sporting: tx("Dirección deportiva"), brand: tx("Fabricante"), offers: tx("Mercado"), roster: tx("Pilotos") }[a.target] || tx("Equipo"),
      title: stripEmoji(a.text), deadline: deadlineFor(a), action: { label: a.target === "package" ? tx("Revisar") : tx("Ir"), onClick: () => onAlert(a) },
    });
  });
  return items.sort((x, y) => RANK[x.urgency] - RANK[y.urgency] || (x.deadline.key === "gp" ? -1 : 0) - (y.deadline.key === "gp" ? -1 : 0));
}

export function ItemCard({ item, big = false, onDismiss, onRestore, dim = false, className = "" }) {
  const u = URG[item.urgency];
  const { Icon } = item;
  const act = () => item.action?.onClick?.();
  return (
    <div role="button" tabIndex={0} onClick={act} onKeyDown={(e) => { if (e.key === "Enter") act(); }}
      className={`relative overflow-hidden w-full text-left rounded-xl flex items-center gap-3 pl-4 pr-3 cursor-pointer transition hover:brightness-125 active:scale-[0.995] ${className}`}
      style={{ minHeight: big ? 76 : 62, opacity: dim ? 0.6 : 1, background: `linear-gradient(115deg, ${withAlpha(u.color, 0.22)} 0%, rgba(11,13,17,0.55) 60%)`, border: `1px solid ${withAlpha(u.color, 0.55)}` }}>
      <div className="absolute inset-0 pointer-events-none" style={{ background: SCANLINES }} />
      <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: u.color }} />
      <span className="relative flex items-center justify-center flex-shrink-0" style={{ width: 34, height: 28, background: u.color, clipPath: "polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)" }}>
        <Icon size={15} style={{ color: textOnColor(u.color) }} />
      </span>
      <span className="relative min-w-0 flex-1 py-2.5">
        <span className="flex items-center gap-2 min-w-0 pr-6">
          <span className="text-[10px] font-bold uppercase italic tracking-wider pr-0.5 flex-shrink-0" style={{ fontFamily: RAJ, color: u.color }}>{u.label}</span>
          <span className="text-[10px] uppercase tracking-wider font-semibold truncate" style={{ fontFamily: RAJ, color: COLORS.muted }}>{item.kind}</span>
        </span>
        <span className={`font-semibold leading-snug mt-0.5 ${big ? "text-[15px] line-clamp-2" : "block text-sm"}`} style={{ color: COLORS.text }}>{item.title}</span>
        <span className="flex items-center gap-1 text-[11px] mt-0.5" style={{ color: item.deadline.key === "gp" ? u.color : COLORS.muted }}><Clock size={11} />{item.deadline.text}</span>
      </span>
      {item.action && (
        <span className="relative flex-shrink-0 flex items-center gap-0.5 text-xs font-bold uppercase italic pr-0.5 self-end mb-2.5" style={{ fontFamily: RAJ, color: COLORS.text }}>
          <span className="hidden sm:inline">{item.action.label}</span><ChevronRight size={16} />
        </span>
      )}
      {onDismiss && (
        <button onClick={(e) => { e.stopPropagation(); onDismiss(item.id); }} aria-label={tx("Descartar")} title={tx("No recordármelo")}
          className="absolute top-1.5 right-1.5 p-1 rounded-full hover:brightness-150" style={{ background: "rgba(11,13,17,0.7)", color: COLORS.muted }}><X size={13} /></button>
      )}
      {onRestore && (
        <button onClick={(e) => { e.stopPropagation(); onRestore(item.id); }} aria-label={tx("Recuperar")} title={tx("Volver a recordármelo")}
          className="absolute top-1.5 right-1.5 p-1 rounded-full hover:brightness-150" style={{ background: "rgba(11,13,17,0.7)", color: COLORS.text }}><RotateCcw size={13} /></button>
      )}
    </div>
  );
}

/** El Despacho completo (pestaña Mánager) */
export function DespachoPanel({ items, dismissed = [], onDismiss, onRestore }) {
  const [showDismissed, setShowDismissed] = useState(false);
  return (
    <section id="despacho" style={{ scrollMarginTop: 12 }}>
      <div className="flex items-center gap-2 mb-2.5">
        <span className="h-4 w-1.5 flex-shrink-0" style={{ background: COLORS.gold, transform: "skewX(-18deg)" }} />
        <h3 className="text-sm font-bold uppercase italic tracking-wider pr-0.5" style={{ fontFamily: RAJ }}>{tx("Despacho")}</h3>
        {items.length > 0 && <span className="text-xs font-bold px-1.5 rounded" style={{ background: COLORS.gold, color: "#12151A" }}>{items.length}</span>}
        <div className="flex-1 h-px" style={{ background: `linear-gradient(90deg, ${COLORS.rule}, transparent)` }} />
      </div>
      {items.length === 0 ? (
        <div className="rounded-xl px-4 py-4 flex items-center gap-3" style={{ background: "rgba(11,13,17,0.5)", border: `1px dashed ${COLORS.rule}` }}>
          <Inbox size={20} style={{ color: "#4CAF7D" }} />
          <div>
            <div className="text-sm font-bold uppercase italic pr-0.5" style={{ fontFamily: RAJ }}>{tx("Todo al día")}</div>
            <div className="text-xs" style={{ color: COLORS.muted }}>{tx("No tienes ninguna decisión pendiente.")}</div>
          </div>
        </div>
      ) : (
        <div className="space-y-2">{items.map((it) => <ItemCard key={it.id} item={it} onDismiss={onDismiss} />)}</div>
      )}
      {dismissed.length > 0 && (
        <div className="mt-2.5">
          <button onClick={() => setShowDismissed((v) => !v)} className="flex items-center gap-1.5 text-xs font-bold uppercase italic tracking-wide pr-0.5 hover:brightness-125" style={{ fontFamily: RAJ, color: COLORS.muted }}>
            {showDismissed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}{txj("Descartados ({0})", dismissed.length)}
          </button>
          {showDismissed && <div className="space-y-2 mt-2">{dismissed.map((it) => <ItemCard key={it.id} item={it} dim onRestore={onRestore} />)}</div>}
        </div>
      )}
    </section>
  );
}

/** Franja de Inicio: los asuntos en un carrusel horizontal; cada uno se puede descartar */
export function DespachoStrip({ items, onOpen, onDismiss }) {
  // El carrusel empieza siempre por el asunto más urgente
  const rowRef = useRef(null);
  const sig = items.map((it) => it.id).join("|");
  useLayoutEffect(() => { if (rowRef.current) rowRef.current.scrollLeft = 0; }, [sig]);
  if (!items.length) return null;
  const many = items.length > 1;
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="flex items-center gap-2 text-xs font-bold uppercase italic tracking-wider pr-0.5" style={{ fontFamily: RAJ }}>
          <span className="h-3.5 w-1" style={{ background: COLORS.gold, transform: "skewX(-18deg)" }} />
          {items.length === 1 ? tx("1 asunto pendiente") : txj("{0} asuntos pendientes", items.length)}
        </span>
        <button onClick={onOpen} className="flex items-center gap-0.5 text-xs font-bold uppercase italic hover:brightness-125 pr-0.5" style={{ fontFamily: RAJ, color: COLORS.gold }}>
          {tx("Abrir despacho")}<ChevronRight size={14} />
        </button>
      </div>
      {many ? (
        <div ref={rowRef} className="flex gap-2 overflow-x-auto pb-1.5 -mx-3 px-3 sm:mx-0 sm:px-0" style={{ scrollSnapType: "x mandatory", scrollPaddingInline: 12, scrollbarWidth: "thin" }}>
          {items.map((it) => (
            <div key={it.id} className="flex-shrink-0 w-[85%] sm:w-[420px]" style={{ scrollSnapAlign: "start" }}>
              <ItemCard item={it} big onDismiss={onDismiss} className="h-full" />
            </div>
          ))}
        </div>
      ) : (
        <ItemCard item={items[0]} big onDismiss={onDismiss} />
      )}
    </div>
  );
}

/** Quién sale en la cabecera de un evento: los pilotos o el personal implicados */
function eventCast(event, team) {
  const riderIds = new Set();
  let staffId = null;
  event.options.forEach((o) => [o.outcome, o.success, o.fail].forEach((out) => {
    (out?.morale || []).forEach((m) => riderIds.add(m.riderId));
    if (out?.release) riderIds.add(out.release);
    staffId = staffId || out?.staffRaise?.memberId || out?.staffLeaves || null;
  }));
  const riders = (team?.riders || []).filter((r) => riderIds.has(r.id)).slice(0, 2);
  const staff = staffId ? (team?.staffMembers || []).find((m) => m.id === staffId) : null;
  return { riders, staff };
}

let shownEventKey = null;

/**
 * Evento del Modo Carrera a pantalla de retransmisión: sale solo tras el GP
 * en que surge (una vez); "Decidir más tarde" lo deja en el Despacho.
 */
export function CareerEventModal({ eventKey, event, team, category, attrs, forceOpen = false, onResolve, onClose }) {
  const narrow = useNarrow();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!event) { setOpen(false); return; }
    if (forceOpen) { setOpen(true); return; }
    if (eventKey && eventKey !== shownEventKey) { shownEventKey = eventKey; setOpen(true); }
  }, [eventKey, forceOpen, event]);
  if (!event || !open) return null;
  const close = () => { setOpen(false); onClose?.(); };
  const color = team?.color || COLORS.gold;
  const { riders, staff } = eventCast(event, team);
  const face = narrow ? 120 : 160;
  const visual = event.type === "patrocinadores" && team?.sponsors?.main
    ? <div className="rounded-xl flex items-center justify-center px-4" style={{ background: "rgba(11,13,17,0.6)", width: narrow ? 130 : 190, height: narrow ? 70 : 96 }}><SponsorLogo name={team.sponsors.main.name} height={narrow ? 40 : 56} className="max-w-full" /></div>
    : riders.length ? <div className="flex items-end -space-x-6">{riders.map((r) => <div key={r.id} style={{ filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.6))" }}><RiderPhoto rider={r} size={riders.length > 1 ? Math.round(face * 0.82) : face} /></div>)}</div>
      : staff ? <div style={{ filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.6))" }}><StaffPhoto member={staff} size={face} /></div>
        : <div style={{ filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.6))" }}><TeamLogo team={team} size={narrow ? 84 : 120} /></div>;

  const hero = (
    <div className="relative overflow-hidden" style={{ background: teamGradient(color, 1.3) }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <div className="absolute -right-8 top-1/2 -translate-y-1/2 pointer-events-none" style={{ opacity: 0.08 }}><TeamLogo team={team} size={narrow ? 170 : 240} /></div>
      <div className="relative flex items-end gap-3 sm:gap-5 pl-3 sm:pl-6 pr-12 sm:pr-16" style={{ minHeight: narrow ? 150 : 190 }}>
        <div className="self-end flex-shrink-0 -mb-px pb-0">{visual}</div>
        <div className="min-w-0 flex-1 py-4 self-center">
          <SlantTag color={withAlpha(color, 0.9)} textColor="#fff"><Megaphone size={11} />{eventTypeLabel(event.type)}</SlantTag>
          <h2 className="mt-2 text-[22px] sm:text-[32px] font-bold uppercase italic leading-[1] tracking-tight pr-2" style={{ fontFamily: RAJ }}>{event.title}</h2>
        </div>
      </div>
    </div>
  );

  return (
    <ProfileShell onClose={close} zIndex={80} hero={hero}>
      <p className="text-[15px] leading-relaxed mb-4" style={{ color: COLORS.text }}>{event.text}</p>
      <div className="flex items-center gap-2 mb-2.5">
        <span className="h-4 w-1.5" style={{ background: COLORS.gold, transform: "skewX(-18deg)" }} />
        <h4 className="text-sm font-bold uppercase italic tracking-wider pr-0.5" style={{ fontFamily: RAJ }}>{tx("¿Qué haces?")}</h4>
      </div>
      <div className="space-y-2">
        {event.options.map((o) => {
          const pct = o.check ? Math.round(checkChance(attrs, o.check.attr) * 100) : null;
          const pc = pct == null ? null : pct >= 65 ? "#4CAF7D" : pct >= 45 ? COLORS.gold : COLORS.danger;
          return (
            <button key={o.key} onClick={() => { onResolve(o.key); close(); }}
              className="relative overflow-hidden w-full text-left rounded-xl pl-4 pr-3 py-3 flex items-center gap-3 hover:brightness-125 active:scale-[0.995] transition"
              style={{ background: `linear-gradient(115deg, ${withAlpha(color, 0.22)}, rgba(11,13,17,0.55) 65%)`, border: `1px solid ${withAlpha(color, 0.5)}` }}>
              <span className="absolute left-0 inset-y-0 w-1.5" style={{ background: color }} />
              <span className="min-w-0 flex-1">
                <span className="block text-base font-bold uppercase italic tracking-wide pr-1" style={{ fontFamily: RAJ }}>{o.label}</span>
                {o.hint && <span className="block text-xs mt-0.5" style={{ color: COLORS.muted }}>{o.hint}</span>}
              </span>
              {pct != null && (
                <span className="flex-shrink-0 text-right">
                  <span className="block text-xl font-bold italic leading-none pr-0.5" style={{ fontFamily: RAJ, color: pc }}>{pct}%</span>
                  <span className="block text-[9px] uppercase tracking-wider mt-0.5 font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{managerAttrLabel(o.check.attr)}</span>
                </span>
              )}
            </button>
          );
        })}
      </div>
      <button onClick={close} className="w-full mt-4 h-10 rounded-lg text-sm font-bold uppercase italic tracking-wide hover:brightness-125 transition"
        style={{ fontFamily: RAJ, background: "rgba(11,13,17,0.55)", border: `1px solid ${COLORS.rule}`, color: COLORS.muted }}>
        {tx("Decidir más tarde")}
      </button>
      <p className="text-[11px] text-center mt-1.5" style={{ color: COLORS.muted }}>{tx("Quedará en tu Despacho hasta el próximo GP.")}</p>
    </ProfileShell>
  );
}

/** Cabecera de la pestaña Mánager */
export function ManagerHero({ manager, team, category, career }) {
  const narrow = useNarrow();
  if (!manager) return null;
  const color = team?.color || COLORS.gold;
  const p = manager.palmares || {};
  const stats = [
    career ? [tx("Reputación"), career.reputation, COLORS.gold] : null,
    [tx("Temporadas"), p.seasons || 0],
    [tx("Títulos"), (p.riderTitles || 0) + (p.teamTitles || 0), ((p.riderTitles || 0) + (p.teamTitles || 0)) ? COLORS.gold : null],
    [tx("Victorias"), p.wins || 0],
  ].filter(Boolean);
  return (
    <div className="relative overflow-hidden rounded-2xl" style={{ background: teamGradient(color, 1.2), border: `1px solid ${withAlpha(color, 0.45)}`, boxShadow: "0 10px 28px rgba(0,0,0,0.4)" }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      {team && <div className="absolute -right-10 top-1/2 -translate-y-1/2 pointer-events-none" style={{ opacity: 0.1 }}><TeamLogo team={team} size={narrow ? 170 : 250} /></div>}
      <div className="relative flex items-end gap-3 sm:gap-5 pl-2 sm:pl-5 pr-4 sm:pr-6" style={{ minHeight: narrow ? 140 : 170 }}>
        <div className="self-end flex-shrink-0 -mb-px" style={{ filter: "drop-shadow(0 8px 18px rgba(0,0,0,0.6))" }}>
          <ManagerPhoto photo={manager.photo} size={narrow ? 120 : 156} radius={0} transparent />
        </div>
        <div className="min-w-0 flex-1 py-4 self-center">
          <SlantTag color={withAlpha(color, 0.9)} textColor="#fff"><Landmark size={11} />{tx("Mánager")}</SlantTag>
          <div className="flex items-center gap-2 mt-2 min-w-0">
            {manager.nat && <span className="flex-shrink-0 flex"><CountryFlag nat={manager.nat} width={narrow ? 22 : 28} /></span>}
            <h2 className="min-w-0 text-[22px] sm:text-[34px] font-bold uppercase italic leading-[1] tracking-tight truncate pr-2" style={{ fontFamily: RAJ }}>{manager.name}</h2>
          </div>
          {team && (
            <div className="flex items-center gap-2 mt-2 min-w-0">
              <TeamLogo team={team} size={narrow ? 20 : 26} />
              <span className="text-sm sm:text-base font-semibold truncate pr-1" style={{ fontFamily: RAJ }}>{teamDisplayName(team)}</span>
              {!narrow && <ChampionshipLogo categoryKey={category} area={700} maxHeight={18} maxWidth={70} className="ml-1" />}
            </div>
          )}
        </div>
      </div>
      <div className="relative grid" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0,1fr))`, background: "rgba(11,13,17,0.72)", borderTop: `1px solid ${COLORS.rule}` }}>
        {stats.map(([label, v, c], i) => (
          <div key={label} className="px-2 py-2.5 text-center" style={{ borderLeft: i ? `1px solid ${COLORS.rule}` : "none" }}>
            <div className="text-lg sm:text-2xl font-bold italic leading-none pr-0.5" style={{ fontFamily: RAJ, color: c || COLORS.text }}>{v}</div>
            <div className="text-[9px] sm:text-[10px] uppercase tracking-wider mt-1 font-semibold" style={{ color: COLORS.muted, fontFamily: RAJ }}>{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
