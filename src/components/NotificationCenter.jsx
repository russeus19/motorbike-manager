import { useState } from "react";
import { AlertTriangle, ArrowLeftRight, Bell, Briefcase, Flag, Wrench } from "lucide-react";
import { RiderPhoto } from "./RiderPhoto.jsx";
import { ChampionshipLogo } from "./ChampionshipLogo.jsx";
import { ProfileShell, useNarrow } from "./ProfileShell.jsx";
import { RAJ, SCANLINES, SlantTag, textOnColor, withAlpha } from "./Broadcast.jsx";
import { CATEGORY_DATA } from "../data/categories.js";
import { sameGroupCategories } from "../data/categoryCalendar.js";
import { COLORS } from "../data/colors.js";
import { tx, txj } from "../i18n/index.js";

/* Cada noticia va a un grupo: su icono, su color y su filtro */
const GROUPS = {
  carrera: { label: tx("Carrera"), Icon: Flag, color: COLORS.gold },
  mercado: { label: tx("Mercado"), Icon: ArrowLeftRight, color: "#5AA9E6" },
  lesiones: { label: tx("Lesiones"), Icon: AlertTriangle, color: COLORS.danger },
  tecnica: { label: tx("Técnica"), Icon: Wrench, color: "#7FA39A" },
  equipo: { label: tx("Equipo"), Icon: Briefcase, color: "#B98AE0" },
};
const TYPE_GROUP = {
  race: "carrera", debut: "carrera",
  injury: "lesiones",
  dev: "tecnica",
  market: "mercado", salida: "mercado", fichaje: "mercado", renovacion: "mercado", offer: "mercado", accept: "mercado", reject: "mercado", counter: "mercado", withdraw: "mercado", ascenso: "mercado", descenso: "mercado", retiro: "mercado",
  patrocinio: "equipo", patrocinadores: "equipo", prensa: "equipo", directiva: "equipo", personal: "equipo", pilotos: "equipo",
};
const groupOf = (n) => TYPE_GROUP[n.type] || "mercado";

function NewsCard({ n, isNew }) {
  const g = GROUPS[groupOf(n)];
  const { Icon } = g;
  return (
    <li className="relative overflow-hidden flex items-center gap-3 rounded-xl pl-3.5 pr-3 py-2.5"
      style={{ background: isNew ? `linear-gradient(115deg, ${withAlpha(g.color, 0.2)}, rgba(11,13,17,0.55) 60%)` : "rgba(11,13,17,0.5)", border: `1px solid ${isNew ? withAlpha(g.color, 0.5) : COLORS.rule}` }}>
      <span className="absolute left-0 inset-y-0 w-1" style={{ background: g.color, opacity: isNew ? 1 : 0.55 }} />
      {n.riderId ? (
        <span className="relative flex-shrink-0 rounded-lg overflow-hidden" style={{ width: 40, height: 40, background: "rgba(11,13,17,0.7)" }}>
          <RiderPhoto riderId={n.riderId} size={40} />
          <span className="absolute bottom-0 right-0 flex items-center justify-center" style={{ width: 16, height: 16, background: g.color, clipPath: "polygon(4px 0, 100% 0, 100% 100%, 0 100%)" }}>
            <Icon size={9} style={{ color: textOnColor(g.color) }} />
          </span>
        </span>
      ) : (
        <span className="flex-shrink-0 flex items-center justify-center" style={{ width: 34, height: 28, background: withAlpha(g.color, isNew ? 1 : 0.35), clipPath: "polygon(6px 0, 100% 0, calc(100% - 6px) 100%, 0 100%)" }}>
          <Icon size={14} style={{ color: isNew ? textOnColor(g.color) : g.color }} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase italic tracking-wider pr-0.5" style={{ fontFamily: RAJ, color: g.color }}>{g.label}</span>
          {isNew && <span className="text-[9px] font-bold uppercase px-1.5 rounded" style={{ background: g.color, color: textOnColor(g.color), fontFamily: RAJ }}>{tx("Nueva")}</span>}
        </span>
        <span className="block text-sm leading-snug mt-0.5" style={{ color: isNew ? COLORS.text : "rgba(230,232,236,0.8)" }}>{n.text}</span>
      </span>
    </li>
  );
}

/**
 * Centro de notificaciones: las noticias del paddock de tu grupo de
 * campeonatos, con la misma carcasa que las fichas. Pestañas con el logo
 * de cada campeonato y filtros por tipo; lo que llegó desde la última
 * vez que lo abriste sale destacado como "Nueva".
 */
export function NotificationCenterModal({ notifications, category, unreadAtOpen = {}, onClose }) {
  const narrow = useNarrow();
  const visibleCategories = sameGroupCategories(category);
  const [tab, setTab] = useState(category);
  const [filter, setFilter] = useState("todas");
  const items = notifications[tab] || [];
  const newCount = unreadAtOpen[tab] || 0;
  const counts = items.reduce((acc, n) => { acc[groupOf(n)] = (acc[groupOf(n)] || 0) + 1; return acc; }, {});
  const filtered = items.map((n, i) => ({ n, isNew: i < newCount })).filter(({ n }) => filter === "todas" || groupOf(n) === filter);
  const totalNew = Object.values(unreadAtOpen).reduce((s, v) => s + v, 0);

  const hero = (
    <div className="relative overflow-hidden" style={{ background: `linear-gradient(115deg, ${withAlpha(COLORS.gold, 0.4)} 0%, ${withAlpha(COLORS.gold, 0.12)} 40%, ${COLORS.panel} 75%)` }}>
      <div className="absolute inset-0" style={{ background: SCANLINES }} />
      <Bell aria-hidden className="absolute -right-4 -bottom-8 pointer-events-none" size={narrow ? 130 : 170} style={{ color: "rgba(255,255,255,0.05)", transform: "rotate(-12deg)" }} />
      <div className="relative px-4 sm:px-6 pt-5 pb-4 pr-14">
        <SlantTag><Bell size={11} />{tx("Paddock")}</SlantTag>
        <h2 className="mt-2 text-[24px] sm:text-[34px] font-bold uppercase italic leading-none tracking-tight pr-2" style={{ fontFamily: RAJ }}>{tx("Centro de notificaciones")}</h2>
        <p className="text-sm mt-1.5" style={{ color: "rgba(255,255,255,0.72)" }}>
          {totalNew ? (totalNew === 1 ? tx("1 novedad desde la última vez") : txj("{0} novedades desde la última vez", totalNew)) : tx("Sin novedades desde la última vez")}
        </p>
      </div>
      {/* Campeonatos del grupo: pestañas con su logo */}
      <div className="relative flex" style={{ background: "rgba(11,13,17,0.75)", borderTop: `1px solid ${COLORS.rule}` }}>
        {visibleCategories.map((ck) => {
          const active = ck === tab;
          const unread = unreadAtOpen[ck] || 0;
          return (
            <button key={ck} onClick={() => { setTab(ck); setFilter("todas"); }} aria-pressed={active} aria-label={CATEGORY_DATA[ck].label}
              className="relative flex-1 min-w-0 h-12 px-2 flex items-center justify-center hover:brightness-125 transition">
              {active && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px]" style={{ background: COLORS.gold }} />}
              {active && <span aria-hidden className="absolute inset-0" style={{ background: withAlpha(COLORS.gold, 0.1) }} />}
              <ChampionshipLogo categoryKey={ck} area={narrow ? 900 : 1300} maxHeight={narrow ? 20 : 26} className="relative" style={{ opacity: active ? 1 : 0.5, filter: active ? "none" : "saturate(0.6)" }} />
              {unread > 0 && (
                <span className="absolute top-1.5 right-1.5 flex items-center justify-center rounded-full text-[10px] font-bold" style={{ minWidth: 16, height: 16, padding: "0 4px", background: COLORS.gold, color: "#12151A", fontFamily: RAJ }}>{unread}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <ProfileShell onClose={onClose} zIndex={50} hero={hero}>
      {/* Filtros por tipo */}
      <div className="flex gap-1.5 mb-3 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
        {[["todas", tx("Todas"), items.length], ...Object.entries(GROUPS).map(([k, g]) => [k, g.label, counts[k] || 0])].map(([k, label, c]) => {
          const active = k === filter;
          const color = k === "todas" ? COLORS.gold : GROUPS[k].color;
          return (
            <button key={k} onClick={() => setFilter(k)} disabled={!c && k !== "todas"} aria-pressed={active}
              className="flex-shrink-0 flex items-center gap-1.5 h-8 pl-2.5 pr-2 rounded-lg text-xs font-bold uppercase italic tracking-wide transition hover:brightness-125 disabled:opacity-30"
              style={{ fontFamily: RAJ, background: active ? withAlpha(color, 0.22) : "rgba(11,13,17,0.55)", border: `1px solid ${active ? color : COLORS.rule}`, color: active ? COLORS.text : COLORS.muted }}>
              <span className="pr-0.5">{label}</span>
              <span className="text-[10px] not-italic px-1 rounded" style={{ background: active ? color : "rgba(255,255,255,0.06)", color: active ? textOnColor(color) : COLORS.muted }}>{c}</span>
            </button>
          );
        })}
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl px-4 py-6 text-center" style={{ background: "rgba(11,13,17,0.5)", border: `1px dashed ${COLORS.rule}` }}>
          <Bell size={22} style={{ color: COLORS.muted, margin: "0 auto" }} />
          <p className="text-sm mt-2" style={{ color: COLORS.muted }}>{txj("Todavía no hay noticias de {0}.", CATEGORY_DATA[tab].label)}</p>
        </div>
      ) : (
        <ul className="space-y-1.5">
          {filtered.map(({ n, isNew }, i) => <NewsCard key={i} n={n} isNew={isNew} />)}
        </ul>
      )}
    </ProfileShell>
  );
}
